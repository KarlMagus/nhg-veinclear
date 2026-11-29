import { ArrowLeft, ArrowRight, CheckCircle2, Compass, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CoachmarkStep {
  stepIndex: number;
  badge: string;
  title: string;
  instruction: string;
  completedHint: string;
}

interface TourCoachmarkProps {
  visible: boolean;
  stepData: CoachmarkStep;
  interacted: boolean;
  totalSteps: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function TourCoachmark({
  visible,
  stepData,
  interacted,
  totalSteps,
  onPrev,
  onNext,
  onClose,
}: TourCoachmarkProps) {
  if (!visible) return null;

  const isLast = stepData.stepIndex === totalSteps - 1;

  return (
    <aside
      aria-label="Interactive tour guide"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[400px] z-40 rounded-2xl border-2 border-primary bg-card p-4 sm:p-5 text-card-foreground shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <Badge variant={interacted ? "success" : "default"}>{stepData.badge}</Badge>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Hide tour guide"
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <h3 className="mt-2.5 text-sm sm:text-base font-bold">{stepData.title}</h3>
      <p className="mt-1 text-xs sm:text-sm leading-relaxed text-muted-foreground">
        {stepData.instruction}
      </p>

      {interacted && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-300/60 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/60 px-3 py-2 text-xs font-medium text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{stepData.completedHint}</span>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
        <Button
          variant="ghost"
          size="sm"
          disabled={stepData.stepIndex === 0}
          onClick={onPrev}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </Button>

        <span className="text-[11px] font-semibold text-muted-foreground">
          Guide {stepData.stepIndex + 1} / {totalSteps}
        </span>

        <Button size="sm" onClick={onNext}>
          {isLast ? "Open Full Sandbox" : "Next Step"}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </aside>
  );
}
