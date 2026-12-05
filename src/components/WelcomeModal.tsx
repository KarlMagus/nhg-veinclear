import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Activity, ArrowRight, Lock, ShieldCheck, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isPortfolioMode } from "@/lib/portfolioMode";

interface WelcomeModalProps {
  open: boolean;
  onStartTour: () => void;
  onSkip: () => void;
  srcParam: string;
}

export function WelcomeModal({ open, onStartTour, onSkip, srcParam }: WelcomeModalProps) {
  const portfolioMode = isPortfolioMode();
  const greeting = portfolioMode
    ? "Reference Architecture · 5-Country Clinic Clearance"
    : srcParam === "tl"
    ? "Welcome, Thomas"
    : srcParam === "mh"
    ? "Welcome, Martin"
    : "Welcome, Nordic Health Group Team";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(isOpen) => !isOpen && onSkip()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 sm:p-8 text-card-foreground shadow-2xl max-h-[92vh] overflow-y-auto">
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close welcome briefing"
            className="absolute right-4 top-4 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <Badge variant="success">{greeting} | Interactive Demo</Badge>
                <DialogPrimitive.Title className="mt-1 text-xl sm:text-2xl font-bold tracking-tight">
                  {portfolioMode
                    ? "Multi-Country Clinical Intake & Insurance Clearance"
                    : "Why I Built This Before Applying to NHG"}
                </DialogPrimitive.Title>
              </div>
            </div>

            <DialogPrimitive.Description className="text-sm leading-relaxed text-muted-foreground">
              {portfolioMode ? (
                <>
                  Built by <strong className="text-foreground">Ishraq Ahmad</strong>. Between an ultrasound scan and
                  surgery booking across 60+ European clinics, Denmark, the Netherlands, the UK, Sweden, and Norway
                  each enforce distinct insurer rules. In 60 seconds, inspect how automated PII masking, multilingual
                  clinical extraction, and auditable country billing rules clear bookings without back-office lag.
                </>
              ) : (
                <>
                  Hi, I&apos;m <strong className="text-foreground">Ishraq Ahmad</strong>, applying for{" "}
                  <strong className="text-foreground">AI-native Systems Builder</strong>. NHG already standardized vein procedures across 60+ clinics, but between the ultrasound scan and surgery booking, Denmark, the Netherlands, the UK, Sweden, and Norway all enforce different insurer rules. Instead of sending a slide deck or recorded video, this 60-second interactive walkthrough shows how I would redesign and build that workflow.
                </>
              )}
            </DialogPrimitive.Description>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-1.5">
                <Trash2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <div className="text-xs font-bold">1. Delete Steps First</div>
                <p className="text-xs text-muted-foreground">
                  Cuts 3 manual coordinator-to-finance handoffs before touching AI.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-1.5">
                <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                <div className="text-xs font-bold">2. GDPR &amp; Plain Math</div>
                <p className="text-xs text-muted-foreground">
                  Strips CPR, BSN, and NHS IDs locally. Plain code handles all billing.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-1.5">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <div className="text-xs font-bold">3. Safe Staff Control</div>
                <p className="text-xs text-muted-foreground">
                  Blood thinners, missing codes, or AI outages pause safely for clinic staff.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
              <Button size="lg" onClick={onStartTour} className="sm:flex-1">
                Start 60-Second Guided Tour
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button variant="ghost" onClick={onSkip}>
                Skip &amp; Explore Freely
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
