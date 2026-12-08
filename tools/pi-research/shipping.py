"""Conditional carrier references, never inferred per-SKU shipping quotations.

No weight/fit/rate estimator is implemented. Unknown shipment measurements,
origin, customs treatment and charges remain None, not category averages/zero.
"""
import json
from pathlib import Path

from core import (decimal_price, identity, iso_date, source_chronology_errors,
                  source_date_fields, web_url)

INPUT = "docs/catalogues/pi-carrier-evidence.json"


def declared_source(source, evidence):
    """Legacy sources inherit only their old reference label, not a new review."""
    return dict(source, review_date=source.get("review_date", evidence["reference_date"]))


def carrier_source_date_fields(source, evidence):
    result = source_date_fields(declared_source(source, evidence))
    if "review_date" not in source and "review_date_basis" not in source:
        # Preserve the earlier ledger's exact label/basis; never mass-redate it.
        result["date_basis"] = evidence["date_basis"]
    return result


def validate_shipping(evidence, rows, reference_date):
    if (evidence.get("schema") != 1 or evidence.get("reference_date") != reference_date
            or evidence.get("validated_quotes_added") != 0):
        raise ValueError("carrier references must retain scope/reference date and zero validated quotes")
    sources = evidence.get("sources", [])
    ids = [s.get("id") for s in sources]
    if not ids or len(ids) != len(set(ids)) or None in ids:
        raise ValueError("carrier source identities missing/duplicated")
    source_ids = set(ids)
    for source in sources:
        chunks, total = source.get("chunks_reviewed"), source.get("total_chunks_returned")
        if (not web_url(source.get("url"))
                or (source.get("effective_date_stated") is not None and not iso_date(source["effective_date_stated"]))
                or not isinstance(total, int) or isinstance(total, bool) or total < 1
                or not isinstance(chunks, list) or not chunks or len(chunks) != len(set(chunks))
                or any(not isinstance(c, int) or isinstance(c, bool) or c < 0 or c >= total for c in chunks)):
            raise ValueError("invalid carrier source scope, date, receipt or URL")
        chronology_errors = source_chronology_errors(declared_source(source, evidence), reference_date)
        if chronology_errors:
            raise ValueError("invalid carrier " + "; ".join(chronology_errors) + ": " + source["id"])
    rates = evidence.get("rate_references", [])
    rate_ids = [r.get("id") for r in rates]
    if not rates or len(rate_ids) != len(set(rate_ids)) or None in rate_ids:
        raise ValueError("carrier rate-reference identities missing/duplicated")
    for rate in rates:
        if any(rate.get(field) not in source_ids for field in ("source_id", "requirements_source_id")):
            raise ValueError("carrier reference has an orphan source")
        if any(rate.get(flag) is not False for flag in ("is_destination_quote", "accepted_for_landed_total")):
            raise ValueError("published carrier reference promoted to a quote/landed total")
        for field in ("published_postage_usd", "maximum_weight_lb"):
            if rate.get(field) is not None and decimal_price(rate[field]) is None:
                raise ValueError("carrier rate/ceiling must be a positive finite number or unknown")
    keys = {identity(row) for row in rows}
    leads = evidence.get("logistics_leads", [])
    lead_keys = [identity(lead) for lead in leads]
    if len(lead_keys) != len(set(lead_keys)):
        raise ValueError("duplicate logistics lead; configuration disambiguation required")
    for lead in leads:
        if identity(lead) not in keys or lead.get("source_id") not in source_ids:
            raise ValueError("orphan logistics lead")
        if any(lead.get(flag) is not False for flag in ("is_measured_outer_shipping_package", "applies_to_all_sellers_or_revisions")):
            raise ValueError("unverified logistics lead promoted to measured/all-seller package")
        for field in ("gross_weight_g_lead", "device_weight_g_lead"):
            if lead.get(field) is not None and decimal_price(lead[field]) is None:
                raise ValueError("invalid logistics weight lead")


def load_shipping(root, rows, reference_date):
    evidence = json.loads((Path(root) / INPUT).read_text(encoding="utf-8"))
    validate_shipping(evidence, rows, reference_date)
    return evidence


def shipping_tables(evidence, rows, destinations):
    validate_shipping(evidence, rows, evidence["reference_date"])
    if {(d["city"], d["zip"]) for d in destinations} != {("Kingshill", "00850"), ("Frederiksted", "00840")}:
        raise ValueError("shipping gap table requires both distinct destination identities")
    sources = {s["id"]: s for s in evidence["sources"]}
    source_rows = [dict(source, **carrier_source_date_fields(source, evidence)) for source in evidence["sources"]]
    rates = [dict(rate, evidence_url=sources[rate["source_id"]]["url"],
                  requirements_url=sources[rate["requirements_source_id"]]["url"],
                  effective_date_stated=sources[rate["source_id"]]["effective_date_stated"],
                  **carrier_source_date_fields(sources[rate["source_id"]], evidence),
                  **{"requirements_" + key: value for key, value in
                     carrier_source_date_fields(sources[rate["requirements_source_id"]], evidence).items()})
             for rate in evidence["rate_references"]]
    leads = {identity(lead): lead for lead in evidence.get("logistics_leads", [])}
    gaps = []
    for i, row in enumerate(rows, 1):
        lead = leads.get(identity(row), {})
        for destination in destinations:
            gaps.append(dict(
                row_id=f"PI{i:04d}", family=row["family"], model=row["model"], quantity=1,
                city=destination["city"], state="VI", zip=destination["zip"],
                exact_seller_configuration_condition="not selected; inspect individual Offers",
                product_logistics_lead_source_id=lead.get("source_id"),
                seller_sku_lead=lead.get("seller_sku"), gross_weight_g_lead=lead.get("gross_weight_g_lead"),
                dimensions_mm_lead=lead.get("dimensions_mm_lead"), country_of_origin_lead=lead.get("country_of_origin_lead"),
                device_weight_g_lead=lead.get("device_weight_g_lead"),
                device_dimensions_mm_lead=lead.get("device_dimensions_mm_lead"),
                lead_is_measured_outer_package=False, flat_rate_fit_confirmed=False,
                measured_packed_weight_kg=None, measured_outer_length_inches=None,
                measured_outer_width_inches=None, measured_outer_height_inches=None,
                verified_shipping_origin_postcode=None, verified_country_of_origin=None,
                verified_package_count=None, actual_seller_consolidation_confirmed=False,
                usps_service_accepted=False, ups_service_accepted=False, fedex_service_accepted=False,
                address_validated_quote=False, shipping=None, tax=None, duty=None, brokerage=None,
                insurance=None, forwarding=None, landed_total=None,
                required_next_actions="Confirm exact board/revision/condition and inclusions; seller/warehouse origin; padded outer package measurements and weight; contents/battery/mailability; actual seller consolidation and packages; full delivery address through an approved private channel; service/account/surcharge terms; origin/classification/duty credits/business-purpose excise and exemptions; obtain dated address-echoed quotes for BOTH distinct destinations.",
                notes=lead.get("notes", "No measured shipping package, verified origin or destination quote; not proof of carrier unavailability.")))
    return {"carrier_sources": source_rows, "carrier_rates": rates, "shipping_gaps": gaps}
