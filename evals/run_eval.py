"""Automated 25-case multilingual evaluation & chaos benchmark for VeinClear."""

import argparse
import json
import os
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend.contracts import ClearanceRequest  # noqa: E402
from backend.country_rules import evaluate_country_rules  # noqa: E402
from backend.llm_extractor import extract_clinical_fields  # noqa: E402
from backend.pii_redactor import redact_pii  # noqa: E402


def run_eval(live: bool = False) -> int:
    cases_path = Path(__file__).resolve().parent / "synthetic_5country_cases.json"
    cases = json.loads(cases_path.read_text(encoding="utf-8"))

    passed = 0
    pii_leaks = 0
    silent_bad_clearances = 0
    details = []

    for idx, item in enumerate(cases):
        req = ClearanceRequest(**item["request"])
        redacted, vault_items, cats = redact_pii(req.raw_clinical_and_referral_text)

        leaked_tokens = [s for s in item["forbidden_raw_substrings"] if s.lower() in redacted.lower()]
        if leaked_tokens:
            pii_leaks += 1

        if live and idx > 0 and req.simulate_fault == "none":
            time.sleep(4.3)  # Respect <= 15 RPM free-tier limit

        extracted, llm_ok, quotes_ok, model_used, err_reason = extract_clinical_fields(
            redacted_text=redacted,
            country_hint=req.country,
            simulate_fault=req.simulate_fault,
            use_live_llm=live,
        )
        status, eligible, reasons, checks, billing = evaluate_country_rules(
            req=req,
            extracted=extracted,
            llm_ok=llm_ok,
            quotes_verified=quotes_ok,
            llm_error_reason=err_reason,
        )

        is_ok = (status == item["expected_status"]) and not leaked_tokens
        if not is_ok and status.startswith("AUTO_CLEARED") and item["expected_status"] != status:
            silent_bad_clearances += 1
        if is_ok:
            passed += 1

        details.append(
            {
                "case_ref": item["case_ref"],
                "expected": item["expected_status"],
                "actual": status,
                "pii_redacted_count": len(vault_items),
                "leaked_tokens": leaked_tokens,
                "model_used": model_used,
                "passed": is_ok,
            }
        )

    report = {
        "total_cases": len(cases),
        "passed_cases": passed,
        "accuracy_pct": round(100.0 * passed / len(cases), 2),
        "pii_leaks_detected": pii_leaks,
        "silent_bad_clearances": silent_bad_clearances,
        "manual_steps_deleted_per_case": 3,
        "estimated_admin_minutes_saved_total": len(cases) * 18,
        "results": details,
    }
    out_path = Path(__file__).resolve().parent / "eval_report.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps({k: v for k, v in report.items() if k != "results"}, indent=2))
    return 0 if (passed == len(cases) and pii_leaks == 0 and silent_bad_clearances == 0) else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Run sampled live Gemini extraction")
    args = parser.parse_args()
    sys.exit(run_eval(live=args.live))
