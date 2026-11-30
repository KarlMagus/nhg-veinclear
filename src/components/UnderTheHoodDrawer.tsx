import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { EvaluationResult } from "@/lib/veinclear-engine";

interface UnderTheHoodDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  result: EvaluationResult | null;
  rawText: string;
}

export function UnderTheHoodDrawer({ open, onOpenChange, result, rawText }: UnderTheHoodDrawerProps) {
  if (!result) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="w-fit">System &amp; API Trace</Badge>
            <Badge variant="secondary" className="w-fit">
              {result.provenance || "preset_cached"} | {result.modelUsed || "deterministic-parity"} ({result.latencyMs ?? 0}ms)
            </Badge>
          </div>
          <SheetTitle>Under the Hood: GDPR Vault, Schema &amp; Rules</SheetTitle>
          <SheetDescription>
            Live payload trace for the active clinical scenario: local GDPR redaction, response_schema extraction, and pure-Python billing rules.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 text-xs">
          <div className="space-y-1.5">
            <div className="font-bold uppercase tracking-wider text-muted-foreground">
              1. Outbound Redacted Payload (Sent to gemini-3.5-flash-lite)
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-emerald-300 whitespace-pre-wrap">
              {result.redactedText}
            </pre>
            <div className="text-muted-foreground">
              Original raw note length: {rawText.length} chars | Stripped tokens vaulted locally: {result.vaultTokens.length}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold uppercase tracking-wider text-muted-foreground">
              2. Strict response_schema JSON Output
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-sky-300">
              {JSON.stringify(result.extractedJson, null, 2)}
            </pre>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold uppercase tracking-wider text-muted-foreground">
              3. Pure Python Rule Trace (Zero AI in Billing/Eligibility)
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-slate-200">
              {JSON.stringify(
                {
                  clearance_status: result.status,
                  reason_codes: result.reasonCodes,
                  billing_split: result.billing,
                  rules: result.ruleChecks.map((r) => ({ rule: r.rule, passed: r.passed })),
                },
                null,
                2
              )}
            </pre>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3 text-muted-foreground">
            <strong>Repository Source Files:</strong>{" "}
            <code>backend/pii_redactor.py</code>, <code>backend/country_rules.py</code>,{" "}
            <code>backend/llm_extractor.py</code>, <code>tests/test_veinclear.py</code>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
