"""Pure Python 5-country NHG payer and clinical-admin rule engine (zero AI)."""

import re
from typing import List, Tuple
from .contracts import BillingSplit, ClearanceRequest, ClinicalExtractionSchema, RuleCheck


_SYMPTOMATIC_CEAP = {"C2", "C3", "C4", "C4A", "C4B", "C5", "C6"}


def _has_symptomatic_ceap(ceap_classes: List[str]) -> bool:
    upper = {c.upper().strip() for c in ceap_classes}
    return bool(upper & _SYMPTOMATIC_CEAP)


def _has_cosmetic_c1(extracted: ClinicalExtractionSchema) -> bool:
    upper = {c.upper().strip() for c in extracted.ceap_classes_detected}
    return "C1" in upper or bool(extracted.cosmetic_only_segments)


def evaluate_country_rules(
    req: ClearanceRequest,
    extracted: ClinicalExtractionSchema,
    llm_ok: bool,
    quotes_verified: bool,
    llm_error_reason: str = "",
) -> Tuple[str, bool, List[str], List[RuleCheck], BillingSplit]:
    """Evaluate funding eligibility, billing split, and HITL escalation rules."""
    checks: List[RuleCheck] = []
    reasons: List[str] = []

    # Global reliability and clinical safety guardrails override all pathways
    if not llm_ok:
        checks.append(RuleCheck(rule="EXTRACTION_ENGINE_HEALTH", passed=False, detail=llm_error_reason or "LLM extractor unavailable"))
        reasons.append("LLM_UNAVAILABLE_FALLBACK")
    else:
        checks.append(RuleCheck(rule="EXTRACTION_ENGINE_HEALTH", passed=True, detail="Structured schema extraction completed"))

    if not quotes_verified:
        checks.append(RuleCheck(rule="VERBATIM_QUOTE_GROUNDING", passed=False, detail="Extracted quote missing from redacted source note"))
        reasons.append("QUOTE_VERIFICATION_FAILED")
    else:
        checks.append(RuleCheck(rule="VERBATIM_QUOTE_GROUNDING", passed=True, detail="All evidence quotes verified verbatim in source text"))

    if extracted.extraction_confidence < 0.85:
        checks.append(
            RuleCheck(
                rule="EXTRACTION_CONFIDENCE_MIN_0_85",
                passed=False,
                detail=f"Confidence {extracted.extraction_confidence:.2f} < 0.85 threshold",
            )
        )
        reasons.append("LOW_EXTRACTION_CONFIDENCE")
    else:
        checks.append(
            RuleCheck(
                rule="EXTRACTION_CONFIDENCE_MIN_0_85",
                passed=True,
                detail=f"Confidence {extracted.extraction_confidence:.2f} >= 0.85",
            )
        )

    if extracted.anticoagulant_detected:
        checks.append(
            RuleCheck(
                rule="ANTICOAGULANT_PERI_OP_CHECK",
                passed=False,
                detail=f"Active anticoagulant ({extracted.anticoagulant_medication_note or 'detected'}); vascular surgeon protocol sign-off required",
            )
        )
        reasons.append("ANTICOAGULANT_SURGEON_REVIEW")
    else:
        checks.append(RuleCheck(rule="ANTICOAGULANT_PERI_OP_CHECK", passed=True, detail="No active anticoagulant flagged in intake"))

    symptomatic = _has_symptomatic_ceap(extracted.ceap_classes_detected) or bool(extracted.symptomatic_medical_indicators)
    cosmetic_addon = _has_cosmetic_c1(extracted)

    if req.country == "NL":
        billing = BillingSplit(
            currency="EUR",
            insurer_billable_code="DBC-099699029",
            waive_uncontracted_copay=True,
            statutory_eigen_risico_notice=True,
        )
        ref_ok = req.gp_referral_attached
        amo_ok = req.amo_medication_list_attached
        reflux_ok = (extracted.max_reflux_seconds or 0.0) >= 0.5
        diam_ok = (extracted.max_vein_diameter_mm or 0.0) >= 3.0

        checks.append(RuleCheck(rule="NL_ZORGDOMEIN_REFERRAL", passed=ref_ok, detail="GP verwijsbrief attached" if ref_ok else "Missing GP verwijsbrief (ZorgDomein)"))
        checks.append(RuleCheck(rule="NL_AMO_MEDICATION_LIST", passed=amo_ok, detail="Pharmacy AMO medication overview attached" if amo_ok else "Missing pharmacy AMO list"))
        checks.append(RuleCheck(rule="NL_DUPLEX_REFLUX_MIN_0_5S", passed=reflux_ok, detail=f"Reflux {extracted.max_reflux_seconds or 0.0:.1f}s (min 0.5s)"))
        checks.append(RuleCheck(rule="NL_DUPLEX_DIAMETER_MIN_3_0MM", passed=diam_ok, detail=f"Diameter {extracted.max_vein_diameter_mm or 0.0:.1f}mm (min 3.0mm)"))
        checks.append(RuleCheck(rule="NL_SYMPTOMATIC_MEDICAL_NEED", passed=symptomatic, detail="Symptomatic venous disease documented" if symptomatic else "Cosmetic-only indication"))

        if not ref_ok:
            reasons.append("MISSING_NL_VERWIJSBRIEF")
        if not amo_ok:
            reasons.append("MISSING_NL_AMO")

        # Hard guardrail overrides come first
        if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing

        if not (reflux_ok and diam_ok and symptomatic):
            reasons.append("NL_ZORGINSTITUUT_THRESHOLD_NOT_MET")
            billing.insurer_billable_code = None
            billing.waive_uncontracted_copay = False
            billing.patient_full_self_pay_quote = 1650.0
            return "INSURER_INELIGIBLE_SELF_PAY", False, reasons, checks, billing

        if not (ref_ok and amo_ok):
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing

        billing.insurer_billable_amount = 2150.0
        if cosmetic_addon:
            billing.patient_cosmetic_self_pay_addon = 350.0
            return "AUTO_CLEARED_SPLIT_BILLING", True, [], checks, billing
        return "AUTO_CLEARED_INSURER", True, [], checks, billing

    if req.country == "DK":
        billing = BillingSplit(currency="DKK", insurer_billable_code="DK-EVLA-GSV")
        if req.funding_pathway == "DK_UDVIDET_FRIT_SYGEHUSVALG":
            wait_ok = (req.public_hospital_wait_days or 0) > 30
            ref_ok = req.gp_referral_attached
            checks.append(RuleCheck(rule="DK_GP_REFERRAL", passed=ref_ok, detail="Public referral attached" if ref_ok else "Missing GP referral"))
            checks.append(RuleCheck(rule="DK_WAIT_OVER_30_DAYS", passed=wait_ok, detail=f"Public wait {req.public_hospital_wait_days or 0} days (must exceed 30)"))
            if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
                return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
            if not wait_ok:
                reasons.append("DK_PUBLIC_WAIT_UNDER_30_DAYS")
                billing.insurer_billable_code = None
                billing.patient_full_self_pay_quote = 14500.0
                return "INSURER_INELIGIBLE_SELF_PAY", False, reasons, checks, billing
            if not ref_ok:
                reasons.append("MISSING_DK_GP_REFERRAL")
                return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
            billing.insurer_billable_amount = 14500.0
            return "AUTO_CLEARED_INSURER", True, [], checks, billing

        claim_ok = bool(req.policy_or_claim_ref and len(req.policy_or_claim_ref.strip()) >= 4)
        checks.append(RuleCheck(rule="DK_SKADESNUMMER_PRESENT", passed=claim_ok, detail="Sundhedsforsikring claim ref verified" if claim_ok else "Missing skadesnummer"))
        checks.append(RuleCheck(rule="DK_SYMPTOMATIC_CEAP_C2_PLUS", passed=symptomatic, detail="Symptomatic varicose veins (CEAP >= C2)" if symptomatic else "Cosmetic spider veins only (C1)"))
        if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
        if not symptomatic:
            reasons.append("DK_COSMETIC_C1_NOT_COVERED")
            billing.insurer_billable_code = None
            billing.patient_full_self_pay_quote = 2900.0
            return "INSURER_INELIGIBLE_SELF_PAY", False, reasons, checks, billing
        if not claim_ok:
            reasons.append("MISSING_DK_SKADESNUMMER")
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
        billing.insurer_billable_amount = 14500.0
        if cosmetic_addon:
            billing.patient_cosmetic_self_pay_addon = 2900.0
            return "AUTO_CLEARED_SPLIT_BILLING", True, [], checks, billing
        return "AUTO_CLEARED_INSURER", True, [], checks, billing

    if req.country == "UK":
        billing = BillingSplit(currency="GBP", insurer_billable_code="CCSD-L8510")
        if req.funding_pathway == "UK_SELF_PAY":
            if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
                return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
            billing.insurer_billable_code = None
            billing.patient_full_self_pay_quote = 2250.0
            return "AUTO_CLEARED_INSURER", True, [], checks, billing

        preauth_ok = bool(req.policy_or_claim_ref and re.match(r"^[A-Za-z]{2,6}-?\d{4,10}$", req.policy_or_claim_ref.strip()))
        insurer_lower = (req.insurer_name or "").lower()
        gp_needed = any(k in insurer_lower for k in ("bupa", "vitality", "wpa"))
        gp_ok = (not gp_needed) or req.gp_referral_attached
        checks.append(RuleCheck(rule="UK_PMI_PREAUTH_CODE", passed=preauth_ok, detail="Pre-authorisation code valid" if preauth_ok else "Missing or invalid PMI pre-authorisation code"))
        checks.append(RuleCheck(rule="UK_INSURER_GP_REFERRAL_RULE", passed=gp_ok, detail="GP referral requirement satisfied" if gp_ok else f"{req.insurer_name or 'PMI'} requires GP referral"))
        checks.append(RuleCheck(rule="UK_MEDICAL_INDICATION", passed=symptomatic, detail="Clinical venous insufficiency confirmed" if symptomatic else "Cosmetic microsclerotherapy only"))

        if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
        if not symptomatic:
            reasons.append("UK_COSMETIC_EXCLUDED_FROM_PMI")
            billing.insurer_billable_code = None
            billing.patient_full_self_pay_quote = 495.0
            return "INSURER_INELIGIBLE_SELF_PAY", False, reasons, checks, billing
        if not (preauth_ok and gp_ok):
            if not preauth_ok:
                reasons.append("MISSING_UK_PREAUTH_CODE")
            if not gp_ok:
                reasons.append("MISSING_UK_GP_REFERRAL")
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
        billing.insurer_billable_amount = 2250.0
        if cosmetic_addon:
            billing.patient_cosmetic_self_pay_addon = 495.0
            return "AUTO_CLEARED_SPLIT_BILLING", True, [], checks, billing
        return "AUTO_CLEARED_INSURER", True, [], checks, billing

    if req.country == "SE":
        billing = BillingSplit(currency="SEK", insurer_billable_code="SE-EVLA-01")
        if req.funding_pathway == "SE_PRISGARANTI":
            journal_ok = req.external_journal_attached
            duplex_ok = (extracted.max_vein_diameter_mm or 0.0) > 0 and (extracted.max_reflux_seconds or 0.0) > 0
            checks.append(RuleCheck(rule="SE_EXTERNAL_JOURNAL_ATTACHED", passed=journal_ok, detail="External clinic journal attached" if journal_ok else "Missing external clinic journal for Prisgaranti"))
            checks.append(RuleCheck(rule="SE_DUPLEX_COMPARISON_EXTRACTED", passed=duplex_ok, detail="Duplex measurements verified" if duplex_ok else "Missing Duplex measurements for price match"))
            if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
                return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
            if not (journal_ok and duplex_ok):
                reasons.append("SE_PRISGARANTI_DOC_INCOMPLETE")
                return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
            billing.insurer_billable_amount = 18500.0
            return "AUTO_CLEARED_INSURER", True, [], checks, billing

        ref_ok = req.gp_referral_attached or bool(req.policy_or_claim_ref)
        checks.append(RuleCheck(rule="SE_REGION_OR_INSURER_REF", passed=ref_ok, detail="Region/insurance reference present" if ref_ok else "Missing referral or policy ref"))
        if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
        if not ref_ok:
            reasons.append("MISSING_SE_REFERRAL")
            return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
        billing.insurer_billable_amount = 18500.0
        return "AUTO_CLEARED_INSURER", True, [], checks, billing

    # NO (Areknuteklinikkene)
    billing = BillingSplit(currency="NOK", insurer_billable_code="NO-EVLA-01")
    claim_ok = bool(req.policy_or_claim_ref and len(req.policy_or_claim_ref.strip()) >= 4)
    checks.append(RuleCheck(rule="NO_HELSEFORSIKRING_GUARANTEE", passed=claim_ok, detail="Helseforsikring guarantee ref verified" if claim_ok else "Missing Norwegian insurance guarantee ref"))
    checks.append(RuleCheck(rule="NO_SYMPTOMATIC_INDICATION", passed=symptomatic, detail="Medical venous indication verified" if symptomatic else "Cosmetic indication only"))
    if any(r in reasons for r in ("LLM_UNAVAILABLE_FALLBACK", "QUOTE_VERIFICATION_FAILED", "LOW_EXTRACTION_CONFIDENCE", "ANTICOAGULANT_SURGEON_REVIEW")):
        return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
    if not symptomatic:
        reasons.append("NO_COSMETIC_ONLY")
        billing.insurer_billable_code = None
        billing.patient_full_self_pay_quote = 19900.0
        return "INSURER_INELIGIBLE_SELF_PAY", False, reasons, checks, billing
    if not claim_ok:
        reasons.append("MISSING_NO_GUARANTEE_REF")
        return "HITL_CLINICAL_OPS_REVIEW", False, reasons, checks, billing
    billing.insurer_billable_amount = 19900.0
    if cosmetic_addon:
        billing.patient_cosmetic_self_pay_addon = 3800.0
        return "AUTO_CLEARED_SPLIT_BILLING", True, [], checks, billing
    return "AUTO_CLEARED_INSURER", True, [], checks, billing
