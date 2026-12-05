import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isPortfolioMode, neutralizeNhg } from "@/lib/portfolioMode";

export function ExecutiveMemo() {
  const portfolioMode = isPortfolioMode();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Card>
        <CardHeader>
          <Badge variant="success" className="w-fit">1-Page Operational Hypothesis Memo</Badge>
          <CardTitle className="text-xl sm:text-2xl">
            {portfolioMode
              ? "Scaling 5-Country Clinic Operations Without Linear Back-Office Headcount"
              : "Scaling NHG Beyond 60 Clinics Without Linear Back-Office Headcount"}
          </CardTitle>
          <CardDescription>
            {portfolioMode
              ? "Reference Operational Architecture for European Multi-Clinic Networks | Author: Ishraq Ahmad"
              : "Prepared for Thomas Lawaetz (Founder & CEO) and Martin Haakansson (CPOO) | Author: Ishraq Ahmad"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 text-sm leading-relaxed text-foreground/90">
          <section className="space-y-2">
            <h4 className="font-bold text-primary">1. The Operational Observation</h4>
            <p>
              {neutralizeNhg(
                "Nordic Health Group already solved clinical scalability: minimally invasive EVLA and Duplex ultrasound pathways run consistently across 60+ clinics and 55,000+ procedures. The operational drag compounds between the initial diagnostic scan and insurer-cleared surgery booking, because every expansion market introduces distinct payer and documentation rules.",
                portfolioMode
              )}
            </p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted text-muted-foreground">
                  <tr>
                    <th className="p-3 font-bold">{portfolioMode ? "Regional Clinic Market" : "NHG Clinic Brand"}</th>
                    <th className="p-3 font-bold">Pre-Op Funding Gate</th>
                    <th className="p-3 font-bold">Operational Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="p-3 font-semibold">Vaatzorgkliniek (NL)</td>
                    <td className="p-3">Uncontracted DBC waiving co-pay strictly if ZorgDomein referral + AMO med list + Duplex reflux &gt;= 0.5s &amp; diameter &gt;= 3.0mm</td>
                    <td className="p-3">Uncollectible insurer write-offs if Duplex threshold or referral is missed; peri-op blood thinner risk</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Dansk Venecenter (DK)</td>
                    <td className="p-3">Sundhedsforsikring skadesnummer + symptomatic CEAP &gt;= C2 (C1 spider veins excluded), or public wait &gt; 30 days</td>
                    <td className="p-3">Manual coordinator-to-finance ping-pong splitting mixed medical + cosmetic treatment plans</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">UK Vein Care (UK)</td>
                    <td className="p-3">Bupa / Vitality / WPA pre-auth code + policy GP referral mapped to CCSD L8510/L8520</td>
                    <td className="p-3">Theatre slots held or rescheduled while coordinators chase missing pre-auth codes</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Åderbråcksklinikerna (SE)</td>
                    <td className="p-3">Region remiss or Prisgaranti verification against external clinic journal</td>
                    <td className="p-3">Manual reading of unstructured Swedish journals to validate external price matches</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold">Åreknuteklinikkene (NO)</td>
                    <td className="p-3">Helseforsikring guarantee letter + symptomatic indication vs self-pay</td>
                    <td className="p-3">Manual re-entry of clinical scan metrics into insurer guarantee records</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <h4 className="font-bold text-primary">2. What Was Deleted Before Touching AI</h4>
            <ul className="list-disc pl-5 space-y-1">
              <li>Deleted coordinator-to-finance Slack/email approvals on mixed medical and cosmetic cases.</li>
              <li>Deleted manual re-typing of Duplex reflux, vein diameter, and CEAP codes into country payer checklists.</li>
              <li>Deleted routine human review on clean self-pay and threshold-verified insurance bookings.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="font-bold text-primary">3. Verified 25-Case Multilingual Benchmark</h4>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <div className="text-xs text-muted-foreground">Multilingual Cases</div>
                <div className="text-xl font-bold text-primary">25 / 25</div>
                <div className="text-xs text-muted-foreground">100% accuracy (5 per country)</div>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <div className="text-xs text-muted-foreground">PII Leaked to LLM</div>
                <div className="text-xl font-bold text-emerald-600">0 bytes</div>
                <div className="text-xs text-muted-foreground">100% local redaction recall</div>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <div className="text-xs text-muted-foreground">Bad Clears Under 503</div>
                <div className="text-xl font-bold text-emerald-600">0.0%</div>
                <div className="text-xs text-muted-foreground">100% safe HITL routing</div>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <div className="text-xs text-muted-foreground">Week 1-4 Target</div>
                <div className="text-xl font-bold">18 min</div>
                <div className="text-xs text-muted-foreground">Admin time saved per case</div>
              </div>
            </div>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h4 className="font-bold text-primary">4. Client Co-Build &amp; Platform Production Handover</h4>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1">
                <div className="font-bold">Clinic Team Enablement (Demonstrate -&gt; Co-Build -&gt; Own)</div>
                <p className="text-muted-foreground">
                  Regional coordinators update country payer thresholds, medication hold lists, and redaction rules in structured config paired with live team walkthroughs.
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1">
                <div className="font-bold">Platform Engineering Production Spec</div>
                <p className="text-muted-foreground">
                  Data &amp; Platform Engineers harden EHR/ZorgDomein adapters, clinic-scoped Entra ID RBAC, encrypted audit tables, and automated 25-case CI regression checks.
                </p>
              </div>
            </div>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
