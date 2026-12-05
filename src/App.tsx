import { useEffect, useState } from "react";
import { Activity, Code2, Compass, FileText, HelpCircle, Sliders } from "lucide-react";
import { ClinicSandbox } from "@/components/ClinicSandbox";
import { ExecutiveMemo } from "@/components/ExecutiveMemo";
import { GuidedTour } from "@/components/GuidedTour";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UnderTheHoodDrawer } from "@/components/UnderTheHoodDrawer";
import { WelcomeModal } from "@/components/WelcomeModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CLINIC_STORIES } from "@/data/clinic-stories";
import { evaluateCase, type EvaluationResult } from "@/lib/veinclear-engine";
import { isPortfolioMode } from "@/lib/portfolioMode";

export function App() {
  const portfolioMode = isPortfolioMode();
  const [activeTab, setActiveTab] = useState("tour");
  const [welcomeOpen, setWelcomeOpen] = useState(true);
  const [guideActive, setGuideActive] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inspected, setInspected] = useState<{ result: EvaluationResult; rawText: string }>(() => ({
    result: evaluateCase(CLINIC_STORIES[0].input),
    rawText: CLINIC_STORIES[0].input.rawText,
  }));

  useEffect(() => {
    if (portfolioMode) {
      document.title = "Multi-Country Clinical Intake & Insurance Clearance";
    }
  }, [portfolioMode]);

  const srcParam = new URLSearchParams(window.location.search).get("src") || "direct";

  const handleInspect = (result: EvaluationResult, rawText: string) => {
    setInspected({ result, rawText });
    setDrawerOpen(true);
  };

  const handleSyncInspected = (result: EvaluationResult, rawText: string) => {
    setInspected({ result, rawText });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Clean Nordic Clinical Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight">
                  {portfolioMode ? "Multi-Country Clinical Intake & Insurance Clearance" : "NHG VeinClear"}
                </h1>
                <Badge variant="success" className="hidden sm:inline-flex">No Login | 60s Walkthrough</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {portfolioMode
                  ? "5-Country Clinic Clearance Engine (NL / DK / UK / SE / NO) | Built by Ishraq Ahmad"
                  : "5-Country Clinic Clearance Engine | Built for Nordic Health Group by Ishraq Ahmad"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setActiveTab("tour");
                setWelcomeOpen(true);
              }}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Start Guide</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDrawerOpen(true)}>
              <Code2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Under the Hood</span>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="tour">
                <Compass className="h-4 w-4" aria-hidden="true" />
                60-Sec Guided Tour
              </TabsTrigger>
              <TabsTrigger value="sandbox">
                <Sliders className="h-4 w-4" aria-hidden="true" />
                5-Country Sandbox
              </TabsTrigger>
              <TabsTrigger value="memo">
                <FileText className="h-4 w-4" aria-hidden="true" />
                1-Page Ops Memo
              </TabsTrigger>
            </TabsList>

            <span className="text-xs text-muted-foreground">
              Covers Dansk Venecenter, Vaatzorgkliniek, UK Vein Care, Åderbråcksklinikerna &amp; Åreknuteklinikkene
            </span>
          </div>

          <TabsContent value="tour">
            <GuidedTour
              guideActive={guideActive}
              onCloseGuide={() => setGuideActive(false)}
              onSyncInspected={handleSyncInspected}
              onOpenSandbox={() => {
                setGuideActive(false);
                setActiveTab("sandbox");
              }}
              onOpenMemo={() => {
                setGuideActive(false);
                setActiveTab("memo");
              }}
            />
          </TabsContent>

          <TabsContent value="sandbox">
            <ClinicSandbox onInspectResult={handleInspect} />
          </TabsContent>

          <TabsContent value="memo">
            <ExecutiveMemo />
          </TabsContent>
        </Tabs>
      </main>

      <footer className="border-t border-border bg-card/60 py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:px-6">
          <span>
            Built by Ishraq Ahmad | Python + FastAPI + SQLite + gemini-3.5-flash-lite + React/shadcn/ui
          </span>
          <span>Session ref: {srcParam}</span>
        </div>
      </footer>

      <WelcomeModal
        open={welcomeOpen}
        srcParam={srcParam}
        onStartTour={() => {
          setWelcomeOpen(false);
          setActiveTab("tour");
          setGuideActive(true);
        }}
        onSkip={() => {
          setWelcomeOpen(false);
          setGuideActive(false);
        }}
      />

      <UnderTheHoodDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        result={inspected.result}
        rawText={inspected.rawText}
      />
    </div>
  );
}
export default App;
