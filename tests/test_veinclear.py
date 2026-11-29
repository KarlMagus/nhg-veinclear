"""Pytest verification suite for VeinClear: GDPR boundary, 5-country rules, chaos, idempotency, RBAC."""

import json
import os
import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_veinclear.db"
    monkeypatch.setenv("VEINCLEAR_DB_PATH", str(db_file))
    from backend.app import app
    from backend.db import init_db
    init_db(db_file)
    return TestClient(app)


def test_25_country_cases_and_zero_pii_leakage(client):
    cases_file = ROOT / "evals" / "synthetic_5country_cases.json"
    cases = json.loads(cases_file.read_text(encoding="utf-8"))
    assert len(cases) == 25

    for case in cases:
        resp = client.post("/api/v1/clearances/evaluate", json=case["request"], headers={"X-Actor-Role": "coordinator"})
        assert resp.status_code == 200, f"{case['case_ref']} failed HTTP"
        data = resp.json()
        assert data["clearance_status"] == case["expected_status"], f"{case['case_ref']}: got {data['clearance_status']}"
        assert data["privacy_telemetry"]["unredacted_pii_sent_to_llm"] == 0
        for raw_pii in case["forbidden_raw_substrings"]:
            assert raw_pii.lower() not in data["redacted_text_preview"].lower(), f"PII leak in {case['case_ref']}: {raw_pii}"


def test_chaos_faults_never_auto_clear(client):
    base_payload = {
        "country": "NL",
        "clinic_brand": "Vaatzorgkliniek",
        "clinic_location": "Utrecht",
        "funding_pathway": "NL_ZORGVERZEKERING_UNCONTRACTED",
        "insurer_name": "CZ",
        "policy_or_claim_ref": "CZ-101010",
        "gp_referral_attached": True,
        "amo_medication_list_attached": True,
        "raw_clinical_and_referral_text": "Patiënt Jan Smit, BSN 123456782. CEAP C3 oedeem, Duplex VSM reflux 1.5s, diameter 4.8mm.",
    }
    for idx, fault in enumerate(("llm_503", "low_confidence", "hallucinated_quote")):
        payload = {**base_payload, "idempotency_key": f"chaos-{idx}-{fault}", "simulate_fault": fault}
        resp = client.post("/api/v1/clearances/evaluate", json=payload)
        assert resp.status_code == 200
        data = resp.json()
        assert data["clearance_status"] == "HITL_CLINICAL_OPS_REVIEW"
        assert data["funding_eligible"] is False


def test_idempotency_and_rbac_exception_resolution(client):
    payload = {
        "idempotency_key": "idem-nl-apixaban-01",
        "country": "NL",
        "clinic_brand": "Vaatzorgkliniek",
        "clinic_location": "Den Bosch",
        "funding_pathway": "NL_ZORGVERZEKERING_UNCONTRACTED",
        "insurer_name": "VGZ",
        "policy_or_claim_ref": "VGZ-9900",
        "gp_referral_attached": True,
        "amo_medication_list_attached": True,
        "raw_clinical_and_referral_text": "Patiënt Lisa Vermeer, BSN 987654321. CEAP C3, reflux 1.3s, diameter 4.2mm. AMO: apixaban 5mg.",
    }
    first = client.post("/api/v1/clearances/evaluate", json=payload).json()
    second = client.post("/api/v1/clearances/evaluate", json=payload).json()
    assert first["case_id"] == second["case_id"]
    assert first["cached_idempotent_hit"] is False
    assert second["cached_idempotent_hit"] is True

    exc_list = client.get("/api/v1/exceptions").json()["exceptions"]
    assert len(exc_list) == 1
    exc_id = exc_list[0]["exception_id"]

    # Unauthorized role blocked with 403
    forbidden = client.post(
        f"/api/v1/exceptions/{exc_id}/resolve",
        json={"resolution_decision": "APPROVE_BOOKING", "resolution_note": "Testing unauthorized"},
        headers={"X-Actor-Role": "readonly_viewer"},
    )
    assert forbidden.status_code == 403

    # Authorized vascular_clinician resolves cleanly
    ok = client.post(
        f"/api/v1/exceptions/{exc_id}/resolve",
        json={"resolution_decision": "APPROVE_BOOKING", "resolution_note": "Surgeon approved peri-op bridging"},
        headers={"X-Actor-Role": "vascular_clinician"},
    )
    assert ok.status_code == 200
    assert ok.json()["resolution_status"] == "RESOLVED"
