// @summary Shared building blocks for AI-first pages: page frame, Wingz surface, evidence footer,
// status badges and person chips. Pink (AI) surfaces mark only Wingz content that needs a decision.

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Evidence, ItemState } from "@/data/aiFirst";
import { PEOPLE, personName } from "@/data/aiFirst";

export function AiPage({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-12 pb-16 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-title text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

/** Wingz content that asks for a human decision. */
export function WingzCard({ className, children }: { className?: string; children: ReactNode }) {
  return <Card className={cn("space-y-3 border-transparent bg-highlight-bg p-5 shadow-none", className)}>{children}</Card>;
}

export function PlainCard({ className, children }: { className?: string; children: ReactNode }) {
  return <Card className={cn("space-y-3 p-5 shadow-none", className)}>{children}</Card>;
}

export function WingzBadge({ children = "Wingz" }: { children?: ReactNode }) {
  return (
    <Badge tone="berry" size="md">
      {children}
    </Badge>
  );
}

export function EvidenceFooter({ evidence }: { evidence: Evidence }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <Badge tone={evidence.kind === "Measured" ? "green" : "neutral"} size="sm">
        {evidence.kind}
      </Badge>
      <span>
        Sources: {evidence.sources.join(", ")} · Confidence: {evidence.confidence} · As of {evidence.asOf}
      </span>
    </div>
  );
}

const STATE_LABEL: Record<ItemState, string> = { needs: "Needs you", onit: "Wingz is on it", done: "Done" };
const STATE_TONE: Record<ItemState, "amber" | "ocean" | "neutral"> = { needs: "amber", onit: "ocean", done: "neutral" };

export function StateBadge({ state }: { state: ItemState }) {
  return (
    <Badge tone={STATE_TONE[state]} size="md">
      {STATE_LABEL[state]}
    </Badge>
  );
}

export function PersonChip({ id, withRole }: { id: string; withRole?: boolean }) {
  const p = PEOPLE[id];
  return (
    <span className="inline-flex items-center gap-2 text-sm text-foreground">
      <span className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">
        {p?.initials ?? "WZ"}
      </span>
      {personName(id)}
      {withRole && p && <span className="text-muted-foreground">· {p.role}</span>}
    </span>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-base font-semibold text-foreground">{children}</h2>
      {action}
    </div>
  );
}

export function ItemLink({ id, children = "Open" }: { id: string; children?: ReactNode }) {
  return (
    <Link to={`/home/items/${id}`} className="text-sm text-link underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
