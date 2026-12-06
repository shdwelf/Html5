#!/usr/bin/env python3
"""Bounded, read-only EAGLE XML and BOM reconciliation; NOT EAGLE ERC/DRC.

Only explicit pinrefs/connects/contactrefs are compared. Implicit supply-pin
semantics and copper geometry are outside this auditor. It never repairs CAD,
executes ULPs, follows XML entities, evaluates spreadsheet formulas, or substitutes
parts. XML-format .sch alone does not establish a complete or working design.
"""
import argparse
import collections
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
import zipfile

MAX_XML = 16 * 1024 * 1024
MAX_ZIP_EXPANSION = 32 * 1024 * 1024


def bounded_bytes(path, bound=MAX_XML):
    with Path(path).open("rb") as source:
        data = source.read(bound + 1)
    if len(data) > bound:
        raise ValueError("input file size exceeds bound")
    return data


def xml_bytes(data):
    if len(data) > MAX_XML:
        raise ValueError("XML size exceeds bound")
    # Do not let an alternative encoding hide an entity declaration. EAGLE
    # source and OOXML in this bounded workflow are UTF-8/ASCII only.
    if b"\x00" in data:
        raise ValueError("only UTF-8/ASCII XML is supported")
    text = data.decode("utf-8-sig")
    declaration = re.search(r"<\?xml[^>]*encoding\s*=\s*['\"]([^'\"]+)['\"]", text, re.I)
    if declaration and declaration[1].lower().replace("-", "") not in ("utf8", "usascii", "ascii"):
        raise ValueError("only UTF-8/ASCII XML is supported")
    if "<!ENTITY" in text.upper() or re.search(r"<!DOCTYPE[^>]*\[", text, re.I):
        raise ValueError("XML entity declarations/internal DTDs are not supported")
    # ElementTree does not resolve external DTDs. Preserve the usual EAGLE
    # <!DOCTYPE eagle SYSTEM "eagle.dtd"> without reading that file or network.
    return ET.fromstring(data)


def unique_by(nodes, attribute="name"):
    result = {}
    for node in nodes:
        name = node.get(attribute)
        if name in result:
            raise ValueError("duplicate XML identity: " + str(name))
        result[name] = node
    return result


def library_index(nodes):
    """EAGLE managed and unmanaged libraries may share a display name."""
    result = {}
    for node in nodes:
        key = (node.get("name"), node.get("urn", ""))
        if key in result:
            raise ValueError("duplicate library identity: " + repr(key))
        result[key] = node
    return result


def library_key(reference):
    return (reference.get("library"), reference.get("library_urn", ""))


def strict_xlsx_rows(path):
    """Read data cells in Strict or Transitional OOXML, without office execution.

    Upstream two-layer BOM uses Strict OOXML, not a workbook with zero sheets.
    This deliberately small reader supports one worksheet and cached scalar
    values. A formula is an explicit error, never a silently trusted value.
    """
    if Path(path).stat().st_size > MAX_ZIP_EXPANSION:
        raise ValueError("spreadsheet compressed file exceeds bound")
    with zipfile.ZipFile(path) as archive:
        infos = archive.infolist()
        if len(infos) > 256 or sum(i.file_size for i in infos) > MAX_ZIP_EXPANSION:
            raise ValueError("spreadsheet ZIP bounds exceeded")
        if any(i.flag_bits & 1 for i in infos):
            raise ValueError("encrypted spreadsheet is not supported")
        names = [i.filename for i in infos]
        if len(names) != len(set(names)):
            raise ValueError("duplicate spreadsheet ZIP members")
        strings = []
        if "xl/sharedStrings.xml" in names:
            tree = xml_bytes(archive.read("xl/sharedStrings.xml"))
            strings = ["".join(t.text or "" for t in si.findall(".//{*}t"))
                       for si in tree.findall("{*}si")]
        sheets = [n for n in names if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n)]
        if len(sheets) != 1:
            raise ValueError("expected exactly one upstream BOM worksheet")
        result = []
        tree = xml_bytes(archive.read(sheets[0]))
        for row in tree.findall(".//{*}row"):
            values = {}
            for cell in row.findall("{*}c"):
                if cell.find("{*}f") is not None:
                    raise ValueError("BOM formula requires separate review")
                address = cell.get("r", "")
                match = re.fullmatch(r"([A-Z]+)[1-9][0-9]*", address)
                if not match:
                    raise ValueError("invalid spreadsheet cell reference")
                if match[1] in values:
                    raise ValueError("duplicate cell identity in worksheet row")
                value = cell.findtext("{*}v", "")
                kind = cell.get("t")
                if kind == "s":
                    try:
                        index = int(value)
                        if index < 0:
                            raise IndexError
                        value = strings[index]
                    except (ValueError, IndexError) as error:
                        raise ValueError("invalid shared-string index") from error
                elif kind == "inlineStr":
                    value = "".join(t.text or "" for t in cell.findall(".//{*}t"))
                elif kind == "e":
                    raise ValueError("spreadsheet error cell requires separate review")
                values[match[1]] = value
            result.append((int(row.get("r")), values))
        return result


def read_upstream_bom(path):
    path = Path(path)
    result = []
    if path.suffix.lower() == ".xlsx":
        data = strict_xlsx_rows(path)
        if not data:
            raise ValueError("empty BOM worksheet")
        header = data[0][1]
        if not {"Qty", "Value", "Parts", "Device"}.issubset(set(header.values())):
            raise ValueError("unrecognized BOM headers")
        for index, cells in data[1:]:
            row = {value: cells.get(col, "") for col, value in header.items() if value}
            row["source_row"] = index
            if str(row.get("Qty", "")).isdigit():
                result.append(row)
    elif path.suffix.lower() == ".csv":
        raw = bounded_bytes(path)
        reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")), delimiter=";")
        for index, row in enumerate(reader, 2):
            if str(row.get("Qty", "")).isdigit():
                row = {key: value or "" for key, value in row.items() if key}
                row["source_row"] = index
                result.append(row)
    else:
        raise ValueError("unsupported BOM format")
    if not result:
        raise ValueError("no numeric BOM lines parsed")
    return result


def audit_pair(schematic_path, board_path, bom_path=None):
    schraw = bounded_bytes(schematic_path)
    brdraw = bounded_bytes(board_path)
    sch = xml_bytes(schraw)
    brd = xml_bytes(brdraw)
    if sch.tag != "eagle" or brd.tag != "eagle":
        raise ValueError("not native EAGLE XML")
    schematic = sch.find("drawing/schematic")
    board = brd.find("drawing/board")
    if schematic is None or board is None:
        raise ValueError("expected EAGLE schematic and board")
    parts = unique_by(schematic.findall("parts/part"))
    elements = unique_by(board.findall("elements/element"))
    libraries = library_index(schematic.findall("libraries/library"))
    board_libraries = library_index(board.findall("libraries/library"))
    resolutions = {}
    reference_errors, pair_mismatches, notes = [], [], []
    notices = []
    for name, library in libraries.items():
        description = library.findtext("description", "")
        if description:
            notices.append({"library": name[0], "library_urn": name[1], "original_description": description})
    for name, part in parts.items():
        try:
            lib = libraries[library_key(part)]
            devicesets = unique_by(lib.findall("devicesets/deviceset"))
            deviceset = devicesets[part.get("deviceset")]
            devices = unique_by(deviceset.findall("devices/device"))
            device = devices[part.get("device", "")]
            gates = unique_by(deviceset.findall("gates/gate"))
            symbols = unique_by(lib.findall("symbols/symbol"))
            package = device.get("package", "")
            pads = set()
            if package:
                package_node = unique_by(lib.findall("packages/package"))[package]
                pads = set(unique_by(package_node.findall("pad") + package_node.findall("smd")))
            pinmap = {}
            for gate_name, gate in gates.items():
                symbol = symbols[gate.get("symbol")]
                for pin in symbol.findall("pin"):
                    pinmap[(gate_name, pin.get("name"))] = []
            for connect in device.findall("connects/connect"):
                pin = (connect.get("gate"), connect.get("pin"))
                if pin not in pinmap:
                    raise ValueError("connect references unknown gate/pin " + repr(pin))
                mapped = connect.get("pad", "").split()
                for pad in mapped:
                    if pad not in pads:
                        raise ValueError("connect references unknown package pad " + pad)
                pinmap[pin] = mapped
            resolutions[name] = {"package": package, "pinmap": pinmap,
                                 "library": part.get("library"), "library_key": library_key(part), "deviceset": part.get("deviceset")}
        except (KeyError, ValueError) as error:
            reference_errors.append({"part": name, "error": str(error)})
    for name, element in elements.items():
        if name not in parts:
            pair_mismatches.append({"element": name, "error": "not present in schematic"})
            continue
        resolved = resolutions.get(name)
        if resolved and (element.get("package") != resolved["package"]
                         or library_key(element) != resolved["library_key"]):
            pair_mismatches.append({"element": name, "error": "package/library mismatch",
                                    "schematic_package": resolved["package"],
                                    "board_package": element.get("package")})
        try:
            lib = board_libraries[library_key(element)]
            package = unique_by(lib.findall("packages/package"))[element.get("package")]
            unique_by(package.findall("pad") + package.findall("smd"))
        except (KeyError, ValueError) as error:
            reference_errors.append({"element": name, "error": str(error)})
    expected_elements = {name for name, r in resolutions.items() if r["package"]}
    missing_elements = sorted(expected_elements - set(elements))
    sch_contacts, brd_contacts = collections.defaultdict(set), collections.defaultdict(set)
    for net in schematic.findall("sheets/sheet/nets/net"):
        for pinref in net.findall("segment/pinref"):
            name, gate, pin = (pinref.get(k) for k in ("part", "gate", "pin"))
            resolved = resolutions.get(name)
            if resolved is None or (gate, pin) not in resolved["pinmap"]:
                reference_errors.append({"part": name, "gate": gate, "pin": pin,
                                         "error": "net pinref unresolved"})
                continue
            for pad in resolved["pinmap"][(gate, pin)]:
                sch_contacts[(name, pad)].add(net.get("name"))
    for signal in board.findall("signals/signal"):
        for contact in signal.findall("contactref"):
            name, pad = contact.get("element"), contact.get("pad")
            element = elements.get(name)
            if element is None:
                reference_errors.append({"element": name, "error": "signal element absent"})
                continue
            try:
                lib = board_libraries[library_key(element)]
                pkg = unique_by(lib.findall("packages/package"))[element.get("package")]
                pads = unique_by(pkg.findall("pad") + pkg.findall("smd"))
                if pad not in pads:
                    raise ValueError("signal pad absent")
            except (KeyError, ValueError) as error:
                reference_errors.append({"element": name, "pad": pad, "error": str(error)})
            brd_contacts[(name, pad)].add(signal.get("name"))
    contact_mismatches = []
    for contact in sorted(set(sch_contacts) | set(brd_contacts)):
        if sch_contacts[contact] != brd_contacts[contact]:
            contact_mismatches.append({"part": contact[0], "pad": contact[1],
                                       "schematic_explicit_nets": sorted(sch_contacts[contact]),
                                       "board_signal_nets": sorted(brd_contacts[contact])})
    board_bom = []
    for name, element in elements.items():
        part = parts.get(name)
        attrs = {a.get("name"): a.get("value", "") for a in part.findall("attribute")} if part is not None else {}
        board_bom.append({"reference": name, "quantity": 1,
                          "cad_value": element.get("value", ""),
                          "library": element.get("library"), "package": element.get("package"),
                          "deviceset": part.get("deviceset", "") if part is not None else "",
                          "device": part.get("device", "") if part is not None else "",
                          "mpn_attribute": attrs.get("MPN", ""),
                          "manufacturer_attribute": attrs.get("MF", attrs.get("SUPPLIER", "")),
                          "procurement_status": "not-source-verified",
                          "population_status": "CAD-element-present-not-confirmed-assembly"})
    upstream, bom_review = [], {}
    if bom_path:
        upstream = read_upstream_bom(bom_path)
        bomrefs = collections.defaultdict(list)
        quantity_errors = []
        for row in upstream:
            refs = [s.strip() for s in row.get("Parts", "").split(",") if s.strip()]
            if int(row["Qty"]) != len(refs):
                quantity_errors.append({"source_row": row["source_row"], "quantity": row["Qty"],
                                        "references_count": len(refs), "references": refs})
            for ref in refs:
                bomrefs[ref].append(row["source_row"])
        bom_review = {
            "upstream_lines": len(upstream),
            "upstream_quantity_sum": sum(int(r["Qty"]) for r in upstream),
            "unique_upstream_references": len(bomrefs),
            "quantity_reference_count_disagreements": quantity_errors,
            "duplicate_references": {k: v for k, v in bomrefs.items() if len(v) > 1},
            "board_elements_missing_from_upstream_bom": sorted(set(elements) - set(bomrefs)),
            "upstream_bom_references_not_on_board": sorted(set(bomrefs) - set(elements)),
            "explicit_mpn_lines": sum(bool(r.get("MPN")) for r in upstream),
            "limitations": "Value differences require manual units/assembly-option review. CAD values are not complete orderable MPNs. Non-electrical logo/frame elements are not automatically buy-parts."
        }
    summary = {
        "schema": 1,
        "validation_scope": "XML identity, explicit electrical references and source BOM reconciliation ONLY; not EAGLE ERC, DRC, simulation, power integrity, layout or manufacturing acceptance",
        "eagle_schematic_version": sch.get("version"), "eagle_board_version": brd.get("version"),
        "schematic_sha256": hashlib.sha256(schraw).hexdigest(),
        "board_sha256": hashlib.sha256(brdraw).hexdigest(),
        "source_bom_sha256": hashlib.sha256(bounded_bytes(bom_path, MAX_ZIP_EXPANSION)).hexdigest() if bom_path else None,
        "schematic_parts": len(parts), "schematic_sheets": len(schematic.findall("sheets/sheet")),
        "board_elements": len(elements), "board_signals": len(board.findall("signals/signal")),
        "reference_errors": reference_errors, "pair_identity_mismatches": pair_mismatches,
        "packaged_schematic_parts_absent_from_board": missing_elements,
        "explicit_contact_net_mismatches": contact_mismatches,
        "explicit_contact_count_schematic": len(sch_contacts), "contact_count_board": len(brd_contacts),
        "bom_reconciliation": bom_review,
        "eagle_application_opened": False, "erc_run": False, "drc_run": False,
        "manufacturing_ready": False,
        "notes": notes + ["Original CAD bytes must remain unchanged; mismatches are findings, not instructions to silently repair upstream.",
                           "Embedded supply symbols have no purchasable package and are not included in board-element BOM.",
                           "Repository license metadata is not a blanket license for every embedded third-party library."]
    }
    return summary, board_bom, upstream, notices


def structural_findings(summary):
    """Return failures in the checks actually implemented, not electrical signoff.

    CAD-only holes/logos in a source BOM are a disclosed coverage difference,
    not automatically a corrupt reference. Missing/duplicate upstream refs and
    wrong quantities, in contrast, fail the limited reconciliation check.
    """
    fields = ("reference_errors", "pair_identity_mismatches",
              "packaged_schematic_parts_absent_from_board", "explicit_contact_net_mismatches")
    findings = {key: len(summary[key]) for key in fields if summary[key]}
    bom = summary.get("bom_reconciliation", {})
    for key in ("quantity_reference_count_disagreements", "duplicate_references",
                "upstream_bom_references_not_on_board"):
        if bom.get(key):
            findings["bom_" + key] = len(bom[key])
    return findings


def spreadsheet_safe(value):
    if not isinstance(value, str):
        return value
    stripped = value.lstrip(" \t\r\n\ufeff")
    if value.startswith(("\t", "\r", "\n")) or stripped.startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


def write_csv(path, rows):
    if not rows:
        return
    fields = list(dict.fromkeys(k for row in rows for k in row))
    with Path(path).open("w", newline="", encoding="utf-8") as out:
        writer = csv.DictWriter(out, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: spreadsheet_safe(v) for k, v in row.items()})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("schematic", type=Path)
    parser.add_argument("board", type=Path)
    parser.add_argument("--bom", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    summary, bom, upstream, notices = audit_pair(args.schematic, args.board, args.bom)
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "source-audit.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n")
    write_csv(args.out / "cad-elements-bom.csv", bom)
    write_csv(args.out / "upstream-bom-transcribed.csv", upstream)
    (args.out / "embedded-library-notices.json").write_text(json.dumps(notices, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({k: v for k, v in summary.items() if k in {"schematic_parts", "schematic_sheets", "board_elements", "board_signals", "manufacturing_ready"}}))
    print("reference errors:", len(summary["reference_errors"]), "explicit contact mismatches:", len(summary["explicit_contact_net_mismatches"]))
    return 2 if structural_findings(summary) else 0


if __name__ == "__main__":
    raise SystemExit(main())
