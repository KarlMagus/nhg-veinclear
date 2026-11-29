"""Upfront cross-file JSON data contracts for VeinClear."""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field


CountryCode = Literal["DK", "NL", "UK", "SE", "NO"]
ClearanceStatus = Literal[
    "AUTO_CLEARED_INSURER",
    "AUTO_CLEARED_SPLIT_BILLING",
    "INSURER_INELIGIBLE_SELF_PAY",
    "HITL_CLINICAL_OPS_REVIEW",
]
FaultMode = Literal["none", "llm_503", "low_confidence", "hallucinated_quote"]


class ClearanceRequest(BaseModel):
    """Inbound clinical and payer intake payload."""

    idempotency_key: str = Field(..., min_length=3, max_length=128)
    country: CountryCode
    clinic_brand: str
    clinic_location: str
    funding_pathway: str
    insurer_name: Optional[str] = None
    policy_or_claim_ref: Optional[str] = None
    gp_referral_attached: bool = False
    amo_medication_list_attached: bool = False
    public_hospital_wait_days: Optional[int] = None
    external_journal_attached: bool = False
    simulate_fault: FaultMode = "none"
    raw_clinical_and_referral_text: str = Field(..., min_length=10)


class ClinicalExtractionSchema(BaseModel):
    """Strict response_schema enforced on Gemini structured extraction."""

    detected_language: str
    ceap_classes_detected: List[str] = Field(default_factory=list)
    max_reflux_seconds: Optional[float] = None
    max_vein_diameter_mm: Optional[float] = None
    target_anatomy: List[str] = Field(default_factory=list)
    symptomatic_medical_indicators: List[str] = Field(default_factory=list)
    cosmetic_only_segments: List[str] = Field(default_factory=list)
    anticoagulant_detected: bool = False
    anticoagulant_medication_note: Optional[str] = None
    extraction_confidence: float = Field(..., ge=0.0, le=1.0)
    verbatim_evidence_quotes: List[str] = Field(default_factory=list)


class RuleCheck(BaseModel):
    """Single rule evaluation trace item."""

    rule: str
    passed: bool
    detail: str


class BillingSplit(BaseModel):
    """Insurer vs patient self-pay split calculated without AI."""

    currency: str
    insurer_billable_code: Optional[str] = None
    insurer_billable_amount: float = 0.0
    patient_cosmetic_self_pay_addon: float = 0.0
    patient_full_self_pay_quote: float = 0.0
    waive_uncontracted_copay: bool = False
    statutory_eigen_risico_notice: bool = False


class PrivacyTelemetry(BaseModel):
    """GDPR redaction and model execution telemetry."""

    pii_tokens_redacted_locally: int
    redacted_categories: List[str] = Field(default_factory=list)
    unredacted_pii_sent_to_llm: int = 0
    model_used: str
    verbatim_quotes_verified: bool


class ClearanceResponse(BaseModel):
    """Unified evaluation output returned by API and stored in SQLite."""

    case_id: str
    cached_idempotent_hit: bool = False
    clearance_status: ClearanceStatus
    funding_eligible: bool
    reason_codes: List[str] = Field(default_factory=list)
    rule_checks: List[RuleCheck] = Field(default_factory=list)
    billing_split: BillingSplit
    privacy_telemetry: PrivacyTelemetry
    redacted_text_preview: str
    extracted_clinical: dict
    steps_deleted_count: int = 3
    estimated_admin_minutes_saved: int = 18


class ExceptionResolveRequest(BaseModel):
    """Role-gated resolution payload for Coordinator HITL queue."""

    resolution_decision: Literal["APPROVE_BOOKING", "CONVERT_TO_SELF_PAY", "REQUEST_PATIENT_DOC"]
    resolution_note: str = Field(..., min_length=3, max_length=500)


class TelemetryEventRequest(BaseModel):
    """Lightweight external engagement ping."""

    ref_tag: str = Field(default="direct", max_length=64)
    event_name: str = Field(..., min_length=2, max_length=64)
    meta: dict = Field(default_factory=dict)
