"""FastAPI service exposing VeinClear endpoints, RBAC, idempotency, and static UI."""

import os
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from .contracts import ClearanceRequest, ClearanceResponse, ExceptionResolveRequest, PrivacyTelemetry, TelemetryEventRequest
from .country_rules import evaluate_country_rules
from .db import fetch_by_idempotency_key, init_db, list_exceptions, log_telemetry, metrics_summary, resolve_exception, save_evaluation
from .llm_extractor import extract_clinical_fields
from .pii_redactor import redact_pii


ALLOWED_RESOLVER_ROLES = {"coordinator", "vascular_clinician", "finance_ops"}
DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
FRONTEND_HTML = DIST_DIR / "index.html"


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="NHG VeinClear Pre-Op Clearance Engine", version="1.0.0", lifespan=lifespan)

if (DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(DIST_DIR / "assets")), name="assets")


@app.get("/", response_class=HTMLResponse)
def serve_workbench():
    if FRONTEND_HTML.exists():
        return FileResponse(str(FRONTEND_HTML))
    return HTMLResponse("<h1>VeinClear API running</h1>")


@app.post("/api/v1/clearances/evaluate", response_model=ClearanceResponse)
def evaluate_clearance(
    payload: ClearanceRequest,
    x_actor_role: str = Header(default="coordinator"),
):
    init_db()
    cached = fetch_by_idempotency_key(payload.idempotency_key)
    if cached:
        cached["cached_idempotent_hit"] = True
        return ClearanceResponse(**cached)

    redacted_text, vault_items, categories = redact_pii(payload.raw_clinical_and_referral_text)
    use_live = os.getenv("VEINCLEAR_USE_LIVE_LLM", "false").lower() == "true"
    extracted, llm_ok, quotes_ok, model_used, err_reason = extract_clinical_fields(
        redacted_text=redacted_text,
        country_hint=payload.country,
        simulate_fault=payload.simulate_fault,
        use_live_llm=use_live,
    )

    status, eligible, reason_codes, checks, billing = evaluate_country_rules(
        req=payload,
        extracted=extracted,
        llm_ok=llm_ok,
        quotes_verified=quotes_ok,
        llm_error_reason=err_reason,
    )

    case_id = f"vc_{uuid.uuid4().hex[:8]}"
    resp = ClearanceResponse(
        case_id=case_id,
        cached_idempotent_hit=False,
        clearance_status=status,
        funding_eligible=eligible,
        reason_codes=reason_codes,
        rule_checks=checks,
        billing_split=billing,
        privacy_telemetry=PrivacyTelemetry(
            pii_tokens_redacted_locally=len(vault_items),
            redacted_categories=categories,
            unredacted_pii_sent_to_llm=0,
            model_used=model_used,
            verbatim_quotes_verified=quotes_ok,
        ),
        redacted_text_preview=redacted_text,
        extracted_clinical=extracted.model_dump(),
        steps_deleted_count=3,
        estimated_admin_minutes_saved=18,
    )
    save_evaluation(
        case_id=case_id,
        idempotency_key=payload.idempotency_key,
        country=payload.country,
        clinic_brand=payload.clinic_brand,
        funding_pathway=payload.funding_pathway,
        redacted_text=redacted_text,
        clearance_status=status,
        response_dict=resp.model_dump(),
        model_used=model_used,
        vault_items=vault_items,
        reason_codes=reason_codes,
        actor_role=x_actor_role,
    )
    return resp


@app.get("/api/v1/exceptions")
def get_exceptions():
    init_db()
    return {"exceptions": list_exceptions()}


@app.post("/api/v1/exceptions/{exception_id}/resolve")
def post_resolve_exception(
    exception_id: str,
    payload: ExceptionResolveRequest,
    x_actor_role: str = Header(default="readonly_viewer"),
):
    if x_actor_role not in ALLOWED_RESOLVER_ROLES:
        raise HTTPException(status_code=403, detail=f"Role '{x_actor_role}' cannot resolve clinical/finance exceptions")
    init_db()
    resolved = resolve_exception(exception_id, x_actor_role, payload.resolution_decision, payload.resolution_note)
    if not resolved:
        raise HTTPException(status_code=404, detail="Exception not found")
    return resolved


@app.get("/api/v1/metrics/summary")
def get_metrics_summary():
    init_db()
    return metrics_summary()


@app.post("/api/v1/telemetry/event")
def post_telemetry_event(payload: TelemetryEventRequest):
    init_db()
    log_telemetry(payload.ref_tag, payload.event_name, payload.meta)
    return {"recorded": True}
