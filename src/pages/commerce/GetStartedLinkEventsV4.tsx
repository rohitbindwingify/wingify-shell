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
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  CATALOG_FIELDS,
  CLEANUPS,
  ESTIMATE_COVERAGE,
  GOOD_RATE,
  MIN_EVENTS,
  OK_RATE,
  PREVIEW_PRODUCTS,
  type PreviewProduct,
  SCENARIOS,
  TECH_MESSAGE,
  FIX_INSTRUCTIONS,
  bestRule,
  eventsFor,
  rateFor,
  sampleLinks,
  type CatalogField,
  type CleanupId,
  type EventId,
  type EventSetup,
  type KeyOption,
  type Rule,
  type ScenarioId,
} from "@/data/commerceEventLinking";

/* ------------------------------------------------------------------ model */

type Phase = "idle" | "linking" | "review" | "live";
type State = "good" | "improve" | "low" | "tooFew" | "noProductInfo" | "estimated" | "notReceived" | "skipped" | "unset";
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
  | { id: number; kind: "after"; sep: string }
  | { id: number; kind: "remove"; text: string; regex?: boolean }
  | { id: number; kind: "suffix"; suffix: string }
  | { id: number; kind: "replace"; from: string; to: string }
  | { id: number; kind: "params"; keep: string }
  | { id: number; kind: "locale" }
  | { id: number; kind: "fragment" }
  | { id: number; kind: "lowercase" }
  | { id: number; kind: "variants" };
type Extras = { params: Params; steps: Step[] };

const TRACKING_PARAMS = ["utm_*", "gclid", "fbclid", "channable"];
const NO_EXTRAS: Extras = {
  params: { on: false, mode: "tracking", ignore: TRACKING_PARAMS, keep: [] },
  steps: [],
};
let stepSeq = 1;
const newStep = (kind: Step["kind"]): Step => {
  const id = stepSeq++;
  switch (kind) {
    case "before":
      return { id, kind, sep: "-" };
    case "after":
      return { id, kind, sep: "/" };
    case "remove":
      return { id, kind, text: "" };
    case "suffix":
      return { id, kind, suffix: "_PART" };
    case "replace":
      return { id, kind, from: "_", to: " " };
    case "params":
      return { id, kind, keep: "" };
    default:
      return { id, kind };
  }
};

/** Every step a rule can use, in the order the menu shows them. */
const STEP_LABEL: Record<Step["kind"], string> = {
  before: "Keep the part before",
  after: "Keep the part after",
  remove: "Remove text",
  suffix: "Remove at the end",
  replace: "Replace text",
  params: "Remove URL parameters",
  locale: "Remove the language folder",
  fragment: "Ignore fragment",
  lowercase: "Ignore upper and lower case",
  variants: "Match every size and variant",
};

const STEP_HINT: Record<Step["kind"], string> = {
  before: "M46234-NEW → M46234",
  after: "shop/M46234 → M46234",
  remove: "Anywhere in the value. Use * for “anything”, like -*",
  suffix: "M46234_PART → M46234",
  replace: "neverfull_mm → neverfull-mm",
  params: "Drops ?utm_source=… and similar. Keep the ones that carry the product.",
  locale: "/fra-fr/products/… → /products/…",
  fragment: "Ignores text after the pound sign (#) in the URL",
  lowercase: "ABC-12 matches abc-12",
  variants: "M40995 matches M40995-38, M40995-40…",
};

/** The step that does what a suggested fix does. */
function stepForFix(c: CleanupId): Step {
  if (c === "dropLocale") return newStep("locale");
  if (c === "dropQuery") return newStep("params");
  if (c === "lowercase") return newStep("lowercase");
  return { id: stepSeq++, kind: "before", sep: "-" };
}

/** "Remove text": a pattern where * is any text, or a regular expression. Undefined when the regex is invalid. */
function removeRegex(s: { text: string; regex?: boolean }): RegExp | undefined {
  if (!s.regex) return removePattern(s.text);
  try {
    return new RegExp(s.text, "g");
  } catch {
    return undefined;
  }
}

const removePattern = (text: string) =>
  new RegExp(text.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/?&]*"), "g");

const isUrlKey = (k?: { path: string }) => !!k && /location|url/i.test(k.path);

const show = (s: string) => (s === " " ? "space" : `“${s}”`);
function stepText(s: Step) {
  switch (s.kind) {
    case "before":
      return `keep the part before ${show(s.sep)}`;
    case "after":
      return `keep the part after ${show(s.sep)}`;
    case "remove":
      return s.text ? (s.regex ? `remove text matching /${s.text}/` : `remove ${show(s.text)}`) : "remove text";
    case "fragment":
      return "ignore fragment";
    case "suffix":
      return `remove ${show(s.suffix)} at the end`;
    case "replace":
      return `replace ${show(s.from)} with ${show(s.to)}`;
    case "params":
      return s.keep.trim() ? `remove URL parameters, keep ${s.keep.trim()}` : "remove URL parameters";
    case "locale":
      return "remove the language folder";
    case "lowercase":
      return "ignore upper and lower case";
    default:
      return "match every size and variant";
  }
}

/** The rule the matcher actually runs, once URL parameters and custom steps are applied. */
function effectiveRule(e: EventSetup, rule: Rule, x: Extras): Rule {
  const c = new Set<CleanupId>(rule.cleanups.filter((v) => v !== "dropQuery"));
  if (x.params.on && (x.params.mode === "allExcept" || x.params.ignore.length > 0)) c.add("dropQuery");
  for (const s of x.steps) {
    if (s.kind === "before" && s.sep === "-") c.add("beforeDash");
    if (s.kind === "suffix" && s.suffix.startsWith("-")) c.add("beforeDash");
    if (s.kind === "remove" && s.text.startsWith("-")) c.add("beforeDash");
    if (s.kind === "remove" && s.text.startsWith("?")) c.add("dropQuery");
    if (s.kind === "remove" && /^\/[a-z*]+-[a-z*]+\/?$/.test(s.text)) c.add("dropLocale");
    if (s.kind === "remove" && s.regex && /\[a-z\]\{[23](,3)?\}-\[a-z\]\{2\}/.test(s.text)) c.add("dropLocale");
    if (s.kind === "remove" && s.regex && /^\\?\?|\\\?/.test(s.text)) c.add("dropQuery");
    if (s.kind === "remove" && s.regex && /^-/.test(s.text)) c.add("beforeDash");
    if (s.kind === "before" && s.sep === "?") c.add("dropQuery");
    if (s.kind === "params") c.add("dropQuery");
    if (s.kind === "locale") c.add("dropLocale");
    if (s.kind === "lowercase") c.add("lowercase");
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
  const has = (k: Step["kind"]) => x.steps.some((s) => s.kind === k);
  if (has("fragment")) v = v.split("#")[0];
  for (const s of x.steps) {
    if (s.kind === "params") {
      const keep = s.keep.split(/[ ,]+/).filter(Boolean);
      v = keep.length ? stripParams(v, { on: true, mode: "allExcept", ignore: [], keep }) : v.split("?")[0];
    }
  }
  if (has("locale")) v = v.replace(/\/[a-z]{2,3}-[a-z]{2}\//, "/");
  for (const s of x.steps) {
    if (s.kind === "before" && s.sep) v = v.split(s.sep)[0];
    if (s.kind === "after" && s.sep && v.includes(s.sep)) v = v.slice(v.lastIndexOf(s.sep) + s.sep.length);
    if (s.kind === "remove" && s.text) {
      const re = removeRegex(s);
      if (re) v = v.replace(re, "");
    }
    if (s.kind === "suffix" && s.suffix && v.endsWith(s.suffix)) v = v.slice(0, -s.suffix.length);
    if (s.kind === "replace" && s.from) v = v.split(s.from).join(s.to);
  }
  if (has("lowercase")) v = v.toLowerCase();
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
  const after = t.match(new RegExp(`after (?:the |a |last )?${q}(\\S)${q}`));
  if (after) steps.push({ id: stepSeq++, kind: "after", sep: after[1] });
  if (/language|country|locale/.test(t)) steps.push(newStep("locale"));
  if (/tracking|utm|parameter/.test(t)) steps.push(newStep("params"));
  if (/upper|lower|case/.test(t)) steps.push(newStep("lowercase"));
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
  /* No value in the event can find a product, whatever the rule. */
  const linkable = e.keys.some((k) => Object.values(k.rates).some((r) => (r ?? 0) > 0));
  if (rate === 0 && !linkable) return { state: estimate ? "estimated" : "noProductInfo", rate: 0 };
  /* Detection wasn't sure, and the user hasn't picked a match yet. */
  if (!rule) return { state: "unset", rate: 0 };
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
  const baseEvents = useMemo(() => eventsFor(scenario === "detecting" ? "typical" : scenario), [scenario]);
  const [customKeys, setCustomKeys] = useState<Partial<Record<EventId, KeyOption[]>>>({});
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const events = useMemo(
    () =>
      baseEvents.map((e) => ({
        ...e,
        keys: [...e.keys, ...(customKeys[e.id] ?? [])].map((k) => ({
          ...k,
          rates: { ...k.rates, ...Object.fromEntries(customFields.map((cf) => [cf.id, cf.rateFor(k)])) },
        })),
      })),
    [baseEvents, customKeys, customFields]
  );
  const [phase, setPhase] = useState<Phase>(analytics ? entry : "idle");
  const [revealed, setRevealed] = useState(entry === "review" || entry === "live" ? 3 : 0);
  const [rules, setRules] = useState<Partial<Record<EventId, Rule>>>(() =>
    Object.fromEntries(events.filter((e) => e.detected).map((e) => [e.id, e.detected!]))
  );
  const [extras, setExtras] = useState<Partial<Record<EventId, Extras>>>({});
  /** "Auto-link not sure": the user shows us every match in one form. Null = regular rows. */
  const [teachAt, setTeachAt] = useState<number | null>(scenario === "notConfident" ? 0 : null);
  const [estimate, setEstimate] = useState(false);
  const [skipped, setSkipped] = useState<Partial<Record<EventId, boolean>>>({});
  /** Open rows. Rows detection couldn't link start open, so the match dropdowns show upfront. */
  const [openIds, setOpenIds] = useState<EventId[]>(() =>
    events.filter((e) => !e.detected && e.volume > 0).map((e) => e.id)
  );
  const [product, setProduct] = useState(0);

  const statuses = Object.fromEntries(
    events.map((e) => {
      const r = rules[e.id];
      return [e.id, statusFor(e, r ? effectiveRule(e, r, extras[e.id] ?? NO_EXTRAS) : undefined, estimate, !!skipped[e.id])];
    })
  ) as Statuses;

  /* Linking animation: one wire at a time. Rows stay closed; the user opens the one they want. */
  useEffect(() => {
    if (phase !== "linking") return;
    if (revealed >= events.length) {
      const t = setTimeout(() => {
        setPhase("review");
        onLinked?.();
      }, 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRevealed((n) => n + 1), revealed === 0 ? 500 : 1100);
    return () => clearTimeout(t);
  }, [phase, revealed, events]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Global auto-detect: drop manual changes, pick the best rule for every event, and replay the linking. */
  const autoDetect = () => {
    setRules(
      Object.fromEntries(
        events.flatMap((e) => {
          const r = bestRule(e)?.rule ?? e.detected;
          return r ? [[e.id, r]] : [];
        })
      )
    );
    setExtras({});
    setSkipped({});
    setEstimate(false);
    setOpenIds([]);
    setRevealed(0);
    setPhase("linking");
  };

  const shown = (i: number) => phase === "review" || phase === "live" || i < revealed;
  /** Rows and their buttons are usable from the start, even while linking runs. */
  const ready = phase === "review" || phase === "linking";
  const visible = Object.fromEntries(
    events.map((e, i) => [e.id, shown(i) ? statuses[e.id] : undefined])
  ) as Record<EventId, Status | undefined>;

  const flowing = events.filter((e) => visible[e.id] && hasNumbers(visible[e.id]!)).length;

  return (
    <div className={cn("[container-type:inline-size]", !embedded && "px-12 pb-28 pt-8")}>
      {/* Top: the way back when standalone (the Getting started nav does it when embedded) */}
      {!embedded && (
        <div className="mb-8 flex items-center gap-3 text-sm">
          <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" onClick={onRestart}>
            <ArrowLeft aria-hidden /> Get started
          </Button>
        </div>
      )}

      <header className={cn("flex items-start justify-between gap-6", embedded ? "mb-8" : "mb-10")}>
        <div className="max-w-3xl">
        <h1 className={cn("font-semibold tracking-tight text-foreground", embedded ? "text-2xl" : "text-3xl")}>
          {phase === "live" ? "Your catalog is enriched with analytics data" : "Enrich catalog with analytics data"}
        </h1>
        {phase === "live" ? (
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Every view, add-to-cart and sale on louisvuitton.com now lands on the right product, across all{" "}
            {CATALOG_SIZE} of them. We re-check every day.
          </p>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This month shoppers viewed products{" "}
            <span className="font-medium text-foreground">{fmt(events[0].volume)}</span> times, added to cart{" "}
            <span className="font-medium text-foreground">{fmt(events[1].volume)}</span> times and bought{" "}
            <span className="font-medium text-foreground">{fmt(events[2].volume)}</span> times, but not which product.{" "}
            {events.every((e) => statuses[e.id].state === "good")
              ? "We matched all of them to your products in Wingify."
              : events.some((e) => statuses[e.id].state === "unset")
                ? "We couldn’t match them to your products in Wingify on our own. Show us with one example."
                : "We matched most of them to your products in Wingify. A few need your help."}
          </p>
        )}
        </div>
      </header>

      <div className={cn("grid items-start", embedded ? "grid-cols-1 gap-6 [@container(min-width:880px)]:grid-cols-[minmax(0,1fr)_clamp(320px,30cqw,360px)]" : "grid-cols-[minmax(0,1fr)_400px] gap-10")}>
        {/* ------------- Left: the wiring ------------- */}
        <div className="flex min-w-0 flex-col gap-4">
          {phase === "live" && <LiveBanner statuses={statuses} events={events} onReview={() => setPhase("review")} />}

          {teachAt !== null && phase !== "live" ? (
            <MatchForm
              events={events}
              statuses={statuses}
              rules={rules}
              skipped={skipped}
              customFields={customFields}
              onRule={(id, r) => {
                setRules((x) => ({ ...x, [id]: r }));
                setSkipped((x) => ({ ...x, [id]: false }));
              }}
              onSkip={(id, v) => setSkipped((x) => ({ ...x, [id]: v }))}
              onAddKey={(id, k) => setCustomKeys((all) => ({ ...all, [id]: [...(all[id] ?? []), k] }))}
              onDone={() => {
                setTeachAt(null);
                setOpenIds([]);
              }}
            />
          ) : (
          <section className="flex flex-1 flex-col rounded-2xl border border-border bg-background [container-type:inline-size]">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-6 py-4 text-xs text-muted-foreground">
              {analytics ? (
                <span className="flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-success-solid" aria-hidden />
                  <span>
                    Events from <span className="text-foreground">{SOURCE.name}</span> · last 30 days
                  </span>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-muted-foreground/40" />
                  Analytics not connected
                </span>
              )}
              <span className="flex shrink-0 items-center gap-3">
                <span>Wingify catalog · {CATALOG_SIZE} products</span>
                {/* Re-runs detection for the whole card. Hidden when detection already wasn't sure. */}
                {analytics && phase !== "live" && scenario !== "notConfident" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={autoDetect}
                    disabled={phase === "linking"}
                    title="Checks your latest events and picks the best matching rule for each one"
                  >
                    <RefreshCw className={cn(phase === "linking" && "animate-spin")} aria-hidden />
                    {phase === "linking" ? "Detecting…" : "Auto-detect"}
                  </Button>
                )}
              </span>
            </div>

            <ul className="divide-y divide-border">
              {events.map((e, i) => (
                <li key={e.id}>
                  <Lane
                    event={e}
                    status={visible[e.id]}
                    rule={rules[e.id]}
                    active={phase === "linking" && i === revealed}
                    cta={statuses[e.id]}
                    interactive={ready}
                    open={openIds.includes(e.id) && ready}
                    onToggle={() =>
                      setOpenIds((ids) => (ids.includes(e.id) ? ids.filter((x) => x !== e.id) : [...ids, e.id]))
                    }
                  />
                  {openIds.includes(e.id) && ready && (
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
                        customFields={customFields}
                        onAddKey={(k) => setCustomKeys((all) => ({ ...all, [e.id]: [...(all[e.id] ?? []), k] }))}
                        onAddField={(cf) => setCustomFields((all) => [...all, cf])}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>

            {/* Footer: the one action of the moment */}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-border px-6 py-5">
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
                  </p>
                  <Button
                    className="ml-auto"
                    onClick={() => {
                      setPhase("live");
                      onLive?.();
                    }}
                    disabled={flowing === 0}
                  >
                    Next <ArrowRight aria-hidden />
                  </Button>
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
          )}
        </div>

        {/* ------------- Right: the storefront ------------- */}
        {/* Each column keeps its own height; the preview sticks while the left side scrolls. */}
        <div className="sticky top-6 self-start">
        <aside className="flex max-h-[calc(100vh-6.5rem)] flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-background p-4">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {phase === "live" ? "Live on louisvuitton.com" : "How your product page changes"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {phase === "live"
                ? "Your products now show labels like Trending, how many people viewed them, and what’s often bought with them."
                : "Each product can show labels like Trending, how many people viewed it, and what’s often bought with it."}
            </p>
          </div>
          <StorefrontPreview
            productIndex={product}
            onProduct={setProduct}
            visible={visible}
            live={phase === "live"}
            idle={phase === "idle"}
          />
        </aside>
        </div>
      </div>
    </div>
  );
}

/** The same product's value in the catalog, so both examples describe one product. */
function catalogExample(sample: string, field: CatalogField): string {
  const fallback = CATALOG_FIELDS.find((f) => f.id === field)?.sample ?? "";
  const isUrl = sample.includes("/");
  const isSku = !isUrl && !sample.includes(" ");
  if (field === "link" && isUrl) {
    const path = sample.replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/^\/[a-z]{3}-[a-z]{2}(?=\/)/, "");
    return `https://louisvuitton.com${path}`;
  }
  if (field === "id" && isSku) return sample.split("-")[0];
  if (field === "variantSku" && isSku) return sample;
  if (field === "name" && !isUrl) return sample.split(" | ")[0];
  return fallback;
}

/** "Page URL" → "page URL": lowercase words, keep acronyms like URL and ID. */
const lowerWords = (v: string) => v.replace(/\b([A-Z])(?=[a-z])/g, (c) => c.toLowerCase());

/** Hover note for a highlighted part: why the event value differs from the catalog. */
function whyDifferent(part: string): string {
  if (/^\/[a-z]{3}-[a-z]{2}$/.test(part)) return "Language folder: the shopper was on a country site. Your catalog has one link per product.";
  if (part.startsWith("?") || part.startsWith("&")) return "Tracking tag: added by a campaign link (email, ads). Not part of the product link.";
  if (part.startsWith("-")) return "Extra ending added by the store, like a size or 'new' flag. Not in the catalog ID.";
  return "Not in your catalog";
}

const shortUrl = (v: string) => v.replace(/^https?:\/\//, "");

/** Which fix takes care of a highlighted part, if any. */
function fixFor(part: string): CleanupId | undefined {
  if (/^\/[a-z]{2,3}-[a-z]{2}$/.test(part)) return "dropLocale";
  if (part.startsWith("?") || part.startsWith("&")) return "dropQuery";
  if (part.startsWith("-")) return "beforeDash";
  return undefined;
}

/** An example value; parts missing from `against` are highlighted. */
function Example({
  value,
  against,
  note,
  prefix = "e.g.",
  fixes = [],
}: {
  value: string;
  against?: string;
  note?: string;
  prefix?: string;
  /** Fixes already added: parts they take care of show as ignored, not as a problem. */
  fixes?: CleanupId[];
}) {
  const raw = value.split(/(?=[/?&-]| \|)/);
  const flags = against !== undefined ? raw.map((p) => !against.includes(p)) : raw.map(() => false);
  // Merge neighbouring parts with the same flag, so "/fra" + "-fr" reads as one "/fra-fr".
  const parts: string[] = [];
  const extra: boolean[] = [];
  raw.forEach((p, i) => {
    if (i > 0 && flags[i] === extra[extra.length - 1]) parts[parts.length - 1] += p;
    else {
      parts.push(p);
      extra.push(flags[i]);
    }
  });
  const anyExtra = extra.some(Boolean);
  return (
    <div className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
      <p className="break-all">
        {prefix && <>{prefix} </>}
        <span className="font-mono text-foreground">
          {parts.map((p, i) =>
            extra[i] && fixFor(p) && fixes.includes(fixFor(p)!) ? (
              <span
                key={i}
                title={`Ignored by your fix: ${CLEANUPS[fixFor(p)!].label}`}
                className="text-muted-foreground/60 line-through decoration-muted-foreground/60"
              >
                {p}
              </span>
            ) : extra[i] ? (
              <mark key={i} title={whyDifferent(p)} className="rounded-sm bg-warning-bg px-0.5 text-warning-fg">
                {p}
              </mark>
            ) : (
              <span key={i}>{p}</span>
            )
          )}
        </span>
      </p>
      {anyExtra && note && <p className="mt-1">{note}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ custom properties and fields */

const CUSTOM = "__custom";

/** A custom property also knows how to turn a raw event value into the value we match on. */
type CustomKey = KeyOption & { extract: (v: string) => string };

/** A catalog attribute the merchant added as a match field (like a custom dimension in GA4 or Mixpanel). */
type CustomField = {
  id: string;
  label: string;
  attribute: string;
  sample: string;
  /** The same product's value for this attribute, given an event value. */
  derive: (eventValue: string) => string;
  rateFor: (k: KeyOption) => number;
};

const MODEL_CODE = /[A-Z]\d{4,5}/;

/** Extra catalog attributes that can be added as match fields (dummy). */
const CATALOG_ATTRIBUTES: CustomField[] = [
  {
    id: "c_model",
    label: "Model code",
    attribute: "c_model_code",
    sample: "M40995",
    derive: (v) => v.match(MODEL_CODE)?.[0] ?? "M40995",
    rateFor: (k) => (!k.sample.includes("/") && MODEL_CODE.test(k.sample) ? Math.max(k.rates.id ?? 0, 93) : 0),
  },
  {
    id: "c_gtin",
    label: "EAN / GTIN",
    attribute: "gtin13",
    sample: "3400000123457",
    derive: () => "3400000123457",
    rateFor: (k) => (/^\d{13}$/.test(k.sample) ? 95 : 0),
  },
  {
    id: "c_style",
    label: "Style name",
    attribute: "c_style_name",
    sample: "Neverfull",
    derive: (v) => v.split(/[ |]/)[0] || "Neverfull",
    rateFor: (k) => (k.sample.includes(" | ") ? 52 : 0),
  },
];

/** Every property we've seen in each event, like the GA4 / Mixpanel property list (dummy). */
const EVENT_PROPERTIES: Record<EventId, { path: string; sample: string }[]> = {
  view: [
    { path: "page_location", sample: "https://louisvuitton.com/fra-fr/products/neverfull-mm-monogram?utm_source=mail" },
    { path: "page_title", sample: "Neverfull MM Monogram | Louis Vuitton" },
    { path: "page_referrer", sample: "https://www.google.com/" },
    { path: "content_id", sample: "nvfl-M40995" },
    { path: "lv_model (custom dimension)", sample: "M40995" },
  ],
  cart: [
    { path: "items[].item_id", sample: "M41112-NEW" },
    { path: "items[].item_variant", sample: "1A9JGG-42" },
    { path: "items[].item_name", sample: "Speedy Bandoulière 25 Monogram" },
    { path: "items[].item_brand", sample: "Louis Vuitton" },
    { path: "items[].item_category", sample: "Handbags" },
  ],
  purchase: [
    { path: "transaction_id", sample: "LV-884120" },
    { path: "value", sample: "2100.00" },
    { path: "currency", sample: "EUR" },
  ],
};

type Take = "whole" | "after" | "before" | "pattern";
const TAKE_LABEL: Record<Take, string> = {
  whole: "Whole value",
  after: "Text after",
  before: "Text before",
  pattern: "Regular expression",
};
/** Like app-v3's match-type help text. */
const TAKE_HINT: Record<Exclude<Take, "whole">, { help: string; placeholder: string }> = {
  after: { help: "Keeps the text after the last match", placeholder: "e.g. nvfl-" },
  before: { help: "Keeps the text before the first match", placeholder: "e.g. -" },
  pattern: { help: "Keeps the first part that matches the regular expression", placeholder: "e.g. [A-Z]\\d{5}" },
};

/** app-v3 field label: text plus a (?) tooltip. */
function FieldLabel({ htmlFor, label, help }: { htmlFor?: string; label: string; help: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 flex items-center gap-1 text-sm font-medium text-foreground">
      <span>{label}</span>
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" className="text-muted-foreground hover:text-foreground" aria-label={`About ${label}`}>
              <CircleHelp className="size-4" aria-hidden />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{help}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </label>
  );
}

function takeFrom(value: string, take: Take, arg: string): string {
  if (take === "whole" || !arg) return value;
  // No separator in the value: keep it whole, like "M41112" for "before -".
  if (take === "after") return value.includes(arg) ? value.slice(value.lastIndexOf(arg) + arg.length) : value;
  if (take === "before") return value.includes(arg) ? value.slice(0, value.indexOf(arg)) : value;
  try {
    return value.match(new RegExp(arg))?.[0] ?? "";
  } catch {
    return "";
  }
}

/** How well a value of this shape tends to find products, per built-in catalog field (dummy). */
function estimateRates(v: string): KeyOption["rates"] {
  if (/\/products\//.test(v)) return { link: v.includes("?") ? 88 : 96 };
  if (/^[A-Z]\d{4,5}$/.test(v)) return { id: 97, variantSku: 30 };
  if (/^[A-Z0-9]{6}-\d+$/.test(v)) return { variantSku: 95, id: 12 };
  if (/^[A-Z]\d{4,5}-/.test(v)) return { id: 88 };
  if (/ /.test(v) && v !== "Louis Vuitton") return { name: v.includes("|") ? 38 : 64 };
  return {};
}

function CustomPropertyDialog({
  open,
  onOpenChange,
  event,
  customFields,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  event: EventSetup;
  customFields: CustomField[];
  onCreate: (k: KeyOption) => void;
}) {
  const props = EVENT_PROPERTIES[event.id];
  const [path, setPath] = useState(props[0]?.path ?? "");
  const [take, setTake] = useState<Take>("whole");
  const [arg, setArg] = useState("");
  const [name, setName] = useState("");
  const [keyOpen, setKeyOpen] = useState(false);
  const [keyQuery, setKeyQuery] = useState("");
  const prop = props.find((p) => p.path === path);
  const badRegex =
    take === "pattern" &&
    !!arg &&
    (() => {
      try {
        new RegExp(arg);
        return false;
      } catch {
        return true;
      }
    })();
  const result = prop && !badRegex ? takeFrom(prop.sample, take, arg) : "";
  const base = estimateRates(result);
  const draft: KeyOption = {
    id: "draft",
    path: "",
    label: "",
    sample: result,
    rates: base,
    gains: {},
  };
  const rates = { ...base, ...Object.fromEntries(customFields.map((cf) => [cf.id, cf.rateFor(draft)])) };
  const bestField = Object.entries(rates).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
  const fieldLabel = [...CATALOG_FIELDS, ...customFields].find((f) => f.id === bestField?.[0])?.label;

  const reset = () => {
    setPath(props[0]?.path ?? "");
    setTake("whole");
    setArg("");
    setName("");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New {event.label.toLowerCase().replace(/s$/, "")} property mapping</DialogTitle>
          <DialogDescription>Map the fields below to the key in your analytics event that holds the product.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <FieldLabel
              label="Event key"
              help="The key in each event that holds the product, like items[].item_id. Pick one we’ve seen, or type your own."
            />
            <Popover
              open={keyOpen}
              onOpenChange={(v) => {
                setKeyOpen(v);
                if (!v) setKeyQuery("");
              }}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  role="combobox"
                  aria-expanded={keyOpen}
                  className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left font-mono text-xs text-foreground"
                >
                  <span className="truncate">{path}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search keys" value={keyQuery} onValueChange={setKeyQuery} />
                  <CommandList>
                    <CommandEmpty>No key found</CommandEmpty>
                    {props.map((p) => (
                      <CommandItem
                        key={p.path}
                        value={p.path}
                        onSelect={() => {
                          setPath(p.path);
                          setKeyOpen(false);
                          setKeyQuery("");
                        }}
                        className="flex-col items-start gap-0.5"
                      >
                        <span className="font-mono text-xs">{p.path}</span>
                        <span className="w-full truncate text-xs text-muted-foreground">e.g. {p.sample}</span>
                      </CommandItem>
                    ))}
                    {keyQuery.trim() && !props.some((p) => p.path === keyQuery.trim()) && (
                      <CommandItem
                        value={`use ${keyQuery}`}
                        onSelect={() => {
                          setPath(keyQuery.trim());
                          setKeyOpen(false);
                          setKeyQuery("");
                        }}
                      >
                        <Plus className="size-3.5" aria-hidden /> Use <span className="font-mono text-xs">{keyQuery.trim()}</span>
                      </CommandItem>
                    )}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div>
            <FieldLabel
              label="Value to use"
              help="Use the whole value, or keep only the part that holds the product, like M40995 from nvfl-M40995."
            />
            <Tabs value={take === "whole" ? "whole" : "part"} onValueChange={(v) => setTake(v === "whole" ? "whole" : "before")}>
              <TabsList>
                <TabsTrigger value="whole">Whole value</TabsTrigger>
                <TabsTrigger value="part">Part of the value</TabsTrigger>
              </TabsList>
            </Tabs>
            {take !== "whole" && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <Select value={take} onValueChange={(v) => setTake(v as Take)}>
                    <SelectTrigger className="h-9 w-52 shrink-0" aria-label="Match type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["after", "before", "pattern"] as const).map((t) => (
                        <SelectItem key={t} value={t}>
                          {TAKE_LABEL[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    className="h-9 font-mono text-xs"
                    value={arg}
                    onChange={(e) => setArg(e.target.value)}
                    placeholder={TAKE_HINT[take].placeholder}
                    aria-label="Match value"
                    aria-invalid={badRegex}
                  />
                </div>
                {badRegex ? (
                  <p className="text-xs text-danger-fg">Invalid regex</p>
                ) : (
                  <p className="text-xs text-muted-foreground">{TAKE_HINT[take].help}</p>
                )}
              </div>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="prop-name" label="Property name" help="How this property shows up in your rules." />
            <Input
              id="prop-name"
              className="h-9"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={take === "whole" ? `e.g. ${prop?.path ?? path}` : "e.g. Model code"}
            />
          </div>

          <div className="rounded-xl bg-muted/50 p-4 text-xs">
            <p className="text-muted-foreground">Test on a real event</p>
            <p className="mt-1.5 break-all font-mono text-muted-foreground">{prop ? prop.sample : "No events with this key yet"}</p>
            {prop && (
              <p className="mt-1 break-all font-mono text-foreground">
                → {result || <span className="text-warning-fg">No value found</span>}
              </p>
            )}
            <p className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-foreground">
              {bestField && (bestField[1] ?? 0) > 0 ? (
                <>
                  <CheckCircle2 className="size-4 shrink-0 text-success-fg" aria-hidden />
                  <span>
                    Successfully matched about <span className="font-semibold">{bestField[1]}%</span> of{" "}
                    {SIGNAL[event.id].unit}, by {fieldLabel}.
                  </span>
                </>
              ) : (
                <span className="text-muted-foreground">No match found in your catalog yet.</span>
              )}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!path.trim() || badRegex || (take !== "whole" && !arg)}
            onClick={() => {
              const [t, a] = [take, arg];
              const custom: CustomKey = {
                id: `custom-${Date.now()}`,
                extract: (v) => takeFrom(v, t, a),
                path: take === "whole" ? path : `${path} → ${TAKE_LABEL[take].replace("…", "").toLowerCase()} ${arg}`,
                label: name.trim() || (take === "whole" ? path : `Custom: ${path}`),
                sample: result || path,
                rates: base,
                gains: {},
              };
              onCreate(custom);
              onOpenChange(false);
              reset();
            }}
          >
            Create mapping
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CustomFieldDialog({
  open,
  onOpenChange,
  eventKey,
  taken,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  eventKey?: KeyOption;
  taken: string[];
  onAdd: (cf: CustomField) => void;
}) {
  const options = CATALOG_ATTRIBUTES.filter((a) => !taken.includes(a.id));
  const [pick, setPick] = useState<string | undefined>(undefined);
  const chosen = options.find((o) => o.id === pick) ?? options[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Custom catalog field</DialogTitle>
          <DialogDescription>Match on any attribute in your Louis Vuitton catalog, not just the standard ones.</DialogDescription>
        </DialogHeader>

        {options.length === 0 ? (
          <p className="text-sm text-muted-foreground">All catalog attributes are already added.</p>
        ) : (
          <div role="radiogroup" aria-label="Catalog attribute" className="space-y-2">
            {options.map((o) => {
              const r = eventKey ? o.rateFor(eventKey) : 0;
              const on = chosen?.id === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPick(o.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                    on ? "border-foreground bg-background" : "border-border hover:bg-muted/40"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{o.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      <span className="font-mono">{o.attribute}</span> · e.g. <span className="font-mono">{o.sample}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {r > 0 ? (
                      <>
                        links <span className="font-semibold text-foreground">{r}%</span>
                      </>
                    ) : (
                      "no match with this value"
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!chosen}
            onClick={() => {
              if (chosen) onAdd(chosen);
              setPick(undefined);
              onOpenChange(false);
            }}
          >
            Add field
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


/** Why a value in the event looks different from the catalog, in plain words. */
const NEED_LABEL: Record<string, string> = {
  dropLocale: "Has a language folder, like /fra-fr",
  dropQuery: "Has tracking tags, like ?utm_source",
  beforeDash: "Has an extra ending, like -NEW",
  lowercase: "Upper and lower case differ",
  variantSku: "Is a size or variant, not the product",
};

type Gap = { what: string; where: "Analytics" | "Catalog"; example: string; n: number; needs?: string };

/** Groups the events we couldn't place by where the problem is, and spreads the unknown count over them. */
function gapsFor(rows: { s: { value: string; reason?: string; needs?: string }; ok: boolean }[], unknown: number): Gap[] {
  const groups = new Map<string, Omit<Gap, "n"> & { c: number }>();
  for (const { s } of rows.filter((r) => !r.ok)) {
    const notCatalog = s.reason && /catalog/i.test(s.reason);
    const notProduct = s.reason && /not a product/i.test(s.reason);
    const g: Omit<Gap, "n"> = notCatalog
      ? { what: s.reason!, where: "Catalog", example: s.value }
      : notProduct
        ? { what: "Not a product page", where: "Analytics", example: s.value }
        : s.reason
          ? { what: s.reason, where: "Analytics", example: s.value }
          : s.needs
            ? { what: NEED_LABEL[s.needs] ?? "Looks different from the catalog", where: "Analytics", example: s.value, needs: s.needs }
            : { what: "No product has this value", where: "Catalog", example: s.value };
    const prev = groups.get(g.what);
    if (prev) prev.c += 1;
    else groups.set(g.what, { ...g, c: 1 });
  }
  const list = [...groups.values()];
  const total = list.reduce((sum, g) => sum + g.c, 0);
  let left = unknown;
  return list
    .sort((a, b) => b.c - a.c)
    .map((g, i, all) => {
      const n = i === all.length - 1 ? left : Math.round((unknown * g.c) / total);
      left -= n;
      return { what: g.what, where: g.where, example: g.example, needs: g.needs, n };
    });
}

/** The connected analytics source. Only one is supported for now (dummy). */
const SOURCE = { name: "Google Analytics 4" };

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
  unset: { label: "Choose a match", hint: "We couldn’t link these on our own", tone: "neutral" },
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
  cta,
  active,
  interactive,
  open,
  onToggle,
}: {
  event: EventSetup;
  status?: Status;
  /** The row's final result, so the button reads right before the animation reaches it. */
  cta?: Status;
  rule?: Rule;
  active: boolean;
  interactive: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const sig = SIGNAL[event.id];
  const broken = status && ["noProductInfo", "notReceived"].includes(status.state);

  const linked = status ? Math.round((event.volume * status.rate) / 100) : 0;
  const showCounts = status && ["good", "improve", "low", "tooFew"].includes(status.state);

  const Row = interactive ? "button" : "div";
  return (
    <Row
      {...(interactive ? { type: "button" as const, onClick: onToggle, "aria-expanded": open } : {})}
      className={cn(
        "group flex w-full flex-wrap items-start gap-x-4 gap-y-3 px-6 py-5 text-left",
        interactive && "transition-colors hover:bg-muted/40"
      )}
    >
      <span className="min-w-0 flex-1">
        {/* Line 1: what it is · what it matches in the catalog */}
        <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span className="min-w-0">
            <span className="text-[15px] font-semibold text-foreground">{event.label}</span>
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
            <span className="text-danger-fg">Orders don’t say which products were bought</span>
          ) : status.state === "notReceived" ? (
            <span className="text-danger-fg">We don’t receive {event.label.toLowerCase()} yet</span>
          ) : status.state === "skipped" ? (
            <span>Skipped</span>
          ) : status.state === "unset" ? (
            <span>{fmt(event.volume)} this month · not linked to products yet</span>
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
        <span className="flex basis-full items-center gap-1 whitespace-nowrap text-sm font-medium text-foreground underline-offset-4 group-hover:underline [@container(min-width:520px)]:w-40 [@container(min-width:520px)]:shrink-0 [@container(min-width:520px)]:basis-auto [@container(min-width:520px)]:justify-end [@container(min-width:520px)]:self-center [@container(min-width:520px)]:pl-2">
          {open
            ? "Close"
            : cta?.state === "unset"
              ? "Choose a match"
              : cta?.state === "noProductInfo"
              ? "Fix purchases"
              : cta?.state === "notReceived"
                ? "See how to fix"
                : cta && ["improve", "low", "tooFew"].includes(cta.state) &&
                    Math.round((event.volume * cta.rate) / 100) < event.volume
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
  customFields,
  onAddKey,
  onAddField,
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
  customFields: CustomField[];
  onAddKey: (k: KeyOption) => void;
  onAddField: (cf: CustomField) => void;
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
  const builder = rule ? (
    <SentenceBuilder
      event={event}
      status={status}
      rule={rule}
      extras={extras}
      onRule={onRule}
      onExtras={onExtras}
      customFields={customFields}
      onAddKey={onAddKey}
      onAddField={onAddField}
    />
  ) : null;
  if (status.state === "unset") return <RulePicker event={event} customFields={customFields} onRule={onRule} />;
  if (status.state === "noProductInfo" || status.state === "estimated") {
    return (
      <div className="space-y-8">
        {/* Try a rule first: the product may already be in the order under another property. */}
        {builder}
      <div className={cn("grid gap-6 md:grid-cols-2", builder && "border-t border-border pt-8")}>
        <div className="space-y-3 text-sm">
          <p className="font-medium text-foreground">Still no match? Send products with every order</p>
          <p className="leading-relaxed text-muted-foreground">
            {fmt(event.volume)} orders came in with a total but no products, like{" "}
            <code className="rounded bg-muted px-1 font-mono text-xs">{event.samples[0]?.value.replace("Order ", "")}</code>. Each
            order needs the product ID of every item bought.
          </p>
          <FixInstructions />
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
      </div>
    );
  }
  return builder;
}

/** Empty match dropdowns, for events detection couldn't link. Picking both sets the rule. */
function RulePicker({
  event,
  customFields,
  onRule,
}: {
  event: EventSetup;
  customFields: CustomField[];
  onRule: (r: Rule) => void;
}) {
  const [key, setKey] = useState<string>();
  const [field, setField] = useState<CatalogField>();
  const fields = [...CATALOG_FIELDS, ...customFields];
  const pick = (k?: string, f?: CatalogField) => {
    setKey(k);
    setField(f);
    if (k && f) onRule({ key: k, field: f, cleanups: [] });
  };
  const keyOption = event.keys.find((k) => k.id === key);
  const fieldOption = fields.find((f) => f.id === field);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">How we find the product</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Pick a value from each {event.label.toLowerCase().replace(/s$/, "")} and the catalog field it should equal.
          </p>
        </div>
        <ExampleProduct />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-start gap-x-3 rounded-xl bg-muted/50 p-4">
        <RuleColumn label="Analytics">
          <Select value={key} onValueChange={(v) => pick(v, field)}>
            <SelectTrigger className="h-9 bg-background">
              <SelectValue placeholder="Choose a value" />
            </SelectTrigger>
            <SelectContent>
              {event.keys.map((k) => (
                <SelectItem key={k.id} value={k.id}>
                  {k.label}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{shortUrl(k.sample)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {keyOption && <Example prefix="" value={shortUrl(keyOption.sample)} />}
        </RuleColumn>

        <span className="mt-[22px] flex h-9 items-center justify-center text-muted-foreground" aria-hidden>
          <span className="flex size-7 items-center justify-center rounded-full border border-border bg-background text-sm">=</span>
        </span>

        <RuleColumn label="Catalog">
          <Select value={field} onValueChange={(v) => pick(key, v as CatalogField)}>
            <SelectTrigger className="h-9 bg-background">
              <SelectValue placeholder="Choose a field" />
            </SelectTrigger>
            <SelectContent>
              {fields.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.label}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{shortUrl(f.sample)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldOption && <Example prefix="" value={shortUrl(fieldOption.sample)} />}
        </RuleColumn>
      </div>
    </div>
  );
}

function SentenceBuilder({
  event,
  status,
  rule,
  extras,
  onRule,
  onExtras,
  customFields,
  onAddKey,
  onAddField,
}: {
  event: EventSetup;
  status: Status;
  rule: Rule;
  extras: Extras;
  onRule: (r: Rule) => void;
  onExtras: (x: Extras) => void;
  customFields: CustomField[];
  onAddKey: (k: KeyOption) => void;
  onAddField: (cf: CustomField) => void;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const [propOpen, setPropOpen] = useState(false);
  const [fieldOpen, setFieldOpen] = useState(false);
  const allFields = [...CATALOG_FIELDS, ...customFields];
  const exampleFor = (sample: string, field: CatalogField) => {
    const cf = customFields.find((c) => c.id === field);
    return cf ? cf.derive(sample) : catalogExample(sample, field);
  };
  const key = event.keys.find((k) => k.id === rule.key);
  const url = isUrlKey(key);
  const best = bestRule(event);
  const eff = effectiveRule(event, rule, extras);
  const rateWith = (r: Rule, x: Extras) => rateFor(event, effectiveRule(event, r, x));
  /** Catalog value the event value is compared with. A key that finds nothing shows a real catalog value. */
  const catalogSide = !key
    ? ""
    : Object.values(key.rates).some((r) => (r ?? 0) > 0)
      ? exampleFor(key.sample, eff.field)
      : (allFields.find((f) => f.id === eff.field)?.sample ?? "");

  const addable = (Object.keys(key?.gains ?? {}) as CleanupId[]).filter((c) => !eff.cleanups.includes(c));
  const addStep = (st: Step) => onExtras({ ...extras, steps: [...extras.steps, st] });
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
        <div className="mb-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">How we find the product</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          We match the <span className="font-medium text-foreground">{key ? lowerWords(key.label) : "value"}</span> of each{" "}
          {event.label.toLowerCase().replace(/s$/, "")} to the{" "}
          <span className="font-medium text-foreground">
            {lowerWords(allFields.find((f) => f.id === eff.field)?.label ?? "product")}
          </span>{" "}
          in your catalog.
        </p>
        </div>
        <ExampleProduct />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-start gap-x-3 gap-y-5 rounded-xl bg-muted/50 p-4">
          <RuleColumn label="Analytics">
            <Select value={rule.key} onValueChange={(v) => (v === CUSTOM ? setPropOpen(true) : changeKey(v))}>
              <SelectTrigger className="h-9 bg-background">
                <SelectValue>{key?.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {event.keys.map((k) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.label}
                    {k.id.startsWith("custom-") && <span className="ml-1.5 text-xs text-muted-foreground">· custom</span>}
                    <span className="ml-2 text-xs text-muted-foreground">links up to {bestRateFor(event, k.id)}%</span>
                  </SelectItem>
                ))}
                <SelectSeparator />
                <SelectItem value={CUSTOM}>
                  <span className="flex items-center gap-1.5">
                    <Plus className="size-3.5" aria-hidden /> Custom property…
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
            {key && (
              <Example
                value={shortUrl(key.sample)}
                against={shortUrl(catalogSide)}
                prefix=""
                fixes={eff.cleanups}
              />
            )}
          </RuleColumn>

          <span className="mt-[22px] flex h-9 items-center justify-center text-muted-foreground" aria-hidden>
            <span className="flex size-7 items-center justify-center rounded-full border border-border bg-background text-sm">=</span>
          </span>

          <RuleColumn label="" className="order-last col-span-3">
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
                    <Plus aria-hidden /> Add a fix <span className="font-normal text-muted-foreground">(optional)</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-80">
                  <DropdownMenuItem onSelect={() => setCustomOpen(true)} className="flex-col items-start gap-0.5">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <Wand2 className="size-3.5" aria-hidden /> Build your own rule
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Ignore query string, fragment or case, or any part that matches a pattern (* or regex)
                    </span>
                  </DropdownMenuItem>
                  {addable.length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      <p className="px-2 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        Suggested for your data
                      </p>
                      {addable.map((c) => (
                        <DropdownMenuItem
                          key={c}
                          onSelect={() => addStep(stepForFix(c))}
                          className="flex-col items-start gap-0.5"
                        >
                          <span className="text-sm">{CLEANUPS[c].label}</span>
                          <span className="text-xs text-muted-foreground">{CLEANUPS[c].detail}</span>
                        </DropdownMenuItem>
                      ))}
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </RuleColumn>

          <RuleColumn label="Catalog">
            <Select
              value={rule.field}
              onValueChange={(v) => (v === CUSTOM ? setFieldOpen(true) : onRule({ ...rule, field: v as CatalogField }))}
            >
              <SelectTrigger className="h-9 bg-background">
                <SelectValue>{allFields.find((f) => f.id === rule.field)?.label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {allFields.map((f) => {
                  const r = key?.rates[f.id as CatalogField] ?? 0;
                  return (
                    <SelectItem key={f.id} value={f.id}>
                      {f.label}
                      {"derive" in f && <span className="ml-1.5 text-xs text-muted-foreground">· custom</span>}
                      <span className="ml-2 text-xs text-muted-foreground">{r > 0 ? `links ${r}%` : "never matches"}</span>
                    </SelectItem>
                  );
                })}
                <SelectSeparator />
                <SelectItem value={CUSTOM}>
                  <span className="flex items-center gap-1.5">
                    <Plus className="size-3.5" aria-hidden /> Custom catalog field…
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
            <div className="text-[11px] leading-snug text-muted-foreground">
              {eff.field !== rule.field ? (
                "or any of its variant SKUs"
              ) : (
                key && <Example prefix="" value={shortUrl(catalogSide)} />
              )}
            </div>
          </RuleColumn>
        </div>
      </div>

      {/* Result: what's found, and where the unknowns come from */}
      {status.state !== "tooFew" && (() => {
        const matched = Math.round((event.volume * status.rate) / 100);
        const unknown = event.volume - matched;
        const start = event.detected ? rateFor(event, event.detected) : 0;
        const delta = Math.round((event.volume * (status.rate - start)) / 100);
        const gaps = gapsFor(checkSamples(event, rule, extras, customFields), unknown).map((g) => ({
          ...g,
          fix: !g.needs
            ? undefined
            : g.needs === "variantSku"
              ? { apply: () => onRule({ ...rule, field: "variantSku" }) }
              : g.needs in CLEANUPS
                ? { apply: () => addStep(stepForFix(g.needs as CleanupId)) }
                : undefined,
        }));
        return (
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
            <div className="rounded-xl border border-border bg-background p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-success-fg" aria-hidden /> Product found
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{fmt(matched)}</p>
              {delta !== 0 && (
                <p className={cn("mt-0.5 text-xs font-medium", delta > 0 ? "text-success-fg" : "text-danger-fg")}>
                  {delta > 0 ? "+" : "−"}
                  {fmt(Math.abs(delta))} with your changes
                </p>
              )}
            </div>

            <div className="rounded-xl border border-dashed border-border p-4">
              <p className="flex items-baseline justify-between gap-3">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CircleHelp className="size-3.5" aria-hidden /> Product unknown
                </span>
                <span className="text-2xl font-semibold tabular-nums text-foreground">{fmt(unknown)}</span>
              </p>
              {unknown === 0 || gaps.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">Nothing left unknown.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border border-t border-border">
                  {gaps.map((g) => (
                    <li key={g.what} className="flex items-center gap-3 py-2.5">
                      <span
                        className={cn(
                          "w-[72px] shrink-0 rounded-full px-2 py-0.5 text-center text-[10px] font-semibold uppercase tracking-wide",
                          g.where === "Analytics" ? "bg-muted text-foreground" : "border border-border text-muted-foreground"
                        )}
                      >
                        {g.where}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-foreground">{g.what}</span>
                        <code className="block truncate font-mono text-[11px] text-muted-foreground">{g.example}</code>
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-foreground">~{fmt(g.n)}</span>
                      <span className="w-14 shrink-0 text-right">
                        {g.fix ? (
                          <Button variant="outline" size="sm" className="h-7 px-2" onClick={g.fix.apply}>
                            Fix
                          </Button>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">{g.where === "Catalog" ? "Check catalog" : "Nothing to fix"}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })()}

      {/* Ways to reach more */}
      {bestIsBetter && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Find more products:</span>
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
      <SampleCheck
        event={event}
        rule={rule}
        extras={extras}
        customFields={customFields}
        title="Checked on real events from louisvuitton.com"
      />

      <CustomPropertyDialog
        open={propOpen}
        onOpenChange={setPropOpen}
        event={event}
        customFields={customFields}
        onCreate={(k) => {
          onAddKey(k);
          const field = (Object.entries(k.rates).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ?? rule.field) as CatalogField;
          onRule({ key: k.id, field, cleanups: [] });
          onExtras({ ...NO_EXTRAS, params: { ...extras.params, on: false } });
        }}
      />
      <CustomFieldDialog
        open={fieldOpen}
        onOpenChange={setFieldOpen}
        eventKey={key}
        taken={customFields.map((c) => c.id)}
        onAdd={(cf) => {
          onAddField(cf);
          onRule({ ...rule, field: cf.id as CatalogField });
        }}
      />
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

/** Runs the real sample events through the current rule (incl. custom properties and fields). */
function checkSamples(event: EventSetup, rule: Rule, extras: Extras, customFields: CustomField[]) {
  const eff = effectiveRule(event, rule, extras);
  const extract = (event.keys.find((k) => k.id === rule.key) as Partial<CustomKey> | undefined)?.extract;
  const cf = customFields.find((c) => c.id === eff.field);
  const rows = event.samples.map((s) => {
    // Custom property and/or custom catalog field: run the real value through them.
    if (extract || cf) {
      const after = extract ? extract(s.value) : transform(s.value, rule, extras);
      const probe: KeyOption = { id: "probe", path: "", label: "", sample: after, rates: estimateRates(after), gains: {} };
      const rate = cf ? cf.rateFor(probe) : (probe.rates[eff.field] ?? 0);
      return { s, after: cf && !extract ? cf.derive(after) : after, ok: !s.reason && !!after && rate > 0 };
    }
    return { s, ok: sampleLinks(s, eff), after: transform(s.value, rule, extras) };
  });
  return rows;
}

function SampleCheck({
  event,
  rule,
  extras,
  title,
  customFields = [],
}: {
  event: EventSetup;
  rule: Rule;
  extras: Extras;
  title: string;
  customFields?: CustomField[];
}) {
  const rows = checkSamples(event, rule, extras, customFields);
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

/** Steps that tidy the whole value: shown as on/off settings, like the page builder's Configuration menu. */
const CONFIG_KINDS = ["params", "fragment", "locale", "lowercase"] as const;
type ConfigKind = (typeof CONFIG_KINDS)[number];
const CONFIG_COPY: Record<ConfigKind, { label: string; sub: (url: boolean) => string; urlOnly: boolean }> = {
  params: { label: "Ignore query string", sub: () => "Ignores text after the question mark (?) in the URL", urlOnly: true },
  fragment: { label: "Ignore fragment", sub: () => "Ignores text after the pound sign (#) in the URL", urlOnly: true },
  locale: { label: "Ignore language folder", sub: () => "Ignores folders like /fra-fr/ in the URL", urlOnly: true },
  lowercase: {
    label: "Case insensitive",
    sub: (url) => `Disregards the capitalization of characters in the ${url ? "URL" : "value"}`,
    urlOnly: false,
  },
};
/** Steps listed under "More steps". */
const OTHER_KINDS: Step["kind"][] = ["before", "after", "suffix", "replace", "variants"];

/** The catalog we can test a value against: product links or IDs, from the sample events and preview products. */
function testCatalog(event: EventSetup, url: boolean) {
  const slug = (name: string) => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const named = [
    ...event.samples.filter((x) => x.product && !x.reason).map((x) => ({ name: x.product.split(" · ")[0], value: x.value })),
    ...PREVIEW_PRODUCTS.map((p) => ({ name: p.name, value: p.id })),
  ];
  if (url) return named.map((n) => ({ name: n.name, key: `louisvuitton.com/products/${slug(n.name)}` }));
  return named.filter((n) => !n.value.includes("/")).map((n) => ({ name: n.name, key: n.value.split("-")[0] }));
}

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
  const url = isUrlKey(event.keys.find((k) => k.id === rule.key));
  const [testValue, setTestValue] = useState("");
  const [tested, setTested] = useState<{ after: string; match?: string } | null>(null);
  useEffect(() => {
    if (open) {
      setSteps(extras.steps.length ? extras.steps : []);
      setPrompt("");
      setNote(null);
      setTested(null);
      setTestValue(url ? "https://louisvuitton.com/fra-fr/products/capucines-mm?utm_source=mail#reviews" : "M41112-NEW");
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = { ...extras, steps };
  const rate = rateFor(event, effectiveRule(event, rule, draft));
  const current = rateFor(event, effectiveRule(event, rule, extras));
  const examples =
    event.id === "view"
      ? ["Ignore tracking tags and the language folder", "Replace “_” with “-”"]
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
      setSteps((all) => [...all.filter((x) => !made.some((m) => m.kind === x.kind && CONFIG_KINDS.includes(x.kind as ConfigKind))), ...made]);
      setNote(`Wingz added ${made.length} ${made.length === 1 ? "step" : "steps"}. Check the examples below before you use it.`);
    }, 900);
  };

  const update = (id: number, patch: Partial<Step>) =>
    setSteps((all) => all.map((x) => (x.id === id ? ({ ...x, ...patch } as Step) : x)));
  const configOn = (k: ConfigKind) => steps.find((x) => x.kind === k);
  const setConfig = (k: ConfigKind, on: boolean) =>
    setSteps((all) => (on ? [...all, newStep(k)] : all.filter((x) => x.kind !== k)));
  const configs = CONFIG_KINDS.filter((k) => url || !CONFIG_COPY[k].urlOnly);
  const patterns = steps.filter((x): x is Extract<Step, { kind: "remove" }> => x.kind === "remove");
  const others = steps.filter((x) => OTHER_KINDS.includes(x.kind));

  const validate = () => {
    const strip = (v: string) => v.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
    const after = strip(transform(testValue.trim(), rule, draft));
    const caseless = !!configOn("lowercase");
    const hit = testCatalog(event, url).find((c) => (caseless ? c.key.toLowerCase() === after.toLowerCase() : c.key === after));
    setTested({ after, match: hit?.name });
  };

  const section = "rounded-xl border border-border bg-background";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Your rule for {keyLabel}</DialogTitle>
          <DialogDescription>Choose what to ignore before we look for the product in your catalog.</DialogDescription>
        </DialogHeader>

        <div className="max-h-[64vh] space-y-6 overflow-y-auto pr-1">
          {/* Configuration */}
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-xs font-medium text-muted-foreground">Configuration</p>
              {configs.some((k) => configOn(k)) && (
                <button
                  type="button"
                  onClick={() => setSteps((all) => all.filter((x) => !CONFIG_KINDS.includes(x.kind as ConfigKind)))}
                  className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  Reset to default
                </button>
              )}
            </div>
            <ul className={cn(section, "divide-y divide-border")}>
              {configs.map((k) => {
                const st = configOn(k);
                return (
                  <li key={k} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm text-foreground">{CONFIG_COPY[k].label}</p>
                        <p className="text-xs text-muted-foreground">{CONFIG_COPY[k].sub(url)}</p>
                      </div>
                      <Switch checked={!!st} onCheckedChange={(v) => setConfig(k, v)} aria-label={CONFIG_COPY[k].label} />
                    </div>
                    {k === "params" && st?.kind === "params" && (
                      <div className="mt-2 flex items-center gap-2">
                        <span className="shrink-0 text-xs text-muted-foreground">Keep these parameters</span>
                        <Input
                          aria-label="Parameters to keep"
                          value={st.keep}
                          onChange={(e) => update(st.id, { keep: e.target.value })}
                          placeholder="Optional, e.g. variant, color"
                          className="h-8 font-mono text-xs"
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Patterns */}
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">Ignore text that matches a pattern</p>
            <p className="mb-2 text-xs text-muted-foreground">
              Use * for any text, like <span className="font-mono">/*-*/</span> or <span className="font-mono">-*</span>. Need
              more control? Choose “Matches regex”.
            </p>
            <ul className="space-y-2">
              {patterns.map((p) => {
                const invalid = !!p.text && !removeRegex(p);
                return (
                  <li key={p.id}>
                    <div className="flex items-center gap-2">
                      <Select value={p.regex ? "regex" : "pattern"} onValueChange={(v) => update(p.id, { regex: v === "regex" })}>
                        <SelectTrigger className="h-8 w-40 text-sm" aria-label="Match type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pattern">Matches pattern</SelectItem>
                          <SelectItem value="regex">Matches regex</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        aria-label="Pattern"
                        aria-invalid={invalid}
                        value={p.text}
                        onChange={(e) => update(p.id, { text: e.target.value })}
                        placeholder={p.regex ? "^/[a-z]{3}-[a-z]{2}" : "e.g. -NEW or /*-*/"}
                        className={cn("h-8 flex-1 font-mono text-sm", invalid && "border-danger-fg")}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground"
                        aria-label="Remove pattern"
                        onClick={() => setSteps((all) => all.filter((x) => x.id !== p.id))}
                      >
                        <X />
                      </Button>
                    </div>
                    {invalid && <p className="mt-1 text-xs text-danger-fg">Invalid regex</p>}
                  </li>
                );
              })}
            </ul>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => setSteps((all) => [...all, newStep("remove")])}>
              <Plus aria-hidden /> Add a pattern
            </Button>
          </div>

          {/* More steps */}
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">More steps</p>
            {others.length > 0 && (
              <ol className="mb-2 space-y-2">
                {others.map((st, i) => (
                  <li key={st.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                    <span className="w-5 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                    <Select
                      value={st.kind}
                      onValueChange={(k) => setSteps((all) => all.map((x) => (x.id === st.id ? { ...newStep(k as Step["kind"]), id: st.id } : x)))}
                    >
                      <SelectTrigger className="h-8 w-52 text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {OTHER_KINDS.map((k) => (
                          <SelectItem key={k} value={k}>
                            {STEP_LABEL[k]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {(st.kind === "before" || st.kind === "after") && (
                      <Input
                        aria-label="Separator"
                        value={st.sep}
                        onChange={(e) => update(st.id, { sep: e.target.value.slice(0, 3) })}
                        className="h-8 w-16 text-center font-mono"
                      />
                    )}
                    {st.kind === "suffix" && (
                      <Input
                        aria-label="Ending"
                        value={st.suffix}
                        onChange={(e) => update(st.id, { suffix: e.target.value })}
                        className="h-8 w-32 font-mono"
                      />
                    )}
                    {st.kind === "replace" && (
                      <>
                        <Input
                          aria-label="Replace"
                          value={st.from}
                          onChange={(e) => update(st.id, { from: e.target.value.slice(0, 3) })}
                          className="h-8 w-14 text-center font-mono"
                        />
                        <span className="text-muted-foreground">with</span>
                        <Input
                          aria-label="With"
                          value={st.to}
                          onChange={(e) => update(st.id, { to: e.target.value.slice(0, 3) })}
                          placeholder="space"
                          className="h-8 w-16 text-center font-mono"
                        />
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-auto size-7 text-muted-foreground"
                      aria-label="Remove step"
                      onClick={() => setSteps((all) => all.filter((x) => x.id !== st.id))}
                    >
                      <X />
                    </Button>
                    <p className="basis-full pl-7 text-xs text-muted-foreground">{STEP_HINT[st.kind]}</p>
                  </li>
                ))}
              </ol>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Plus aria-hidden /> Add a step
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-80">
                {OTHER_KINDS.map((k) => (
                  <DropdownMenuItem
                    key={k}
                    onSelect={() => setSteps((all) => [...all, newStep(k)])}
                    className="flex-col items-start gap-0.5"
                  >
                    <span className="text-sm">{STEP_LABEL[k]}</span>
                    <span className="text-xs text-muted-foreground">{STEP_HINT[k]}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Wingz */}
          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Sparkles className="size-3.5" aria-hidden /> Or describe it to Wingz
            </p>
            <div className="flex gap-2">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={2}
                placeholder="e.g. ignore tracking tags, or keep the part before “-”"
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

          {/* Test a value */}
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Test a {url ? "URL" : "value"}</p>
            <div className="flex gap-2">
              <Input
                aria-label={`Test ${url ? "URL" : "value"}`}
                value={testValue}
                onChange={(e) => {
                  setTestValue(e.target.value);
                  setTested(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && validate()}
                placeholder={url ? "Enter test URL" : "Enter test value"}
                className="h-9 flex-1 font-mono text-xs"
              />
              <Button variant="outline" onClick={validate} disabled={!testValue.trim()}>
                Validate
              </Button>
            </div>
            {tested && (
              <div className="mt-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
                <p className={cn("flex items-center gap-1.5 font-medium", tested.match ? "text-success-fg" : "text-warning-fg")}>
                  {tested.match ? <CheckCircle2 className="size-3.5" aria-hidden /> : <CircleHelp className="size-3.5" aria-hidden />}
                  {tested.match ? `Successfully matched: ${tested.match}` : "No match found"}
                </p>
                <p className="mt-1 text-muted-foreground">
                  This is how it will be matched → <span className="break-all font-mono text-foreground">{tested.after || "(empty)"}</span>
                </p>
              </div>
            )}
          </div>

          {/* Before / after on real values */}
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-xs font-medium text-muted-foreground">Before and after, on real events</p>
              <p className="text-sm">
                <span className="text-xl font-semibold tabular-nums text-foreground">{rate}%</span>{" "}
                <span className="text-muted-foreground">product found</span>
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
          <Button
            onClick={() => onUse(steps.filter((x) => x.kind !== "remove" || (x.text && removeRegex(x))))}
            disabled={patterns.some((p) => !!p.text && !removeRegex(p))}
          >
            Use this rule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RuleColumn({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      {label && (
        <p className="mb-1.5 h-4 text-[11px] font-semibold uppercase leading-4 tracking-wide text-muted-foreground">
          {label}
        </p>
      )}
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

/** Ready-made instructions: paste them into an AI assistant, or share them with whoever manages your tracking. */
function FixInstructions() {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={FIX_INSTRUCTIONS} label="Copy fix instructions" primary />
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Hide" : "Preview"}
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Paste them into an AI assistant like ChatGPT or Claude to get the code, or share them with whoever manages your
        tracking.
      </p>
      {open && (
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground">
          {FIX_INSTRUCTIONS}
        </pre>
      )}
    </div>
  );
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

/* ------------------------------------------------------------------ match by example */

/** One real product, shown with how it appears in each event and in the Wingify catalog (dummy). */
const EXAMPLE = {
  product: PREVIEW_PRODUCTS[0],
  price: "€1,290",
  /** What this product's events carry, per analytics value. */
  eventValues: {
    page_url: "louisvuitton.com/fra-fr/products/lv-trainer-sneaker?utm_source=mail",
    page_path: "/fra-fr/products/lv-trainer-sneaker",
    page_title: "LV Trainer Sneaker | Louis Vuitton",
    sku: "1A9JH1-NEW",
    item_name: "LV Trainer Sneaker",
    items_id: "1A9JH1",
    items_name: "LV Trainer Sneaker",
  } as Record<string, string>,
  catalogValues: {
    link: "louisvuitton.com/products/lv-trainer-sneaker",
    id: "1A9JH1",
    variantSku: "1A9JH1-42",
    name: "LV Trainer Sneaker",
  } as Record<string, string>,
};

const SHOPPER_DID: Record<EventId, string> = {
  view: "A shopper viewed it",
  cart: "A shopper added it to cart",
  purchase: "A shopper bought it",
};

/**
 * Detection wasn't sure, so the user shows us the match, all signals on one page. For each one:
 * the value its event carries and the catalog field it equals, using one real product as the
 * example. Each pick is tested on every event right away.
 */
function MatchForm({
  events,
  statuses,
  rules,
  skipped,
  customFields,
  onRule,
  onSkip,
  onAddKey,
  onDone,
}: {
  events: EventSetup[];
  statuses: Statuses;
  rules: Partial<Record<EventId, Rule>>;
  skipped: Partial<Record<EventId, boolean>>;
  customFields: CustomField[];
  onRule: (id: EventId, r: Rule) => void;
  onSkip: (id: EventId, v: boolean) => void;
  onAddKey: (id: EventId, k: KeyOption) => void;
  onDone: () => void;
}) {
  const settled = (e: EventSetup) => !!skipped[e.id] || hasNumbers(statuses[e.id]);
  const ready = events.filter(settled).length;
  return (
    <section className="flex flex-1 flex-col rounded-2xl border border-border bg-background [container-type:inline-size]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Which values are the same?</h2>
          <p className="mt-1 text-sm text-muted-foreground">For each signal, pick one value on each side.</p>
        </div>
        <ExampleProduct />
      </div>

      <ul className="divide-y divide-border">
        {events.map((e) => (
          <li key={e.id}>
            <MatchRow
              event={e}
              status={statuses[e.id]}
              rule={rules[e.id]}
              skipped={!!skipped[e.id]}
              customFields={customFields}
              onRule={(r) => onRule(e.id, r)}
              onSkip={(v) => onSkip(e.id, v)}
              onAddKey={(k) => onAddKey(e.id, k)}
            />
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-border px-6 py-5">
        <p className="text-sm text-muted-foreground">
          {ready} of {events.length} done
        </p>
        <Button disabled={ready < events.length} onClick={onDone}>
          See results <ArrowRight aria-hidden />
        </Button>
      </div>
    </section>
  );
}

/** The one real product the examples come from. */
function ExampleProduct() {
  return (
    <div className="flex items-center gap-3">
      <img src={EXAMPLE.product.image} alt="" className="size-10 rounded-lg bg-muted object-contain" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{EXAMPLE.product.name}</p>
        <p className="text-xs text-muted-foreground">In your Wingify catalog · {EXAMPLE.price}</p>
      </div>
    </div>
  );
}

function MatchRow({
  event,
  status,
  rule,
  skipped,
  customFields,
  onRule,
  onSkip,
  onAddKey,
}: {
  event: EventSetup;
  status: Status;
  rule?: Rule;
  skipped: boolean;
  customFields: CustomField[];
  onRule: (r: Rule) => void;
  onSkip: (v: boolean) => void;
  onAddKey: (k: KeyOption) => void;
}) {
  const [key, setKey] = useState<string | undefined>(rule?.key);
  const [field, setField] = useState<CatalogField | undefined>(rule?.field);
  const [propOpen, setPropOpen] = useState(false);
  const sig = SIGNAL[event.id];

  const pick = (k?: string, f?: CatalogField) => {
    setKey(k);
    setField(f);
    if (k && f) onRule({ key: k, field: f, cleanups: [] });
  };
  const fields = [...CATALOG_FIELDS, ...customFields] as { id: string; label: string; sample: string }[];
  const valueOf = (k: KeyOption) => shortUrl(EXAMPLE.eventValues[k.id] ?? k.sample);
  const catalogValue = (f: { id: string; sample: string }) => shortUrl(EXAMPLE.catalogValues[f.id] ?? f.sample);
  const keyOption = event.keys.find((k) => k.id === key);
  const fieldOption = fields.find((f) => f.id === field);
  const paired = !!(key && field) && status.state !== "unset" && !skipped;
  const found = paired ? Math.round((event.volume * status.rate) / 100) : 0;

  return (
    <div className="space-y-4 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[15px] font-semibold text-foreground">{event.label}</p>
          <p className="text-xs text-muted-foreground">
            {fmt(event.volume)} this month · {SHOPPER_DID[event.id].toLowerCase()}
          </p>
        </div>
        {skipped ? (
          <Button variant="ghost" size="sm" onClick={() => onSkip(false)}>
            <RotateCcw aria-hidden /> Undo skip
          </Button>
        ) : (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onSkip(true)}>
            Skip for now
          </Button>
        )}
      </div>

      {skipped ? (
        <p className="text-sm text-muted-foreground">Skipped. Products won’t get this number.</p>
      ) : (
        <>
          <div className="grid items-start gap-3 [@container(min-width:640px)]:grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)]">
            <RuleColumn label={`From ${SOURCE.name}`}>
              <Select value={key} onValueChange={(v) => (v === CUSTOM ? setPropOpen(true) : pick(v, field))}>
                <SelectTrigger className="h-10" aria-label={`${event.label}: value from the event`}>
                  <SelectValue placeholder="Choose a value">{keyOption?.label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {event.keys.map((k) => (
                    <SelectItem key={k.id} value={k.id} textValue={k.label}>
                      <OptionText label={k.label} value={valueOf(k)} />
                    </SelectItem>
                  ))}
                  <SelectSeparator />
                  <SelectItem value={CUSTOM}>
                    <span className="flex items-center gap-1.5">
                      <Plus className="size-3.5" aria-hidden /> Another property…
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              {keyOption && <ChosenValue value={valueOf(keyOption)} />}
            </RuleColumn>

            <span className="hidden h-10 items-center justify-center [@container(min-width:640px)]:mt-[22px] [@container(min-width:640px)]:flex" aria-hidden>
              <span className="flex size-7 items-center justify-center rounded-full border border-border bg-background text-sm text-muted-foreground">
                =
              </span>
            </span>

            <RuleColumn label="In your Wingify catalog">
              <Select value={field} onValueChange={(v) => pick(key, v as CatalogField)}>
                <SelectTrigger className="h-10" aria-label={`${event.label}: field in the catalog`}>
                  <SelectValue placeholder="Choose a field">{fieldOption?.label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {fields.map((f) => (
                    <SelectItem key={f.id} value={f.id} textValue={f.label}>
                      <OptionText label={f.label} value={catalogValue(f)} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldOption && <ChosenValue value={catalogValue(fieldOption)} />}
            </RuleColumn>
          </div>

          {paired && (
            <div className="space-y-2 rounded-xl bg-muted/50 p-4" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-foreground">
                  {found > 0 ? (
                    <>
                      Product found for <span className="font-semibold">{fmt(found)}</span> of {fmt(event.volume)} {sig.unit}
                    </>
                  ) : (
                    "This pair finds no products. Try another one."
                  )}
                </p>
                {found > 0 && (
                  <span className="flex items-center gap-2">
                    <span className="text-lg font-semibold tabular-nums text-foreground">{status.rate}%</span>
                    <QualityBadge state={status.state} />
                  </span>
                )}
              </div>
              <Wire status={status} active={false} broken={false} />
            </div>
          )}
        </>
      )}

      <CustomPropertyDialog
        open={propOpen}
        onOpenChange={setPropOpen}
        event={event}
        customFields={customFields}
        onCreate={(k) => {
          onAddKey(k);
          pick(k.id, field);
        }}
      />
    </div>
  );
}

/** Dropdown option: the name, then this product's value in small mono text. */
function OptionText({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex min-w-0 flex-col py-0.5">
      <span>{label}</span>
      <span className="max-w-[320px] truncate font-mono text-xs text-muted-foreground">{value}</span>
    </span>
  );
}

/** The picked value, shown in full under its dropdown. */
function ChosenValue({ value }: { value: string }) {
  return <p className="mt-2 break-all rounded-lg bg-muted px-3 py-2 font-mono text-xs text-foreground">{value}</p>;
}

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

type Signal = "views" | "add-to-carts" | "purchases";

type Check =
  | { kind: "linked"; value: number; estimated: boolean }
  | { kind: "missing"; reason: string; sample?: string }
  | { kind: "pending" };

/** How one product's views, add-to-carts and purchases link, given the event-level statuses. */
function checkProduct(p: PreviewProduct, visible: Record<EventId, Status | undefined>): Record<Signal, Check> {
  const one = (raw: number, s: Status | undefined, miss?: { sample: string; reason: string }): Check => {
    if (!s) return { kind: "pending" };
    if (s.state === "noProductInfo") return { kind: "missing", reason: "Orders don’t say which products were bought" };
    if (s.state === "notReceived") return { kind: "missing", reason: "Not tracked yet" };
    if (miss) return { kind: "missing", reason: miss.reason, sample: miss.sample };
    const m = metric(raw, s);
    return m ? { kind: "linked", value: m.value, estimated: m.estimated } : { kind: "pending" };
  };
  return {
    views: one(p.views, visible.view, p.notLinked?.views),
    "add-to-carts": one(p.carts, visible.cart, p.notLinked?.carts),
    purchases: one(p.purchases, visible.purchase),
  };
}

const SIGNAL_ROWS: { sig: Signal; label: string; Icon: typeof Eye }[] = [
  { sig: "views", label: "Views", Icon: Eye },
  { sig: "add-to-carts", label: "Add-to-carts", Icon: ShoppingCart },
  { sig: "purchases", label: "Purchases", Icon: Receipt },
];

function StorefrontPreview({
  productIndex,
  onProduct,
  visible,
  live,
  idle,
}: {
  productIndex: number;
  onProduct: (i: number) => void;
  visible: Record<EventId, Status | undefined>;
  live: boolean;
  idle: boolean;
}) {
  const [enriched, setEnriched] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const p = PREVIEW_PRODUCTS[productIndex];
  const others = PREVIEW_PRODUCTS.filter((_, i) => i !== productIndex);
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  const check = checkProduct(p, visible);
  const on: Record<Signal, boolean> = {
    views: check.views.kind === "linked",
    "add-to-carts": check["add-to-carts"].kind === "linked",
    purchases: check.purchases.kind === "linked",
  };
  const views = check.views.kind === "linked" ? check.views : undefined;
  const sold = check.purchases.kind === "linked" ? check.purchases : undefined;
  const carted = check["add-to-carts"].kind === "linked" ? check["add-to-carts"] : undefined;
  const show = (sig: Signal) => (enriched ? on[sig] : false);
  const noteFor = (sig: Signal) => {
    const c = check[sig];
    if (c.kind !== "missing" || !c.sample) return undefined;
    return { text: `${SIGNAL_ROWS.find((r) => r.sig === sig)!.label} not linked for this product`, why: c.reason, sample: c.sample };
  };

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Tester: pick any product */}
      <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-9 w-full justify-start gap-2 bg-background px-2.5 text-left font-normal">
            <img src={p.image} alt="" className="size-6 shrink-0 rounded bg-muted/40 object-contain" />
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{p.name}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{p.id}</span>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
          <Command>
            <CommandInput placeholder="Search by name, ID or link" />
            <CommandList>
              <CommandEmpty>No product matches. Try a name, ID or link.</CommandEmpty>
              {PREVIEW_PRODUCTS.map((x, i) => (
                <CommandItem
                  key={x.id}
                  value={`${x.name} ${x.id} /products/${x.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  onSelect={() => {
                    onProduct(i);
                    setPickerOpen(false);
                  }}
                  className="gap-2"
                >
                  <img src={x.image} alt="" className="size-6 shrink-0 rounded bg-muted/40 object-contain" />
                  <span className="min-w-0 flex-1 truncate">{x.name}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">{x.id}</span>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Compare */}
      <div role="radiogroup" aria-label="Compare" className="grid grid-cols-2 rounded-lg bg-muted p-0.5 text-xs">
        {[
          { v: false, label: "Without" },
          { v: true, label: "With enrichment" },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={enriched === o.v}
            onClick={() => setEnriched(o.v)}
            className={cn(
              "rounded-md px-2.5 py-1 font-medium transition-colors",
              enriched === o.v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      {/* The page, on a soft stage */}
      <div className="flex-1 rounded-xl bg-muted p-2.5">
        <div className="overflow-hidden rounded-lg border border-border bg-background shadow-sm">
          {/* Browser chrome */}
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <span className="flex gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-2 rounded-full bg-muted-foreground/25" />
              ))}
            </span>
            <span className="min-w-0 flex-1 truncate rounded-md bg-muted/60 px-2 py-1 font-mono text-[10px] text-muted-foreground">
              louisvuitton.com/products/{slug}
            </span>
            {live && <span className="rounded-full bg-success-bg px-2 py-0.5 text-[10px] font-medium text-success-fg">Live</span>}
          </div>

          <div className="space-y-3 p-3">
            <div className="relative overflow-hidden rounded-lg bg-muted/40">
              <img src={p.image} alt={p.name} className="mx-auto aspect-[16/9] w-full object-contain p-3" />
              <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
                {show("views") && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-medium text-background">
                    <Flame className="size-3" aria-hidden /> Trending
                  </span>
                )}
                {show("purchases") && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm">
                    <Trophy className="size-3" aria-hidden /> Bestseller
                  </span>
                )}
              </div>
            </div>

            <div>
              <p className="text-[15px] font-semibold text-foreground">{p.name}</p>
              <p className="text-sm text-muted-foreground">€{fmt(PRICE[p.name])}</p>
            </div>

            {enriched ? (
              <>
                <div className="space-y-1.5">
                  <Enriched on={on.views} from="views" idle={idle} note={noteFor("views")}>
                    <Eye className="size-3.5 text-muted-foreground" aria-hidden />
                    <span>
                      <strong className="font-semibold tabular-nums">{views ? fmt(views.value) : "—"}</strong> people viewed this
                    </span>
                  </Enriched>
                  <Enriched on={on["add-to-carts"]} from="add-to-carts" idle={idle} note={noteFor("add-to-carts")}>
                    <ShoppingCart className="size-3.5 text-muted-foreground" aria-hidden />
                    <span>
                      <strong className="font-semibold tabular-nums">{carted ? fmt(carted.value) : "—"}</strong> added to cart
                    </span>
                  </Enriched>
                  <Enriched on={on.purchases} from="purchases" idle={idle} note={noteFor("purchases")}>
                    <Receipt className="size-3.5 text-muted-foreground" aria-hidden />
                    <span>
                      <strong className="font-semibold tabular-nums">
                        {sold ? `${sold.estimated ? "~" : ""}${fmt(sold.value)}` : "—"}
                      </strong>{" "}
                      sold this month{sold?.estimated && <span className="text-muted-foreground"> · estimated</span>}
                    </span>
                  </Enriched>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-medium text-foreground">Bought together</p>
                    <SourceTag on={on["add-to-carts"]} from="add-to-carts" />
                  </div>
                  {on["add-to-carts"] ? (
                    <div className="grid grid-cols-2 gap-2">
                      {others.slice(0, 2).map((o) => (
                        <div key={o.id} className="rounded-lg border border-border p-2">
                          <div className="mb-1.5 rounded-md bg-muted/40">
                            <img src={o.image} alt="" className="mx-auto h-10 w-full object-contain p-1" />
                          </div>
                          <p className="truncate text-xs font-medium text-foreground">{o.name}</p>
                          <p className="text-[11px] text-muted-foreground">€{fmt(PRICE[o.name])}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Waiting from="add-to-carts" idle={idle} />
                  )}
                </div>
              </>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs leading-relaxed text-muted-foreground">
                Without enrichment, we only know what’s in your catalog for this product: photo, name and price.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A line on the product page that comes from one event; shows where it comes from, or what it waits for. */
function Enriched({
  on,
  from,
  idle,
  note,
  children,
}: {
  on: boolean;
  from: Signal;
  idle: boolean;
  /** Overrides the waiting text, e.g. when this one product didn't link. */
  note?: Note;
  children: React.ReactNode;
}) {
  if (!on) return <Waiting from={from} idle={idle} note={note} />;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-sm text-foreground">
      <span className="flex items-center gap-2 whitespace-nowrap">{children}</span>
      <SourceTag on from={from} />
    </div>
  );
}

function SourceTag({ on, from }: { on: boolean; from: Signal }) {
  if (!on) return null;
  return (
    <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">from {from}</span>
  );
}

type Note = { text: string; why: string; sample?: string };

function Waiting({ from, idle, note }: { from: Signal; idle: boolean; note?: Note }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-dashed border-border px-2.5 py-1.5 text-xs text-muted-foreground">
      <Link2Off className="mt-px size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0">
        {idle ? `Appears once ${from} are linked` : (note?.text ?? `Waiting for ${from} to be linked`)}
        {note && !idle && (
          <span className="mt-0.5 block">
            {note.why}
            {note.sample && <span className="block truncate font-mono text-[10px]">{note.sample}</span>}
          </span>
        )}
      </span>
    </div>
  );
}
