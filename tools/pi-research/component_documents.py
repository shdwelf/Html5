#!/usr/bin/env python3
"""Extract explicitly selected public document pages for manual component review.

Extraction is not a complete-document review, manufacturer authentication,
rights clearance, stock verification or schematic approval. PDFs stay ignored.
No JavaScript, embedded file, hyperlink, macro or other document action is run.
Use the separately hash-pinned optional requirements-documents.txt environment.
"""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import subprocess
import sys
import zipfile

from audit_eagle import xml_bytes
from component_sources import bounded_source, checked_path, validate_entries, verify

ROOT = Path(__file__).resolve().parents[2]
MAX_PDF_PAGES = 512
MAX_PAGE_CHARS = 100000
MAX_SELECTION = 24


def selected_pages(count, requested=None):
    if type(count) is not int or not 0 < count <= MAX_PDF_PAGES:
        raise ValueError("PDF page count exceeds bound")
    result = [1, min(2, count), min(3, count), count] if requested is None else requested
    if (not isinstance(result, list) or not result or len(result) > MAX_SELECTION
            or any(type(n) is not int or not 1 <= n <= count for n in result)):
        raise ValueError("invalid/oversize PDF page selection")
    return sorted(set(result))


def extract_pdf(entry, path, pages=None):
    import pypdf
    from pypdf import filters
    if pypdf.__version__ != "6.1.1":
        raise ValueError("install hash-pinned pypdf6.1.1 from requirements-documents.txt")
    data = bounded_source(path)
    sha = verify(entry, data)
    # Smaller than the library default; never weaken its decompression guard.
    previous_limit = filters.ZLIB_MAX_OUTPUT_LENGTH
    filters.ZLIB_MAX_OUTPUT_LENGTH = min(previous_limit, 8*1024*1024)
    try:
        with io.BytesIO(data) as stream:
            reader = pypdf.PdfReader(stream, strict=True)
            if reader.is_encrypted:
                raise ValueError("encrypted/restricted PDF is not extracted")
            count = len(reader.pages)
            selection = selected_pages(count, pages)
            result = []
            for n in selection:
                text = reader.pages[n-1].extract_text(extraction_mode="plain") or ""
                if len(text) > MAX_PAGE_CHARS:
                    raise ValueError("PDF page extraction exceeds text bound")
                result.append({"page": n, "text": text, "text_empty": not text.strip()})
    finally:
        filters.ZLIB_MAX_OUTPUT_LENGTH = previous_limit
    return {"source_id": entry["id"], "source_sha256": sha, "pdf_pages": count,
            "selected_pages": result, "manual_review_performed_by_extraction": False, "embedded_actions_executed": False}


def extract_xlsx(entry, path):
    from openpyxl import load_workbook
    data = bounded_source(path)
    sha = verify(entry, data)
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        if (len(entries) > 256 or sum(e.file_size for e in entries) > 32*1024*1024
                or len({e.filename for e in entries}) != len(entries)
                or any(e.flag_bits & 1 for e in entries)):
            raise ValueError("workbook ZIP bounds/identities exceeded")
        if any("vbaproject" in e.filename.lower() for e in entries):
            raise ValueError("macro workbook is not accepted")
        if any(e.filename.lower().startswith("xl/externallinks/") or e.filename.lower()=="xl/connections.xml" for e in entries):
            raise ValueError("external workbook data connections are not accepted")
        for e in entries:
            if e.filename.endswith((".xml", ".rels")):
                xml = archive.read(e)
                if b"<!DOCTYPE" in xml.upper():
                    raise ValueError("workbook XML DTD is not accepted")
                xml_bytes(xml)  # Refuses hidden encodings/entities before openpyxl.
    with io.BytesIO(data) as stream:
        book = load_workbook(stream, read_only=True, data_only=False, keep_links=False)
        sheets = []
        try:
            if not 1 <= len(book.sheetnames) <= 8:
                raise ValueError("workbook sheet bound exceeded")
            for sheet in book:
                if (type(sheet.max_row) is not int or type(sheet.max_column) is not int
                        or not 1 <= sheet.max_row <= 4096 or not 1 <= sheet.max_column <= 48):
                    raise ValueError("workbook dimensions exceed bound")
                rows = []
                for n, cells in enumerate(sheet.iter_rows(), 1):
                    if n > 4096 or len(cells) > 48:
                        raise ValueError("workbook actual dimensions exceed bound")
                    if any(c.data_type == "f" for c in cells):
                        raise ValueError("formula found; no cached result or Excel evaluation is trusted")
                    values = [c.value for c in cells]
                    if any((v is not None and type(v) not in (str,int,float,bool))
                           or (type(v) is float and not math.isfinite(v)) for v in values):
                        raise ValueError("non-scalar/non-finite workbook cell requires review")
                    if any(isinstance(v,str) and len(v)>12000 for v in values):
                        raise ValueError("workbook cell exceeds text bound")
                    rows.append({"row": n, "cells": values})
                sheets.append({"name": sheet.title, "rows": rows})
        finally:
            book.close()
    return {"source_id": entry["id"], "source_sha256": sha, "sheets": sheets,
            "formula_or_macro_execution": False, "component_or_procurement_approval": False}


def extract_batch(entries, source_dir, output, requested=None):
    """Continue independent files, but make every refusal an explicit failure."""
    entries = validate_entries(entries)
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    results = []
    for e in entries:
        path = checked_path(source_dir, e["repository"]+"/"+e["path"])
        suffix = path.suffix.lower()
        if suffix not in (".pdf", ".xlsx") or (suffix==".xlsx" and requested is not None):
            continue
        try:
            result = extract_pdf(e,path,requested) if suffix==".pdf" else extract_xlsx(e,path)
        except Exception as error:
            # A failure never triggers decryption, page/row invention, execution
            # of an upstream instruction or a falsely successful batch result.
            result={"source_id":e["id"],"source_sha256":e.get("sha256"),"extraction_status":"blocked",
                    "error":type(error).__name__+": "+str(error)[:600],
                    "manual_review_performed_by_extraction":False,"embedded_actions_executed":False}
        text=(json.dumps(result,ensure_ascii=False,indent=2)+"\n").encode()
        (output/(e["id"]+".json")).write_bytes(text)
        results.append({"id":e["id"],"extraction_status":result.get("extraction_status","text-extracted-not-manually-reviewed"),
                        "error":result.get("error"),"pdf_pages":result.get("pdf_pages"),
                        "selected_pages":[p["page"] for p in result.get("selected_pages",[])],
                        "sheets":len(result.get("sheets",[])),"extraction_sha256":hashlib.sha256(text).hexdigest()})
    return results


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--ledger", type=Path, default=ROOT/"docs/catalogues/pi-component-evidence.json")
    ap.add_argument("--source-dir", type=Path, default=ROOT/".cache/pi-components/sources")
    ap.add_argument("--output", type=Path, default=ROOT/".cache/pi-components/extracted")
    ap.add_argument("--id", action="append")
    ap.add_argument("--pages", help="1-based comma-separated PDF pages; at most24")
    args = ap.parse_args()
    for p in (args.source_dir, args.output):
        if not p.resolve().is_relative_to(ROOT):
            raise ValueError("document cache must stay inside this workspace")
        if subprocess.run(["git","check-ignore","-q",str(p/"source-cache-control")],cwd=ROOT,check=False).returncode:
            raise ValueError("document/extraction cache must be ignored")
    ledger = json.loads(args.ledger.read_text())
    entries = [e for e in ledger["sources"] if e.get("kind")=="github-blob" and (not args.id or e["id"] in args.id)]
    if args.id and set(args.id)-{e["id"] for e in entries}:
        raise ValueError("unknown source ID")
    requested = [int(p) for p in args.pages.split(",")] if args.pages else None
    results = extract_batch(entries,args.source_dir,args.output,requested)
    for result in results:
        print(json.dumps(result))
    blocked = [r["id"] for r in results if r["extraction_status"]=="blocked"]
    if blocked:
        raise ValueError("document extraction incomplete; blocked source IDs: "+", ".join(blocked))



if __name__=="__main__":
    try:
        main()
    except (ValueError,FileNotFoundError) as error:
        print(str(error),file=sys.stderr);sys.exit(2)
