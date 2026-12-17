// @summary One piece of Wingz work. Collapsed: headline, one-line why, and the single decision as buttons.
// Expanded in place: evidence, the plan Wingz drafted, quick questions, comments with @mentions, history.

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChevronDown, ChevronRight, Clock, Undo2 } from "@/components/icons/protoLucide";
import { cn } from "@/lib/utils";
import { personName } from "@/data/aiFirst";
import { useAiFirstStore } from "@/store/aiFirst";
import { useItemActions, type LiveItem } from "./items";
import { EvidenceFooter, ItemLink, PersonChip, StateBadge } from "./parts";
import { MiniChart } from "./MiniChart";
import { useResolvedView } from "@/store/personalization";

const EMPTY: { who: string; when: string; text: string }[] = [];

export function ItemCard({ live, defaultOpen = false, compact = false }: { live: LiveItem; defaultOpen?: boolean; compact?: boolean }) {
  const { item, step, undone } = live;
  const [open, setOpen] = useState(defaultOpen);
  const actions = useItemActions();
  const needs = step.state === "needs";
  const summary = useResolvedView().detail.value === "summary";
  const chart = step.chart ?? item.chart;

  if (undone) {
    return (
      <Card className="flex items-center gap-3 p-4 text-sm text-muted-foreground shadow-none">
        <Undo2 className="size-4" /> Undone: {step.headline}
      </Card>
    );
  }

  return (
    <Card data-item={item.id} className={cn("p-5 shadow-none", needs && "border-transparent bg-highlight-bg")}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-label={open ? "Collapse" : "Expand"}
          onClick={() => setOpen(!open)}
          className="mt-0.5 rounded text-muted-foreground hover:text-foreground"
        >
          {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <StateBadge state={step.state} />
            <span>{item.kind}</span>
            <span>·</span>
            <span>{item.area}</span>
            {item.impact && (
              <>
                <span>·</span>
                <span className="font-medium text-foreground">{item.impact}</span>
              </>
            )}
            <span className="ml-auto">{personName(item.owner)}</span>
          </div>
          <button type="button" onClick={() => setOpen(!open)} className="block text-left">
            <h3 className="text-base font-semibold text-foreground">{step.headline}</h3>
          </button>
          {chart && (!compact || open) && <MiniChart chart={chart} className="max-w-xl" />}
          {((!compact && !summary) || open) && <p className="text-sm text-muted-foreground">{step.body}</p>}

          {needs && step.options && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {step.question && <span className="mr-1 text-sm font-medium text-foreground">{step.question}</span>}
              {step.options.map((o) => (
                <Button key={o.label} size="sm" variant={o.primary ? "default" : o.next === "dismiss" ? "ghost" : "outline"} onClick={() => actions.decide(item.id, o)}>
                  {o.label}
                </Button>
              ))}
            </div>
          )}

          {(step.demo || step.undo) && (
            <div className="flex flex-wrap items-center gap-2">
              {step.undo && (
                <Button size="sm" variant="outline" onClick={() => actions.undo(item.id, step.headline)}>
                  <Undo2 /> Undo
                </Button>
              )}
              {step.demo && (
                <Button size="sm" variant="ghost" onClick={() => actions.runDemo(item.id, step)}>
                  <Clock /> Demo: {step.demo.label}
                </Button>
              )}
            </div>
          )}

          {open && <ItemDetails live={live} />}
        </div>
      </div>
    </Card>
  );
}

function ItemDetails({ live }: { live: LiveItem }) {
  const { item, step, index } = live;
  const all = useAiFirstStore((s) => s.comments);
  const comments = all[item.id] ?? EMPTY;
  const addComment = useAiFirstStore((s) => s.addComment);
  const [asked, setAsked] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const answer = item.ask?.find((a) => a.q === asked)?.a;
  const history = item.steps.slice(0, index + 1).map((s) => s.history).filter(Boolean) as string[];

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    addComment(item.id, text);
    if (text.toLowerCase().includes("@wingz")) {
      addComment(item.id, "Done. I've added that to the plan and will mention it when I come back with the result.", "wingz");
    }
    setDraft("");
  };

  return (
    <div className="space-y-5 border-t border-border pt-4">
      {item.why && (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Why Wingz thinks so</h4>
          <ul className="space-y-1.5 text-sm text-foreground">
            {item.why.map((w) => (
              <li key={w.text} className="flex gap-2">
                <Badge tone="neutral" size="sm">
                  {w.source}
                </Badge>
                <span>{w.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {item.plan && (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.plan.label}</h4>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1.5 rounded-lg border border-border bg-background p-4 text-sm">
            {item.plan.rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {step.evidence && <EvidenceFooter evidence={step.evidence} />}

      {item.ask && (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ask Wingz about this</h4>
          <div className="flex flex-wrap gap-2">
            {item.ask.map((a) => (
              <Button key={a.q} size="sm" variant={asked === a.q ? "secondary" : "outline"} onClick={() => setAsked(a.q)}>
                {a.q}
              </Button>
            ))}
          </div>
          {answer && <p className="rounded-lg bg-background p-3 text-sm text-foreground">{answer}</p>}
        </section>
      )}

      {history.length > 0 && (
        <section className="space-y-1">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">So far</h4>
          <ol className="list-decimal space-y-0.5 pl-5 text-sm text-muted-foreground">
            {history.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
        </section>
      )}

      <section className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Comments</h4>
        {comments.map((c, i) => (
          <div key={i} className="space-y-0.5 text-sm">
            <div className="flex items-center gap-2">
              <PersonChip id={c.who} />
              <span className="text-xs text-muted-foreground">{c.when}</span>
            </div>
            <p className="pl-8 text-foreground">{c.text}</p>
          </div>
        ))}
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Comment, or @Meera / @Wingz…"
            aria-label="Comment"
          />
          <Button variant="secondary" onClick={send}>
            Post
          </Button>
        </div>
      </section>

      <ItemLink id={item.id}>Open as a page to share</ItemLink>
    </div>
  );
}
