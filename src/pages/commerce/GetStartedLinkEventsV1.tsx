/**
 * Commerce → Get started → "Link events to products" — VERSION 1 (the original per-event
 * card layout, kept for comparison). Rendered by GetStartedLinkEventsPage's version switch.
 * Matches shopper events (views, add to cart events, purchases) to catalog products so every
 * product gets its own numbers. Rules are detected automatically and re-tested on every
 * change. Dummy data in src/data/commerceEventLinking.ts; a "Preview" select switches
 * between store scenarios so every state can be reviewed.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Eye,
  Lightbulb,
  Plug,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  X,
} from "@/components/icons/protoLucide";
import { Badge, type BadgeTone } from "@/components/ui/badge";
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
  PREVIEW_PRODUCTS,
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

export const CUSTOM_KEY = "__custom";
export const CUSTOM_RATE = 91;
export const fmt = (n: number) => n.toLocaleString("en-US");

export const EVENT_ICON: Record<EventId, typeof Eye> = {
  view: Eye,
  cart: ShoppingCart,
  purchase: Receipt,
};

export type LinkState =
  | "good"
  | "improve"
  | "low"
  | "noProductInfo"
  | "notReceived"
  | "tooFew"
  | "estimated"
  | "skipped";

export const STATE_BADGE: Record<LinkState, { label: string; tone: BadgeTone }> = {
  good: { label: "Linked well", tone: "green" },
  improve: { label: "Can improve", tone: "amber" },
  low: { label: "Few linked", tone: "cherry" },
  noProductInfo: { label: "No products in events", tone: "cherry" },
  notReceived: { label: "Not received", tone: "cherry" },
  tooFew: { label: "Not enough data yet", tone: "neutral" },
  estimated: { label: "Estimated", tone: "ocean" },
  skipped: { label: "Skipped", tone: "neutral" },
};

export const NEEDS_ATTENTION: LinkState[] = ["improve", "low", "noProductInfo", "notReceived"];

/* ------------------------------------------------------------------ */

export default function LinkEventsV1() {
  const [scenario, setScenario] = useState<ScenarioId>("typical");

  return (
    <div className="px-12 pb-16 pt-10">
      <div className="mb-10 flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-sm text-muted-foreground">Get started · Step 4 of 7</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Link shopper events to your products
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your analytics tells us what shoppers do. Your catalog lists what you sell. We match
            the two, so every product gets its own views, add to cart events and sales.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Preview</span>
          <Select value={scenario} onValueChange={(v) => setScenario(v as ScenarioId)}>
            <SelectTrigger className="h-8 w-56 text-xs">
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

      <div className="grid grid-cols-[232px_minmax(0,1fr)] gap-12">
        <StepsList analyticsConnected={scenario !== "noAnalytics"} />
        <div className="min-w-0">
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
    { label: "Link events to products", current: true },
    { label: "Choose what to turn on" },
    { label: "Add to your store" },
    { label: "Go live" },
  ];
  return (
    <nav aria-label="Get started steps" className="sticky top-6 self-start">
      <ol className="space-y-1">
        {steps.map((s, i) => (
          <li
            key={s.label}
            aria-current={s.current ? "step" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm",
              s.current ? "bg-muted font-medium text-foreground" : "text-muted-foreground"
            )}
          >
            {s.done ? (
              <CheckCircle2 className="size-4 shrink-0 text-foreground" aria-label="Done" />
            ) : (
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full border text-[10px]",
                  s.current ? "border-foreground text-foreground" : "border-border"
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
    { label: "Add to cart", detail: "Trying 2 values on 4,210 events" },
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
        We compare the values in your last 30 days of events with the 4,860 products in your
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

export interface EventStatus {
  state: LinkState;
  rate: number;
}

function LinkingResults({ scenario }: { scenario: ScenarioId }) {
  const events = useMemo(() => eventsFor(scenario), [scenario]);
  const [rules, setRules] = useState<Partial<Record<EventId, Rule>>>(() =>
    Object.fromEntries(events.filter((e) => e.detected).map((e) => [e.id, e.detected!]))
  );
  const [testing, setTesting] = useState<Partial<Record<EventId, boolean>>>({});
  const [estimate, setEstimate] = useState(false);
  const [skipped, setSkipped] = useState<Partial<Record<EventId, boolean>>>({});
  const [saved, setSaved] = useState(false);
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

  const changeRule = (id: EventId, rule: Rule) => {
    setRules((r) => ({ ...r, [id]: rule }));
    setSaved(false);
    setTesting((t) => ({ ...t, [id]: true }));
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => setTesting((t) => ({ ...t, [id]: false })), 900);
  };

  const attention = events.filter((e) => NEEDS_ATTENTION.includes(statuses[e.id].state));

  return (
    <div className="space-y-8">
      <Summary
        events={events}
        statuses={statuses}
        attentionCount={attention.length}
        onJump={(id) =>
          document.getElementById(`event-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      />

      {events.map((e) => (
        <EventCard
          key={e.id}
          event={e}
          status={statuses[e.id]}
          rule={rules[e.id]}
          testing={!!testing[e.id]}
          onRuleChange={(r) => changeRule(e.id, r)}
          estimate={estimate}
          cartUsable={cartUsable}
          onEstimateChange={(v) => {
            setEstimate(v);
            setSaved(false);
          }}
          onSkip={(v) => setSkipped((s) => ({ ...s, [e.id]: v }))}
        />
      ))}

      <ProductsPreview statuses={statuses} />

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
        <p className="max-w-lg text-sm text-muted-foreground">
          {saved
            ? "Saved. We check your events again every day and tell you if a match rate drops."
            : attention.length > 0
              ? "You can continue now and fix the rest later. Products only get the numbers that are linked."
              : "All set. We’ll check your events again every day."}
        </p>
        <div className="flex items-center gap-2">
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

/* ------------------------------------------------------------------ */

function Summary({
  events,
  statuses,
  attentionCount,
  onJump,
}: {
  events: EventSetup[];
  statuses: Record<EventId, EventStatus>;
  attentionCount: number;
  onJump: (id: EventId) => void;
}) {
  return (
    <section className="rounded-xl border border-border bg-background p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">
          {attentionCount === 0
            ? "Your events are linked to your products"
            : `${attentionCount} of ${events.length} events need a look`}
        </h2>
        <p className="text-xs text-muted-foreground">Checked on the last 30 days · Today, 10:42</p>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-4">
        {events.map((e) => {
          const s = statuses[e.id];
          const Icon = EVENT_ICON[e.id];
          const showRate = ["good", "improve", "low", "tooFew"].includes(s.state);
          return (
            <button
              key={e.id}
              type="button"
              onClick={() => onJump(e.id)}
              className="rounded-lg border border-border p-4 text-left transition-colors hover:bg-muted"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <Icon className="size-4" aria-hidden />
                {e.label}
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
                {showRate ? `${s.rate}%` : s.state === "estimated" ? `~${ESTIMATE_COVERAGE}%` : "—"}
              </p>
              <div className="mt-2">
                <StateBadge state={s.state} />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function StateBadge({ state }: { state: LinkState }) {
  const b = STATE_BADGE[state];
  return (
    <Badge tone={b.tone} size="md">
      {b.label}
    </Badge>
  );
}

export function RateMeter({ rate, state }: { rate: number; state: LinkState }) {
  const fill =
    state === "good"
      ? "bg-success-solid"
      : state === "improve"
        ? "bg-warning-solid"
        : state === "low"
          ? "bg-danger-fg"
          : "bg-muted-foreground";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className={cn("h-full rounded-full transition-[width] duration-500", fill)} style={{ width: `${rate}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function EventCard({
  event,
  status,
  rule,
  testing,
  onRuleChange,
  estimate,
  cartUsable,
  onEstimateChange,
  onSkip,
}: {
  event: EventSetup;
  status: EventStatus;
  rule?: Rule;
  testing: boolean;
  onRuleChange: (r: Rule) => void;
  estimate: boolean;
  cartUsable: boolean;
  onEstimateChange: (v: boolean) => void;
  onSkip: (v: boolean) => void;
}) {
  const Icon = EVENT_ICON[event.id];
  return (
    <section
      id={`event-${event.id}`}
      className="scroll-mt-6 overflow-hidden rounded-xl border border-border bg-background"
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-6 py-5">
        <div className="flex items-start gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-muted">
            <Icon className="size-4 text-foreground" aria-hidden />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-foreground">{event.label}</h3>
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                {event.rawName}
              </code>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">Used for {event.powers.toLowerCase()}</p>
          </div>
        </div>
        <StateBadge state={status.state} />
      </header>

      <div className="px-6 py-6">
        {status.state === "skipped" ? (
          <SkippedBody event={event} onUndo={() => onSkip(false)} />
        ) : status.state === "notReceived" ? (
          <NotReceivedBody event={event} onSkip={() => onSkip(true)} />
        ) : status.state === "noProductInfo" || status.state === "estimated" ? (
          <NoProductInfoBody
            event={event}
            estimate={estimate}
            cartUsable={cartUsable}
            onEstimateChange={onEstimateChange}
          />
        ) : rule ? (
          <LinkableBody
            event={event}
            status={status}
            rule={rule}
            testing={testing}
            onRuleChange={onRuleChange}
          />
        ) : null}
      </div>
    </section>
  );
}

/* ---------- Linkable: rule, result, suggestion, examples ---------- */

export function LinkableBody({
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
  const [dismissed, setDismissed] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const isCustom = rule.key === CUSTOM_KEY;
  const key = event.keys.find((k) => k.id === rule.key);
  const best = bestRule(event);
  const suggestion =
    !isCustom && best && best.rate - status.rate >= 5 && !dismissed && status.state !== "tooFew"
      ? best
      : undefined;
  const isDetected =
    event.detected &&
    rule.key === event.detected.key &&
    rule.field === event.detected.field &&
    rule.cleanups.length === event.detected.cleanups.length;
  const linked = Math.round((event.volume * status.rate) / 100);
  const availableCleanups = (Object.keys(key?.gains ?? {}) as CleanupId[]).filter(
    (c) => !rule.cleanups.includes(c)
  );

  return (
    <div className="space-y-6">
      {/* Rule */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-medium text-foreground">How we link them</p>
          <div className="flex items-center gap-1">
            {!isDetected && event.detected && (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => onRuleChange(event.detected!)}
              >
                <RotateCcw aria-hidden /> Back to detected rule
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] gap-4 rounded-lg bg-muted/50 p-4">
          <RuleColumn label="Value in the event">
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
              <SelectTrigger className="h-9 bg-background">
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
                {isCustom && <SelectItem value={CUSTOM_KEY}>Custom rule</SelectItem>}
                <SelectSeparator />
                <SelectItem value="__open_custom">Write a custom rule…</SelectItem>
              </SelectContent>
            </Select>
            <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground">
              {isCustom ? "custom formula" : key?.path}
            </p>
          </RuleColumn>

          <RuleColumn label="Clean it up">
            <div className="flex min-h-9 flex-wrap items-center gap-1.5">
              {rule.cleanups.map((c) => (
                <span
                  key={c}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background pl-2 pr-1 text-xs text-foreground"
                  title={CLEANUPS[c].detail}
                >
                  {CLEANUPS[c].label}
                  <button
                    type="button"
                    aria-label={`Remove ${CLEANUPS[c].label}`}
                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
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
                <span className="text-xs text-muted-foreground">None needed</span>
              )}
            </div>
          </RuleColumn>

          <RuleColumn label="Matches in your catalog">
            <Select value={rule.field} onValueChange={(v) => onRuleChange({ ...rule, field: v as CatalogField })}>
              <SelectTrigger className="h-9 bg-background">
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
          </RuleColumn>
        </div>
      </div>

      {/* Result */}
      <div aria-live="polite">
        {testing ? (
          <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden />
            Testing on your last 30 days of events…
          </div>
        ) : status.state === "tooFew" ? (
          <div className="rounded-lg border border-border p-4">
            <p className="text-sm text-foreground">
              Only {fmt(event.volume)} {event.label.toLowerCase()} in the last 30 days. We need at least{" "}
              {MIN_EVENTS} to measure this reliably.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              The rule is saved and already in use. So far {status.rate}% are linked. We’ll measure again
              each day as data comes in.
            </p>
          </div>
        ) : (
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-4">
              <p className="text-sm text-foreground">
                <span className="text-xl font-semibold tracking-tight">{status.rate}%</span>{" "}
                <span className="text-muted-foreground">
                  linked · {fmt(linked)} of {fmt(event.volume)} events
                </span>
              </p>
              {status.rate === 0 && (
                <span className="flex items-center gap-1 text-xs text-danger-fg">
                  <AlertCircle className="size-3.5" aria-hidden /> These values never match that catalog field
                </span>
              )}
            </div>
            <RateMeter rate={status.rate} state={status.state} />
          </div>
        )}
      </div>

      {/* Suggestion */}
      {suggestion && !testing && (
        <Suggestion
          event={event}
          current={rule}
          rate={status.rate}
          best={suggestion}
          onApply={() => onRuleChange(suggestion.rule)}
          onDismiss={() => setDismissed(true)}
        />
      )}

      {!suggestion && !testing && status.state === "low" && (
        <div className="rounded-lg border border-border p-4 text-sm">
          <p className="font-medium text-foreground">We couldn’t find a better match</p>
          <p className="mt-1 text-muted-foreground">
            None of the values in these events match your catalog well. Write a custom rule, or ask
            your tech team to send the product ID in each event.
          </p>
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setCustomOpen(true)}>
              Write a custom rule
            </Button>
            <CopyMessageButton message={TECH_MESSAGE} label="Copy message for tech" />
          </div>
        </div>
      )}

      {/* Examples */}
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

function RuleColumn({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Suggestion({
  event,
  current,
  rate,
  best,
  onApply,
  onDismiss,
}: {
  event: EventSetup;
  current: Rule;
  rate: number;
  best: { rule: Rule; rate: number };
  onApply: () => void;
  onDismiss: () => void;
}) {
  const changes: string[] = [];
  if (best.rule.key !== current.key)
    changes.push(`Use the ${event.keys.find((k) => k.id === best.rule.key)?.label.toLowerCase()} instead`);
  if (best.rule.field !== current.field)
    changes.push(`Match it to the ${CATALOG_FIELDS.find((f) => f.id === best.rule.field)?.label.toLowerCase()}`);
  best.rule.cleanups
    .filter((c) => !current.cleanups.includes(c))
    .forEach((c) => changes.push(`${CLEANUPS[c].label}: ${CLEANUPS[c].detail.charAt(0).toLowerCase()}${CLEANUPS[c].detail.slice(1)}`));
  const extra = Math.round((event.volume * (best.rate - rate)) / 100);

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4">
      <div className="flex items-start gap-3">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground">
            Link {best.rate}% instead of {rate}%
            <span className="font-normal text-muted-foreground"> · {fmt(extra)} more events</span>
          </p>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {changes.map((c) => (
              <li key={c} className="flex gap-2">
                <span aria-hidden>·</span>
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Measured on your last 30 days of events.</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={onApply}>
              Apply
            </Button>
            <Button size="sm" variant="ghost" onClick={onDismiss}>
              Keep my rule
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Examples({ event, rule, isCustom }: { event: EventSetup; rule: Rule; isCustom: boolean }) {
  const linked = event.samples.filter((s) => isCustom ? !s.reason : sampleLinks(s, rule)).slice(0, 3);
  const notLinked = event.samples.filter((s) => !(isCustom ? !s.reason : sampleLinks(s, rule))).slice(0, 3);
  return (
    <div className="grid grid-cols-2 gap-4">
      <ExampleList title="Linked" items={linked.map((s) => ({ value: s.value, result: s.product, ok: true }))} />
      <ExampleList
        title="Not linked"
        empty="Every example links."
        items={notLinked.map((s) => ({
          value: s.value,
          result:
            s.reason ??
            (s.needs && s.needs in CLEANUPS
              ? `Links with “${CLEANUPS[s.needs as CleanupId].label.toLowerCase()}”`
              : `Links if matched to ${CATALOG_FIELDS.find((f) => f.id === s.needs)?.label.toLowerCase()}`),
          ok: false,
        }))}
      />
    </div>
  );
}

function ExampleList({
  title,
  items,
  empty,
}: {
  title: string;
  items: { value: string; result: string; ok: boolean }[];
  empty?: string;
}) {
  return (
    <div className="rounded-lg border border-border">
      <p className="border-b border-border px-4 py-2.5 text-xs font-medium text-muted-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">{empty ?? "None"}</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((i) => (
            <li key={i.value} className="px-4 py-3">
              <p className="truncate font-mono text-xs text-muted-foreground">{i.value}</p>
              <p
                className={cn(
                  "mt-1 flex items-center gap-1.5 text-sm",
                  i.ok ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {i.ok ? (
                  <Check className="size-3.5 shrink-0 text-success-fg" aria-hidden />
                ) : (
                  <X className="size-3.5 shrink-0" aria-hidden />
                )}
                <span className="truncate">{i.result}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Purchases without products ---------- */

export function NoProductInfoBody({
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

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-foreground">
          We received {fmt(event.volume)} {event.label.toLowerCase()}, but none of them say which products
          were bought, so sales can’t be counted per product.
        </p>
        <div className="mt-3 rounded-lg border border-border">
          {event.samples.slice(0, 2).map((s) => (
            <div key={s.value} className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 last:border-0">
              <span className="font-mono text-xs text-muted-foreground">{s.value}</span>
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <X className="size-3.5" aria-hidden /> {s.reason}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col rounded-lg border border-border p-4">
          <p className="text-sm font-medium text-foreground">Fix it at the source</p>
          <p className="mt-1 flex-1 text-sm text-muted-foreground">
            Your tech team adds the product ID to each order line. Usually a small change in the
            analytics setup.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <CopyMessageButton message={TECH_MESSAGE} label="Copy message for tech" primary />
            <Button variant="ghost" size="sm" onClick={recheck} disabled={checking}>
              <RefreshCw className={cn(checking && "animate-spin")} aria-hidden />
              {checking ? "Checking…" : "Check again"}
            </Button>
          </div>
          {checkedAt && !checking && (
            <p className="mt-2 text-xs text-muted-foreground">
              Checked {checkedAt}: still no products in purchase events.
            </p>
          )}
        </div>

        <div className="flex flex-col rounded-lg border border-border p-4">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Estimate from add to cart events meanwhile</p>
            <Switch
              checked={estimate}
              onCheckedChange={onEstimateChange}
              disabled={!cartUsable}
              aria-label="Estimate purchases from add to cart events"
            />
          </div>
          <p className="mt-1 flex-1 text-sm text-muted-foreground">
            {cartUsable
              ? `When a visit ends in an order, we count the products added to cart in that visit as bought. About ${ESTIMATE_COVERAGE}% of orders can be estimated this way.`
              : "Needs add to cart events to be linked first. Fix them above to turn this on."}
          </p>
          {estimate && (
            <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Badge tone="ocean" size="sm" className="shrink-0">
                Estimated
              </Badge>
              is shown next to these numbers everywhere, and they stop as soon as real data arrives.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Event not tracked ---------- */

export function NotReceivedBody({ event, onSkip }: { event: EventSetup; onSkip: () => void }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-foreground">
        We haven’t received any <code className="font-mono text-xs">{event.rawName}</code> events in the
        last 30 days.
      </p>
      <ul className="space-y-1.5 text-sm text-muted-foreground">
        <li>· Your analytics may not track this action yet.</li>
        <li>· It may be sent under another name, like <code className="font-mono text-xs">addToCart</code>.</li>
        <li>· Your store may not have it, for example if shoppers buy in one click.</li>
      </ul>
      <p className="text-sm text-muted-foreground">Without it, {event.powers.toLowerCase()} won’t be available.</p>
      <div className="flex flex-wrap gap-2">
        <CopyMessageButton
          message={`Hi team,\n\nWingify Commerce isn't receiving "${event.rawName}" events from our analytics. Could you check that this event is tracked, and that each one includes the product ID (item_id) from our product feed?\n\nThanks!`}
          label="Copy message for tech"
          primary
        />
        <Button variant="ghost" size="sm" onClick={onSkip}>
          My store doesn’t have this
        </Button>
      </div>
    </div>
  );
}

export function SkippedBody({ event, onUndo }: { event: EventSetup; onUndo: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-sm text-muted-foreground">
        Skipped. Features that need {event.label.toLowerCase()} stay off. We’ll tell you if these events
        start arriving.
      </p>
      <Button variant="ghost" size="sm" onClick={onUndo}>
        Undo
      </Button>
    </div>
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
          <DialogTitle>Custom rule for {event.label.toLowerCase()}</DialogTitle>
          <DialogDescription>
            For values that need more than the usual cleanups. Write how to build the key from the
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
            Test rule
          </Button>
          <Button disabled={result !== "done"} onClick={onUse}>
            Use this rule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- What products get ---------- */

function ProductsPreview({ statuses }: { statuses: Record<EventId, EventStatus> }) {
  const has = (id: EventId) => ["good", "improve", "low", "tooFew"].includes(statuses[id].state) && statuses[id].rate > 0;
  const estimated = statuses.purchase.state === "estimated";
  const purchasesOn = has("purchase") || estimated;
  const cols: { id: string; label: string; on: boolean }[] = [
    { id: "views", label: "Views", on: has("view") },
    { id: "carts", label: "Add to cart", on: has("cart") },
    { id: "purchases", label: "Purchases", on: purchasesOn },
    { id: "revenue", label: "Revenue", on: purchasesOn },
  ];
  return (
    <section className="rounded-xl border border-border bg-background">
      <div className="border-b border-border px-6 py-5">
        <h3 className="text-base font-semibold text-foreground">What your products get</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          New fields on every product in your catalog, for the last 30 days. Preview with today’s rules.
        </p>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="px-6 py-3 font-medium">Product</th>
            {cols.map((c) => (
              <th key={c.id} className="px-6 py-3 text-right font-medium">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border border-t border-border">
          {PREVIEW_PRODUCTS.map((p) => (
            <tr key={p.name}>
              <td className="px-6 py-3 text-foreground">{p.name}</td>
              {cols.map((c) => {
                const raw = p[c.id as keyof typeof p] as number;
                const isEst = estimated && (c.id === "purchases" || c.id === "revenue");
                const val = isEst ? Math.round((raw * ESTIMATE_COVERAGE) / 100) : raw;
                return (
                  <td key={c.id} className="px-6 py-3 text-right tabular-nums">
                    {!c.on ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-foreground">
                        {isEst && "~"}
                        {c.id === "revenue" ? `€${fmt(val)}` : fmt(val)}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {estimated && (
        <p className="flex items-center gap-2 border-t border-border px-6 py-3 text-xs text-muted-foreground">
          <Badge tone="ocean" size="sm" className="shrink-0">
            Estimated
          </Badge>
          “~” numbers are rebuilt from add to cart events, not real orders.
        </p>
      )}
    </section>
  );
}
