import { useState } from "react";
import { CheckCircle2, Code2, Loader2, Play, ShieldAlert, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CLINIC_STORIES, COUNTRY_META } from "@/data/clinic-stories";
import { resolveGatewayUrl } from "@/lib/gatewayConfig";
import { evaluateCase, evaluateCaseLive, type CountryCode, type EvaluationResult, type FaultMode } from "@/lib/veinclear-engine";

interface ClinicSandboxProps {
  onInspectResult: (result: EvaluationResult, rawText: string) => void;
}

function getProvenanceBadge(result: EvaluationResult): {
  label: string;
  variant: "success" | "outline" | "warning";
} {
  if (result.provenance === "live_gemini") {
    return { label: `Live ${result.modelUsed || "Gemini 3.5"} · ${result.latencyMs ?? 0}ms`, variant: "success" };
  }
  if (result.provenance === "edge_cache") {
    return { label: `Cached Verified Run · ${result.latencyMs ?? 0}ms`, variant: "success" };
  }
  if (result.provenance === "offline_fallback") {
    return {
      label: resolveGatewayUrl() ? "Quota Fallback · Deterministic Rules" : "Gateway Unset · Deterministic Rules",
      variant: "warning",
    };
  }
  return { label: "Instant Deterministic Rules · 0ms", variant: "outline" };
}

export function ClinicSandbox({ onInspectResult }: ClinicSandboxProps) {
  const [selectedId, setSelectedId] = useState(CLINIC_STORIES[0].id);
  const preset = CLINIC_STORIES.find((s) => s.id === selectedId) || CLINIC_STORIES[0];

  const [rawText, setRawText] = useState(preset.input.rawText);
  const [policyRef, setPolicyRef] = useState(preset.input.policyRef);
  const [gpRef, setGpRef] = useState(preset.input.gpReferralAttached);
  const [amo, setAmo] = useState(preset.input.amoAttached);
  const [journal, setJournal] = useState(preset.input.externalJournalAttached);
  const [faultMode, setFaultMode] = useState<FaultMode>("none");
  const [result, setResult] = useState<EvaluationResult>(() => evaluateCase(preset.input));
  const [loadingLive, setLoadingLive] = useState(false);

  const selectStory = (id: string) => {
    const next = CLINIC_STORIES.find((s) => s.id === id) || CLINIC_STORIES[0];
    setSelectedId(next.id);
    setRawText(next.input.rawText);
    setPolicyRef(next.input.policyRef);
    setGpRef(next.input.gpReferralAttached);
    setAmo(next.input.amoAttached);
    setJournal(next.input.externalJournalAttached);
    setFaultMode("none");
    setResult(evaluateCase(next.input));
  };

  const currentInput = {
    ...preset.input,
    rawText,
    policyRef,
    gpReferralAttached: gpRef,
    amoAttached: amo,
    externalJournalAttached: journal,
    faultMode,
  };

  const runEvaluation = () => {
    setResult(evaluateCase(currentInput));
  };

  const runLiveEvaluation = async () => {
    setLoadingLive(true);
    try {
      const out = await evaluateCaseLive(currentInput);
      setResult(out);
    } finally {
      setLoadingLive(false);
    }
  };

  const prov = getProvenanceBadge(result);

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <Card className="lg:col-span-6">
        <CardHeader>
          <CardTitle>5-Country Clinic Case Tester</CardTitle>
          <CardDescription>
            Choose any real-world NHG patient scenario across DK, NL, UK, SE, or NO, or edit the clinic note live.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {CLINIC_STORIES.map((story) => (
              <button
                key={story.id}
                type="button"
                onClick={() => selectStory(story.id)}
                className={`rounded-lg border p-3 text-left text-xs transition-colors cursor-pointer ${
                  selectedId === story.id
                    ? "border-primary bg-accent/60 ring-1 ring-primary"
                    : "border-border bg-muted/30 hover:bg-muted/60"
                }`}
              >
                <div className="font-bold text-primary">
                  {story.country} | {COUNTRY_META[story.country as CountryCode].brand}
                </div>
                <div className="mt-0.5 font-semibold text-foreground">{story.title}</div>
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor="sb-ref">
                Claim / Pre-Auth Reference
              </label>
              <input
                id="sb-ref"
                value={policyRef}
                onChange={(e) => setPolicyRef(e.target.value)}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                placeholder="e.g. BUPA-884120 or DAN-55109"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor="sb-fault">
                Fault / Reliability Test
              </label>
              <select
                id="sb-fault"
                value={faultMode}
                onChange={(e) => setFaultMode(e.target.value as FaultMode)}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              >
                <option value="none">Normal Operation</option>
                <option value="llm_503">Simulate AI Outage (503)</option>
                <option value="low_confidence">Simulate Unclear Note (&lt;85%)</option>
                <option value="hallucinated_quote">Simulate Unverified Quote</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-medium">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={gpRef} onChange={(e) => setGpRef(e.target.checked)} />
              GP Referral / Verwijsbrief
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={amo} onChange={(e) => setAmo(e.target.checked)} />
              NL Pharmacy Med List (AMO)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={journal} onChange={(e) => setJournal(e.target.checked)} />
              SE External Journal
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground" htmlFor="sb-note">
              Raw Clinic Intake Note (Contains Private Patient IDs)
            </label>
            <textarea
              id="sb-note"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full rounded-md border border-input bg-card p-3 font-mono text-xs leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={runLiveEvaluation} disabled={loadingLive} className="w-full sm:w-auto">
              {loadingLive ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {loadingLive ? "Running Live Gemini 3.5..." : "Evaluate with Live Gemini 3.5"}
            </Button>
            <Button variant="outline" onClick={runEvaluation} className="w-full sm:w-auto">
              <Play className="h-4 w-4" aria-hidden="true" />
              Run Local Rules Only
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-6">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{result.plainStatusTitle}</CardTitle>
              <CardDescription>{result.plainStatusSummary}</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={prov.variant}>{prov.label}</Badge>
              <Badge
                variant={
                  result.status.startsWith("AUTO_CLEARED")
                    ? "success"
                    : result.status === "HITL_CLINICAL_OPS_REVIEW"
                    ? "warning"
                    : "danger"
                }
              >
                {result.vaultTokens.length} Private IDs Redacted
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="text-xs text-muted-foreground">Insurer Billable</div>
              <div className="mt-0.5 text-lg font-bold text-primary">
                {result.billing.currency} {result.billing.insurerAmount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="text-xs text-muted-foreground">Cosmetic Add-On</div>
              <div className="mt-0.5 text-lg font-bold">
                {result.billing.currency} {result.billing.patientCosmeticAddon.toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="text-xs text-muted-foreground">Full Self-Pay</div>
              <div className="mt-0.5 text-lg font-bold">
                {result.billing.currency} {result.billing.patientFullSelfPay.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Plain-English Rule Verification
            </div>
            {result.ruleChecks.map((rc) => (
              <div
                key={rc.rule}
                className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/20 p-2.5 text-xs"
              >
                {rc.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
                )}
                <div>
                  <div className="font-semibold text-foreground">{rc.plainLabel}</div>
                  <div className="text-muted-foreground">{rc.detail}</div>
                </div>
              </div>
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={() => onInspectResult(result, rawText)}>
            <Code2 className="h-4 w-4" aria-hidden="true" />
            Inspect Raw Redaction Diff &amp; JSON Schema
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
