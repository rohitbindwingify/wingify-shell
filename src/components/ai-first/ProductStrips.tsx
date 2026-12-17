// @summary Wingz inside existing product pages: one line on what Wingz noticed here, the decision inline when
// one is waiting (the same item as on Home), and Ask Wingz with this page as context. Product pages stay unchanged.

import { useState, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { WingzPanelButton } from "./AskWingz";
import { useItemActions, useLiveItems } from "./items";
import { ItemLink, StateBadge, WingzBadge } from "./parts";

function Strip({ title, context, items = [], suggestions, children }: { title: string; context: string; items?: string[]; suggestions?: string[]; children?: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const live = useLiveItems().filter((l) => items.includes(l.item.id) && !l.undone);
  const actions = useItemActions();
  if (hidden) return null;
  return (
    <div className="px-12 pt-8">
      <div className="space-y-3 rounded-xl border border-border p-4">
        <div className="flex flex-wrap items-center gap-3">
          <WingzBadge>Wingz</WingzBadge>
          <span className="flex-1 text-sm text-foreground">{title}</span>
          <WingzPanelButton context={context} suggestions={suggestions} />
          <Button size="sm" variant="ghost" onClick={() => setHidden(true)}>
            Hide
          </Button>
        </div>
        {live.map(({ item, step }) => (
          <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-highlight-bg px-4 py-3" data-strip-item={item.id}>
            <StateBadge state={step.state} />
            <span className="min-w-48 flex-1 text-sm text-foreground">{step.headline}</span>
            {step.state === "needs" &&
              step.options
                ?.filter((o) => o.next !== "dismiss")
                .slice(0, 2)
                .map((o) => (
                  <Button key={o.label} size="sm" variant={o.primary ? "default" : "outline"} onClick={() => actions.decide(item.id, o)}>
                    {o.label}
                  </Button>
                ))}
            <ItemLink id={item.id}>Details</ItemLink>
          </div>
        ))}
        {children}
      </div>
    </div>
  );
}

export function withWingz(Page: ComponentType, StripBody: ComponentType) {
  return function WingzWrapped() {
    return (
      <>
        <StripBody />
        <Page />
      </>
    );
  };
}

export function WebExperimentationStrip() {
  return (
    <Strip
      title="Wingz drafts tests from what it finds, and asks you once to launch. 2 are ready."
      context="Web experimentation"
      items={["sizes", "uae", "search"]}
      suggestions={["Which running test is closest to a result?", "How are we doing on the goal?"]}
    />
  );
}

export function RecordingsStrip() {
  return (
    <Strip
      title="Wingz watched 4,200 sessions this week. Each recording below opens at the second the problem happens."
      context="Session recordings"
      items={["safari"]}
      suggestions={["Show sessions where shoppers left at the size picker", "Why did revenue dip on Tuesday?"]}
    />
  );
}

export function HeatmapsStrip() {
  return (
    <Strip title="See money, not just clicks: the size picker loses about ₹1.2L a week on mobile." context="Heatmaps" items={["sizes"]}>
      <Button size="sm" variant="outline" className="w-fit" asChild>
        <Link to="/insights/website-overlay">Open website overlay</Link>
      </Button>
    </Strip>
  );
}

export function SurveysStrip() {
  return <Strip title="Wingz runs small surveys on its own (up to 2,000 visitors) and stops them if they hurt checkout." context="Surveys" items={["uae", "survey-paused"]} />;
}

export function FlagRolloutStrip() {
  return (
    <Strip
      title="new-checkout-api is at 25% and all guardrails are healthy. Wingz will move it to 50% on 10 Dec, and pause it if a guardrail breaks."
      context="Feature flag roll-out"
      suggestions={["What would make you pause this roll-out?"]}
    />
  );
}

export function SegmentsStrip() {
  return <Strip title="3 segments behave differently: AI agent visitors, Android coupon users and UAE first-time mobile visitors." context="Segments" />;
}

export function PlanStrip() {
  return <Strip title="Wingz findings arrive here as observations; the decisions behind them are on Home." context="Plan · observations" items={["sizes", "uae"]} />;
}

export function AnalyticsStrip() {
  return (
    <Strip
      title="The biggest change this week: the Safari 17 payment step."
      context="Analytics overview"
      items={["safari"]}
      suggestions={["Why did revenue dip on Tuesday?", "Which page loses the most money on mobile?"]}
    />
  );
}
