import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { TourCoachmark, type CoachmarkStep } from "@/components/TourCoachmark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { CLINIC_STORIES, COUNTRY_META } from "@/data/clinic-stories";
import { evaluateCase, type CountryCode, type EvaluationResult } from "@/lib/veinclear-engine";
import { isPortfolioMode, neutralizeNhg } from "@/lib/portfolioMode";

interface GuidedTourProps {
  guideActive: boolean;
  onCloseGuide: () => void;
  onSyncInspected: (result: EvaluationResult, rawText: string) => void;
  onOpenSandbox: () => void;
  onOpenMemo: () => void;
}

const LEGACY_STEPS = [
  { id: 1, title: "Clinician writes free-text ultrasound & referral note", deleted: false, tag: "Kept (Source)" },
  { id: 2, title: "Coordinator manually looks up country insurance rules in wiki", deleted: true, tag: "Deleted (Encoded in Rules)" },
  { id: 3, title: "Coordinator re-types reflux & vein diameter into payer forms", deleted: true, tag: "Deleted (Extracted Once)" },
  { id: 4, title: "Coordinator emails/Slacks Finance for mixed medical + cosmetic split", deleted: true, tag: "Deleted (Tariff Table)" },
  { id: 5, title: "Routine manual sign-off on clean threshold-verified cases", deleted: true, tag: "Deleted (Auto-Cleared)" },
  { id: 6, title: "Exceptions only: Surgeon or coordinator reviews flagged edge cases", deleted: false, tag: "Kept (Human Control)" },
  { id: 7, title: "Surgery slot locked & clean invoice ready", deleted: false, tag: "Kept (Outcome)" },
];

const COACHMARK_STEPS: CoachmarkStep[] = [
  {
    stepIndex: 0,
    badge: "Try It | Step 1",
    title: "Toggle the workflow switch above",
    instruction:
      "Click the highlighted Legacy vs. Redesigned switch to see how 4 manual coordinator and Finance handoffs disappear before we even touch AI.",
    completedHint:
      "Great! Notice how manual lookups, re-typing, and Finance pings vanish so staff focus only on real exceptions.",
  },
  {
    stepIndex: 1,
    badge: "Try It | Step 2",
    title: "Test GDPR privacy across NHG's 5 markets",
    instruction:
      "Click another NHG country (like Dansk Venecenter or UK Vein Care) or toggle the GDPR Filter to watch CPR, BSN, and NHS IDs stay locked inside the clinic vault.",
    completedHint:
      "Verified: 0 personal identifiers are ever sent to an external AI model, while clinical ultrasound metrics stay usable.",
  },
  {
    stepIndex: 2,
    badge: "Try It | Step 3",
    title: "See how plain code protects clinic margin",
    instruction:
      "Click the Netherlands (Bram) card to see how plain country rules catch a sub-threshold ultrasound (0.3s vs 0.5s legal minimum) BEFORE surgery, preventing a write-off.",
    completedHint:
      "Zero AI touches money or insurance rules: billing splits and legal thresholds stay 100% auditable in plain code.",
  },
  {
    stepIndex: 3,
    badge: "Try It | Step 4",
    title: "Try breaking the system safely",
    instruction:
      "Click 'Test AI System Offline (503)' or 'Try Approving as Read-Only Guest' to verify that failures and unauthorized clicks never corrupt clinic bookings.",
    completedHint:
      "Tour complete! Next, open the Full Sandbox to edit custom notes, read the 1-Page Ops Memo, or click Under the Hood in the top bar.",
  },
];

export function GuidedTour({
  guideActive,
  onCloseGuide,
  onSyncInspected,
  onOpenSandbox,
  onOpenMemo,
}: GuidedTourProps) {
  const portfolioMode = isPortfolioMode();
  const [step, setStep] = useState(0);
  const [showRedesigned, setShowRedesigned] = useState(true);
  const [interactedSteps, setInteractedSteps] = useState<Record<number, boolean>>({});

  // Scene 2 state
  const [privacyCountry, setPrivacyCountry] = useState<CountryCode>("NL");
  const [privacyProtected, setPrivacyProtected] = useState(true);

  // Scene 3 state
  const [billingScenario, setBillingScenario] = useState<"dk-split" | "nl-writeoff">("dk-split");

  // Scene 4 state
  const [stressTest, setStressTest] = useState<"apixaban" | "bupa" | "outage">("apixaban");
  const [roleResult, setRoleResult] = useState<{ role: string; allowed: boolean; message: string } | null>(null);

  const markInteracted = (stepIdx: number) => {
    setInteractedSteps((prev) => ({ ...prev, [stepIdx]: true }));
  };

  const privacyStory = CLINIC_STORIES.find((s) => s.country === privacyCountry) || CLINIC_STORIES[0];
  const privacyEval = evaluateCase(privacyStory.input);

  const billingStory = CLINIC_STORIES.find((s) => s.id === billingScenario) || CLINIC_STORIES[3];
  const billingEval = evaluateCase(billingStory.input);

  const stressBase =
    stressTest === "apixaban"
      ? CLINIC_STORIES.find((s) => s.id === "nl-apixaban")!
      : stressTest === "bupa"
      ? CLINIC_STORIES.find((s) => s.id === "uk-missing-preauth")!
      : CLINIC_STORIES.find((s) => s.id === "nl-clean")!;
  const stressEval = evaluateCase({
    ...stressBase.input,
    faultMode: stressTest === "outage" ? "llm_503" : "none",
  });

  // Keep top-bar "Under the Hood" drawer synced with whichever scene the visitor is viewing
  useEffect(() => {
    if (step === 1) onSyncInspected(privacyEval, privacyStory.input.rawText);
    else if (step === 2) onSyncInspected(billingEval, billingStory.input.rawText);
    else if (step === 3) onSyncInspected(stressEval, stressBase.input.rawText);
    else onSyncInspected(billingEval, billingStory.input.rawText);
  }, [step, privacyCountry, billingScenario, stressTest]);

  const stepsMeta = [
    { num: 1, label: "Delete Manual Steps" },
    { num: 2, label: "GDPR Privacy" },
    { num: 3, label: "Plain Math Billing" },
    { num: 4, label: "Human Safety Net" },
  ];

  const highlightRing = (targetStep: number) =>
    guideActive && step === targetStep && !interactedSteps[targetStep]
      ? "ring-2 ring-primary ring-offset-2 ring-offset-card animate-pulse"
      : "";

  return (
    <div className="space-y-6">
      {/* Clean Progress Stepper (single Under the Hood button lives in top bar) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {stepsMeta.map((s, idx) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(idx)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                step === idx
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : idx < step
                  ? "bg-accent text-accent-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/15 text-[11px] font-bold">
                {s.num}
              </span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          Interactive Walkthrough | Click controls to test live
        </span>
      </div>

      {/* Inline Non-Occluding Guide */}
      <TourCoachmark
        visible={guideActive}
        stepData={COACHMARK_STEPS[step]}
        interacted={Boolean(interactedSteps[step])}
        totalSteps={COACHMARK_STEPS.length}
        onPrev={() => setStep((s) => Math.max(0, s - 1))}
        onNext={() => {
          if (step < 3) setStep((s) => s + 1);
          else onOpenSandbox();
        }}
        onClose={onCloseGuide}
      />

      {/* SCENE 1: RETHINK THE PROCESS */}
      {step === 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <Badge variant="success">Step 1 of 4 | Operations &amp; Process Redesign</Badge>
                <CardTitle className="text-xl sm:text-2xl">
                  Rethink the clinic workflow before adding AI
                </CardTitle>
                <CardDescription className="max-w-2xl">
                  {neutralizeNhg(
                    "NHG already standardized minimally invasive vein surgery across 60+ clinics. The hidden bottleneck sits between the ultrasound scan and surgery booking, where 5 countries have 5 different insurance rules. Toggle the switch to see which manual handoffs disappear.",
                    portfolioMode
                  )}
                </CardDescription>
              </div>
              <div
                className={`flex items-center gap-3 rounded-lg border border-border bg-muted/60 px-4 py-2.5 transition-all ${highlightRing(0)}`}
              >
                <span className="text-xs font-semibold text-muted-foreground">Legacy 7 Steps</span>
                <Switch
                  checked={showRedesigned}
                  onCheckedChange={(val) => {
                    setShowRedesigned(val);
                    markInteracted(0);
                  }}
                  aria-label="Toggle redesigned workflow"
                />
                <span className="text-xs font-bold text-primary">Redesigned Flow</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/40 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Manual Handoffs</div>
                <div className="mt-1 text-2xl font-bold">{showRedesigned ? "0 to 1 touch" : "7 touches"}</div>
                <div className="text-xs text-muted-foreground">
                  {showRedesigned ? "Staff only see flagged exceptions" : "Coordinator chases docs & Finance"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Time to Clear Booking</div>
                <div className="mt-1 text-2xl font-bold text-primary">
                  {showRedesigned ? "2 seconds" : "22 min + days wait"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {showRedesigned ? "18+ admin minutes reclaimed per patient" : "Surgery slots sit unconfirmed"}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Where AI Is Used</div>
                <div className="mt-1 text-2xl font-bold">{showRedesigned ? "Reading notes only" : "None (all manual)"}</div>
                <div className="text-xs text-muted-foreground">
                  Plain code handles all billing, rules &amp; access
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {LEGACY_STEPS.map((item) => {
                const crossedOut = showRedesigned && item.deleted;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm transition-all ${
                      crossedOut
                        ? "border-dashed border-rose-300/60 dark:border-rose-900/80 bg-muted/40 text-muted-foreground"
                        : "border-border bg-card font-medium"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {crossedOut ? (
                        <Trash2 className="h-4 w-4 text-rose-500 shrink-0" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                      )}
                      <span className={crossedOut ? "line-through" : ""}>{item.title}</span>
                    </div>
                    <Badge variant={crossedOut ? "danger" : "success"}>{item.tag}</Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* SCENE 2: GDPR PRIVACY BOUNDARY */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <Badge variant="success">Step 2 of 4 | Patient Privacy &amp; GDPR Governance</Badge>
                <CardTitle className="text-xl sm:text-2xl">
                  Zero personal patient IDs ever leave the clinic boundary
                </CardTitle>
                <CardDescription className="max-w-2xl">
                  Pick any of NHG&apos;s 5 countries below. Before any unstructured referral note is read by an AI model, a local privacy filter strips national IDs (BSN, CPR, NHS, Personnummer, Fødselsnummer), names, phones, and emails into a local vault.
                </CardDescription>
              </div>
              <div
                className={`flex items-center gap-3 rounded-lg border border-border bg-muted/60 px-4 py-2.5 transition-all ${highlightRing(1)}`}
              >
                <span className="text-xs font-semibold text-muted-foreground">Raw Clinic Note</span>
                <Switch
                  checked={privacyProtected}
                  onCheckedChange={(val) => {
                    setPrivacyProtected(val);
                    markInteracted(1);
                  }}
                  aria-label="Toggle local GDPR privacy filter"
                />
                <span className="text-xs font-bold text-primary">GDPR Filter On</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(COUNTRY_META) as CountryCode[]).map((code) => (
                <Button
                  key={code}
                  variant={privacyCountry === code ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setPrivacyCountry(code);
                    markInteracted(1);
                  }}
                >
                  {COUNTRY_META[code].brand} ({code} {COUNTRY_META[code].idName})
                </Button>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {privacyProtected ? "What the AI Model Receives (Safe)" : "Original Intake Note (Contains Private IDs)"}
                  </span>
                  <Badge variant={privacyProtected ? "success" : "danger"}>
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {privacyProtected ? "0 Personal IDs Exposed" : `${privacyEval.vaultTokens.length} Private IDs Visible`}
                  </Badge>
                </div>
                <p className="rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {privacyProtected ? privacyEval.redactedText : privacyStory.input.rawText}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Identifiers Locked Locally in Clinic Vault
                </div>
                <div className="space-y-2">
                  {privacyEval.vaultTokens.map((t) => (
                    <div
                      key={t.token}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-foreground">{t.category.replace("_", " ")}</span>
                      <span className="font-mono text-muted-foreground">{t.rawValue}</span>
                      <Badge variant="success">{t.token}</Badge>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Clinical facts (ultrasound reflux, vein diameter, CEAP symptoms) remain readable so the workflow runs accurately without exposing who the patient is.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SCENE 3: PLAIN MATH SPLITS THE BILL */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <Badge variant="success" className="w-fit">Step 3 of 4 | Knowing When NOT to Use AI</Badge>
            <CardTitle className="text-xl sm:text-2xl">
              Plain country rules handle money and prevent insurer write-offs
            </CardTitle>
            <CardDescription className="max-w-2xl">
              AI never decides billing math or insurance eligibility. Switch between two real NHG cross-border scenarios below to see how plain code protects clinic margin.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setBillingScenario("dk-split");
                  markInteracted(2);
                }}
                className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                  billingScenario === "dk-split"
                    ? "border-2 border-primary bg-accent/60 shadow-sm"
                    : "border-border bg-card hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-primary">Denmark | Dansk Venecenter</span>
                  <Badge variant="success">Auto-Split Bill</Badge>
                </div>
                <div className="mt-1 font-bold">Anders (Aarhus): Medical Surgery + Cosmetic Spider Veins</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Danica Insurance covers varicose veins (CEAP C2+) but rejects cosmetic spider veins (C1).
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBillingScenario("nl-writeoff");
                  markInteracted(2);
                }}
                className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                  billingScenario === "nl-writeoff"
                    ? "border-2 border-primary bg-accent/60 shadow-sm"
                    : `border-border bg-card hover:bg-muted/40 ${highlightRing(2)}`
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-primary">Netherlands | Vaatzorgkliniek</span>
                  <Badge variant="danger">Write-Off Blocked</Badge>
                </div>
                <div className="mt-1 font-bold">Bram (Almere): Below Dutch Legal Ultrasound Threshold</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ultrasound shows 0.3s reflux and 2.4mm diameter (below the mandatory 0.5s / 3.0mm Dutch rule).
                </p>
              </button>
            </div>

            <div className="rounded-xl border border-border bg-muted/30 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-base font-bold">{billingEval.plainStatusTitle}</div>
                  <div className="text-sm text-muted-foreground">{billingEval.plainStatusSummary}</div>
                </div>
                <Badge variant={billingEval.fundingEligible ? "success" : "danger"}>
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                  {billingEval.fundingEligible ? "Ready for Booking" : "Self-Pay Quote Triggered"}
                </Badge>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-card p-3.5">
                  <div className="text-xs font-semibold text-muted-foreground">Billed to Insurer</div>
                  <div className="mt-1 text-xl font-bold text-primary">
                    {billingEval.billing.currency} {billingEval.billing.insurerAmount.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Code: {billingEval.billing.tariffCode || "Not insurer-eligible"}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-card p-3.5">
                  <div className="text-xs font-semibold text-muted-foreground">Patient Cosmetic Add-On</div>
                  <div className="mt-1 text-xl font-bold">
                    {billingEval.billing.currency} {billingEval.billing.patientCosmeticAddon.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">Separated automatically, zero Finance email</div>
                </div>
                <div className="rounded-lg border border-border bg-card p-3.5">
                  <div className="text-xs font-semibold text-muted-foreground">Full Self-Pay Quote</div>
                  <div className="mt-1 text-xl font-bold">
                    {billingEval.billing.currency} {billingEval.billing.patientFullSelfPay.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">Shown upfront before surgery if ineligible</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SCENE 4: TRY BREAKING IT (HUMAN SAFETY NET) */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <Badge variant="warning" className="w-fit">Step 4 of 4 | Human Oversight &amp; Safe Failures</Badge>
            <CardTitle className="text-xl sm:text-2xl">
              Try breaking it: see how clinic staff stay in control
            </CardTitle>
            <CardDescription className="max-w-2xl">
              Click any real-world failure mode below. Whenever clinical safety, missing paperwork, or an AI outage occurs, the system halts automatic booking and hands a clear card to the right staff member.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={stressTest === "apixaban" ? "default" : "outline"}
                onClick={() => {
                  setStressTest("apixaban");
                  setRoleResult(null);
                  markInteracted(3);
                }}
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                1. Test Blood Thinner (Apixaban)
              </Button>
              <Button
                variant={stressTest === "bupa" ? "default" : "outline"}
                onClick={() => {
                  setStressTest("bupa");
                  setRoleResult(null);
                  markInteracted(3);
                }}
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                2. Test Missing UK Insurance Code
              </Button>
              <Button
                variant={stressTest === "outage" ? "default" : "outline"}
                className={highlightRing(3)}
                onClick={() => {
                  setStressTest("outage");
                  setRoleResult(null);
                  markInteracted(3);
                }}
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                3. Test AI System Offline (503)
              </Button>
            </div>

            <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-base font-bold text-amber-950 dark:text-amber-200">
                    {stressEval.plainStatusTitle}
                  </div>
                  <div className="text-sm text-amber-900/80 dark:text-amber-300/90">
                    {stressEval.ruleChecks.find((c) => !c.passed)?.detail}
                  </div>
                </div>
                <Badge variant="warning">Auto-Booking Halted</Badge>
              </div>

              <div className="border-t border-amber-200 dark:border-amber-800/60 pt-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Test Role-Based Access Control (Who Can Clear This Flag?)
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      setRoleResult({
                        role: "Vascular Clinician / Coordinator",
                        allowed: true,
                        message: "Approved and recorded in permanent clinic audit trail.",
                      });
                      markInteracted(3);
                    }}
                  >
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    Approve as Clinic Coordinator
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRoleResult({
                        role: "Read-Only Viewer",
                        allowed: false,
                        message: "Access Blocked (HTTP 403): Unauthorized staff cannot override clinical or billing gates.",
                      });
                      markInteracted(3);
                    }}
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    Try Approving as Read-Only Guest
                  </Button>
                </div>

                {roleResult && (
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium ${
                      roleResult.allowed
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                        : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                    }`}
                  >
                    <strong>{roleResult.role}:</strong> {roleResult.message}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Button onClick={onOpenSandbox}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Explore All 5 Countries in Sandbox
              </Button>
              <Button variant="outline" onClick={onOpenMemo}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Read 1-Page Executive Memo
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Bottom Step Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Previous Step
        </Button>
        <span className="text-xs font-semibold text-muted-foreground">
          Scene {step + 1} of 4
        </span>
        {step < 3 ? (
          <Button onClick={() => setStep((s) => Math.min(3, s + 1))}>
            Next Step
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button onClick={onOpenSandbox}>
            Open Full Sandbox
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}
