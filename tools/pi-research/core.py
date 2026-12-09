"""Conservative, offline price-ledger projection. No checkout or network writes.

A positive merchandise subtotal means only a reviewed quantity-one item price
and a seller stock statement. It never means USVI orderability or landed cost.
"""
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import csv
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

BASELINE_SHA256 = "d667347963b3f59ade905d52a69e7f1f7e1d8d31292b7c7974bfa357bd63d6c5"
CONDITION_GROUPS = ("new", "used_refurbished")
# Only currencies actually reviewed in this bounded ledger. No inferred USD.
CURRENCIES = frozenset(("USD", "EUR", "GBP", "CAD", "AUD", "UAH"))
PRODUCT_SCOPES = frozenset(("individual-product-page", "product-page-review"))
UNKNOWN_CHARGES = ("shipping", "tax", "duty", "brokerage", "insurance", "forwarding", "landed_total")
SOURCE_DATE_BASES = {
    "reference-review-label": "reference-review-label; live-or-cached-retrieval-not-historical-stock-proof",
    "recorded-source-review-date": "recorded-source-review-date; retrieval-time-is-separate-not-stock-proof",
}


def iso_date(value):
    try:
        return isinstance(value, str) and date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def zoned_timestamp(value):
    if not isinstance(value, str) or not re.fullmatch(
            r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])", value):
        return False
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).utcoffset() is not None
    except ValueError:
        return False


def source_date_fields(source):
    """Project declared chronology, never infer a retrieval time from a label.

    Legacy review_reference_date is the source's editorial date/label, not an
    inventory observation. The basis distinguishes a reference label from a
    separately recorded review; a real retrieval receipt is independent of both.
    """
    basis = source.get("review_date_basis", "reference-review-label")
    return {"review_reference_date": source["review_date"],
            "date_basis": SOURCE_DATE_BASES[basis],
            "independent_retrieval_timestamp": source.get("independent_retrieval_timestamp"),
            "retrieval_timestamp_source": source.get("retrieval_timestamp_source")}


def source_chronology_errors(source, reference_date):
    """Validate declared chronology without consulting a host or publisher clock."""
    errors = []
    basis = source.get("review_date_basis", "reference-review-label")
    if (not iso_date(source.get("review_date")) or not isinstance(basis, str)
            or basis not in SOURCE_DATE_BASES):
        errors.append("invalid source review date/basis")
    elif basis == "reference-review-label" and source["review_date"] != reference_date:
        errors.append("source reference label differs; declare a recorded-source-review-date")
    stamp, receipt = source.get("independent_retrieval_timestamp"), source.get("retrieval_timestamp_source")
    if stamp is not None and (not zoned_timestamp(stamp) or not isinstance(receipt, str) or not receipt.strip()):
        errors.append("source retrieval timestamp needs an explicit timezone and receipt")
    if stamp is None and receipt is not None:
        errors.append("source retrieval timestamp receipt without a timestamp")
    if "date_conflict" in source and not isinstance(source["date_conflict"], bool):
        errors.append("source date conflict must be boolean")
    return errors


def identity(row):
    return row["family"], row["model"]


def condition_group(condition):
    if condition == "new":
        return "new"
    if condition in ("used", "refurbished", "open-box"):
        return "used_refurbished"
    # Unused surplus is not silently called either factory new or refurbished.
    if condition in ("unused-surplus-original-packaging", "unused-surplus-repackaged"):
        return "other_surplus"
    # An unstated condition is not evidence of surplus, factory-new or used stock.
    return "unresolved"


def decimal_price(value):
    if value is None or value == "" or isinstance(value, bool):
        return None
    try:
        result = Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None
    return result if result.is_finite() and result > 0 else None


def money(value):
    return format(value.quantize(Decimal("0.01")), "f") if value is not None else None


def web_url(value):
    if not isinstance(value, str) or not value.startswith(("https://", "http://")):
        return False
    if any(ord(char) < 32 or ord(char) == 127 for char in value):
        return False
    try:
        parts = urlsplit(value)
        return bool(parts.hostname) and not parts.username and not parts.password
    except ValueError:
        return False


def check_is_independent_search(check, sources):
    return (len(check["models"]) == 1
            and check["scope"] == "individual-model-search"
            and check.get("condition_query_mode") in ("single-condition", "single-condition-group")
            and sources[check["source_id"]]["kind"] == "search-result"
            and bool(sources[check["source_id"]].get("query")))


def check_condition_groups(check):
    conditions = set(check.get("conditions", "").split(";"))
    result = set()
    if "new" in conditions:
        result.add("new")
    if conditions & {"used", "refurbished", "open-box"}:
        result.add("used_refurbished")
    return result


def eligibility_reasons(offer, ledger):
    """Fail closed: category stock, search snippets and paid quotes don't qualify."""
    reasons = []
    review = offer.get("merchandise_review", {})
    if review.get("status") != "primary-price-configuration-stock-stated":
        reasons.append("no-explicit-primary-merchandise-review")
    if review.get("source_id") != offer["source_id"]:
        reasons.append("review-source-not-current-offer-source")
    if review.get("quantity_one") is not True:
        reasons.append("quantity-one-not-confirmed")
    if ledger["sources"][offer["source_id"]]["kind"] != "fetched-page":
        reasons.append("not-primary-page-evidence")
    if offer.get("superseded_by_source_id"):
        reasons.append("superseded-offer-evidence")
    if decimal_price(offer.get("price")) is None:
        reasons.append("no-positive-finite-item-price")
    if offer.get("currency") not in CURRENCIES:
        reasons.append("currency-iso-not-confirmed")
    if offer.get("price_max") is not None:
        reasons.append("price-range-not-exact-price")
    if offer["price_kind"] != "exact-configuration":
        reasons.append("not-exact-configuration-price")
    if not offer.get("configuration"):
        reasons.append("configuration-not-identified")
    if offer.get("configuration_conflict"):
        reasons.append("configuration-conflict")
    if offer.get("functional_condition_gap"):
        reasons.append("functional-condition-gap")
    if offer.get("date_conflict") or any(
            ledger["sources"][sid].get("date_conflict")
            for sid in {offer["source_id"], offer.get("superseded_by_source_id")}
            if sid in ledger["sources"]):
        reasons.append("source-date-conflict-needs-revalidation")
    if offer["stock"] != "in-stock-stated":
        reasons.append("not-stated-ready-stock-quantity-one")
    if offer["model_match"] != "exact-model":
        reasons.append("not-exact-model")
    if not web_url(offer.get("product_url")) or offer.get("product_url_status") != "observed-link":
        reasons.append("exact-product-url-not-extracted")
    if offer.get("retrieval_status") == "redirected-to-product-aggregator":
        reasons.append("seller-item-redirected-to-aggregator")
    group = condition_group(offer["condition"])
    if group not in CONDITION_GROUPS:
        reasons.append("surplus-condition-kept-separate" if group == "other_surplus" else "condition-not-established")
    return reasons


def validate(catalogue_bytes, rows, ledger, design):
    errors = []
    actual = hashlib.sha256(catalogue_bytes).hexdigest()
    if actual != BASELINE_SHA256:
        errors.append("immutable catalogue hash changed")
    if len(rows) != 356 or len({identity(r) for r in rows}) != 356 or len({r["family"] for r in rows}) != 29:
        errors.append("catalogue must retain356 unique entries/29 groups")
    keys = {identity(r) for r in rows}
    if ledger.get("catalogue_sha256") != actual or design.get("catalogue_sha256") != actual:
        errors.append("evidence is not tied to this catalogue hash")
    if ledger.get("quantity") != 1:
        errors.append("scope must remain one unit per entry")
    reference_date = ledger.get("reference_date")
    if (not iso_date(reference_date) or reference_date != ledger.get("review_date")
            or reference_date != design.get("reference_date")):
        errors.append("price/design reference dates disagree or are invalid")
    if {(z["city"], z["zip"]) for z in ledger["destinations"]} != {("Kingshill", "00850"), ("Frederiksted", "00840")}:
        errors.append("both distinct destination identities are required")
    source_ids = set(ledger["sources"])
    for sid, source in ledger["sources"].items():
        if not web_url(source.get("url")):
            errors.append("invalid source URL: " + sid)
        errors.extend(error + ": " + sid for error in source_chronology_errors(source, reference_date))
    for seller_id, seller in ledger["sellers"].items():
        sid = seller.get("policy_source_id")
        if sid and sid not in source_ids:
            errors.append("missing policy source: " + seller_id)
    ids = [o["id"] for o in ledger["offers"]]
    if len(ids) != len(set(ids)):
        errors.append("duplicate offer ID")
    for offer in ledger["offers"]:
        if identity(offer) not in keys:
            errors.append("orphan offer: " + offer["id"])
        if offer["seller_id"] not in ledger["sellers"] or offer["source_id"] not in source_ids:
            errors.append("missing offer seller/source: " + offer["id"])
        for field in ("superseded_by_source_id",):
            if offer.get(field) and offer[field] not in source_ids:
                errors.append("missing superseding source: " + offer["id"])
        if offer.get("merchandise_review", {}).get("source_id") not in (None, offer["source_id"]):
            errors.append("stale explicit merchandise review: " + offer["id"])
        history = offer.get("previous_observations", [])
        if not isinstance(history, list):
            errors.append("invalid offer observation history: " + offer["id"])
            continue
        for previous in history:
            if (not isinstance(previous, dict) or previous.get("id") != offer["id"]
                    or any(previous.get(field) != offer.get(field) for field in ("family", "model", "seller_id", "product_url"))
                    or previous.get("source_id") not in source_ids):
                errors.append("orphan/mismatched previous offer observation: " + offer["id"])
    check_ids = [c.get("id") for c in ledger["checks"]]
    if len(check_ids) != len(set(check_ids)) or None in check_ids:
        errors.append("missing/duplicate research check IDs")
    for check in ledger["checks"]:
        if check["source_id"] not in source_ids:
            errors.append("missing check source")
            continue
        if not check["models"] or any((check["family"], m) not in keys for m in check["models"]):
            errors.append("orphan research check: " + check["id"])
        if check.get("independent_condition_search") != check_is_independent_search(check, ledger["sources"]):
            errors.append("overstated independent condition search: " + check["id"])
    design_keys = [identity(r) for r in design["records"]]
    if len(design_keys) != len(set(design_keys)) or set(design_keys) - keys:
        errors.append("duplicate/orphan design disposition")
    for record in design["records"]:
        if record.get("eagle_file_delivered") and (record.get("native_format") != "EAGLE XML9.0.0"
                                                 or record.get("design_status") != "native-eagle-source-static-audited"):
            errors.append("non-EAGLE evidence promoted to native design")
        if record.get("manufacturing_ready") or record.get("erc_run") or record.get("drc_run"):
            errors.append("unperformed electrical/manufacturing acceptance claimed")
    for attempt in ledger.get("shipping_attempts", []):
        if attempt["seller_id"] not in ledger["sellers"] or attempt["source_id"] not in source_ids:
            errors.append("orphan shipping attempt")
        if attempt["requested_zip"] not in ("00850", "00840"):
            errors.append("wrong quote destination")
        if any(o not in ids for o in attempt["offer_ids"]):
            errors.append("quote offer missing")
        # This tranche deliberately has no address-validated checkout evidence.
        if attempt.get("landed_total_usd") is not None or any(r.get("accepted_for_landed_total") for r in attempt["rates"]):
            errors.append("indicative response promoted to landed quote")
    if errors:
        raise ValueError("\n".join(errors))


def load_inputs(root):
    root = Path(root)
    cat = root / "docs/catalogues/pi-hardware-catalogue.csv"
    with cat.open(encoding="utf-8", newline="") as source:
        rows = list(csv.DictReader(source))
    ledger = json.loads((root / "docs/catalogues/pi-price-evidence.json").read_text())
    design = json.loads((root / "docs/catalogues/pi-design-evidence.json").read_text())
    validate(cat.read_bytes(), rows, ledger, design)
    return rows, ledger, design


def project(rows, ledger, design):
    """Return deterministic row-complete tables; never perform a network query."""
    rowmap = {identity(row): dict(row, catalogue_row=i, row_id=f"PI{i:04d}") for i, row in enumerate(rows, 1)}
    offers_by_row, checks_by_row = defaultdict(list), defaultdict(list)
    eligible = []
    offers = []
    for offer in ledger["offers"]:
        reasons = eligibility_reasons(offer, ledger)
        key = identity(offer)
        source = ledger["sources"][offer["source_id"]]
        latest_id = offer.get("superseded_by_source_id") or offer["source_id"]
        enriched = dict(offer, row_id=rowmap[key]["row_id"], catalogue_row=rowmap[key]["catalogue_row"],
                        seller=ledger["sellers"][offer["seller_id"]]["name"],
                        condition_group=condition_group(offer["condition"]),
                        eligible_merchandise_only=not reasons, exclusion_reasons=reasons,
                        evidence_url=source["url"], latest_evidence_id=latest_id,
                        latest_evidence_url=ledger["sources"][latest_id]["url"],
                        source_kind=source["kind"], **source_date_fields(source),
                        evidence_summary=ledger["sources"][latest_id]["summary"])
        for zipcode in ("00850", "00840"):
            enriched["shipping_" + zipcode + "_status"] = "not-address-validated"
            for field in UNKNOWN_CHARGES:
                enriched[field + "_" + zipcode] = None
        offers.append(enriched)
        offers_by_row[key].append(enriched)
        if not reasons:
            eligible.append(enriched)
    for check in ledger["checks"]:
        for model in check["models"]:
            checks_by_row[(check["family"], model)].append(check)
    designs = {identity(r): r for r in design["records"]}
    comparison, coverage, design_table, backlog = [], [], [], []
    for key, row in rowmap.items():
        these, checks = offers_by_row[key], checks_by_row[key]
        candidates = [o for o in these if o["eligible_merchandise_only"]]
        d = designs.get(key, {"design_status": "source-discovery-pending", "native_format": "not-established",
                              "revision": "not-established", "schematic_source_urls": [], "bom_status": "not-established",
                              "eagle_file_delivered": False, "notes": "Individual design/revision/BOM/component-source investigation still pending; not proof of absence."})
        design_row = {"row_id": row["row_id"], "catalogue_row": row["catalogue_row"], "family": key[0], "model": key[1],
                      "category": row["category"], "design_status": d["design_status"], "native_format": d["native_format"],
                      "revision": d["revision"], "source_urls": d["schematic_source_urls"],
                      "bom_status": d["bom_status"], "eagle_file_delivered": d["eagle_file_delivered"],
                      "erc_run": False, "drc_run": False, "manufacturing_ready": False,
                      "component_procurement_complete": False, "notes": d["notes"]}
        design_table.append(design_row)
        c = {"row_id": row["row_id"], "catalogue_row": row["catalogue_row"], "family": key[0], "model": key[1],
             "aliases": row["aliases"], "category": row["category"], "catalogue_identity_evidence": row["evidence"],
             "offer_or_lead_count": len(these), "check_count": len(checks),
             "mixed_or_grouped_checks": sum(not check_is_independent_search(x, ledger["sources"]) and x["scope"] not in PRODUCT_SCOPES for x in checks),
             "design_status": d["design_status"], "eagle_file_delivered": d["eagle_file_delivered"],
             "catalogue_source_url": row["source_url"],
             "notes": ledger.get("row_notes", {}).get(key[0] + " / " + key[1], "") or row["notes"]}
        actions = []
        for group in CONDITION_GROUPS:
            gos = [o for o in these if o["condition_group"] == group]
            good = [o for o in candidates if o["condition_group"] == group]
            independent = [x for x in checks if check_is_independent_search(x, ledger["sources"]) and group in check_condition_groups(x)]
            primary_checks = [x for x in checks if x["scope"] in PRODUCT_SCOPES and len(x["models"]) == 1
                              and ledger["sources"][x["source_id"]]["kind"] == "fetched-page"
                              and group in check_condition_groups(x)]
            status = ("primary-product-observations-not-exhaustive" if primary_checks else
                      "individual-condition-query-no-accepted-primary-offer" if independent else
                      "mixed-grouped-or-lead-only-not-independent-condition-verification" if checks or gos else "not-yet-investigated")
            c[group + "_research_status"] = status
            c[group + "_independent_queries"] = len(independent)
            c[group + "_primary_product_checks"] = len(primary_checks)
            c[group + "_offer_or_lead_count"] = len(gos)
            c[group + "_eligible_offer_count"] = len(good)
            for currency in ("USD", "EUR"):
                options = [o for o in good if o["currency"] == currency]
                best = min(options, key=lambda o: (decimal_price(o["price"]), o["id"])) if options else None
                prefix = group + "_" + currency.lower()
                c[prefix + "_item_price"] = money(decimal_price(best["price"])) if best else None
                c[prefix + "_offer_id"] = best["id"] if best else None
                c[prefix + "_seller"] = best["seller"] if best else None
                c[prefix + "_configuration"] = best["configuration"] if best else None
            if not independent:
                actions.append(group + ": run a separate exact-model condition query; grouped/combined prior checks do not close this")
            if not good:
                actions.append(group + ": obtain an exact seller/SKU/condition quantity-one primary price and stock statement, or document a specific gap")
            for destination in ledger["destinations"]:
                zipcode = destination["zip"]
                coverage.append({"row_id": row["row_id"], "family": key[0], "model": key[1], "condition_group": group,
                                 "city": destination["city"], "state": "VI", "zip": zipcode, "quantity": 1,
                                 "research_status": status, "independent_query_count": len(independent),
                                 "primary_product_check_count": len(primary_checks),
                                 "eligible_merchandise_offer_ids": [o["id"] for o in good],
                                 "delivery_status": "unquoted-no-address-validated-quote", "shipping": None,
                                 "tax": None, "duty": None, "brokerage": None, "insurance": None,
                                 "forwarding": None, "landed_total": None})
        for zipcode in ("00850", "00840"):
            c["shipping_" + zipcode] = None
            c["landed_total_" + zipcode] = None
        if row["category"].startswith("diy"):
            c["purchase_disposition"] = "DIY project; no finished-unit price inferred from a component, CAD or historical article"
        elif row["category"] in ("unresolved-lead", "index-lead") and not candidates:
            c["purchase_disposition"] = "identity/revision and exact retail offer need individual confirmation"
        elif candidates:
            c["purchase_disposition"] = "reviewed merchandise-only candidate(s); no delivered offer established"
        elif these:
            c["purchase_disposition"] = "lead, sold/out, quote-only, lead-time, currency or configuration gap; inspect Offers exclusions"
        else:
            c["purchase_disposition"] = "no accepted priced offer recorded; not a finding of unavailability"
        comparison.append(c)
        actions.append("quote both Kingshill00850 and Frederiksted00840 on an exact consolidated seller basket; retain all unknown charges")
        actions.insert(0, "FIRST across all356: finish chip sourcing, actual whitepapers/typed technical documents and full revision-matched BOMs before further schematics; inspect component-coverage.csv")
        actions.append("identify manufacturer/full orderable MPN/package/rating/tolerance/population for every BOM placement; lifecycle/source/stock/MOQ/carrier and both USVI charges remain incomplete")
        if not d["eagle_file_delivered"]:
            actions.append("AFTER chip/document/BOM prerequisites: establish exact PCB revision, authoritative full native schematic/CAD and licensing before any EAGLE reconstruction")
        else:
            actions.append("AFTER chip/document/BOM prerequisites: open the unmodified native pair in EAGLE; run real ERC/DRC and independently review supply/footprint/assembly options")
        backlog.append({"row_id": row["row_id"], "family": key[0], "model": key[1], "status": "open", "next_actions": actions,
                        "new_status": c["new_research_status"], "used_refurbished_status": c["used_refurbished_research_status"],
                        "design_status": d["design_status"], "fully_delivered_price_comparison_complete": False,
                        "engineering_complete": False})
    # Seller coverage baskets: one representative per catalogue entry per seller.
    # These are ALTERNATIVES across sellers, never a combined one-of-each basket.
    seller_options = defaultdict(list)
    for offer in eligible:
        seller_options[(offer["seller_id"], offer["condition_group"], offer["currency"], identity(offer))].append(offer)
    seller_items = []
    for (seller, group, currency, key), options in sorted(seller_options.items()):
        best = min(options, key=lambda o: (decimal_price(o["price"]), o["id"]))
        seller_items.append(dict(best, basket_scope="seller-coverage-alternative-merchandise-only"))
    basket_groups = defaultdict(list)
    for offer in seller_items:
        basket_groups[(offer["seller_id"], offer["condition_group"], offer["currency"])].append(offer)
    baskets = []
    for (seller, group, currency), items in sorted(basket_groups.items()):
        baskets.append({"seller_id": seller, "seller": ledger["sellers"][seller]["name"], "condition_group": group,
                        "currency": currency, "catalogue_rows_covered": len(items), "quantity_per_entry": 1,
                        "actual_conditions": sorted({o["condition"] for o in items}),
                        "offer_ids": [o["id"] for o in items],
                        "merchandise_subtotal": money(sum((decimal_price(o["price"]) for o in items), Decimal(0))),
                        "shipping_00850": None, "shipping_00840": None, "tax": None, "duty": None,
                        "landed_total_00850": None, "landed_total_00840": None,
                        "usvi_policy": ledger["sellers"][seller]["usvi_policy"],
                        "scope": "ALTERNATIVE seller-coverage basket; do not add across sellers or conditions; cheapest reviewed configuration per entry at this seller, not like-for-like or delivered-cost optimum"})
    # An allocation contains a model ONCE, per condition/currency scenario.
    model_options = defaultdict(list)
    for offer in eligible:
        model_options[(offer["condition_group"], offer["currency"], identity(offer))].append(offer)
    allocation = []
    for (group, currency, key), options in sorted(model_options.items()):
        best = min(options, key=lambda o: (decimal_price(o["price"]), o["seller_id"], o["id"]))
        allocation.append({"row_id": best["row_id"], "family": key[0], "model": key[1], "condition_group": group,
                           "condition": best["condition"], "currency": currency, "quantity": 1, "offer_id": best["id"],
                           "seller_id": best["seller_id"], "seller": best["seller"],
                           "configuration": best["configuration"], "item_price": money(decimal_price(best["price"])),
                           "shipping_00850": None, "shipping_00840": None,
                           "landed_total_00850": None, "landed_total_00840": None,
                           "scope": "PARTIAL one-per-entry minimum ITEM-price heuristic within currency; configurations may differ, postage/seller-count not optimized. Currency scenarios are alternatives."})
    summary_groups = defaultdict(list)
    for a in allocation:
        summary_groups[(a["condition_group"], a["currency"])].append(a)
    allocation_totals = []
    for (group, currency), items in sorted(summary_groups.items()):
        allocation_totals.append({"condition_group": group, "currency": currency, "rows_covered": len(items),
                                  "rows_missing_of_356": len(rows) - len(items),
                                  "seller_count": len({o["seller_id"] for o in items}),
                                  "merchandise_subtotal": money(sum((decimal_price(o["item_price"]) for o in items), Decimal(0))),
                                  "shipping_00850": None, "shipping_00840": None,
                                  "landed_total_00850": None, "landed_total_00840": None})
    like_groups = defaultdict(list)
    for offer in eligible:
        if offer.get("comparison_key"):
            like_groups[(offer["comparison_key"], offer["condition_group"], offer["currency"])].append(offer)
    like_for_like = []
    for (key, group, currency), options in sorted(like_groups.items()):
        if len({o["seller_id"] for o in options}) < 2:
            continue
        options = sorted(options, key=lambda o: (decimal_price(o["price"]), o["id"]))
        for o in options:
            like_for_like.append({"comparison_key": key, "condition_group": group, "currency": currency,
                                  "family": o["family"], "model": o["model"], "offer_id": o["id"], "seller": o["seller"],
                                  "configuration": o["configuration"], "item_price": money(decimal_price(o["price"])),
                                  "difference_from_lowest_item_price": money(decimal_price(o["price"]) - decimal_price(options[0]["price"])),
                                  "shipping_00850": None, "shipping_00840": None,
                                  "scope": "same reviewed condition/configuration key, merchandise only; PCB subrevision/fulfilment not guaranteed"})
    counts = {
        "catalogue_entries": len(rows), "families": len({r["family"] for r in rows}),
        "source_records": len(ledger["sources"]), "offer_or_lead_records": len(offers),
        "research_checks": len(ledger["checks"]), "seller_identities": len(ledger["sellers"]),
        "eligible_merchandise_offer_records": len(eligible),
        "new_rows_with_merchandise_candidates": sum(c["new_eligible_offer_count"] > 0 for c in comparison),
        "used_refurbished_rows_with_merchandise_candidates": sum(c["used_refurbished_eligible_offer_count"] > 0 for c in comparison),
        "used_only_rows_with_merchandise_candidates": len({identity(o) for o in eligible if o["condition"] == "used"}),
        "open_box_rows_with_merchandise_candidates": len({identity(o) for o in eligible if o["condition"] == "open-box"}),
        "refurbished_rows_with_merchandise_candidates": len({identity(o) for o in eligible if o["condition"] == "refurbished"}),
        "rows_with_independent_new_query": sum(c["new_independent_queries"] > 0 for c in comparison),
        "rows_with_independent_used_refurbished_query": sum(c["used_refurbished_independent_queries"] > 0 for c in comparison),
        "rows_with_primary_new_product_check": sum(c["new_primary_product_checks"] > 0 for c in comparison),
        "rows_with_primary_used_refurbished_product_check": sum(c["used_refurbished_primary_product_checks"] > 0 for c in comparison),
        "rows_with_design_source_disposition": len(design["records"]),
        "native_eagle_pairs_delivered": sum(c["eagle_file_delivered"] for c in design_table),
        "remaining_native_eagle_entries": sum(not c["eagle_file_delivered"] for c in design_table),
        "address_validated_shipping_quotes": 0, "complete_landed_totals": 0,
        "fully_procurement_verified_boms": 0, "erc_runs": 0, "drc_runs": 0,
        "destination_condition_coverage_rows": len(coverage), "open_backlog_rows": len(backlog)}
    return {"counts": counts, "comparison": comparison, "offers": offers, "coverage": coverage,
            "designs": design_table, "backlog": backlog, "seller_baskets": baskets,
            "seller_basket_items": seller_items, "allocation": allocation,
            "allocation_totals": allocation_totals, "like_for_like": like_for_like}
