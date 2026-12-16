/**
 * Commerce → Get started → "Link events to products".
 * Matches shopper events (views, add-to-carts, purchases) to catalog products so every
 * product gets its own numbers. Dummy data in src/data/commerceEventLinking.ts; a "Preview
 * state" select switches between store scenarios so every state can be reviewed.
 *
 * Concept: "Fix list". One verdict first (is this ready, what turns on), then only the
 * fixes worth making, ordered by what they block or add. What already works is one quiet
 * line per event. The matching rules themselves sit in a collapsed "How matching works".
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  Eye,
  Plug,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Sparkles,
  X,
} from "@/components/icons/protoLucide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  CATALOG_FIELDS,
  CLEANUPS,
  ESTIMATE_COVERAGE,
  GOOD_RATE,
  MIN_EVENTS,
  OK_RATE,
  SCENARIOS,
  TECH_MESSAGE,
  bestRule,
  eventsFor,
  rateFor,
  sampleLinks,
  type CatalogField,
  type CleanupId,
  type EventId,
  type EventSetup,
  type Rule,
  type ScenarioId,
} from "@/data/commerceEventLinking";

const CUSTOM_KEY = "__custom";
const CUSTOM_RATE = 91;
const fmt = (n: number) => n.toLocaleString("en-US");

const EVENT_ICON: Record<EventId, typeof Eye> = {
  view: Eye,
  cart: ShoppingCart,
  purchase: Receipt,
};

/** Features each event turns on, in merchant terms. */
const UNLOCKS: Record<EventId, string[]> = {
  view: ["Trending", "Popular in search"],
  cart: ["Bought together"],
  purchase: ["Best sellers", "Sort by revenue"],
};

/** Unit used in impact copy ("+2,200 views"). */
const UNIT: Record<EventId, string> = { view: "views", cart: "add-to-carts", purchase: "orders" };

/** How each cleanup reads as a problem in the shopper data. */
const PROBLEM: Record<CleanupId, string> = {
  dropQuery: "tracking tags (?utm_source=…)",
  dropLocale: "a language folder (/fr/…)",
  beforeDash: "a size code (7702-NEW)",
  lowercase: "mixed upper and lower case",
};

type LinkState =
  | "good"
  | "improve"
  | "low"
  | "noProductInfo"
  | "notReceived"
  | "tooFew"
  | "estimated"
  | "skipped";

interface EventStatus {
  state: LinkState;
  rate: number;
}

const isUsable = (s: EventStatus) =>
  s.state === "estimated" || (["good", "improve", "low", "tooFew"].includes(s.state) && s.rate > 0);

/* ------------------------------------------------------------------ */

export default function GetStartedLinkEventsPage() {
  const [scenario, setScenario] = useState<ScenarioId>("typical");

  return (
    <div className="px-12 pb-10 pt-10">
      <div className="mb-10 flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-sm text-muted-foreground">Get started · Step 4 of 7</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Link shopper events to your products
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your analytics tells us what shoppers do. Your catalog lists what you sell. We match
            the two, so every product gets its own views, add-to-carts and sales.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-2 py-1.5">
          <span className="pl-1 text-xs text-muted-foreground">Preview state</span>
          <Select value={scenario} onValueChange={(v) => setScenario(v as ScenarioId)}>
            <SelectTrigger className="h-7 w-48 border-0 bg-transparent text-xs shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {SCENARIOS.map((s) => (
                <SelectItem key={s.id} value={s.id} className="text-xs">
                  <span className="font-medium">{s.label}</span>
                  <span className="block text-muted-foreground">{s.note}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-[200px_minmax(0,1fr)] gap-10">
        <StepsList analyticsConnected={scenario !== "noAnalytics"} />
        <div className="min-w-0 max-w-[880px]">
          <StepBody key={scenario} scenario={scenario} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StepsList({ analyticsConnected }: { analyticsConnected: boolean }) {
  const steps = [
    { label: "Connect your catalog", done: true },
    { label: "Set catalog basics", done: true },
    { label: "Connect analytics", done: analyticsConnected },
    { label: "Link events", current: true },
    { label: "Choose what to turn on" },
    { label: "Add to your store" },
    { label: "Go live" },
  ];
  return (
    <nav aria-label="Get started steps" className="sticky top-6 self-start">
      <ol className="space-y-0.5">
        {steps.map((s, i) => (
          <li
            key={s.label}
            aria-current={s.current ? "step" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px]",
              s.current
                ? "bg-background font-medium text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground"
            )}
          >
            {s.done ? (
              <CheckCircle2 className="size-4 shrink-0 text-muted-foreground" aria-label="Done" />
            ) : (
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] tabular-nums",
                  s.current ? "bg-foreground text-background" : "border border-border"
                )}
              >
                {i + 1}
              </span>
            )}
            {s.label}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ------------------------------------------------------------------ */

function StepBody({ scenario }: { scenario: ScenarioId }) {
  const [detectionDone, setDetectionDone] = useState(scenario !== "detecting");
  if (scenario === "noAnalytics") return <AnalyticsMissing />;
  if (!detectionDone) return <Detecting onDone={() => setDetectionDone(true)} />;
  return <LinkingResults scenario={scenario === "detecting" ? "typical" : scenario} />;
}

function AnalyticsMissing() {
  return (
    <section className="rounded-xl border border-border bg-background p-10 text-center">
      <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-muted">
        <Plug className="size-5 text-foreground" aria-hidden />
      </div>
      <h2 className="mt-5 text-lg font-semibold text-foreground">Connect your analytics first</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        We need your shopper events, like page views and purchases, before we can match them to
        products. Once analytics is connected, this step starts on its own and takes about two
        minutes.
      </p>
      <Button className="mt-6">Connect analytics</Button>
    </section>
  );
}

function Detecting({ onDone }: { onDone: () => void }) {
  const rows = [
    { label: "Product views", detail: "Trying 3 values on 10,000 events" },
    { label: "Add-to-carts", detail: "Trying 2 values on 4,210 events" },
    { label: "Purchases", detail: "Looking for products in 1,597 orders" },
  ];
  const [doneCount, setDoneCount] = useState(0);
  useEffect(() => {
    if (doneCount >= rows.length) {
      const t = setTimeout(onDone, 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDoneCount((c) => c + 1), 1300);
    return () => clearTimeout(t);
  }, [doneCount, onDone, rows.length]);

  return (
    <section className="rounded-xl border border-border bg-background p-8">
      <h2 className="text-lg font-semibold text-foreground">Finding the best way to link your events</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        We compare the values in your last 30 days of events with the 2,340 products in your
        catalog. You can leave this page; we’ll keep going.
      </p>
      <ul className="mt-6 divide-y divide-border">
        {rows.map((r, i) => {
          const state = i < doneCount ? "done" : i === doneCount ? "running" : "waiting";
          return (
            <li key={r.label} className="flex items-center gap-4 py-4">
              {state === "done" ? (
                <CheckCircle2 className="size-5 text-foreground" aria-hidden />
              ) : state === "running" ? (
                <RefreshCw className="size-5 animate-spin text-muted-foreground" aria-hidden />
              ) : (
                <Circle className="size-5 text-border" aria-hidden />
              )}
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{r.label}</p>
                <p className="text-xs text-muted-foreground">
                  {state === "done" ? "Done" : state === "running" ? r.detail : "Waiting"}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */

type Fix =
  | { kind: "suggest"; event: EventSetup; to: Rule; fromRate: number; toRate: number; extra: number }
  | { kind: "noProducts"; event: EventSetup }
  | { kind: "notReceived"; event: EventSetup }
  | { kind: "noMatch"; event: EventSetup };

function LinkingResults({ scenario }: { scenario: ScenarioId }) {
  const events = useMemo(() => eventsFor(scenario), [scenario]);
  const detectedRules = () =>
    Object.fromEntries(events.filter((e) => e.detected).map((e) => [e.id, e.detected!])) as Partial<
      Record<EventId, Rule>
    >;
  const [rules, setRules] = useState<Partial<Record<EventId, Rule>>>(detectedRules);
  const [testing, setTesting] = useState<Partial<Record<EventId, boolean>>>({});
  const [estimate, setEstimate] = useState(false);
  const [skipped, setSkipped] = useState<Partial<Record<EventId, boolean>>>({});
  const [dismissed, setDismissed] = useState<Partial<Record<EventId, boolean>>>({});
  /** Rule before a fix was applied, so the fix can be undone. */
  const [fixedFrom, setFixedFrom] = useState<Partial<Record<EventId, Rule>>>({});
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [checkedAt, setCheckedAt] = useState("Today, 10:42");
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const rateOf = (e: EventSetup) => {
    const r = rules[e.id];
    if (!r) return 0;
    return r.key === CUSTOM_KEY ? CUSTOM_RATE : rateFor(e, r);
  };

  const statusOf = (e: EventSetup): EventStatus => {
    const rate = rateOf(e);
    if (skipped[e.id]) return { state: "skipped", rate };
    if (e.volume === 0) return { state: "notReceived", rate: 0 };
    if (e.keys.length === 0) return { state: estimate ? "estimated" : "noProductInfo", rate: 0 };
    if (e.volume < MIN_EVENTS) return { state: "tooFew", rate };
    if (rate >= GOOD_RATE) return { state: "good", rate };
    if (rate >= OK_RATE) return { state: "improve", rate };
    return { state: "low", rate };
  };

  const statuses = Object.fromEntries(events.map((e) => [e.id, statusOf(e)])) as Record<
    EventId,
    EventStatus
  >;
  const cartUsable = ["good", "improve"].includes(statuses.cart.state);

  const markTesting = (id: EventId) => {
    setTesting((t) => ({ ...t, [id]: true }));
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => setTesting((t) => ({ ...t, [id]: false })), 900);
  };

  const changeRule = (id: EventId, rule: Rule) => {
    setRules((r) => ({ ...r, [id]: rule }));
    setSaved(false);
    markTesting(id);
  };

  const applyFix = (id: EventId, to: Rule) => {
    const from = rules[id];
    if (from) setFixedFrom((f) => ({ ...f, [id]: from }));
    changeRule(id, to);
  };

  const undoFix = (id: EventId) => {
    const from = fixedFrom[id];
    if (from) changeRule(id, from);
    setFixedFrom((f) => ({ ...f, [id]: undefined }));
  };

  const recheck = () => {
    setRules(detectedRules());
    setFixedFrom({});
    setDismissed({});
    setSaved(false);
    events.forEach((e) => markTesting(e.id));
    setCheckedAt("Just now");
  };

  const openAdvanced = (id?: EventId) => {
    setAdvancedOpen(true);
    if (id)
      requestAnimationFrame(() =>
        document.getElementById(`match-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
  };

  /* Fixes: blockers first, then suggestions by how many events they add. */
  const fixes: Fix[] = [];
  for (const e of events) {
    const s = statuses[e.id];
    if (s.state === "noProductInfo" || s.state === "estimated") fixes.push({ kind: "noProducts", event: e });
    else if (s.state === "notReceived") fixes.push({ kind: "notReceived", event: e });
    else if (s.state !== "skipped" && rules[e.id] && rules[e.id]!.key !== CUSTOM_KEY && s.state !== "tooFew") {
      const best = bestRule(e);
      if (best && best.rate - s.rate >= 5 && !dismissed[e.id] && !fixedFrom[e.id])
        fixes.push({
          kind: "suggest",
          event: e,
          to: best.rule,
          fromRate: s.rate,
          toRate: best.rate,
          extra: Math.round((e.volume * (best.rate - s.rate)) / 100),
        });
      else if (s.state === "low") fixes.push({ kind: "noMatch", event: e });
    }
  }
  const weight = (f: Fix) => (f.kind === "suggest" ? -f.extra : -1e9);
  fixes.sort((a, b) => weight(a) - weight(b));
  const blockers = fixes.filter((f) => f.kind !== "suggest" && !(f.kind === "noProducts" && estimate));
  const fixedIds = events.filter((e) => fixedFrom[e.id]).map((e) => e.id);
  const working = events.filter((e) => isUsable(statuses[e.id]) && rules[e.id]);

  return (
    <div className="space-y-8">
      <Verdict
        events={events}
        statuses={statuses}
        fixCount={fixes.length}
        extra={fixes.reduce((n, f) => n + (f.kind === "suggest" ? f.extra : 0), 0)}
        checkedAt={checkedAt}
        onRecheck={recheck}
      />

      <section aria-labelledby="fixes-heading">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="fixes-heading" className="text-base font-semibold text-foreground">
            {fixes.length === 0 ? "Nothing to fix" : `${fixes.length} ${fixes.length === 1 ? "fix" : "fixes"} to look at`}
          </h2>
          {fixes.length > 0 && (
            <p className="text-xs text-muted-foreground">Ordered by what they block, then what they add</p>
          )}
        </div>

        {fixes.length === 0 && fixedIds.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-background px-5 py-4 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-success-fg" aria-hidden />
            Every event links well. We’ll check again each day and tell you if that changes.
          </div>
        ) : (
          <ul className="space-y-3">
            {fixes.map((f) => (
              <li key={`${f.kind}-${f.event.id}`}>
                {f.kind === "suggest" ? (
                  <SuggestFix
                    fix={f}
                    current={rules[f.event.id]!}
                    testing={!!testing[f.event.id]}
                    onApply={() => applyFix(f.event.id, f.to)}
                    onDismiss={() => setDismissed((d) => ({ ...d, [f.event.id]: true }))}
                  />
                ) : f.kind === "noProducts" ? (
                  <NoProductsFix
                    event={f.event}
                    estimate={estimate}
                    cartUsable={cartUsable}
                    onEstimateChange={(v) => {
                      setEstimate(v);
                      setSaved(false);
                    }}
                  />
                ) : f.kind === "notReceived" ? (
                  <NotReceivedFix event={f.event} onSkip={() => setSkipped((s) => ({ ...s, [f.event.id]: true }))} />
                ) : (
                  <NoMatchFix event={f.event} rate={statuses[f.event.id].rate} onEdit={() => openAdvanced(f.event.id)} />
                )}
              </li>
            ))}
            {fixedIds.map((id) => {
              const e = events.find((x) => x.id === id)!;
              return (
                <li
                  key={`fixed-${id}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background px-5 py-3.5 text-sm"
                >
                  <CheckCircle2 className="size-4 shrink-0 text-success-fg" aria-hidden />
                  <span className="flex-1 text-muted-foreground">
                    <span className="font-medium text-foreground">Fixed.</span> {e.label} now link{" "}
                    {testing[id] ? "…" : `${statuses[id].rate}%`}.
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => undoFix(id)}>
                    <RotateCcw aria-hidden /> Undo
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {working.length > 0 && (
        <section aria-labelledby="working-heading">
          <h2 id="working-heading" className="mb-3 text-base font-semibold text-foreground">
            Already working
          </h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-background">
            {working.map((e) => (
              <WorkingRow
                key={e.id}
                event={e}
                status={statuses[e.id]}
                rule={rules[e.id]!}
                testing={!!testing[e.id]}
                onChange={() => openAdvanced(e.id)}
              />
            ))}
          </ul>
        </section>
      )}

      {events.some((e) => rules[e.id]) && (
        <section className="rounded-xl border border-border bg-background">
          <button
            type="button"
            onClick={() => setAdvancedOpen((o) => !o)}
            aria-expanded={advancedOpen}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
          >
            <span>
              <span className="block text-sm font-medium text-foreground">How matching works</span>
              <span className="block text-xs text-muted-foreground">
                For each event, the value we read and the catalog field it must equal. Most stores never
                need to change this.
              </span>
            </span>
            <ChevronDown
              className={cn("size-4 shrink-0 text-muted-foreground transition-transform", advancedOpen && "rotate-180")}
              aria-hidden
            />
          </button>
          {advancedOpen && (
            <div className="space-y-8 border-t border-border px-5 py-6">
              {events
                .filter((e) => rules[e.id] && !["skipped", "notReceived"].includes(statuses[e.id].state))
                .map((e) => (
                  <MatchEditor
                    key={e.id}
                    event={e}
                    status={statuses[e.id]}
                    rule={rules[e.id]!}
                    testing={!!testing[e.id]}
                    onRuleChange={(r) => changeRule(e.id, r)}
                  />
                ))}
            </div>
          )}
        </section>
      )}

      <div className="sticky bottom-6 z-10 flex items-center justify-between gap-6 rounded-xl border border-border bg-background/95 py-3 pl-5 pr-3 shadow-lg backdrop-blur">
        <p className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
          {saved ? (
            <>
              <CheckCircle2 className="size-4 shrink-0 text-success-fg" aria-hidden />
              Saved. We check your events every day and tell you if anything drops.
            </>
          ) : blockers.length > 0 ? (
            "You can continue and come back to these fixes. Products only get the numbers that are linked."
          ) : (
            "Looks good. Save to start filling your products with these numbers."
          )}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="ghost">Do this later</Button>
          <Button onClick={() => setSaved(true)} disabled={saved}>
            {saved ? (
              <>
                <Check aria-hidden /> Saved
              </>
            ) : (
              "Save and continue"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Verdict ---------- */

function Verdict({
  events,
  statuses,
  fixCount,
  extra,
  checkedAt,
  onRecheck,
}: {
  events: EventSetup[];
  statuses: Record<EventId, EventStatus>;
  fixCount: number;
  extra: number;
  checkedAt: string;
  onRecheck: () => void;
}) {
  const usable = events.filter((e) => isUsable(statuses[e.id]));
  const headline = usable.length === 0 ? "Not ready yet" : fixCount === 0 ? "All linked" : "Ready to go";
  const names = usable.map((e) => e.label.toLowerCase());
  const list =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  const listCap = list ? list.charAt(0).toUpperCase() + list.slice(1) : "";

  return (
    <section className="rounded-xl border border-border bg-background px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <p className="text-3xl font-semibold tracking-tight text-foreground">{headline}</p>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            {usable.length === 0
              ? "None of your events reach your products yet. The fixes below get you started."
              : `${listCap} ${usable.length === 1 ? "is" : "are"} linked to your products.`}
            {fixCount > 0 && usable.length > 0 && (
              <>
                {" "}
                {fixCount} {fixCount === 1 ? "fix" : "fixes"} below
                {extra > 0 ? ` would link ${fmt(extra)} more events` : " would make it better"}.
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          Last 30 days · {checkedAt}
          <Button variant="ghost" size="sm" className="h-7" onClick={onRecheck}>
            <RefreshCw aria-hidden /> Check again
          </Button>
        </div>
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <p className="mb-3 text-xs font-medium text-muted-foreground">What this turns on</p>
        <div className="flex flex-wrap gap-2">
          {events.flatMap((e) =>
            UNLOCKS[e.id].map((feature) => {
              const s = statuses[e.id];
              const on = isUsable(s);
              return (
                <span
                  key={feature}
                  title={on ? `From ${e.label.toLowerCase()}` : `Needs ${e.label.toLowerCase()}`}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px]",
                    on
                      ? "bg-muted text-foreground"
                      : "border border-dashed border-border text-muted-foreground"
                  )}
                >
                  {on ? (
                    <Check className="size-3.5 text-success-fg" aria-hidden />
                  ) : (
                    <X className="size-3.5" aria-hidden />
                  )}
                  {feature}
                  {s.state === "estimated" && (
                    <Badge tone="ocean" size="sm" className="ml-0.5">
                      Estimated
                    </Badge>
                  )}
                </span>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- Fix cards ---------- */

function FixCard({
  icon,
  tone = "neutral",
  event,
  title,
  impact,
  children,
}: {
  icon: React.ReactNode;
  tone?: "neutral" | "blocker";
  event: EventSetup;
  title: React.ReactNode;
  impact: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 rounded-xl border border-border bg-background px-5 py-5">
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          tone === "blocker" ? "bg-danger-bg text-danger-fg" : "bg-muted text-foreground"
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{event.label}</p>
            <p className="mt-0.5 text-[15px] font-medium leading-snug text-foreground">{title}</p>
          </div>
          <div className="shrink-0">{impact}</div>
        </div>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}

function SuggestFix({
  fix,
  current,
  testing,
  onApply,
  onDismiss,
}: {
  fix: Extract<Fix, { kind: "suggest" }>;
  current: Rule;
  testing: boolean;
  onApply: () => void;
  onDismiss: () => void;
}) {
  const [showExamples, setShowExamples] = useState(false);
  const { event, to } = fix;
  const added = to.cleanups.filter((c) => !current.cleanups.includes(c));
  const keyLabel = event.keys.find((k) => k.id === to.key)?.label;
  const fieldLabel = CATALOG_FIELDS.find((f) => f.id === to.field)?.label;

  const problems = added.map((c) => PROBLEM[c]);
  const title =
    to.key !== current.key
      ? `The ${keyLabel?.toLowerCase()} matches your catalog better`
      : to.field !== current.field
        ? `These values match your ${fieldLabel?.toLowerCase()}, not the ${CATALOG_FIELDS.find((f) => f.id === current.field)?.label.toLowerCase()}`
        : `Some values include ${problems.length > 1 ? `${problems.slice(0, -1).join(", ")} and ${problems[problems.length - 1]}` : problems[0]}`;

  const newlyLinked = event.samples.filter((s) => sampleLinks(s, to) && !sampleLinks(s, current));

  return (
    <FixCard
      icon={<Sparkles className="size-4" aria-hidden />}
      event={event}
      title={title}
      impact={
        <span className="text-sm font-medium tabular-nums text-foreground">
          +{fmt(fix.extra)} {UNIT[event.id]}
        </span>
      }
    >
      <p className="text-sm text-muted-foreground">
        {added.length > 0
          ? `We’d ${added.map((c) => CLEANUPS[c].label.toLowerCase()).join(" and ")}. `
          : ""}
        Linked goes from {fix.fromRate}% to {fix.toRate}%, measured on your last 30 days.
      </p>

      {showExamples && newlyLinked.length > 0 && (
        <ul className="mt-3 divide-y divide-border rounded-lg bg-muted/40">
          {newlyLinked.map((s) => (
            <li key={s.value} className="grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)] items-center gap-3 px-3.5 py-2">
              <span className="truncate font-mono text-xs text-muted-foreground">{s.value}</span>
              <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
              <span className="flex min-w-0 items-center gap-1.5 text-sm text-foreground">
                <Check className="size-3.5 shrink-0 text-success-fg" aria-hidden />
                <span className="truncate">{s.product}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={onApply} disabled={testing}>
          Fix it
        </Button>
        {newlyLinked.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setShowExamples((v) => !v)} aria-expanded={showExamples}>
            {showExamples ? "Hide examples" : `See ${newlyLinked.length === 1 ? "an example" : `${newlyLinked.length} examples`}`}
          </Button>
        )}
        <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={onDismiss}>
          Not now
        </Button>
      </div>
    </FixCard>
  );
}

function NoProductsFix({
  event,
  estimate,
  cartUsable,
  onEstimateChange,
}: {
  event: EventSetup;
  estimate: boolean;
  cartUsable: boolean;
  onEstimateChange: (v: boolean) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const recheck = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      setCheckedAt("just now");
    }, 1200);
  };
  const sample = event.samples[0];

  return (
    <FixCard
      icon={<AlertCircle className="size-4" aria-hidden />}
      tone="blocker"
      event={event}
      title="Orders don’t say which products were bought"
      impact={
        <Badge tone="cherry" size="md">
          Blocks best sellers
        </Badge>
      }
    >
      <p className="text-sm text-muted-foreground">
        {fmt(event.volume)} orders in the last 30 days have a total but no product lines
        {sample ? (
          <>
            , like <span className="font-mono text-xs text-foreground">{sample.value.replace("Order ", "")}</span>
          </>
        ) : null}
        . Your tech team can add the product ID to each line, usually a small change in the analytics
        setup.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyMessageButton message={TECH_MESSAGE} label="Copy message for tech" primary />
        <Button variant="ghost" size="sm" onClick={recheck} disabled={checking}>
          <RefreshCw className={cn(checking && "animate-spin")} aria-hidden />
          {checking ? "Checking…" : "Check again"}
        </Button>
        {checkedAt && !checking && (
          <span className="text-xs text-muted-foreground">Checked {checkedAt}: no product lines yet.</span>
        )}
      </div>

      <div className="mt-4 flex items-start gap-4 rounded-lg bg-muted/40 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">Meanwhile, estimate from add-to-carts</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {cartUsable
              ? `When a visit ends in an order, we count what was added to cart in that visit as bought. Covers about ${ESTIMATE_COVERAGE}% of orders, and every number is marked “Estimated”.`
              : "Needs add-to-carts to be linked first."}
          </p>
        </div>
        <Switch
          checked={estimate}
          onCheckedChange={onEstimateChange}
          disabled={!cartUsable}
          aria-label="Estimate purchases from add-to-carts"
        />
      </div>
    </FixCard>
  );
}

function NotReceivedFix({ event, onSkip }: { event: EventSetup; onSkip: () => void }) {
  return (
    <FixCard
      icon={<AlertCircle className="size-4" aria-hidden />}
      tone="blocker"
      event={event}
      title={`We haven’t received any ${event.label.toLowerCase()}`}
      impact={
        <Badge tone="cherry" size="md">
          Blocks {UNLOCKS[event.id][0].toLowerCase()}
        </Badge>
      }
    >
      <p className="text-sm text-muted-foreground">
        No <code className="font-mono text-xs">{event.rawName}</code> events in the last 30 days. Your
        analytics may not track it, it may use another name, or your store may not have this step.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <CopyMessageButton
          message={`Hi team,\n\nWingify Commerce isn't receiving "${event.rawName}" events from our analytics. Could you check that this event is tracked, and that each one includes the product ID (item_id) from our product feed?\n\nThanks!`}
          label="Copy message for tech"
          primary
        />
        <Button variant="ghost" size="sm" onClick={onSkip}>
          My store doesn’t have this
        </Button>
      </div>
    </FixCard>
  );
}

function NoMatchFix({ event, rate, onEdit }: { event: EventSetup; rate: number; onEdit: () => void }) {
  return (
    <FixCard
      icon={<AlertCircle className="size-4" aria-hidden />}
      tone="blocker"
      event={event}
      title={`Only ${rate}% of ${event.label.toLowerCase()} reach a product`}
      impact={<span className="text-sm text-muted-foreground">No better match found</span>}
    >
      <p className="text-sm text-muted-foreground">
        None of the values in these events match your catalog well. Ask your tech team to send the
        product ID, or write your own matching formula.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <CopyMessageButton message={TECH_MESSAGE} label="Copy message for tech" primary />
        <Button variant="ghost" size="sm" onClick={onEdit}>
          Edit matching
        </Button>
      </div>
    </FixCard>
  );
}

/* ---------- Already working ---------- */

function WorkingRow({
  event,
  status,
  rule,
  testing,
  onChange,
}: {
  event: EventSetup;
  status: EventStatus;
  rule: Rule;
  testing: boolean;
  onChange: () => void;
}) {
  const Icon = EVENT_ICON[event.id];
  const estimated = status.state === "estimated";
  const keyLabel = rule.key === CUSTOM_KEY ? "Custom formula" : event.keys.find((k) => k.id === rule.key)?.label;
  const fieldLabel = CATALOG_FIELDS.find((f) => f.id === rule.field)?.label;
  return (
    <li className="flex items-center gap-4 px-5 py-4">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-foreground">
          <span className="font-medium">{event.label}</span>
          <span className="text-muted-foreground">
            {testing
              ? " · testing…"
              : estimated
                ? ` · ~${ESTIMATE_COVERAGE}% estimated from add-to-carts`
                : ` · ${status.rate}% of ${fmt(event.volume)} linked`}
          </span>
        </p>
        {!estimated && (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {keyLabel} = {fieldLabel?.toLowerCase()}
            {rule.cleanups.length > 0 &&
              ` · ${rule.cleanups.length} ${rule.cleanups.length === 1 ? "cleanup" : "cleanups"}`}
            {status.state === "tooFew" && ` · only ${fmt(event.volume)} events so far`}
          </p>
        )}
      </div>
      {!estimated && (
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onChange}>
          Change
        </Button>
      )}
    </li>
  );
}

/* ---------- How matching works (advanced) ---------- */

function MatchEditor({
  event,
  status,
  rule,
  testing,
  onRuleChange,
}: {
  event: EventSetup;
  status: EventStatus;
  rule: Rule;
  testing: boolean;
  onRuleChange: (r: Rule) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const isCustom = rule.key === CUSTOM_KEY;
  const key = event.keys.find((k) => k.id === rule.key);
  const isDetected =
    event.detected &&
    rule.key === event.detected.key &&
    rule.field === event.detected.field &&
    rule.cleanups.length === event.detected.cleanups.length;
  const availableCleanups = (Object.keys(key?.gains ?? {}) as CleanupId[]).filter(
    (c) => !rule.cleanups.includes(c)
  );
  const Icon = EVENT_ICON[event.id];

  return (
    <div id={`match-${event.id}`} className="scroll-mt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Icon className="size-4 text-muted-foreground" aria-hidden />
          {event.label}
          <span className="font-normal text-muted-foreground">
            · {testing ? "testing…" : `${status.rate}% linked`}
          </span>
        </p>
        {!isDetected && event.detected && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-muted-foreground"
            onClick={() => onRuleChange(event.detected!)}
          >
            <RotateCcw aria-hidden /> Back to detected
          </Button>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)] items-start gap-3">
        <div className="min-w-0">
          <p className="mb-1.5 text-xs text-muted-foreground">Value in the event</p>
          <Select
            value={rule.key}
            onValueChange={(v) => {
              if (v === "__open_custom") return setCustomOpen(true);
              const k = event.keys.find((x) => x.id === v);
              const field =
                k && (k.rates[rule.field] ?? 0) > 0
                  ? rule.field
                  : ((Object.entries(k?.rates ?? {}).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ??
                      rule.field) as CatalogField);
              onRuleChange({ key: v, field, cleanups: [] });
            }}
          >
            <SelectTrigger className="h-9" aria-label={`${event.label}: value in the event`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[...event.keys]
                .sort((a, b) => maxRate(b) - maxRate(a))
                .map((k) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.label}
                    <span className="ml-2 text-xs text-muted-foreground">up to {maxRate(k)}%</span>
                  </SelectItem>
                ))}
              {isCustom && <SelectItem value={CUSTOM_KEY}>Custom formula</SelectItem>}
              <SelectSeparator />
              <SelectItem value="__open_custom">Custom formula…</SelectItem>
            </SelectContent>
          </Select>
          <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground">
            {isCustom ? "custom formula" : key?.path}
          </p>
        </div>

        <span className="mt-8 text-center text-sm text-muted-foreground" aria-hidden>
          =
        </span>

        <div className="min-w-0">
          <p className="mb-1.5 text-xs text-muted-foreground">Catalog field</p>
          <Select value={rule.field} onValueChange={(v) => onRuleChange({ ...rule, field: v as CatalogField })}>
            <SelectTrigger className="h-9" aria-label={`${event.label}: catalog field`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATALOG_FIELDS.map((f) => {
                const r = isCustom ? undefined : key?.rates[f.id] ?? 0;
                return (
                  <SelectItem key={f.id} value={f.id}>
                    {f.label}
                    {r !== undefined && (
                      <span className="ml-2 text-xs text-muted-foreground">{r > 0 ? `${r}%` : "no match"}</span>
                    )}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground">
            {CATALOG_FIELDS.find((f) => f.id === rule.field)?.sample}
          </p>
        </div>
      </div>

      <div className="mt-3 flex min-h-8 flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted-foreground">Clean up first</span>
        {rule.cleanups.map((c) => (
          <span
            key={c}
            className="inline-flex h-7 items-center gap-1 rounded-full bg-muted pl-2.5 pr-1 text-xs text-foreground"
            title={CLEANUPS[c].detail}
          >
            {CLEANUPS[c].label}
            <button
              type="button"
              aria-label={`Remove ${CLEANUPS[c].label}`}
              className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
              onClick={() => onRuleChange({ ...rule, cleanups: rule.cleanups.filter((x) => x !== c) })}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        {!isCustom && availableCleanups.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground">
                <Plus aria-hidden /> Add
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              {availableCleanups.map((c) => (
                <DropdownMenuItem
                  key={c}
                  onSelect={() => onRuleChange({ ...rule, cleanups: [...rule.cleanups, c] })}
                  className="flex-col items-start gap-0.5"
                >
                  <span className="text-sm">{CLEANUPS[c].label}</span>
                  <span className="text-xs text-muted-foreground">{CLEANUPS[c].detail}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {rule.cleanups.length === 0 && (isCustom || availableCleanups.length === 0) && (
          <span className="text-xs text-muted-foreground">none needed</span>
        )}
      </div>

      {!testing && <Examples event={event} rule={rule} isCustom={isCustom} />}

      <CustomRuleDialog
        open={customOpen}
        onOpenChange={setCustomOpen}
        event={event}
        onUse={() => {
          onRuleChange({ key: CUSTOM_KEY, field: rule.field, cleanups: [] });
          setCustomOpen(false);
        }}
      />
    </div>
  );
}

function maxRate(k: EventSetup["keys"][number]) {
  return Math.min(
    99,
    Math.max(...Object.values(k.rates).map((v) => v ?? 0)) +
      Object.values(k.gains).reduce((s, g) => s + ((g ?? 0) >= 3 ? g ?? 0 : 0), 0)
  );
}

function Examples({ event, rule, isCustom }: { event: EventSetup; rule: Rule; isCustom: boolean }) {
  const links = (s: EventSetup["samples"][number]) => (isCustom ? !s.reason : sampleLinks(s, rule));
  const items = event.samples.slice(0, 4).map((s) => ({
    value: s.value,
    ok: links(s),
    result: links(s)
      ? s.product
      : s.reason ??
        (s.needs && s.needs in CLEANUPS
          ? `Needs “${CLEANUPS[s.needs as CleanupId].label.toLowerCase()}”`
          : `Needs matching to ${CATALOG_FIELDS.find((f) => f.id === s.needs)?.label.toLowerCase()}`),
  }));
  return (
    <ul className="mt-4 divide-y divide-border rounded-lg bg-muted/40">
      {items.map((i) => (
        <li key={i.value} className="grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)] items-center gap-3 px-3.5 py-2">
          <span className="truncate font-mono text-xs text-muted-foreground">{i.value}</span>
          <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
          <span
            className={cn(
              "flex min-w-0 items-center gap-1.5 text-sm",
              i.ok ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {i.ok ? (
              <Check className="size-3.5 shrink-0 text-success-fg" aria-hidden />
            ) : (
              <X className="size-3.5 shrink-0" aria-hidden />
            )}
            <span className="truncate">{i.result}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Shared bits ---------- */

function CopyMessageButton({ message, label, primary }: { message: string; label: string; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <Button size="sm" variant={primary ? "default" : "outline"} onClick={() => setOpen(true)}>
        <Copy aria-hidden /> {label}
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setCopied(false); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Message for your tech team</DialogTitle>
            <DialogDescription>Send it by email or in your team chat. You can edit it first.</DialogDescription>
          </DialogHeader>
          <Textarea defaultValue={message} rows={12} className="font-mono text-xs" />
          <DialogFooter>
            <Button
              onClick={() => {
                void navigator.clipboard?.writeText(message);
                setCopied(true);
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? "Copied" : "Copy message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CustomRuleDialog({
  open,
  onOpenChange,
  event,
  onUse,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  event: EventSetup;
  onUse: () => void;
}) {
  const [formula, setFormula] = useState("");
  const [result, setResult] = useState<"idle" | "testing" | "done">("idle");
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setResult("idle");
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Custom formula for {event.label.toLowerCase()}</DialogTitle>
          <DialogDescription>
            For values that need more than the usual cleanups. Write how to build the value from the
            event, then test it.
          </DialogDescription>
        </DialogHeader>
        <Input
          value={formula}
          onChange={(e) => {
            setFormula(e.target.value);
            setResult("idle");
          }}
          placeholder={`split(${event.keys[0]?.path ?? "value"}, "?")[0]`}
          className="font-mono text-sm"
        />
        <div className="min-h-6 text-sm" aria-live="polite">
          {result === "testing" && (
            <span className="flex items-center gap-2 text-muted-foreground">
              <RefreshCw className="size-4 animate-spin" aria-hidden /> Testing on your last 30 days…
            </span>
          )}
          {result === "done" && (
            <span className="text-foreground">
              Links <strong>{CUSTOM_RATE}%</strong> of {event.label.toLowerCase()}.
            </span>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={!formula.trim() || result === "testing"}
            onClick={() => {
              setResult("testing");
              setTimeout(() => setResult("done"), 900);
            }}
          >
            Test formula
          </Button>
          <Button disabled={result !== "done"} onClick={onUse}>
            Use this formula
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
