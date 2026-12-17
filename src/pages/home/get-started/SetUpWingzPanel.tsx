/** Get Started → Set up Wingz: one step. Wingz reads the site and data, then the person confirms what it understood. */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { AUTONOMY, BUSINESS_PROFILE, GOAL } from "@/data/aiFirst";
import { useAiFirstStore } from "@/store/aiFirst";

export default function SetUpWingzPanel() {
  const navigate = useNavigate();
  const finish = useAiFirstStore((s) => s.finishOnboarding);
  const record = useAiFirstStore((s) => s.record);
  const [allowed, setAllowed] = useState(true);
  const [stage, setStage] = useState<"ask" | "confirm">("ask");

  const done = () => {
    finish();
    record("Confirmed what Wingz understood and started Wingz", "priya");
    navigate("/home/wingz");
  };

  if (stage === "ask") {
    return (
      <div className="max-w-2xl space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-foreground">Set up Wingz</h2>
          <p className="text-sm text-muted-foreground">Wingz reads your website and the data you've already connected, then tells you what it understood. You only confirm. About a minute.</p>
        </div>
        <Card className="space-y-3 p-5 shadow-none">
          <p className="text-sm font-medium text-foreground">Wingz will read</p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>• acmefashion.com (public pages only)</li>
            <li>• GA4 and Shopify, already connected to this account</li>
            <li>• 30 days of VWO recordings and heatmaps</li>
          </ul>
          <div className="flex items-center gap-2 pt-1">
            <Checkbox id="allow-scan" checked={allowed} onCheckedChange={(v) => setAllowed(v === true)} />
            <Label htmlFor="allow-scan" className="text-sm text-foreground">
              Allow Wingz to read these. You can turn this off in the Playbook.
            </Label>
          </div>
        </Card>
        <Button disabled={!allowed} onClick={() => setStage("confirm")}>
          Let Wingz read my store
        </Button>
      </div>
    );
  }

  const own = AUTONOMY.filter((a) => a.level === "On its own");
  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-2">
        <Badge tone="berry" size="md">
          Wingz finished reading
        </Badge>
        <h2 className="text-xl font-semibold text-foreground">Here's what I understood. Does this look right?</h2>
      </div>

      <Card className="space-y-4 border-transparent bg-highlight-bg p-5 shadow-none">
        <p className="text-sm text-foreground">
          You sell {BUSINESS_PROFILE[0].value.toLowerCase()} to {BUSINESS_PROFILE[1].value.toLowerCase()}, in {BUSINESS_PROFILE[2].value}, on {BUSINESS_PROFILE[5].value}. Average order is about ₹2,400.
        </p>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Goal I suggest</p>
          <p className="text-sm text-foreground">
            Raise purchase conversion from {GOAL.from}% to {GOAL.target}% by {GOAL.by}, without average order value falling more than 3%.
          </p>
          <p className="text-xs text-muted-foreground">{GOAL.suggestedBy}</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What I'll do on my own (you can undo any of it)</p>
          <ul className="space-y-0.5 text-sm text-foreground">
            {own.map((a) => (
              <li key={a.id}>• {a.action}</li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">I'll always ask before launching or rolling out tests, and never touch prices, legal text or customer emails.</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Already found</p>
          <p className="text-sm text-foreground">2 things worth your attention, including a checkout bug on Safari 17.</p>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={done}>Looks right, start Wingz</Button>
        <Button variant="outline" onClick={() => { finish(); navigate("/home/playbook"); }}>
          Change something first
        </Button>
      </div>
    </div>
  );
}
