// @summary Flow 11 — Behavior Analytics › Website overlay (money map, element story) and
// flow 16 — Behavior Analytics › AI agent visitors (agents, readiness, fix, before and after).

import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AGENTS, OVERLAY_SPOTS, READINESS, type OverlaySpot } from "@/data/aiFirst";
import { useAiFirstStore } from "@/store/aiFirst";
import { cn } from "@/lib/utils";
import { AskWingz } from "@/components/ai-first/AskWingz";
import { ItemLink } from "@/components/ai-first/parts";
import { AiPage, EvidenceFooter, PlainCard, SectionTitle, WingzBadge, WingzCard } from "@/components/ai-first/parts";

const TONE: Record<OverlaySpot["tone"], string> = {
  risk: "border-[var(--danger-fg)] bg-danger-bg/60",
  upside: "border-[var(--status-analysis-fg)] bg-highlight-bg/70",
  ok: "border-border bg-background/40",
};

export function WebsiteOverlayPage() {
  const [spot, setSpot] = useState<OverlaySpot | null>(null);
  const [agents, setAgents] = useState(false);
  return (
    <AiPage
      title="Website overlay"
      subtitle="acme.com › Product page · mobile · last 30 days. Each element shows the money it makes or loses. Click one for its story."
      actions={
        <div className="flex gap-2">
          <Button size="sm" variant={agents ? "outline" : "default"} onClick={() => setAgents(false)}>
            People
          </Button>
          <Button size="sm" variant={agents ? "default" : "outline"} onClick={() => setAgents(true)}>
            AI agents
          </Button>
        </div>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[420px_1fr]">
        <Card className="relative mx-auto h-[760px] w-[390px] overflow-hidden rounded-[28px] border-8 border-foreground/80 bg-background shadow-none">
          <div className="space-y-3 p-4">
            <div className="h-6 w-24 rounded bg-muted" />
            <div className="h-[440px] w-[44%] rounded-md bg-muted" />
            <div className="absolute left-[56%] top-[16%] w-[38%] space-y-2">
              <div className="h-4 w-full rounded bg-muted" />
              <div className="h-4 w-2/3 rounded bg-muted" />
              <div className="h-6 w-1/2 rounded bg-muted" />
            </div>
          </div>
          {OVERLAY_SPOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSpot(s)}
              className={cn("absolute rounded-md border-2 text-left transition-colors hover:bg-highlight-bg", TONE[s.tone])}
              style={{ top: s.top, left: s.left, width: s.width, height: s.height }}
            >
              <span className="absolute -top-3 left-1 rounded bg-foreground px-1.5 py-0.5 text-[10px] font-medium text-background">
                {s.label} · {agents && s.id === "o1" ? "8 of 10 agents stop" : s.money}
              </span>
            </button>
          ))}
        </Card>
        <div className="space-y-4">
          <WingzCard>
            <WingzBadge>Money map</WingzBadge>
            <p className="text-sm text-foreground">The size picker loses the most: about ₹1.2L a week on mobile. The free-shipping offer is the biggest upside: most visitors never scroll to it.</p>
            <EvidenceFooter evidence={{ kind: "Estimated", sources: ["Heatmaps", "Recordings", "Analytics"], confidence: "medium", asOf: "9 Dec, 9:00 AM" }} />
          </WingzCard>
          <PlainCard>
            <SectionTitle>Elements on this page</SectionTitle>
            {OVERLAY_SPOTS.map((s) => (
              <button key={s.id} type="button" onClick={() => setSpot(s)} className="flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-sm hover:bg-muted">
                <span className="text-foreground">{s.label}</span>
                <Badge tone={s.tone === "risk" ? "cherry" : s.tone === "upside" ? "berry" : "neutral"} size="sm">
                  {s.money}
                </Badge>
              </button>
            ))}
          </PlainCard>
        </div>
      </div>
      <Sheet open={!!spot} onOpenChange={(o) => !o && setSpot(null)}>
        <SheetContent className="w-full space-y-4 sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{spot?.label}</SheetTitle>
            <SheetDescription>{spot?.money} · product page · mobile</SheetDescription>
          </SheetHeader>
          <ul className="space-y-2 text-sm text-foreground">
            {spot?.story.map((l) => (
              <li key={l}>• {l}</li>
            ))}
          </ul>
          {spot?.itemId && (
            <div className="space-y-2 rounded-md bg-highlight-bg p-3">
              <WingzBadge>Wingz is already on this</WingzBadge>
              <p className="text-sm text-foreground">
                A size-label test is drafted. <ItemLink id={spot.itemId}>Decide on it</ItemLink>
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/insights/session-recordings">Watch recordings</Link>
            </Button>
          </div>
          <AskWingz context={`${spot?.label ?? ""} on the product page`} suggestions={["Which page loses the most money on mobile?"]} />
        </SheetContent>
      </Sheet>
    </AiPage>
  );
}

export function AgentVisitorsPage() {
  const stage = useAiFirstStore((s) => s.agentFix);
  const setStage = useAiFirstStore((s) => s.setAgentFix);
  const log = useAiFirstStore((s) => s.record);
  const score = stage === "shipped" ? 4 : 3;
  return (
    <AiPage title="AI agent visitors" subtitle="Shopping agents that visit acme.com for people. Kept out of test results and reported here instead.">
      <div className="grid gap-4 md:grid-cols-3">
        <PlainCard>
          <p className="text-xs text-muted-foreground">Share of sessions</p>
          <p className="text-2xl font-semibold text-foreground">3%</p>
          <p className="text-xs text-muted-foreground">Up from 2% last month</p>
        </PlainCard>
        <PlainCard>
          <p className="text-xs text-muted-foreground">Agent purchases</p>
          <p className="text-2xl font-semibold text-foreground">{stage === "shipped" ? "38" : "0"}</p>
          <p className="text-xs text-muted-foreground">{stage === "shipped" ? "Since the size picker fix (8–20 Dec)" : "Last 30 days"}</p>
        </PlainCard>
        <PlainCard>
          <p className="text-xs text-muted-foreground">Readiness</p>
          <p className="text-2xl font-semibold text-foreground">{score} of 5</p>
          <p className="text-xs text-muted-foreground">Checks an agent needs to buy</p>
        </PlainCard>
      </div>
      {stage === "none" && (
        <WingzCard>
          <WingzBadge>Wingz recommends</WingzBadge>
          <p className="text-base font-medium text-foreground">Make the size picker readable by agents</p>
          <p className="text-sm text-muted-foreground">8 of 10 agent sessions stop at the size picker because sizes are images without labels. Adding text labels also helps people on mobile (the size-label test on Home). Estimated ₹80K a week.</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                setStage("sent");
                log("Sent fix task: text labels on size buttons, to Meera K. (product pages)");
              }}
            >
              Create fix task
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to="/home/items/sizes">See the size-label test</Link>
            </Button>
          </div>
        </WingzCard>
      )}
      {stage === "sent" && (
        <PlainCard>
          <Badge tone="ocean">Fix in progress</Badge>
          <p className="text-sm text-foreground">Fix task sent to Meera K. in Slack and email. Wingz re-runs the readiness check after release and compares agent sessions before and after.</p>
          <Button
            size="sm"
            variant="ghost"
            className="w-fit text-muted-foreground"
            onClick={() => {
              setStage("shipped");
              log("Agent fix shipped: 4 of 10 agent sessions now add to cart", "wingz");
            }}
          >
            Demo: the fix ships
          </Button>
        </PlainCard>
      )}
      {stage === "shipped" && (
        <WingzCard>
          <Badge tone="green">Before and after</Badge>
          <p className="text-base font-medium text-foreground">Agents that add to cart: 0 → 4 of 10 sessions</p>
          <p className="text-sm text-muted-foreground">Compared 30 days before the fix with 8–20 Dec. People on mobile also improved (the size-label test).</p>
          <EvidenceFooter evidence={{ kind: "Measured", sources: ["Agent sessions", "Analytics"], confidence: "medium", asOf: "20 Dec" }} />
        </WingzCard>
      )}
      <PlainCard>
        <SectionTitle>Agents this month</SectionTitle>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-2 font-medium">Agent</th>
              <th className="py-2 font-medium">Share</th>
              <th className="py-2 font-medium">Sessions</th>
              <th className="py-2 font-medium">Detection</th>
              <th className="py-2 font-medium">What happens</th>
            </tr>
          </thead>
          <tbody>
            {AGENTS.map((a) => (
              <tr key={a.name} className="border-t border-border">
                <td className="py-3 text-foreground">{a.name}</td>
                <td className="py-3 text-foreground">{a.share}</td>
                <td className="py-3 text-foreground">{a.sessions}</td>
                <td className="py-3">
                  <Badge tone={a.verified ? "green" : "neutral"} size="sm">
                    {a.verified ? "Verified" : "Likely"}
                  </Badge>
                </td>
                <td className="py-3 text-muted-foreground">{stage === "shipped" && a.name === "ChatGPT agent" ? "Adds to cart (4 of 10)" : a.outcome}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground">"Verified" means at least 95% precision; "Likely" is shown as a range in reports.</p>
      </PlainCard>
      <PlainCard>
        <SectionTitle>Readiness report</SectionTitle>
        <ul className="space-y-2">
          {READINESS.map((r) => {
            const pass = r.pass || (stage === "shipped" && r.check.startsWith("Size"));
            return (
              <li key={r.check} className="flex items-center gap-3 text-sm">
                <Badge tone={pass ? "green" : "cherry"} size="sm">
                  {pass ? "Pass" : "Fails"}
                </Badge>
                <span className="text-foreground">{r.check}</span>
              </li>
            );
          })}
        </ul>
      </PlainCard>
    </AiPage>
  );
}
