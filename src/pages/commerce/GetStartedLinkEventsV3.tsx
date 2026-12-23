/**
 * Commerce → Get started → "Link events to products" — VERSION 3 (merge).
 * V2's guided flow and card layout + V1's "How we link them" controls, with the outcome
 * shown visually: product tiles whose views, add to cart events and sales fill in live as the
 * links change. Rendered as the results phase of the flow in GetStartedLinkEventsPage.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Check, ChevronDown, Package, X } from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ESTIMATE_COVERAGE,
  GOOD_RATE,
  MIN_EVENTS,
  OK_RATE,
  PREVIEW_PRODUCTS,
  eventsFor,
  rateFor,
  type EventId,
  type EventSetup,
  type Rule,
  type ScenarioId,
} from "@/data/commerceEventLinking";
import {
  CUSTOM_KEY,
  CUSTOM_RATE,
  EVENT_ICON,
  LinkableBody,
  NEEDS_ATTENTION,
  NoProductInfoBody,
  NotReceivedBody,
  SkippedBody,
  StateBadge,
  fmt,
  type EventStatus,
} from "./GetStartedLinkEventsV1";

type Summary = { label: string; value: string; ok: boolean }[];
type Statuses = Record<EventId, EventStatus>;
type MetricId = "views" | "carts" | "purchases";

const METRIC_OF: Record<EventId, MetricId> = { view: "views", cart: "carts", purchase: "purchases" };
const METRIC_LABEL: Record<MetricId, string> = { views: "Views", carts: "Add to cart", purchases: "Sales" };
const FEATURES: { label: string; needs: EventId }[] = [
  { label: "Trending", needs: "view" },
  { label: "Popular in search", needs: "view" },
  { label: "Bought together", needs: "cart" },
  { label: "Best sellers", needs: "purchase" },
  { label: "Sort by revenue", needs: "purchase" },
];

const hasNumbers = (s: EventStatus) =>
  s.state === "estimated" || (["good", "improve", "low", "tooFew"].includes(s.state) && s.rate > 0);

/** What a product shows for one metric under the current links (undefined = no data). */
function metricValue(raw: number, s: EventStatus): { value: number; estimated: boolean } | undefined {
  if (s.state === "estimated") return { value: Math.round((raw * ESTIMATE_COVERAGE) / 100), estimated: true };
  if (!hasNumbers(s)) return undefined;
  return { value: Math.round((raw * s.rate) / 100), estimated: false };
}

const MAX: Record<MetricId, number> = {
  views: Math.max(...PREVIEW_PRODUCTS.map((p) => p.views)),
  carts: Math.max(...PREVIEW_PRODUCTS.map((p) => p.carts)),
  purchases: Math.max(...PREVIEW_PRODUCTS.map((p) => p.purchases)),
};

/* ------------------------------------------------------------------ */

export default function LinkAndSeeResults({
  scenario,
  onSave,
  onLater,
}: {
  scenario: ScenarioId;
  onSave: (summary: Summary) => void;
  onLater: () => void;
}) {
  const events = useMemo(() => eventsFor(scenario), [scenario]);
  const initialRules = useMemo(
    () =>
      Object.fromEntries(events.filter((e) => e.detected).map((e) => [e.id, e.detected!])) as Partial<
        Record<EventId, Rule>
      >,
    [events]
  );
  const [rules, setRules] = useState(initialRules);
  const [testing, setTesting] = useState<Partial<Record<EventId, boolean>>>({});
  const [estimate, setEstimate] = useState(false);
  const [skipped, setSkipped] = useState<Partial<Record<EventId, boolean>>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const statusFor = (
    e: EventSetup,
    r: Partial<Record<EventId, Rule>>,
    est: boolean,
    skip: Partial<Record<EventId, boolean>>
  ): EventStatus => {
    const rule = r[e.id];
    const rate = !rule ? 0 : rule.key === CUSTOM_KEY ? CUSTOM_RATE : rateFor(e, rule);
    if (skip[e.id]) return { state: "skipped", rate };
    if (e.volume === 0) return { state: "notReceived", rate: 0 };
    if (e.keys.length === 0) return { state: est ? "estimated" : "noProductInfo", rate: 0 };
    if (e.volume < MIN_EVENTS) return { state: "tooFew", rate };
    if (rate >= GOOD_RATE) return { state: "good", rate };
    if (rate >= OK_RATE) return { state: "improve", rate };
    return { state: "low", rate };
  };
  const toStatuses = (r: Partial<Record<EventId, Rule>>, est: boolean, skip: Partial<Record<EventId, boolean>>) =>
    Object.fromEntries(events.map((e) => [e.id, statusFor(e, r, est, skip)])) as Statuses;

  const statuses = toStatuses(rules, estimate, skipped);
  /** What products would get with the rules we detected: the "before" for every delta. */
  const baseline = useMemo(() => toStatuses(initialRules, false, {}), [initialRules]); // eslint-disable-line react-hooks/exhaustive-deps
  const cartUsable = ["good", "improve"].includes(statuses.cart.state);

  const changeRule = (id: EventId, rule: Rule) => {
    setRules((r) => ({ ...r, [id]: rule }));
    setTesting((t) => ({ ...t, [id]: true }));
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => setTesting((t) => ({ ...t, [id]: false })), 900);
  };

  const [open, setOpen] = useState<Partial<Record<EventId, boolean>>>(() =>
    Object.fromEntries(
      events.map((e) => [e.id, NEEDS_ATTENTION.includes(statusFor(e, initialRules, false, {}).state)])
    )
  );

  const save = () =>
    onSave(
      events.map((e) => {
        const st = statuses[e.id];
        const value =
          st.state === "estimated"
            ? `~${ESTIMATE_COVERAGE}% estimated from add to cart events until orders list their products`
            : st.state === "noProductInfo"
              ? "Waiting on your tech team to add products to orders"
              : st.state === "notReceived"
                ? "Not received yet"
                : st.state === "skipped"
                  ? "Skipped"
                  : `${st.rate}% linked`;
        return { label: e.label, value, ok: hasNumbers(st) };
      })
    );

  return (
    <div className="space-y-8">
      <OutcomeCard statuses={statuses} baseline={baseline} />

      <section aria-labelledby="links-heading" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 id="links-heading" className="text-base font-semibold text-foreground">
            How each event is linked
          </h2>
          <p className="text-xs text-muted-foreground">Change a link and watch your products update</p>
        </div>
        {events.map((e) => (
          <EventPanel
            key={e.id}
            event={e}
            status={statuses[e.id]}
            baseline={baseline[e.id]}
            open={!!open[e.id]}
            onToggle={() => setOpen((o) => ({ ...o, [e.id]: !o[e.id] }))}
          >
            {statuses[e.id].state === "skipped" ? (
              <SkippedBody event={e} onUndo={() => setSkipped((s) => ({ ...s, [e.id]: false }))} />
            ) : statuses[e.id].state === "notReceived" ? (
              <NotReceivedBody event={e} onSkip={() => setSkipped((s) => ({ ...s, [e.id]: true }))} />
            ) : statuses[e.id].state === "noProductInfo" || statuses[e.id].state === "estimated" ? (
              <NoProductInfoBody
                event={e}
                estimate={estimate}
                cartUsable={cartUsable}
                onEstimateChange={setEstimate}
              />
            ) : rules[e.id] ? (
              <LinkableBody
                event={e}
                status={statuses[e.id]}
                rule={rules[e.id]!}
                testing={!!testing[e.id]}
                onRuleChange={(r) => changeRule(e.id, r)}
              />
            ) : null}
          </EventPanel>
        ))}
      </section>

      <div className="flex items-center gap-3">
        <Button onClick={save}>Save and continue</Button>
        <Button variant="ghost" onClick={onLater}>
          Do this later
        </Button>
      </div>
    </div>
  );
}

/* ---------- The outcome: products with their numbers ---------- */

function OutcomeCard({ statuses, baseline }: { statuses: Statuses; baseline: Statuses }) {
  const flowing = (Object.keys(METRIC_OF) as EventId[]).filter((id) => hasNumbers(statuses[id])).length;
  return (
    <section className="rounded-xl border border-border bg-background p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">What your products get</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            {flowing === 3
              ? "Every product gets views, add to cart events and sales"
              : flowing === 0
                ? "Your products don’t get any numbers yet"
                : `Your products get ${flowing} of 3 numbers`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A preview of three of your 4,860 products, last 30 days, with the links below.
          </p>
        </div>
      </div>

      <ul className="mt-6 grid grid-cols-3 gap-4">
        {PREVIEW_PRODUCTS.map((p) => (
          <li key={p.name} className="rounded-lg border border-border p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
                <Package className="size-4 text-muted-foreground" aria-hidden />
              </span>
              <p className="min-w-0 text-sm font-medium leading-snug text-foreground">{p.name}</p>
            </div>
            <dl className="mt-4 space-y-3">
              {(["view", "cart", "purchase"] as EventId[]).map((id) => {
                const m = METRIC_OF[id];
                const now = metricValue(p[m], statuses[id]);
                const before = metricValue(p[m], baseline[id]);
                return (
                  <MetricRow
                    key={id}
                    label={METRIC_LABEL[m]}
                    value={now}
                    delta={now ? now.value - (before?.value ?? 0) : 0}
                    max={MAX[m]}
                  />
                );
              })}
            </dl>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <span className="mr-1 text-xs font-medium text-muted-foreground">Turns on</span>
        {FEATURES.map((f) => {
          const on = hasNumbers(statuses[f.needs]);
          return (
            <span
              key={f.label}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs",
                on ? "bg-success-bg text-success-fg" : "border border-dashed border-border text-muted-foreground"
              )}
            >
              {on ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
              {f.label}
            </span>
          );
        })}
      </div>
    </section>
  );
}

function MetricRow({
  label,
  value,
  delta,
  max,
}: {
  label: string;
  value?: { value: number; estimated: boolean };
  delta: number;
  max: number;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <dt className="min-w-0 truncate text-muted-foreground" title={label}>{label}</dt>
        <dd className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
          {delta > 0 && (
            <span className="inline-flex items-center text-[11px] font-medium text-success-fg">
              <ArrowUp className="size-3" aria-hidden />
              {fmt(delta)}
            </span>
          )}
          {value ? (
            <span className="text-sm font-semibold text-foreground">
              {value.estimated && "~"}
              {fmt(value.value)}
            </span>
          ) : (
            <span className="text-muted-foreground">No data</span>
          )}
        </dd>
      </div>
      <div
        className={cn(
          "mt-1.5 h-1.5 overflow-hidden rounded-full",
          value ? "bg-muted" : "border border-dashed border-border"
        )}
        aria-hidden
      >
        {value && (
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-700",
              value.estimated ? "bg-muted-foreground/50" : "bg-foreground"
            )}
            style={{ width: `${Math.max(2, (value.value / max) * 100)}%` }}
          />
        )}
      </div>
    </div>
  );
}

/* ---------- One event, as a collapsible card ---------- */

function EventPanel({
  event,
  status,
  baseline,
  open,
  onToggle,
  children,
}: {
  event: EventSetup;
  status: EventStatus;
  baseline: EventStatus;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const Icon = EVENT_ICON[event.id];
  const showRate = ["good", "improve", "low", "tooFew"].includes(status.state);
  const m = METRIC_OF[event.id];
  return (
    <section
      id={`event-${event.id}`}
      className="scroll-mt-6 overflow-hidden rounded-xl border border-border bg-background"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/40"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Icon className="size-4 text-foreground" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-foreground">{event.label}</span>
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              {event.rawName}
            </code>
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Gives every product its {METRIC_LABEL[m].toLowerCase()} · used for {event.powers.toLowerCase()}
          </span>
        </span>
        {showRate && (
          <span className="shrink-0 text-sm tabular-nums text-foreground">
            {status.rate}%<span className="text-muted-foreground"> linked</span>
          </span>
        )}
        <StateBadge state={status.state} />
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <>
          <div className="border-t border-border px-5 py-5">{children}</div>
          <ProductStrip event={event} status={status} baseline={baseline} />
        </>
      )}
    </section>
  );
}

/** Inside an open card: this event's number on each preview product, right where you edit. */
function ProductStrip({ event, status, baseline }: { event: EventSetup; status: EventStatus; baseline: EventStatus }) {
  const m = METRIC_OF[event.id];
  return (
    <div className="border-t border-border bg-muted/40 px-5 py-4">
      <p className="mb-3 text-xs font-medium text-muted-foreground">
        {METRIC_LABEL[m]} on your products with this link
      </p>
      <dl className="grid grid-cols-3 gap-4">
        {PREVIEW_PRODUCTS.map((p) => {
          const now = metricValue(p[m], status);
          const before = metricValue(p[m], baseline);
          return (
            <div key={p.name} className="min-w-0">
              <MetricRow
                label={p.name}
                value={now}
                delta={now ? now.value - (before?.value ?? 0) : 0}
                max={MAX[m]}
              />
            </div>
          );
        })}
      </dl>
    </div>
  );
}
