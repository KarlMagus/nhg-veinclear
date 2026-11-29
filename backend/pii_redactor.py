"""Local GDPR/PHI boundary redactor. Strips national IDs, contact info, and names before any LLM call."""

import hashlib
import re
from typing import Dict, List, Tuple


_PATTERNS: List[Tuple[str, re.Pattern]] = [
    ("SE_PERSONNUMMER", re.compile(r"\b(?:19|20)?\d{6}[-+]\d{4}\b")),
    ("DK_CPR", re.compile(r"\b(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])\d{2}-?\d{4}\b")),
    ("NO_FODSELSNUMMER", re.compile(r"\b(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])\d{7}\b")),
    ("NL_BSN", re.compile(r"(?:\bBSN[:\s#-]*)\d{8,9}\b|\b\d{9}\b", re.I)),
    ("UK_NHS", re.compile(r"\b\d{3}\s\d{3}\s\d{4}\b")),
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
    ("PHONE", re.compile(r"(?:\+\d{1,3}[\s-]?\d[\d\s-]{6,13}\d|\b0\d{2,3}[\s-]?\d{6,8}\b)")),
    (
        "PERSON_NAME",
        re.compile(
            r"((?:Pati[eë]nt|Patient|Pasient|Navn|Namn|Naam)[:\s]+)([A-ZÆØÅÄÖ][a-zæøåäöéü]+(?:\s+(?:van|de|der|den|af|von)?\s*[A-ZÆØÅÄÖ][a-zæøåäöéü]+){1,3})"
        ),
    ),
]


def _token_for(category: str, raw_val: str) -> str:
    digest = hashlib.sha256(f"{category}:{raw_val}".encode("utf-8")).hexdigest()[:4].upper()
    return f"[REDACTED_{category}_{digest}]"


def redact_pii(raw_text: str) -> Tuple[str, List[Dict[str, str]], List[str]]:
    """Replace PII/PHI identifiers locally with deterministic vault tokens."""
    redacted = raw_text
    vault_items: List[Dict[str, str]] = []
    categories_found: List[str] = []

    for category, pattern in _PATTERNS:
        if category == "PERSON_NAME":
            def _replace_name(match: re.Match) -> str:
                prefix, name_val = match.group(1), match.group(2)
                tok = _token_for(category, name_val)
                vault_items.append({"vault_token": tok, "category": category, "raw_value": name_val})
                if category not in categories_found:
                    categories_found.append(category)
                return f"{prefix}{tok}"

            redacted = pattern.sub(_replace_name, redacted)
            continue

        def _replace_generic(match: re.Match, cat: str = category) -> str:
            raw_val = match.group(0)
            if raw_val.startswith("[REDACTED_"):
                return raw_val
            tok = _token_for(cat, raw_val)
            vault_items.append({"vault_token": tok, "category": cat, "raw_value": raw_val})
            if cat not in categories_found:
                categories_found.append(cat)
            return tok

        redacted = pattern.sub(_replace_generic, redacted)

    return redacted, vault_items, categories_found
