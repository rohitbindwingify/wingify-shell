/**
 * Commerce → Get started → "Link events to products" — VERSION 4 · Live storefront.
 * Reimagined from scratch. One screen, four moments:
 *   1. idle     – the three shopper signals (looked at, wanted, bought) are drawn as wires
 *                 from analytics to the Louis Vuitton catalog, not connected yet.
 *   2. linking  – "Connect the dots": each wire fills in turn and the storefront lights up.
 *   3. review   – open a wire to read and edit its rule as a sentence, checked live on
 *                 real events; the storefront preview shows what shoppers will see.
 *   4. live     – go live; the preview turns into the live storefront.
 * Dummy data in src/data/commerceEventLinking.ts (Louis Vuitton).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Copy,
  Eye,
  Flame,
  Link2Off,
  Plug,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  Sparkles,
  Trophy,
  Wand2,
  X,
} from "@/components/icons/protoLucide";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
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

/* ------------------------------------------------------------------ model */

type Phase = "idle" | "linking" | "review" | "live";
type State = "good" | "improve" | "low" | "tooFew" | "noProductInfo" | "estimated" | "notReceived" | "skipped";
type Status = { state: State; rate: number };
type Statuses = Record<EventId, Status>;

const CATALOG_SIZE = "4,860";
const fmt = (n: number) => n.toLocaleString("en-US");

/** Shopper-language name for each signal. */
const SIGNAL: Record<EventId, { verb: string; icon: typeof Eye; unit: string; metric: "views" | "carts" | "purchases" }> = {
  view: { verb: "Looked at", icon: Eye, unit: "views", metric: "views" },
  cart: { verb: "Wanted", icon: ShoppingCart, unit: "add-to-carts", metric: "carts" },
  purchase: { verb: "Bought", icon: Receipt, unit: "purchases", metric: "purchases" },
};

const PRICE: Record<string, number> = Object.fromEntries(
  PREVIEW_PRODUCTS.map((p) => [p.name, Math.round(p.revenue / p.purchases)])
);

const hasNumbers = (s: Status) =>
  s.state === "estimated" || (["good", "improve", "low", "tooFew"].includes(s.state) && s.rate > 0);

/* ---------- Rule extras: URL parameters + custom steps ---------- */

type ParamMode = "tracking" | "allExcept";
type Params = { on: boolean; mode: ParamMode; ignore: string[]; keep: string[] };
type Step =
  | { id: number; kind: "before"; sep: string }
  | { id: number; kind: "suffix"; suffix: string }
  | { id: number; kind: "replace"; from: string; to: string }
  | { id: number; kind: "variants" };
type Extras = { params: Params; steps: Step[] };

const TRACKING_PARAMS = ["utm_*", "gclid", "fbclid", "channable"];
const NO_EXTRAS: Extras = {
  params: { on: false, mode: "tracking", ignore: TRACKING_PARAMS, keep: [] },
  steps: [],
};
let stepSeq = 1;
const newStep = (kind: Step["kind"]): Step =>
  kind === "before"
    ? { id: stepSeq++, kind, sep: "-" }
    : kind === "suffix"
      ? { id: stepSeq++, kind, suffix: "_PART" }
      : kind === "replace"
        ? { id: stepSeq++, kind, from: "_", to: " " }
        : { id: stepSeq++, kind };

const STEP_LABEL: Record<Step["kind"], string> = {
  before: "Keep the part before",
  suffix: "Remove a suffix",
  replace: "Replace a character",
  variants: "One product, several keys",
};

const isUrlKey = (k?: { path: string }) => !!k && /location|url/i.test(k.path);

const show = (s: string) => (s === " " ? "space" : `“${s}”`);
function stepText(s: Step) {
  if (s.kind === "before") return `keep the part before ${show(s.sep)}`;
  if (s.kind === "suffix") return `remove ${show(s.suffix)} at the end`;
  if (s.kind === "replace") return `replace ${show(s.from)} with ${show(s.to)}`;
  return "match every size and variant of a product";
}

/** The rule the matcher actually runs, once URL parameters and custom steps are applied. */
function effectiveRule(e: EventSetup, rule: Rule, x: Extras): Rule {
  const c = new Set<CleanupId>(rule.cleanups.filter((v) => v !== "dropQuery"));
  if (x.params.on && (x.params.mode === "allExcept" || x.params.ignore.length > 0)) c.add("dropQuery");
  for (const s of x.steps) {
    if (s.kind === "before" && s.sep === "-") c.add("beforeDash");
    if (s.kind === "suffix" && s.suffix.startsWith("-")) c.add("beforeDash");
  }
  let field = rule.field;
  if (x.steps.some((s) => s.kind === "variants")) {
    const k = e.keys.find((y) => y.id === rule.key);
    if (k && (k.rates.variantSku ?? 0) > (k.rates[field] ?? 0)) field = "variantSku";
  }
  return { key: rule.key, field, cleanups: [...c] };
}

function stripParams(value: string, p: Params) {
  if (!p.on) return value;
  const [base, query] = value.split("?");
  if (query === undefined) return value;
  const matches = (name: string, list: string[]) =>
    list.some((l) => (l.endsWith("*") ? name.startsWith(l.slice(0, -1)) : name === l));
  const kept = query
    .split("&")
    .filter(Boolean)
    .filter((pair) => {
      const name = pair.split("=")[0];
      return p.mode === "tracking" ? !matches(name, p.ignore) : matches(name, p.keep);
    });
  return kept.length ? `${base}?${kept.join("&")}` : base;
}

/** What the value looks like after every cleanup and step, for before/after examples. */
function transform(value: string, rule: Rule, x: Extras) {
  let v = stripParams(value, x.params);
  if (rule.cleanups.includes("dropLocale")) v = v.replace(/\/[a-z]{2,3}-[a-z]{2}\//, "/");
  if (rule.cleanups.includes("beforeDash")) v = v.split("-")[0];
  for (const s of x.steps) {
    if (s.kind === "before" && s.sep) v = v.split(s.sep)[0];
    if (s.kind === "suffix" && s.suffix && v.endsWith(s.suffix)) v = v.slice(0, -s.suffix.length);
    if (s.kind === "replace" && s.from) v = v.split(s.from).join(s.to);
  }
  if (rule.cleanups.includes("lowercase")) v = v.toLowerCase();
  return v;
}

/** Turns a plain-language description into steps. Prototype stand-in for the Wingz formula flow. */
function wingzSteps(text: string): Step[] {
  const t = text.toLowerCase();
  const q = "[“”\"'‘’]?";
  const steps: Step[] = [];
  const before = t.match(new RegExp(`before (?:the |a )?${q}(\\S)${q}`));
  if (before) steps.push({ id: stepSeq++, kind: "before", sep: before[1] });
  const suffix = text.match(/(?:remove|drop|strip)\s+(?:the\s+)?[“"']?([_\-A-Za-z0-9]{2,})[”"']?\s*(?:suffix|at the end|from the end)?/i);
  if (suffix && !/^(the|a|tracking|every)$/i.test(suffix[1])) steps.push({ id: stepSeq++, kind: "suffix", suffix: suffix[1] });
  const replace = t.match(new RegExp(`replace ${q}(.)${q} (?:with|by) ${q}(space|.)${q}`));
  if (replace) steps.push({ id: stepSeq++, kind: "replace", from: replace[1], to: replace[2] === "space" ? " " : replace[2] });
  if (/size|variant|several|every colou?r/.test(t)) steps.push({ id: stepSeq++, kind: "variants" });
  return steps;
}

function statusFor(
  e: EventSetup,
  rule: Rule | undefined,
  estimate: boolean,
  skipped: boolean
): Status {
  const rate = rule ? rateFor(e, rule) : 0;
  if (skipped) return { state: "skipped", rate };
  if (e.volume === 0) return { state: "notReceived", rate: 0 };
  if (e.keys.length === 0) return { state: estimate ? "estimated" : "noProductInfo", rate: 0 };
  if (e.volume < MIN_EVENTS) return { state: "tooFew", rate };
  if (rate >= GOOD_RATE) return { state: "good", rate };
  if (rate >= OK_RATE) return { state: "improve", rate };
  return { state: "low", rate };
}

/** Metric a product shows under a status; undefined = no data. */
function metric(raw: number, s: Status | undefined) {
  if (!s) return undefined;
  if (s.state === "estimated") return { value: Math.round((raw * ESTIMATE_COVERAGE) / 100), estimated: true };
  if (!hasNumbers(s)) return undefined;
  return { value: Math.round((raw * s.rate) / 100), estimated: false };
}

/* ------------------------------------------------------------------ page */

type Embedded = {
  scenario: ScenarioId;
  entry: Phase;
  onBack: () => void;
  onLinked: () => void;
  onLive: () => void;
};

export default function LinkEventsV4({ embedded }: { embedded?: Embedded }) {
  if (embedded) {
    return (
      <Experience
        scenario={embedded.scenario}
        entry={embedded.entry}
        onRestart={embedded.onBack}
        onLinked={embedded.onLinked}
        onLive={embedded.onLive}
        embedded
      />
    );
  }
  return <Standalone />;
}

function Standalone() {
  const [scenario, setScenario] = useState<ScenarioId>("typical");
  const [entry, setEntry] = useState<Phase>("idle");
  const [run, setRun] = useState(0);

  const pick = (s: ScenarioId) => {
    setScenario(s);
    setEntry(s === "detecting" ? "linking" : "review");
    setRun((r) => r + 1);
  };

  return (
    <>
      <Experience key={`${scenario}-${run}`} scenario={scenario} entry={entry} onRestart={() => {
        setEntry("idle");
        setRun((r) => r + 1);
      }} />

      {/* Prototype-only: jump to a use case. Sits above the Version pill. */}
      <div className="fixed bottom-[68px] right-5 z-50 flex items-center gap-1 rounded-full border border-border bg-popover py-1 pl-4 pr-1 text-popover-foreground shadow-lg">
        <span className="text-xs text-muted-foreground">Use case</span>
        <Select value={scenario} onValueChange={(v) => pick(v as ScenarioId)}>
          <SelectTrigger className="h-8 w-44 rounded-full border-0 bg-transparent text-xs shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end" side="top">
            {SCENARIOS.map((s) => (
              <SelectItem key={s.id} value={s.id} className="text-xs">
                <span className="font-medium">{s.label}</span>
                <span className="block text-muted-foreground">{s.note}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

function Experience({
  scenario,
  entry,
  onRestart,
  onLinked,
  onLive,
  embedded,
}: {
  scenario: ScenarioId;
  entry: Phase;
  onRestart: () => void;
  onLinked?: () => void;
  onLive?: () => void;
  embedded?: boolean;
}) {
  const analytics = scenario !== "noAnalytics";
  const events = useMemo(() => eventsFor(scenario === "detecting" ? "typical" : scenario), [scenario]);
  const [phase, setPhase] = useState<Phase>(analytics ? entry : "idle");
  const [revealed, setRevealed] = useState(entry === "review" || entry === "live" ? 3 : 0);
  const [rules, setRules] = useState<Partial<Record<EventId, Rule>>>(() =>
    Object.fromEntries(events.filter((e) => e.detected).map((e) => [e.id, e.detected!]))
  );
  const [extras, setExtras] = useState<Partial<Record<EventId, Extras>>>({});
  const [estimate, setEstimate] = useState(false);
  const [skipped, setSkipped] = useState<Partial<Record<EventId, boolean>>>({});
  const [open, setOpen] = useState<EventId | null>(null);
  const [product, setProduct] = useState(0);

  const statuses = Object.fromEntries(
    events.map((e) => {
      const r = rules[e.id];
      return [e.id, statusFor(e, r ? effectiveRule(e, r, extras[e.id] ?? NO_EXTRAS) : undefined, estimate, !!skipped[e.id])];
    })
  ) as Statuses;

  /* Linking animation: one wire at a time, then open the first one that needs a look. */
  useEffect(() => {
    if (phase !== "linking") return;
    if (revealed >= events.length) {
      const t = setTimeout(() => {
        setPhase("review");
        onLinked?.();
        const first = events.find((e) => !["good"].includes(statuses[e.id].state));
        setOpen(first?.id ?? null);
      }, 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRevealed((n) => n + 1), revealed === 0 ? 500 : 1100);
    return () => clearTimeout(t);
  }, [phase, revealed, events]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = (i: number) => phase === "review" || phase === "live" || i < revealed;
  const visible = Object.fromEntries(
    events.map((e, i) => [e.id, shown(i) ? statuses[e.id] : undefined])
  ) as Record<EventId, Status | undefined>;

  const flowing = events.filter((e) => visible[e.id] && hasNumbers(visible[e.id]!)).length;
  const needsLook = events.filter((e) => ["improve", "low", "noProductInfo", "notReceived"].includes(statuses[e.id].state));

  return (
    <div className={embedded ? "" : "px-12 pb-28 pt-8"}>
      {/* Top: where this sits (the Getting started nav does the way back when embedded) */}
      <div className={cn("flex items-center gap-3 text-sm", embedded ? "mb-1" : "mb-8")}>
        {!embedded && (
          <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" onClick={onRestart}>
            <ArrowLeft aria-hidden /> Get started
          </Button>
        )}
        <span className="text-muted-foreground">Unleash algorithmic power · Step 2 of 2</span>
      </div>

      <header className={cn("max-w-3xl", embedded ? "mb-8" : "mb-10")}>
        <h1 className={cn("font-semibold tracking-tight text-foreground", embedded ? "text-2xl" : "text-3xl")}>
          {phase === "live" ? "Your products now have their own numbers" : "Give every Louis Vuitton product its own numbers"}
        </h1>
        {phase === "live" ? (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Every view, add-to-cart and sale on louisvuitton.com now lands on the right product, across all{" "}
            {CATALOG_SIZE} of them. We re-check every day.
          </p>
        ) : (
          <KnowGap events={events} />
        )}
      </header>

      <div className={cn("grid items-start", embedded ? "grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_320px]" : "grid-cols-[minmax(0,1fr)_400px] gap-10")}>
        {/* ------------- Left: the wiring ------------- */}
        <div className="min-w-0 space-y-6">
          {phase === "live" && <LiveBanner statuses={statuses} events={events} onReview={() => setPhase("review")} />}

          <section className="rounded-2xl border border-border bg-background">
            <div className="space-y-2.5 border-b border-border px-6 py-4 text-xs text-muted-foreground">
              <div className="flex items-center justify-between gap-4">
                <span>{analytics ? `Events from ${SOURCES.length} sources · last 30 days` : "Events"}</span>
                <span className="shrink-0">Louis Vuitton catalog · {CATALOG_SIZE} products</span>
              </div>
              {analytics ? (
                <span className="flex flex-wrap items-center gap-1.5">
                  {SOURCES.map((src) => (
                    <span
                      key={src.name}
                      title={`${src.name}: ${src.what}, ${src.share}% of events`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-0.5 text-foreground"
                    >
                      <span className="size-1.5 rounded-full bg-success-solid" aria-hidden />
                      {src.name}
                      <span className="text-muted-foreground">
                        {src.what} · {src.share}%
                      </span>
                    </span>
                  ))}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-muted-foreground/40" />
                  Analytics not connected
                </span>
              )}
            </div>

            <ul className="divide-y divide-border">
              {events.map((e, i) => (
                <li key={e.id}>
                  <Lane
                    event={e}
                    status={visible[e.id]}
                    rule={rules[e.id]}
                    active={phase === "linking" && i === revealed}
                    interactive={phase === "review"}
                    open={open === e.id && phase === "review"}
                    onToggle={() => setOpen((o) => (o === e.id ? null : e.id))}
                  />
                  {open === e.id && phase === "review" && (
                    <div className="border-t border-dashed border-border bg-muted/30 px-6 py-6">
                      <LaneDetail
                        event={e}
                        status={statuses[e.id]}
                        rule={rules[e.id]}
                        extras={extras[e.id] ?? NO_EXTRAS}
                        onExtras={(x) => setExtras((all) => ({ ...all, [e.id]: x }))}
                        estimate={estimate}
                        cartUsable={hasNumbers(statuses.cart)}
                        onRule={(r) => setRules((x) => ({ ...x, [e.id]: r }))}
                        onEstimate={setEstimate}
                        onSkip={(v) => setSkipped((s) => ({ ...s, [e.id]: v }))}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {/* Footer: the one action of the moment */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-6 py-5">
              {!analytics ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Connect your analytics first. We need shopper events before we can draw the wires.
                  </p>
                  <Button>
                    <Plug aria-hidden /> Connect analytics
                  </Button>
                </>
              ) : phase === "idle" ? (
                <>
                  <p className="max-w-md text-sm text-muted-foreground">
                    We try every value in your events against your catalog. Takes about 2 minutes, nothing
                    changes on louisvuitton.com.
                  </p>
                  <Button size="lg" onClick={() => setPhase("linking")}>
                    <Sparkles aria-hidden /> Connect the dots
                  </Button>
                </>
              ) : phase === "linking" ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <RefreshCw className="size-4 animate-spin" aria-hidden />
                  Matching {events[Math.min(revealed, events.length - 1)].label.toLowerCase()} to your products…
                </p>
              ) : phase === "review" ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    {flowing} of 3 signals reach your products
                    {needsLook.length > 0 && ` · ${needsLook.length} could be better, you can fix ${needsLook.length === 1 ? "it" : "them"} later`}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={onRestart}>
                      Do this later
                    </Button>
                    <Button
                      onClick={() => {
                        setPhase("live");
                        onLive?.();
                      }}
                      disabled={flowing === 0}
                    >
                      Go live <ArrowRight aria-hidden />
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">Next, choose where recommendations appear.</p>
                  <Button>
                    Next: turn on recommendations <ArrowRight aria-hidden />
                  </Button>
                </>
              )}
            </div>
          </section>
        </div>

        {/* ------------- Right: the storefront ------------- */}
        <aside className="space-y-3 xl:sticky xl:top-6">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {phase === "live" ? "Live on louisvuitton.com" : "Preview: your product page"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {phase === "live"
                ? "Shoppers now see these numbers and picks."
                : "Grey parts appear once their numbers are linked to the product."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">Product</span>
            <Select value={String(product)} onValueChange={(v) => setProduct(Number(v))}>
              <SelectTrigger className="h-8 bg-background text-xs" aria-label="Product to preview">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PREVIEW_PRODUCTS.map((p, i) => (
                  <SelectItem key={p.name} value={String(i)} className="text-xs">
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Storefront productIndex={product} visible={visible} live={phase === "live"} idle={phase === "idle"} />
        </aside>
      </div>
    </div>
  );
}

/** The whole idea in two lines: what we already see, and the one thing we don't. */
function KnowGap({ events }: { events: EventSetup[] }) {
  const n = (id: EventId) => fmt(events.find((e) => e.id === id)?.volume ?? 0);
  return (
    <div className="mt-5 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-background px-4 py-3.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CheckCircle2 className="size-3.5 text-success-fg" aria-hidden /> What we already know
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-foreground">
            This month shoppers viewed products <strong className="font-semibold">{n("view")}</strong> times, added to
            cart <strong className="font-semibold">{n("cart")}</strong> times and bought{" "}
            <strong className="font-semibold">{n("purchase")}</strong> times.
          </p>
        </div>
        <div className="rounded-xl border border-dashed border-border px-4 py-3.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CircleHelp className="size-3.5" aria-hidden /> What we don’t know yet
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-foreground">
            Which product they were for. We see that someone viewed a product, but not which one.
          </p>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        We match every view, add-to-cart and purchase to the product it was for, so each product in your catalog gets its own numbers.
      </p>
    </div>
  );
}

/** Connected analytics sources and their share of events (dummy). */
const SOURCES = [
  { name: "Google Analytics 4", what: "website", share: 68 },
  { name: "Segment", what: "mobile app", share: 24 },
  { name: "Salesforce Commerce", what: "orders", share: 8 },
];

/** How good a link is, in plain words. Thresholds: 90%+ ready, 60–89% works, below 60% needs a fix. */
const QUALITY: Record<State, { label: string; hint: string; tone: BadgeTone }> = {
  good: { label: "Ready to use", hint: "Almost every one finds its product", tone: "green" },
  improve: { label: "Works, could be better", hint: "Most find their product; a fix links more", tone: "amber" },
  low: { label: "Needs a fix", hint: "Too few find their product to be useful", tone: "cherry" },
  noProductInfo: { label: "Needs a fix", hint: "Nothing can be linked until this is fixed", tone: "cherry" },
  notReceived: { label: "Not tracked yet", hint: "We don’t receive these events", tone: "cherry" },
  tooFew: { label: "Too early to tell", hint: "Not enough data yet to judge", tone: "neutral" },
  estimated: { label: "Estimated for now", hint: "Rebuilt from add-to-carts until the real fix lands", tone: "ocean" },
  skipped: { label: "Skipped", hint: "Products won’t get this number", tone: "neutral" },
};

function QualityBadge({ state }: { state: State }) {
  const q = QUALITY[state];
  return (
    <Badge tone={q.tone} className="shrink-0" title={q.hint}>
      {q.label}
    </Badge>
  );
}

/* ------------------------------------------------------------------ lane (a wire) */

function Lane({
  event,
  status,
  active,
  interactive,
  open,
  onToggle,
}: {
  event: EventSetup;
  status?: Status;
  rule?: Rule;
  active: boolean;
  interactive: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const sig = SIGNAL[event.id];
  const Icon = sig.icon;
  const broken = status && ["noProductInfo", "notReceived"].includes(status.state);

  const linked = status ? Math.round((event.volume * status.rate) / 100) : 0;
  const showCounts = status && ["good", "improve", "low", "tooFew"].includes(status.state);

  const Row = interactive ? "button" : "div";
  return (
    <Row
      {...(interactive ? { type: "button" as const, onClick: onToggle, "aria-expanded": open } : {})}
      className={cn(
        "group flex w-full items-start gap-4 px-6 py-5 text-left",
        interactive && "transition-colors hover:bg-muted/40"
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
          status ? "border-border bg-background" : "border-dashed border-border bg-muted/40"
        )}
      >
        <Icon className="size-4 text-foreground" aria-hidden />
      </span>

      <span className="min-w-0 flex-1">
        {/* Line 1: what it is · what it matches in the catalog */}
        <span className="flex items-baseline justify-between gap-4">
          <span className="min-w-0">
            <span className="whitespace-nowrap text-[15px] font-semibold text-foreground">{event.label}</span>
          </span>
          {status && (
            <span className="flex shrink-0 items-center gap-2">
              {showCounts && (
                <span className="text-lg font-semibold tabular-nums text-foreground">{status.rate}%</span>
              )}
              <QualityBadge state={status.state} />
            </span>
          )}
        </span>

        {/* Line 2: the bar */}
        <span className="mt-3 block">
          <Wire status={status} active={active} broken={!!broken} />
        </span>

        {/* Line 3: plain counts */}
        <span className="mt-2 flex items-baseline justify-between gap-3 text-xs text-muted-foreground" aria-live="polite">
          {!status ? (
            <span>
              {fmt(event.volume)} this month · {active ? "linking to products…" : "not linked to products yet"}
            </span>
          ) : status.state === "noProductInfo" ? (
            <span className="text-danger-fg">Can’t link yet: orders don’t list which products were bought</span>
          ) : status.state === "notReceived" ? (
            <span className="text-danger-fg">We don’t receive {event.label.toLowerCase()} yet</span>
          ) : status.state === "skipped" ? (
            <span>Skipped</span>
          ) : status.state === "estimated" ? (
            <span>About {ESTIMATE_COVERAGE}% linked, estimated from add-to-carts</span>
          ) : showCounts ? (
            <>
              <span>
                Product found for <span className="font-semibold text-foreground">{fmt(linked)}</span> of {fmt(event.volume)} {sig.unit}
                {status.state === "tooFew" && " · too few to be sure"}
              </span>
            </>
          ) : null}
        </span>
      </span>

      {interactive && (
        <span className="flex shrink-0 items-center gap-1 self-center whitespace-nowrap pl-2 text-sm font-medium text-foreground underline-offset-4 group-hover:underline">
          {open
            ? "Close"
            : status?.state === "noProductInfo"
              ? "Fix purchases"
              : status?.state === "notReceived"
                ? "See how to fix"
                : showCounts && status?.state !== "good" && linked < event.volume
                  ? "Improve matching"
                  : "View matching rule"}
          <ChevronDown
            className={cn("size-4 text-muted-foreground transition-transform", open ? "rotate-180" : "-rotate-90")}
            aria-hidden
          />
        </span>
      )}
    </Row>
  );
}

function Wire({ status, active, broken }: { status?: Status; active: boolean; broken: boolean }) {
  if (broken) {
    return (
      <span className="flex items-center gap-2" aria-hidden>
        <span className="h-1.5 flex-1 rounded-full bg-danger-bg" />
        <Link2Off className="size-4 shrink-0 text-danger-fg" />
        <span className="h-1.5 flex-1 rounded-full border border-dashed border-border" />
      </span>
    );
  }
  if (!status || status.state === "skipped") {
    return (
      <span className="relative block h-1.5 overflow-hidden rounded-full border border-dashed border-border" aria-hidden>
        {active && <span className="absolute inset-y-0 left-0 w-1/3 animate-pulse rounded-full bg-muted-foreground/40" />}
      </span>
    );
  }
  const estimated = status.state === "estimated";
  const width = estimated ? ESTIMATE_COVERAGE : status.rate;
  const tone =
    status.state === "good"
      ? "bg-success-solid"
      : status.state === "improve"
        ? "bg-warning-solid"
        : status.state === "low"
          ? "bg-danger-fg"
          : "bg-muted-foreground";
  return (
    <span className="block h-2 overflow-hidden rounded-full bg-foreground/10" aria-hidden>
      <span
        className={cn("block h-full rounded-full transition-[width] duration-1000 ease-out", !estimated && tone)}
        style={{
          width: `${width}%`,
          backgroundImage: estimated
            ? "repeating-linear-gradient(135deg, var(--muted-foreground) 0 4px, transparent 4px 8px)"
            : undefined,
        }}
      />
    </span>
  );
}

/* ------------------------------------------------------------------ lane detail */

function LaneDetail({
  event,
  status,
  rule,
  extras,
  onExtras,
  estimate,
  cartUsable,
  onRule,
  onEstimate,
  onSkip,
}: {
  event: EventSetup;
  status: Status;
  rule?: Rule;
  extras: Extras;
  onExtras: (x: Extras) => void;
  estimate: boolean;
  cartUsable: boolean;
  onRule: (r: Rule) => void;
  onEstimate: (v: boolean) => void;
  onSkip: (v: boolean) => void;
}) {
  if (status.state === "skipped") {
    return (
      <div className="flex items-center justify-between gap-4 text-sm">
        <p className="text-muted-foreground">You skipped {event.label.toLowerCase()}. Products won’t get this number.</p>
        <Button variant="outline" size="sm" onClick={() => onSkip(false)}>
          <RotateCcw aria-hidden /> Undo
        </Button>
      </div>
    );
  }
  if (status.state === "notReceived") {
    return (
      <div className="space-y-4 text-sm">
        <p className="max-w-xl leading-relaxed text-muted-foreground">
          We haven’t received any {event.label.toLowerCase()} from louisvuitton.com in the last 30 days.
          Your tech team can start sending <code className="rounded bg-muted px-1 font-mono text-xs">{event.rawName}</code>, or
          you can skip it for now.
        </p>
        <div className="flex gap-2">
          <CopyButton text={TECH_MESSAGE} label="Copy message for tech team" />
          <Button variant="ghost" size="sm" onClick={() => onSkip(true)}>
            Skip for now
          </Button>
        </div>
      </div>
    );
  }
  if (status.state === "noProductInfo" || status.state === "estimated") {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 text-sm">
          <p className="font-medium text-foreground">The real fix: products in every order</p>
          <p className="leading-relaxed text-muted-foreground">
            {fmt(event.volume)} orders came in with a total but no product lines, like{" "}
            <code className="rounded bg-muted px-1 font-mono text-xs">{event.samples[0]?.value.replace("Order ", "")}</code>. Your
            tech team adds the product code to each order line.
          </p>
          <CopyButton text={TECH_MESSAGE} label="Copy message for tech team" primary />
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-background p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium text-foreground">Meanwhile, estimate sales</p>
            <Switch checked={estimate} onCheckedChange={onEstimate} disabled={!cartUsable} aria-label="Estimate sales" />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            When a visit ends in an order, we count what was added to cart in that visit as bought. Covers about{" "}
            {ESTIMATE_COVERAGE}% of orders. Numbers are marked “~” until real ones arrive.
          </p>
        </div>
      </div>
    );
  }
  if (!rule) return null;
  return <SentenceBuilder event={event} status={status} rule={rule} extras={extras} onRule={onRule} onExtras={onExtras} />;
}

function SentenceBuilder({
  event,
  status,
  rule,
  extras,
  onRule,
  onExtras,
}: {
  event: EventSetup;
  status: Status;
  rule: Rule;
  extras: Extras;
  onRule: (r: Rule) => void;
  onExtras: (x: Extras) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const key = event.keys.find((k) => k.id === rule.key);
  const url = isUrlKey(key);
  const best = bestRule(event);
  const sig = SIGNAL[event.id];
  const eff = effectiveRule(event, rule, extras);
  const rateWith = (r: Rule, x: Extras) => rateFor(event, effectiveRule(event, r, x));

  const addable = (Object.keys(key?.gains ?? {}) as CleanupId[]).filter(
    (c) => !rule.cleanups.includes(c) && !(url && c === "dropQuery")
  );
  type Tip = { id: string; label: string; extra: number; apply: () => void };
  const tips: Tip[] = [];
  for (const c of addable) {
    const r = { ...rule, cleanups: [...rule.cleanups, c] };
    const extra = Math.round(((rateWith(r, extras) - status.rate) * event.volume) / 100);
    if (extra > 0) tips.push({ id: c, label: CLEANUPS[c].label.toLowerCase(), extra, apply: () => onRule(r) });
  }
  if (url && !extras.params.on) {
    const x = { ...extras, params: { ...extras.params, on: true } };
    const extra = Math.round(((rateWith(rule, x) - status.rate) * event.volume) / 100);
    if (extra > 0) tips.push({ id: "params", label: "ignore tracking parameters", extra, apply: () => onExtras(x) });
  }
  tips.sort((a, b) => b.extra - a.extra);
  const bestIsBetter =
    best && best.rate - status.rate >= 5 && (best.rule.key !== rule.key || best.rule.field !== rule.field);

  const changeKey = (v: string) => {
    const k = event.keys.find((x) => x.id === v);
    const field =
      k && (k.rates[rule.field] ?? 0) > 0
        ? rule.field
        : ((Object.entries(k?.rates ?? {}).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ?? rule.field) as CatalogField);
    onRule({ key: v, field, cleanups: [] });
    onExtras({ ...NO_EXTRAS, params: { ...extras.params, on: false } });
  };

  return (
    <div className="space-y-6">
      {/* The rule: value in the event → clean it up → matches in your catalog */}
      <div>
        <p className="text-sm font-medium text-foreground">How we link them</p>
        <p className="mb-3 mt-0.5 text-xs text-muted-foreground">
          We take one value from each {event.label.toLowerCase().replace(/s$/, "")} and look for the product that has
          the same value.
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-start gap-x-3 gap-y-5 rounded-xl bg-muted/50 p-4">
          <RuleColumn label={`From each ${event.label.toLowerCase().replace(/s$/, "")}, take its`}>
            <Select value={rule.key} onValueChange={changeKey}>
              <SelectTrigger className="h-9 bg-background">
                <SelectValue>{key?.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {event.keys.map((k) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.label}
                    <span className="ml-2 text-xs text-muted-foreground">links up to {bestRateFor(event, k.id)}%</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1.5 break-all text-[11px] leading-snug text-muted-foreground" title={key?.sample}>
              e.g. <span className="font-mono">{key?.sample}</span>
            </p>
          </RuleColumn>

          <span className="flex h-9 items-center justify-center self-start pt-6 text-muted-foreground" aria-hidden>
            <span className="flex size-7 items-center justify-center rounded-full border border-border bg-background text-sm">=</span>
          </span>

          <RuleColumn
            label="Tidy the value first (optional)"
            hint="Only needed when the two don’t look exactly alike, like extra tracking tags or a language folder."
            className="order-last col-span-3"
          >
            <div className="flex min-h-9 flex-wrap items-center gap-1.5">
              {url && extras.params.on && (
                <Chip
                  label="URL parameters"
                  onRemove={() => onExtras({ ...extras, params: { ...extras.params, on: false } })}
                >
                  {extras.params.mode === "tracking" ? "Ignore tracking parameters" : "Ignore URL parameters"}
                </Chip>
              )}
              {rule.cleanups
                .filter((c) => !(url && c === "dropQuery"))
                .map((c) => (
                  <Chip
                    key={c}
                    label={CLEANUPS[c].label}
                    title={CLEANUPS[c].detail}
                    onRemove={() => onRule({ ...rule, cleanups: rule.cleanups.filter((x) => x !== c) })}
                  >
                    {CLEANUPS[c].label}
                  </Chip>
                ))}
              {extras.steps.map((st) => (
                <Chip
                  key={st.id}
                  label={stepText(st)}
                  onRemove={() => onExtras({ ...extras, steps: extras.steps.filter((x) => x.id !== st.id) })}
                  onClick={() => setCustomOpen(true)}
                >
                  <Wand2 className="size-3 text-muted-foreground" aria-hidden />
                  <span className="first-letter:uppercase">{stepText(st)}</span>
                </Chip>
              ))}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-7 bg-background px-2">
                    <Plus aria-hidden /> Add a fix
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72">
                  {url && !extras.params.on && (
                    <DropdownMenuItem
                      onSelect={() => onExtras({ ...extras, params: { ...extras.params, on: true } })}
                      className="flex-col items-start gap-0.5"
                    >
                      <span className="text-sm">Ignore URL parameters</span>
                      <span className="text-xs text-muted-foreground">
                        Pick which ones, like utm_* or gclid. Keep the ones that carry the product.
                      </span>
                    </DropdownMenuItem>
                  )}
                  {addable.map((c) => (
                    <DropdownMenuItem
                      key={c}
                      onSelect={() => onRule({ ...rule, cleanups: [...rule.cleanups, c] })}
                      className="flex-col items-start gap-0.5"
                    >
                      <span className="text-sm">{CLEANUPS[c].label}</span>
                      <span className="text-xs text-muted-foreground">{CLEANUPS[c].detail}</span>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setCustomOpen(true)} className="flex-col items-start gap-0.5">
                    <span className="flex items-center gap-1.5 text-sm">
                      <Wand2 className="size-3.5" aria-hidden /> Custom rule…
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Keep before a separator, remove a suffix, replace a character, match variants
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </RuleColumn>

          <RuleColumn label="Find the product with the same">
            <Select value={rule.field} onValueChange={(v) => onRule({ ...rule, field: v as CatalogField })}>
              <SelectTrigger className="h-9 bg-background">
                <SelectValue>{CATALOG_FIELDS.find((f) => f.id === rule.field)?.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {CATALOG_FIELDS.map((f) => {
                  const r = key?.rates[f.id] ?? 0;
                  return (
                    <SelectItem key={f.id} value={f.id}>
                      {f.label}
                      <span className="ml-2 text-xs text-muted-foreground">{r > 0 ? `links ${r}%` : "never matches"}</span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <p className="mt-1.5 break-all text-[11px] leading-snug text-muted-foreground">
              {eff.field !== rule.field ? (
                "or any of its variant SKUs"
              ) : (
                <>
                  e.g. <span className="font-mono">{CATALOG_FIELDS.find((f) => f.id === rule.field)?.sample}</span>
                </>
              )}
            </p>
          </RuleColumn>
        </div>
      </div>

      {/* Result: what this rule gets you (the row above already shows the bar) */}
      {status.state !== "tooFew" && (() => {
        const matched = Math.round((event.volume * status.rate) / 100);
        const start = event.detected ? rateFor(event, event.detected) : 0;
        const delta = Math.round((event.volume * (status.rate - start)) / 100);
        return (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-background p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-success-fg" aria-hidden /> Product found
              </p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums text-foreground">{fmt(matched)}</span>
                {delta !== 0 && (
                  <span className={cn("text-xs font-medium", delta > 0 ? "text-success-fg" : "text-danger-fg")}>
                    {delta > 0 ? "+" : "−"}
                    {fmt(Math.abs(delta))} with your changes
                  </span>
                )}
              </p>
            </div>
            <div className="rounded-xl border border-dashed border-border p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CircleHelp className="size-3.5" aria-hidden /> Product unknown
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-muted-foreground">
                {fmt(event.volume - matched)}
              </p>
            </div>
          </div>
        );
      })()}

      {/* Ways to reach more */}
      {(tips.length > 0 || bestIsBetter) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Reach more:</span>
          {bestIsBetter && best && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onRule({ ...best.rule, cleanups: best.rule.cleanups.filter((c) => !(isUrlKey(event.keys.find((k) => k.id === best.rule.key)) && c === "dropQuery")) });
                if (best.rule.cleanups.includes("dropQuery")) onExtras({ ...extras, params: { ...extras.params, on: true } });
              }}
            >
              <Sparkles aria-hidden /> Use our best match · {best.rate}%
            </Button>
          )}
          {tips.map((t) => (
            <Button key={t.id} variant="outline" size="sm" onClick={t.apply}>
              +{fmt(t.extra)} {sig.unit} · {t.label}
            </Button>
          ))}
        </div>
      )}

      {/* URL parameters, one by one */}
      {url && extras.params.on && key && (
        <ParamsCard
          params={extras.params}
          sample={key.sample}
          rate={status.rate}
          onChange={(p) => onExtras({ ...extras, params: p })}
        />
      )}

      {status.state === "tooFew" && (
        <p className="text-sm text-muted-foreground">
          Only {fmt(event.volume)} {event.label.toLowerCase()} so far. We need {MIN_EVENTS} to be sure the
          rule works, and keep measuring as data comes in.
        </p>
      )}

      {/* Checked on real events: before → after → product */}
      <SampleCheck event={event} rule={rule} extras={extras} title="Checked on real events from louisvuitton.com" />

      <CustomRuleDialog
        open={customOpen}
        onOpenChange={setCustomOpen}
        event={event}
        rule={rule}
        extras={extras}
        keyLabel={key?.label ?? "value"}
        onUse={(steps) => {
          onExtras({ ...extras, steps });
          setCustomOpen(false);
        }}
      />
    </div>
  );
}

function SampleCheck({ event, rule, extras, title }: { event: EventSetup; rule: Rule; extras: Extras; title: string }) {
  const eff = effectiveRule(event, rule, extras);
  const rows = event.samples.map((s) => ({ s, ok: sampleLinks(s, eff), after: transform(s.value, rule, extras) }));
  const why = (s: (typeof rows)[number]["s"]) =>
    s.reason ??
    (s.needs === "dropQuery"
      ? "Links once tracking parameters are ignored"
      : s.needs === "variantSku"
        ? "It’s one size of a product: match variants"
        : s.needs && s.needs in CLEANUPS
          ? `Links with “${CLEANUPS[s.needs as CleanupId].label.toLowerCase()}”`
          : "No product has this value");
  const Col = ({ ok }: { ok: boolean }) => {
    const list = rows.filter((r) => r.ok === ok);
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-background">
        <p className="border-b border-border px-4 py-2.5 text-xs font-medium text-muted-foreground">
          {ok ? "Linked" : "Not linked"} <span className="tabular-nums">· {list.length}</span>
        </p>
        <ul className="divide-y divide-border">
          {list.map(({ s, after }) => (
            <li key={s.value} className="px-4 py-3">
              <code className="block truncate font-mono text-xs text-muted-foreground">{s.value}</code>
              {after !== s.value && (
                <code className="block truncate font-mono text-xs text-foreground">→ {after}</code>
              )}
              <p className={cn("mt-1 flex items-center gap-1.5 text-sm", ok ? "text-foreground" : "text-muted-foreground")}>
                {ok ? (
                  <Check className="size-3.5 shrink-0 text-success-fg" aria-hidden />
                ) : (
                  <X className="size-3.5 shrink-0" aria-hidden />
                )}
                <span className="truncate">{ok ? s.product : why(s)}</span>
              </p>
            </li>
          ))}
          {list.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted-foreground">{ok ? "None yet" : "Nothing left out"}</li>
          )}
        </ul>
      </div>
    );
  };
  return (
    <div>
      {title && <p className="mb-2 text-xs font-medium text-muted-foreground">{title}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Col ok />
        <Col ok={false} />
      </div>
    </div>
  );
}

/* ---------- URL parameters: per parameter, not "remove all" ---------- */

function ParamsCard({
  params,
  sample,
  rate,
  onChange,
}: {
  params: Params;
  sample: string;
  rate: number;
  onChange: (p: Params) => void;
}) {
  const [draft, setDraft] = useState("");
  const list = params.mode === "tracking" ? params.ignore : params.keep;
  const setList = (l: string[]) =>
    onChange(params.mode === "tracking" ? { ...params, ignore: l } : { ...params, keep: l });
  const add = () => {
    const v = draft.trim().replace(/^[?&]/, "").replace(/=.*$/, "");
    if (v && !list.includes(v)) setList([...list, v]);
    setDraft("");
  };
  const example = sample.includes("?") ? sample : `${sample}?utm_source=mail`;
  const richExample = `${example}&gclid=Cj0KCQiA&color=monogram`;
  const after = stripParams(richExample, params);

  return (
    <div className="rounded-xl border border-border bg-background p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-foreground">URL parameters</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Some parameters only track campaigns. Others can carry the product, so we never remove them all blindly.
          </p>
        </div>
        <div className="flex rounded-lg border border-border p-0.5 text-xs" role="radiogroup" aria-label="Which parameters">
          {(
            [
              ["tracking", "Ignore only these"],
              ["allExcept", "Ignore all except"],
            ] as [ParamMode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={params.mode === m}
              onClick={() => onChange({ ...params, mode: m })}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors",
                params.mode === m ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {list.map((p) => (
          <span
            key={p}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-muted/50 pl-2 pr-1 font-mono text-xs text-foreground"
          >
            {p}
            <button
              type="button"
              aria-label={`Remove ${p}`}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setList(list.filter((x) => x !== p))}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        {list.length === 0 && (
          <span className="text-xs text-muted-foreground">
            {params.mode === "tracking" ? "No parameter ignored" : "Every parameter is ignored"}
          </span>
        )}
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder={params.mode === "tracking" ? "Add a parameter, e.g. ref" : "Keep a parameter, e.g. sku"}
          className="h-7 w-48 font-mono text-xs"
        />
        {params.mode === "tracking" &&
          TRACKING_PARAMS.filter((t) => !params.ignore.includes(t)).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setList([...params.ignore, t])}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-border px-2 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3" aria-hidden /> {t}
            </button>
          ))}
      </div>

      {/* Always: before / after + join % */}
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-6 border-t border-border pt-4">
        <dl className="min-w-0 space-y-1.5 font-mono text-xs">
          <div className="flex gap-3">
            <dt className="w-12 shrink-0 font-sans text-muted-foreground">Before</dt>
            <dd className="min-w-0 break-all text-muted-foreground">{richExample}</dd>
          </div>
          <div className="flex gap-3">
            <dt className="w-12 shrink-0 font-sans text-muted-foreground">After</dt>
            <dd className="min-w-0 break-all text-foreground">{after}</dd>
          </div>
        </dl>
        <p className="text-right">
          <span className="block text-2xl font-semibold tabular-nums text-foreground">{rate}%</span>
          <span className="text-xs text-muted-foreground">join</span>
        </p>
      </div>
    </div>
  );
}

/* ---------- Custom rule: describe it to Wingz, or build it step by step ---------- */

function CustomRuleDialog({
  open,
  onOpenChange,
  event,
  rule,
  extras,
  keyLabel,
  onUse,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  event: EventSetup;
  rule: Rule;
  extras: Extras;
  keyLabel: string;
  onUse: (steps: Step[]) => void;
}) {
  const [steps, setSteps] = useState<Step[]>(extras.steps);
  const [prompt, setPrompt] = useState("");
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setSteps(extras.steps.length ? extras.steps : []);
      setPrompt("");
      setNote(null);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = { ...extras, steps };
  const rate = rateFor(event, effectiveRule(event, rule, draft));
  const current = rateFor(event, effectiveRule(event, rule, extras));
  const examples =
    event.id === "view"
      ? ["Keep the part before “?”", "Replace “_” with “-”"]
      : ["Keep the part before “-”", "Remove the suffix _PART", "Match every size of a product"];

  const ask = (text: string) => {
    setPrompt(text);
    setThinking(true);
    setNote(null);
    setTimeout(() => {
      const made = wingzSteps(text);
      setThinking(false);
      if (made.length === 0) {
        setNote("Wingz couldn’t turn that into steps. Try one of the examples, or add a step yourself.");
        return;
      }
      setSteps(made);
      setNote(`Wingz made ${made.length} ${made.length === 1 ? "step" : "steps"}. Check the examples below before you use it.`);
    }, 900);
  };

  const update = (id: number, patch: Partial<Step>) =>
    setSteps((s) => s.map((x) => (x.id === id ? ({ ...x, ...patch } as Step) : x)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Custom rule for {keyLabel}</DialogTitle>
          <DialogDescription>
            Change the value before we look for the product. Rules stay simple: a few steps, run in order.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-6 overflow-y-auto pr-1">
          {/* Wingz */}
          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Sparkles className="size-3.5" aria-hidden /> Describe it to Wingz
            </p>
            <div className="flex gap-2">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={2}
                placeholder="e.g. keep the part before “-”, or match every size of a product"
                className="min-h-0 resize-none bg-background text-sm"
              />
              <Button className="self-end" onClick={() => ask(prompt)} disabled={!prompt.trim() || thinking}>
                {thinking ? <RefreshCw className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                Create
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {examples.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => ask(x)}
                  className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  {x}
                </button>
              ))}
            </div>
            {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
          </div>

          {/* Steps */}
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Steps</p>
            <ol className="space-y-2">
              {steps.map((s, i) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <span className="w-5 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                  <Select
                    value={s.kind}
                    onValueChange={(k) => setSteps((all) => all.map((x) => (x.id === s.id ? { ...newStep(k as Step["kind"]), id: s.id } : x)))}
                  >
                    <SelectTrigger className="h-8 w-52 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(STEP_LABEL) as Step["kind"][]).map((k) => (
                        <SelectItem key={k} value={k}>
                          {STEP_LABEL[k]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {s.kind === "before" && (
                    <Input
                      aria-label="Separator"
                      value={s.sep}
                      onChange={(e) => update(s.id, { sep: e.target.value.slice(0, 3) })}
                      className="h-8 w-16 text-center font-mono"
                    />
                  )}
                  {s.kind === "suffix" && (
                    <Input
                      aria-label="Suffix"
                      value={s.suffix}
                      onChange={(e) => update(s.id, { suffix: e.target.value })}
                      className="h-8 w-32 font-mono"
                    />
                  )}
                  {s.kind === "replace" && (
                    <>
                      <Input
                        aria-label="Replace"
                        value={s.from}
                        onChange={(e) => update(s.id, { from: e.target.value.slice(0, 3) })}
                        className="h-8 w-14 text-center font-mono"
                      />
                      <span className="text-muted-foreground">with</span>
                      <Input
                        aria-label="With"
                        value={s.to}
                        onChange={(e) => update(s.id, { to: e.target.value.slice(0, 3) })}
                        placeholder="space"
                        className="h-8 w-16 text-center font-mono"
                      />
                    </>
                  )}
                  {s.kind === "variants" && (
                    <span className="text-xs text-muted-foreground">M40995 matches M40995-38, M40995-40…</span>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto size-7 text-muted-foreground"
                    aria-label="Remove step"
                    onClick={() => setSteps((all) => all.filter((x) => x.id !== s.id))}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ol>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="mt-2">
                  <Plus aria-hidden /> Add a step
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {(Object.keys(STEP_LABEL) as Step["kind"][]).map((k) => (
                  <DropdownMenuItem key={k} onSelect={() => setSteps((all) => [...all, newStep(k)])}>
                    {STEP_LABEL[k]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Before / after on real values + join % */}
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-xs font-medium text-muted-foreground">Before and after, on real events</p>
              <p className="text-sm">
                <span className="text-xl font-semibold tabular-nums text-foreground">{rate}%</span>{" "}
                <span className="text-muted-foreground">join</span>
                {rate !== current && (
                  <span className={cn("ml-2 text-xs", rate > current ? "text-success-fg" : "text-danger-fg")}>
                    {rate > current ? "+" : ""}
                    {rate - current} pts
                  </span>
                )}
              </p>
            </div>
            <SampleCheck event={event} rule={rule} extras={draft} title="" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => onUse(steps)}>Use this rule</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RuleColumn({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-xs font-medium text-foreground">{label}</p>
      <p className={cn("text-xs text-muted-foreground", hint ? "mb-2 mt-0.5" : "mb-1.5")}>{hint}</p>
      {children}
    </div>
  );
}

function Chip({
  children,
  label,
  title,
  onRemove,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  title?: string;
  onRemove: () => void;
  onClick?: () => void;
}) {
  return (
    <span
      className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background pl-2 pr-1 text-xs text-foreground"
      title={title}
    >
      {onClick ? (
        <button type="button" onClick={onClick} className="inline-flex items-center gap-1 hover:underline">
          {children}
        </button>
      ) : (
        children
      )}
      <button
        type="button"
        aria-label={`Remove ${label}`}
        className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        onClick={onRemove}
      >
        <X className="size-3" />
      </button>
    </span>
  );
}

/** Best rate reachable from one key, for the "up to" hint. */
function bestRateFor(e: EventSetup, keyId: string) {
  const k = e.keys.find((x) => x.id === keyId);
  if (!k) return 0;
  const useful = (Object.keys(k.gains) as CleanupId[]).filter((c) => (k.gains[c] ?? 0) >= 3);
  return Math.max(...(Object.keys(k.rates) as CatalogField[]).map((f) => rateFor(e, { key: keyId, field: f, cleanups: useful })));
}

function CopyButton({ text, label, primary }: { text: string; label: string; primary?: boolean }) {
  const [copied, setCopied] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <Button
      variant={primary ? "default" : "outline"}
      size="sm"
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        setCopied(true);
        clearTimeout(t.current);
        t.current = setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? "Copied" : label}
    </Button>
  );
}

/* ------------------------------------------------------------------ live */

function LiveBanner({
  statuses,
  events,
  onReview,
}: {
  statuses: Statuses;
  events: EventSetup[];
  onReview: () => void;
}) {
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-background px-6 py-5">
      <span className="flex size-10 items-center justify-center rounded-full bg-success-bg">
        <Check className="size-5 text-success-fg" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">Live on {CATALOG_SIZE} products</p>
        <p className="text-sm text-muted-foreground">
          {events
            .map((e) => {
              const s = statuses[e.id];
              return `${SIGNAL[e.id].verb} ${s.state === "estimated" ? `~${ESTIMATE_COVERAGE}%` : hasNumbers(s) ? `${s.rate}%` : "waiting"}`;
            })
            .join(" · ")}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onReview}>
        Review links
      </Button>
    </section>
  );
}

/* ------------------------------------------------------------------ storefront preview */

function Storefront({
  productIndex,
  visible,
  live,
  idle,
}: {
  productIndex: number;
  visible: Record<EventId, Status | undefined>;
  live: boolean;
  idle: boolean;
}) {
  const p = PREVIEW_PRODUCTS[productIndex];
  const others = PREVIEW_PRODUCTS.filter((_, i) => i !== productIndex);
  const views = metric(p.views, visible.view);
  const carts = metric(p.carts, visible.cart);
  const sold = metric(p.purchases, visible.purchase);
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
      {/* Browser chrome */}
      <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2 rounded-full bg-muted-foreground/30" />
          ))}
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md bg-background px-2 py-1 font-mono text-[10px] text-muted-foreground">
          louisvuitton.com/fra-fr/products/{slug}
        </span>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-medium",
            live ? "bg-success-bg text-success-fg" : "bg-muted text-muted-foreground"
          )}
        >
          {live ? "Live" : "Preview"}
        </span>
      </div>

      <div className="space-y-5 p-5">
        {/* Product hero */}
        <div className="relative flex aspect-[16/9] items-end overflow-hidden rounded-xl bg-muted">
          <span
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(circle, var(--muted-foreground) 1px, transparent 1.5px)",
              backgroundSize: "14px 14px",
            }}
            aria-hidden
          />
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            <Lit on={!!views} need="views" idle={idle}>
              <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm">
                <Flame className="size-3" aria-hidden /> Trending
              </span>
            </Lit>
            <Lit on={!!sold} need="sales" idle={idle}>
              <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm">
                <Trophy className="size-3" aria-hidden /> Bestseller
              </span>
            </Lit>
          </div>
        </div>

        <div>
          <p className="text-base font-semibold text-foreground">{p.name}</p>
          <p className="text-sm text-muted-foreground">€{fmt(PRICE[p.name])}</p>
        </div>

        {/* Social proof lines */}
        <div className="space-y-2 text-sm">
          <Lit on={!!views} need="views" idle={idle} block>
            <p className="flex items-center gap-2 text-foreground">
              <Eye className="size-3.5 text-muted-foreground" aria-hidden />
              <span>
                <strong className="font-semibold tabular-nums">{views ? fmt(views.value) : "—"}</strong> people looked at this
                this month
              </span>
            </p>
          </Lit>
          <Lit on={!!sold} need="sales" idle={idle} block>
            <p className="flex items-center gap-2 text-foreground">
              <Receipt className="size-3.5 text-muted-foreground" aria-hidden />
              <span>
                <strong className="font-semibold tabular-nums">
                  {sold ? `${sold.estimated ? "~" : ""}${fmt(sold.value)}` : "—"}
                </strong>{" "}
                sold this month{sold?.estimated && <span className="text-muted-foreground"> · estimated</span>}
              </span>
            </p>
          </Lit>
        </div>

        {/* Bought together */}
        <Lit on={!!carts} need="add-to-carts" idle={idle} block>
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Often added to cart together</p>
            <div className="grid grid-cols-2 gap-2">
              {others.map((o) => (
                <div key={o.name} className="rounded-lg border border-border p-2">
                  <div className="mb-2 h-14 rounded-md bg-muted" aria-hidden />
                  <p className="truncate text-xs font-medium text-foreground">{o.name}</p>
                  <p className="text-[11px] text-muted-foreground">€{fmt(PRICE[o.name])}</p>
                </div>
              ))}
            </div>
          </div>
        </Lit>

        {/* Search */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-4">
          <Search className="size-3.5 text-muted-foreground" aria-hidden />
          <span className="mr-1 text-xs text-muted-foreground">Search sorts by</span>
          <Lit on={!!views} need="views" idle={idle}>
            <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-foreground">Popularity</span>
          </Lit>
          <Lit on={!!sold} need="sales" idle={idle}>
            <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-foreground">Best selling</span>
          </Lit>
        </div>
      </div>
    </div>
  );
}

/** Wraps a storefront element: lit when its signal reaches products, dimmed and labelled when not. */
function Lit({
  on,
  need,
  idle,
  block,
  children,
}: {
  on: boolean;
  need: string;
  idle: boolean;
  block?: boolean;
  children: React.ReactNode;
}) {
  const Tag = block ? "div" : "span";
  return (
    <Tag
      className={cn(
        "relative transition-all duration-700",
        block ? "block" : "inline-flex",
        !on && "opacity-35 grayscale"
      )}
      title={on ? undefined : idle ? "Lights up once linked" : `Needs ${need} linked to products`}
    >
      {children}
    </Tag>
  );
}
