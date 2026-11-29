"""SQLite persistence for idempotency, isolated PII vault, HITL exceptions, and audit events."""

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "veinclear.db"


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_connection(db_path: Optional[Path] = None) -> sqlite3.Connection:
    target = Path(os.getenv("VEINCLEAR_DB_PATH", str(db_path or DEFAULT_DB_PATH)))
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Optional[Path] = None) -> None:
    conn = get_connection(db_path)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS encounters (
                case_id TEXT PRIMARY KEY,
                idempotency_key TEXT UNIQUE NOT NULL,
                country TEXT NOT NULL,
                clinic_brand TEXT NOT NULL,
                funding_pathway TEXT NOT NULL,
                redacted_text TEXT NOT NULL,
                clearance_status TEXT NOT NULL,
                response_json TEXT NOT NULL,
                model_used TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pii_vault (
                vault_token TEXT NOT NULL,
                case_id TEXT NOT NULL,
                pii_category TEXT NOT NULL,
                raw_value TEXT NOT NULL,
                created_at TEXT NOT NULL,
                PRIMARY KEY (vault_token, case_id)
            );

            CREATE TABLE IF NOT EXISTS hitl_exceptions (
                exception_id TEXT PRIMARY KEY,
                case_id TEXT NOT NULL,
                country TEXT NOT NULL,
                clinic_brand TEXT NOT NULL,
                reason_codes_json TEXT NOT NULL,
                resolution_status TEXT NOT NULL DEFAULT 'OPEN',
                resolved_by TEXT,
                resolution_decision TEXT,
                resolution_note TEXT,
                created_at TEXT NOT NULL,
                resolved_at TEXT
            );

            CREATE TABLE IF NOT EXISTS audit_events (
                event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                case_id TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                event_type TEXT NOT NULL,
                detail_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS telemetry_pings (
                ping_id INTEGER PRIMARY KEY AUTOINCREMENT,
                ref_tag TEXT NOT NULL,
                event_name TEXT NOT NULL,
                meta_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


def fetch_by_idempotency_key(idempotency_key: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    conn = get_connection(db_path)
    try:
        row = conn.execute(
            "SELECT response_json FROM encounters WHERE idempotency_key = ?",
            (idempotency_key,),
        ).fetchone()
        if not row:
            return None
        return json.loads(row["response_json"])
    finally:
        conn.close()


def save_evaluation(
    case_id: str,
    idempotency_key: str,
    country: str,
    clinic_brand: str,
    funding_pathway: str,
    redacted_text: str,
    clearance_status: str,
    response_dict: Dict[str, Any],
    model_used: str,
    vault_items: List[Dict[str, str]],
    reason_codes: List[str],
    actor_role: str,
    db_path: Optional[Path] = None,
) -> None:
    conn = get_connection(db_path)
    now = _now_iso()
    try:
        conn.execute(
            """
            INSERT INTO encounters (
                case_id, idempotency_key, country, clinic_brand, funding_pathway,
                redacted_text, clearance_status, response_json, model_used, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                case_id,
                idempotency_key,
                country,
                clinic_brand,
                funding_pathway,
                redacted_text,
                clearance_status,
                json.dumps(response_dict),
                model_used,
                now,
            ),
        )
        for item in vault_items:
            conn.execute(
                """
                INSERT OR IGNORE INTO pii_vault (vault_token, case_id, pii_category, raw_value, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (item["vault_token"], case_id, item["category"], item["raw_value"], now),
            )
        if clearance_status == "HITL_CLINICAL_OPS_REVIEW":
            exc_id = f"exc_{case_id[3:]}"
            conn.execute(
                """
                INSERT INTO hitl_exceptions (
                    exception_id, case_id, country, clinic_brand, reason_codes_json, resolution_status, created_at
                ) VALUES (?, ?, ?, ?, ?, 'OPEN', ?)
                """,
                (exc_id, case_id, country, clinic_brand, json.dumps(reason_codes), now),
            )
        conn.execute(
            """
            INSERT INTO audit_events (case_id, actor_role, event_type, detail_json, created_at)
            VALUES (?, ?, 'CLEARANCE_EVALUATED', ?, ?)
            """,
            (
                case_id,
                actor_role,
                json.dumps({"status": clearance_status, "reasons": reason_codes, "pii_redacted": len(vault_items)}),
                now,
            ),
        )
        conn.commit()
    finally:
        conn.close()


def list_exceptions(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            "SELECT * FROM hitl_exceptions ORDER BY created_at DESC LIMIT 50"
        ).fetchall()
        return [
            {
                "exception_id": r["exception_id"],
                "case_id": r["case_id"],
                "country": r["country"],
                "clinic_brand": r["clinic_brand"],
                "reason_codes": json.loads(r["reason_codes_json"]),
                "resolution_status": r["resolution_status"],
                "resolved_by": r["resolved_by"],
                "resolution_decision": r["resolution_decision"],
                "resolution_note": r["resolution_note"],
                "created_at": r["created_at"],
                "resolved_at": r["resolved_at"],
            }
            for r in rows
        ]
    finally:
        conn.close()


def resolve_exception(
    exception_id: str,
    actor_role: str,
    decision: str,
    note: str,
    db_path: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    conn = get_connection(db_path)
    now = _now_iso()
    try:
        row = conn.execute(
            "SELECT * FROM hitl_exceptions WHERE exception_id = ?",
            (exception_id,),
        ).fetchone()
        if not row:
            return None
        conn.execute(
            """
            UPDATE hitl_exceptions
            SET resolution_status = 'RESOLVED', resolved_by = ?, resolution_decision = ?,
                resolution_note = ?, resolved_at = ?
            WHERE exception_id = ?
            """,
            (actor_role, decision, note, now, exception_id),
        )
        conn.execute(
            """
            INSERT INTO audit_events (case_id, actor_role, event_type, detail_json, created_at)
            VALUES (?, ?, 'HITL_EXCEPTION_RESOLVED', ?, ?)
            """,
            (row["case_id"], actor_role, json.dumps({"decision": decision, "note": note}), now),
        )
        conn.commit()
        return {
            "exception_id": exception_id,
            "case_id": row["case_id"],
            "resolution_status": "RESOLVED",
            "resolved_by": actor_role,
            "resolution_decision": decision,
            "resolution_note": note,
            "resolved_at": now,
        }
    finally:
        conn.close()


def metrics_summary(db_path: Optional[Path] = None) -> Dict[str, Any]:
    conn = get_connection(db_path)
    try:
        total = conn.execute("SELECT COUNT(*) FROM encounters").fetchone()[0]
        auto = conn.execute(
            "SELECT COUNT(*) FROM encounters WHERE clearance_status IN ('AUTO_CLEARED_INSURER', 'AUTO_CLEARED_SPLIT_BILLING')"
        ).fetchone()[0]
        ineligible = conn.execute(
            "SELECT COUNT(*) FROM encounters WHERE clearance_status = 'INSURER_INELIGIBLE_SELF_PAY'"
        ).fetchone()[0]
        open_exc = conn.execute(
            "SELECT COUNT(*) FROM hitl_exceptions WHERE resolution_status = 'OPEN'"
        ).fetchone()[0]
        pii_blocked = conn.execute("SELECT COUNT(*) FROM pii_vault").fetchone()[0]
        return {
            "total_cases_evaluated": total,
            "auto_cleared_cases": auto,
            "writeoffs_prevented_cases": ineligible,
            "open_hitl_exceptions": open_exc,
            "pii_tokens_redacted_locally": pii_blocked,
            "estimated_admin_minutes_saved": total * 18,
        }
    finally:
        conn.close()


def log_telemetry(ref_tag: str, event_name: str, meta: Dict[str, Any], db_path: Optional[Path] = None) -> None:
    conn = get_connection(db_path)
    try:
        conn.execute(
            "INSERT INTO telemetry_pings (ref_tag, event_name, meta_json, created_at) VALUES (?, ?, ?, ?)",
            (ref_tag, event_name, json.dumps(meta), _now_iso()),
        )
        conn.commit()
    finally:
        conn.close()
