/** Get help → Wingz Guide entry. Shows what the guide already knows before the call starts. */

import { Eye, Phone, Sparkles } from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { contextSummary } from "@/lib/guideBrain";
import { useGuideCallStore } from "@/store/guideCall";
import { useGuideContext } from "./useGuideContext";

export default function GuideHelpCard({ onStarted }: { onStarted?: () => void }) {
  const ctx = useGuideContext();
  const status = useGuideCallStore((s) => s.status);
  const start = useGuideCallStore((s) => s.start);
  const setMinimized = useGuideCallStore((s) => s.setMinimized);
  const onCall = status !== "idle";

  return (
    <Card className="flex flex-wrap items-center gap-4 p-4 shadow-none">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
        <Sparkles className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-sm font-medium tracking-tight text-foreground">
          Talk to Wingz Guide
          <span className="ml-2 text-xs font-normal text-muted-foreground">AI · answers instantly</span>
        </p>
        <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <Eye className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="shrink-0">Already knows:</span>
          <span className="min-w-0 truncate text-foreground">{contextSummary(ctx)}</span>
        </p>
      </div>
      <Button
        type="button"
        size="sm"
        className="h-8 shrink-0 gap-1.5"
        onClick={() => {
          if (onCall) setMinimized(false);
          else start();
          onStarted?.();
        }}
      >
        <Phone className="size-3.5" strokeWidth={1.75} aria-hidden />
        {onCall ? "Back to call" : "Start call"}
      </Button>
    </Card>
  );
}
