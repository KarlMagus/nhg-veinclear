# Nordic Health Group (NHG) | Application & Executive Outreach Kit (No-Video Edition)

Target Role: **AI-native Systems Builder** (Copenhagen HQ, reporting to CEO **Thomas Lawaetz**, partnering with CPOO **Martin Haakansson**)
Standalone Interactive Walkthrough URL: `https://karlmagus.github.io/nhg-veinclear/`
Standalone GitHub Repo URL: `https://github.com/KarlMagus/nhg-veinclear`
Tailored 1-Page PDF Resume: `Portfolio/resumes/2026-11_nhg_ai-native-systems-builder.pdf` *(Compelion + Quizentia + CareLoop, verified 0 failures)*

---

## 1. Teamtailor Application: "Show Us What You Have Built"

Copy-paste directly into the Teamtailor field:

```text
1. LIVE PRODUCTION SYSTEMS USED TODAY: Quizentia (https://quizentia.com/) & Compelion (https://www.compelion.com/)

Problem Solved:
On Compelion (https://www.compelion.com/), operations and leadership teams tracked cross-department initiatives in disconnected spreadsheets with no reliable way to monitor Statistical Process Control (SPC) variance, Cost-Benefit KPIs, or escalate risks across management tiers. On Quizentia (https://quizentia.com/), educators and training teams spent hours manually converting scattered PDFs, diagrams, and handwritten answer sheets into structured assessments while managing online and offline billing entitlements.

What I Personally Built & Deployed:
I served as sole developer on both platforms from database design through production maintenance:
- Compelion: Built a 6-level organizational hierarchy with 3 RBAC tiers, Azure MSAL and Google OAuth SSO, event-driven SPC and SARIMAX forecasting signals, multi-tier risk escalation routing, Stripe billing webhooks, and 5 quota-gated Gemini planning workflows.
- Quizentia: Built a multi-parser ingestion pipeline across 5 input formats, handwritten answer-sheet evaluation, JWT refresh rotation, idempotent Stripe and Razorpay webhooks with a manual_plan_override guard protecting offline-billed accounts from automated downgrades, and an admin console with global and per-user AI kill switches.

How I Used AI (And Where I Deliberately Did Not):
Billing state transitions, webhook signature checks, quota enforcement, SPC math, and 6-tier risk escalations use zero AI. They run as atomic SQL transactions and rule-based endpoints because financial and access state cannot tolerate probabilistic guessing. I confined LLMs strictly to unstructured inputs (drafting milestone breakdowns on Compelion and parsing messy PDFs, diagrams, and handwritten sheets into schema-validated JSON on Quizentia), backed by prompt-injection boundaries, automatic API endpoint fallback, and mandatory human review before publishing.

Who Uses It Today:
Compelion is used by paying and freemium enterprise teams managing strategic portfolios at https://www.compelion.com/. Quizentia is used daily by self-serve and institutionally billed educators and learners at https://quizentia.com/.

2. BUILT SPECIFICALLY FOR NHG: 60-Second Interactive Clinic Clearance Walkthrough (No Login)
Interactive Walkthrough & 1-Page Ops Memo: https://karlmagus.github.io/nhg-veinclear/?src=tt
Source Repository (Python/FastAPI + 25-Case Eval + React UI): https://github.com/KarlMagus/nhg-veinclear

Before applying, I mapped patient booking and reimbursement rules across Dansk Venecenter (DK), Vaatzorgkliniek (NL), UK Vein Care (UK), Aderbracksklinikerna (SE), and Areknuteklinikkene (NO). Because EVLA clinical protocols standardize cleanly across NHG's 60+ clinics while insurer rules fragment per country, I built a self-guided interactive walkthrough showing how I delete 3 manual coordinator-to-finance handoffs, strip CPR/BSN/NHS identifiers locally before any AI call, run country billing rules in plain Python/SQL, and route blood-thinner or missing-code edge cases into a Coordinator review queue.
```

---

## 2. Teamtailor Short Answer: "Why Are You The Best Fit?"
*(No-Tech-Stack-Shopping-List Rule & Zero AI Slop Rule enforced)*

```text
I am applying for the AI-native Systems Builder role at Nordic Health Group. Every day, I sit directly with business owners and non-technical teams to audit how work actually happens, cut out manual steps that should not exist, and personally build, ship, and maintain dependable systems until people use them comfortably without spreadsheets.

Three habits define how I operate:
1. Process deletion before automation: Most bottlenecks are workflow and ownership bugs, not missing AI models. Before writing code, I remove redundant handoffs and keep financial math, access rules, and compliance checks out of probabilistic prompts.
2. Full-lifecycle ownership: I do not stop at a working prototype. I own schema validation, failure alerts, role boundaries for sensitive data, plain-language handover guides, and post-launch maintenance when real-world conditions shift.
3. Refusing to stay blocked: Across startups and international teams, I take ambiguous operational problems, ship a small working solution early with end users, measure time saved and fewer errors, and iterate until the system runs reliably at scale.
```

---

## 3. Direct Executive Outreach Messages (<100 Words Each, Zero Video Required)

### Message A: To Thomas Lawaetz (Founder & CEO)
**Subject:** `60-sec interactive clinic clearance walkthrough for NHG | AI-native Systems Builder`

```text
Hi Thomas,

NHG standardized minimally invasive vein care across 60+ clinics, yet every new market (DK, SE, NO, NL, UK) introduces different payer and referral gates between the initial Duplex scan and surgery booking.

Before applying for AI-native Systems Builder, I mapped those workflows across Dansk Venecenter, Vaatzorgkliniek, and UK Vein Care, deleted three manual coordinator-to-finance handoffs, and built a working clearance engine. It keeps payer rules in plain Python/SQL, strips CPR/BSN identifiers locally, and confines AI strictly to messy multilingual referrals.

60-sec interactive walkthrough (no login): https://karlmagus.github.io/nhg-veinclear/?src=tl
Code & 25-case tests: https://github.com/KarlMagus/nhg-veinclear

Best,
Ishraq Ahmad
```

### Message B: To Martin Haakansson (CPOO)
**Subject:** `Deleting scan-to-billing handoffs across NHG's 5 markets | Ishraq Ahmad`

```text
Hi Martin,

Scaling clinic operations across five reimbursement regimes creates a recurring trap: coordinators manually chasing GP referrals, Dutch AMO lists, Danish skadesnumre, and UK pre-auth codes while pinging Finance on mixed medical and cosmetic cases.

For the AI-native Systems Builder role, I built an interactive reference tool around NHG's clinic pathways. It removes manual handoffs on threshold-met cases, enforces local CPR/BSN redaction, runs country billing rules without AI guesswork, and routes anticoagulant or low-confidence edge cases into a clean coordinator queue.

60-sec interactive walkthrough (no login): https://karlmagus.github.io/nhg-veinclear/?src=mh
Code & tests: https://github.com/KarlMagus/nhg-veinclear

Best regards,
Ishraq Ahmad
```

---

## 4. Push & Publish to GitHub Pages (3 Commands)

1. Create a public repo named **`nhg-veinclear`** on `https://github.com/new` under `KarlMagus`.
2. Push from `C:\Users\karlm\OneDrive\Desktop\Cursor\Portfolio\nhg-veinclear`:
```powershell
$ErrorActionPreference = "Stop"
Set-Location "C:\Users\karlm\OneDrive\Desktop\Cursor\Portfolio\nhg-veinclear"
git remote add origin https://github.com/KarlMagus/nhg-veinclear.git
git push -u origin main
```
3. In GitHub repo **Settings -> Pages -> Source**, select **GitHub Actions**. Within ~60 seconds, HR, CPOO, and CEO can open **`https://karlmagus.github.io/nhg-veinclear/`** directly on any laptop or phone with zero login.
