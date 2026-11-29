# NHG VeinClear | 5-Country Pre-Op Funding & Clinical Clearance Engine

**[Open the 60-Second Interactive Walkthrough (No Login Required)](https://karlmagus.github.io/nhg-veinclear/)**

Built by **Ishraq Ahmad** as an operational proof-of-work for the **AI-native Systems Builder** role at **Nordic Health Group (NHG)**.

## Why This Exists

Nordic Health Group has already standardized minimally invasive vein procedures (EVLA, ultrasound-guided foam sclerotherapy, phlebectomy) across 60+ clinics in Denmark, the Netherlands, the United Kingdom, Sweden, and Norway. The recurring operational friction sits between the **initial Duplex ultrasound scan** and **insurer-cleared surgery booking**, where every country enforces different reimbursement rules:

- **Netherlands (Vaatzorgkliniek):** Uncontracted DBC care requires a ZorgDomein GP referral (*verwijsbrief*), pharmacy medication overview (*AMO*), and Duplex ultrasound proving reflux >= 0.5s and vein diameter >= 3.0mm.
- **Denmark (Dansk Venecenter):** Private *Sundhedsforsikring* covers symptomatic varicose veins (CEAP >= C2) with a valid *skadesnummer* while excluding cosmetic spider veins (*karsprængninger* C1); public referrals qualify via *Udvidet Frit Sygehusvalg* only when public wait > 30 days.
- **United Kingdom (UK Vein Care):** Private medical insurers (Bupa, Vitality, WPA) require pre-authorisation codes and policy-specific GP referrals mapped to CCSD codes (L8510/L8520).
- **Sweden (Åderbråcksklinikerna):** *Prisgaranti* requires auditing external clinic journals and Duplex measurements; region referrals require verified remiss records.
- **Norway (Åreknuteklinikkene):** Private *Helseforsikring* guarantee letters split covered venous disease from cosmetic self-pay.

## Process Deletion Before AI

1. **Deleted:** Coordinator-to-Finance email/Slack approvals on mixed medical + cosmetic cases.
2. **Deleted:** Manual re-keying of Duplex ultrasound measurements into country insurer checklists.
3. **Deleted:** Human review of clean self-pay and threshold-verified insurance cases.
4. **Protected:** Local GDPR boundary strips `CPR`, `BSN`, `Personnummer`, `Fødselsnummer`, `NHS` numbers, names, phones, and emails before any unstructured note touches `gemini-3.5-flash-lite` (`response_schema` JSON + verbatim quote check).
5. **Safe Failure:** Any blood thinner (e.g., Apixaban, Warfarin), missing referral/pre-auth code, low confidence (< 0.85), or LLM API outage routes directly to a role-gated Coordinator and Clinician review queue.

## Run Locally

### Interactive Web Walkthrough (Vite + React + TypeScript + Tailwind + shadcn/ui)
```powershell
npm install
npm run dev
```

### Python FastAPI Backend + 25-Case Multilingual Eval & Pytest Suite
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest tests/ -v
.\.venv\Scripts\python.exe evals/run_eval.py
.\.venv\Scripts\uvicorn.exe backend.app:app --port 8000
```
