/**
 * Commerce → Get started → "Link events to products" — VERSION 4 · Live storefront.
 * Reimagined from scratch. One screen, four moments:
 *   1. idle     – the three shopper signals (product views, add to cart events, purchases) are drawn as wires
 *                 from analytics to the Louis Vuitton catalog, not connected yet.
 *   2. linking  – "Connect the dots": each wire fills in turn and the storefront lights up.
 *   3. review   – open a wire to read and edit its rule as a sentence, checked live on
 *                 real events; the storefront preview shows what shoppers will see.
 *   4. live     – go live; the preview turns into the live storefront.
 * Dummy data in src/data/commerceEventLinking.ts (Louis Vuitton).
 */

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ExternalLink,
  Link2,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  AlertTriangle,
  CircleHelp,
  Copy,
  Database,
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
  SlidersHorizontal,
  X,
} from "@/components/icons/protoLucide";
import type { BadgeTone } from "@/components/ui/badge";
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
} from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipArrow, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import UseCasePill from "./UseCasePill";
import { Badge, Button, DialogTitle, Input, SelectTrigger, SheetTitle, Textarea } from "./enrichDs";
import {
  CATALOG_FIELDS,
  CLEANUPS,
  CONNECTED_TOOLS,
  ESTIMATE_COVERAGE,
  GOOD_RATE,
  MIN_EVENTS,
  OK_RATE,
  PREVIEW_PRODUCTS,
  type PreviewProduct,
  TECH_MESSAGE,
  FIX_INSTRUCTIONS,
  bestRule,
  eventsFor,
  rateFor,
  sampleLinks,
  type AnalyticsSource,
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
const ESTIMATE_SWITCH_ID = "estimate-sales-switch";

type State = "good" | "improve" | "low" | "tooFew" | "noProductInfo" | "estimated" | "notReceived" | "skipped" | "unset";
type Status = { state: State; rate: number };
type Statuses = Record<EventId, Status>;

/** The analytics tool whose events are being linked. One at a time, even when several are connected. */
const SourceContext = createContext<AnalyticsSource>(CONNECTED_TOOLS[0]);
const useSource = () => useContext(SourceContext);

const CATALOG_SIZE = "4,860";
const fmt = (n: number) => n.toLocaleString("en-US");

/** Shopper-language name for each signal. */
/**
 * How each event reads in copy. unit: after a number ("4,210 add to cart events").
 * many / one: inside a sentence ("You skipped add to cart events", "Link each add to cart event").
 */
const SIGNAL: Record<
  EventId,
  { icon: typeof Eye; unit: string; many: string; one: string; metric: "views" | "carts" | "purchases" }
> = {
  view: { icon: Eye, unit: "views", many: "product views", one: "product view", metric: "views" },
  cart: { icon: ShoppingCart, unit: "add to cart events", many: "add to cart events", one: "add to cart event", metric: "carts" },
  purchase: { icon: Receipt, unit: "purchases", many: "purchases", one: "purchase", metric: "purchases" },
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
  params: "Ignore tracking tags",
  locale: "Ignore the language folder",
  fragment: "Ignore the # part",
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
  fragment: "Ignores text after # in the URL",
  lowercase: "ABC-12 and abc-12 count as the same",
  variants: "M40995 links M40995-38, M40995-40…",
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
      return "ignore the # part";
    case "suffix":
      return `remove ${show(s.suffix)} at the end`;
    case "replace":
      return `replace ${show(s.from)} with ${show(s.to)}`;
    case "params":
      return s.keep.trim() ? `ignore tracking tags, keep ${s.keep.trim()}` : "ignore tracking tags";
    case "locale":
      return "ignore the language folder";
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
  /** Open the product page preview from the start (Settings does; Get started doesn't). */
  previewOpen?: boolean;
  /** Name for the footer button: Settings says "Save" (it saves and goes back), Get started "Continue". */
  doneLabel?: string;
  /** Open straight on the results, without the "reading your events" loader (Settings, already linked). */
  skipLoader?: boolean;
};

export default function LinkEventsV4({ embedded }: { embedded?: Embedded }) {
  if (embedded) {
    return (
      <Flow
        scenario={embedded.scenario}
        entry={embedded.entry}
        onRestart={embedded.onBack}
        onLinked={embedded.onLinked}
        onLive={embedded.onLive}
        initialPreviewOpen={embedded.previewOpen}
        doneLabel={embedded.doneLabel}
        skipLoader={embedded.skipLoader}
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
      <Flow key={`${scenario}-${run}`} scenario={scenario} entry={entry} onRestart={() => {
        setEntry("idle");
        setRun((r) => r + 1);
      }} />

      {/* Prototype-only: jump to a use case. Drag the grip to move it anywhere on the page. */}
      <UseCasePill value={scenario} onChange={pick} defaultClassName="bottom-[68px] right-5" />
    </>
  );
}

type FlowProps = {
  scenario: ScenarioId;
  entry: Phase;
  onRestart: () => void;
  onLinked?: () => void;
  onLive?: () => void;
  embedded?: boolean;
  initialPreviewOpen?: boolean;
  doneLabel?: string;
  skipLoader?: boolean;
};

/** Event names as they read in a list inside a sentence. */
const IN_SENTENCE: Record<EventId, string> = { view: "product views", cart: "add to cart", purchase: "purchases" };
const listNames = (ids: EventId[]) => {
  const names = ids.map((id) => IN_SENTENCE[id]);
  return names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names.join(" and ");
};

/** One tool connected: its events. Several: the same step once per tool, behind a switcher. */
function Flow(props: FlowProps) {
  return props.scenario === "twoTools" ? <ToolsFlow {...props} /> : <Experience {...props} />;
}

function PageHeader({ title, embedded, children }: { title: string; embedded?: boolean; children: ReactNode }) {
  return (
    <header className={cn("flex items-start justify-between gap-6", embedded ? "mb-8" : "mb-10")}>
      <div className="max-w-3xl">
        <h1 className="text-xl font-medium tracking-normal text-foreground">{title}</h1>
        {children}
      </div>
      {/* Same place and style as the live app's Documentation button. */}
      <span className="flex shrink-0 items-center gap-2">
        <Button variant="outline" size="sm" asChild>
          <a href="#documentation" target="_blank" rel="noreferrer">
            Documentation <ExternalLink aria-hidden />
          </a>
        </Button>
      </span>
    </header>
  );
}

/** How far one tool is: still reading its events, or which of them aren't Ready to use. */
type ToolProgress = { checking: boolean; notReady: EventId[] };

const TOOL_ICON: Record<string, typeof Eye> = { ga4: BarChart3, data360: Database };

/**
 * Several analytics tools connected. Each sends product data its own way, so each has its own
 * links, fixes and numbers. All stay mounted: switching never loses a fix.
 */
function ToolsFlow(props: FlowProps) {
  const [progress, setProgress] = useState<Record<string, ToolProgress>>({});
  /** Opens on the first tool that still needs work. */
  const [active, setActive] = useState(
    () =>
      (
        CONNECTED_TOOLS.find((t) =>
          eventsFor(t.scenario).some((e) => !e.detected || rateFor(e, e.detected) < GOOD_RATE)
        ) ?? CONNECTED_TOOLS[0]
      ).id
  );
  const isReady = (id: string) => !!progress[id] && !progress[id].checking && progress[id].notReady.length === 0;

  return (
    <div className={cn(!props.embedded && "px-12 pt-8")}>
      <PageHeader title="Enrich catalog with analytics data" embedded={props.embedded}>
        <p className="mt-2 text-sm text-muted-foreground">
          You connected {CONNECTED_TOOLS.length} analytics tools. Each one sends product data its own way, so link them
          to your Wingify catalog one at a time.
        </p>
      </PageHeader>

      <Tabs value={active} onValueChange={setActive}>
        <TabsList variant="underline" aria-label="Analytics tools" className="mb-5 flex w-full gap-8">
          {CONNECTED_TOOLS.map((t) => {
            const ToolIcon = TOOL_ICON[t.id];
            const p = progress[t.id];
            return (
              <TabsTrigger key={t.id} value={t.id} className="gap-2">
                <ToolIcon className="size-4" aria-hidden />
                {t.name}
                {!p || p.checking ? (
                  <Badge tone="neutral" className="shrink-0">Checking…</Badge>
                ) : p.notReady.length > 0 ? (
                  <Badge tone="amber" className="shrink-0">{p.notReady.length} to fix</Badge>
                ) : (
                  <Badge tone="green" className="shrink-0">Ready to use</Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {CONNECTED_TOOLS.map((t) => {
          const next = CONNECTED_TOOLS.find((o) => o.id !== t.id && !isReady(o.id));
          return (
            <TabsContent key={t.id} value={t.id} forceMount className="mt-0 data-[state=inactive]:hidden">
              <SourceContext.Provider value={t}>
                <Experience
                  {...props}
                  scenario={t.scenario}
                  volumes={t.volumes}
                  oneOfMany
                  nextTool={next && { name: next.name, notReady: progress[next.id]?.notReady ?? [], open: () => setActive(next.id) }}
                  onProgress={(p) => setProgress((all) => ({ ...all, [t.id]: p }))}
                />
              </SourceContext.Provider>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

function Experience({
  scenario,
  entry,
  onRestart,
  onLinked,
  onLive,
  embedded,
  initialPreviewOpen = false,
  doneLabel = "Continue",
  skipLoader = false,
  volumes,
  oneOfMany = false,
  nextTool,
  onProgress,
}: FlowProps & {
  /** This tool's own event counts. */
  volumes?: Record<EventId, number>;
  /** One of several tools: the page header and the way back live above the switcher. */
  oneOfMany?: boolean;
  /** Another tool that isn't ready yet. Continue waits for it. */
  nextTool?: { name: string; notReady: EventId[]; open: () => void };
  onProgress?: (p: ToolProgress) => void;
}) {
  const source = useSource();
  const analytics = scenario !== "noAnalytics";
  const baseEvents = useMemo(
    () =>
      eventsFor(scenario === "detecting" ? "typical" : scenario).map((e) => (volumes ? { ...e, volume: volumes[e.id] } : e)),
    [scenario, volumes]
  );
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
  /**
   * Add to cart and purchases both carry the products' own properties (item ID, item name…),
   * so they share one pair: linking either one links the other, when the other sends that property.
   */
  const partnerRule = (from: EventId, r: Rule): [EventId, Rule] | undefined => {
    const to: EventId | undefined = from === "cart" ? "purchase" : from === "purchase" ? "cart" : undefined;
    if (!to) return undefined;
    const path = events.find((e) => e.id === from)?.keys.find((k) => k.id === r.key)?.path;
    const key = events.find((e) => e.id === to)?.keys.find((k) => k.path === path);
    return key ? [to, { ...r, key: key.id }] : undefined;
  };
  const withPartner = (all: Partial<Record<EventId, Rule>>, id: EventId, r: Rule) => {
    const p = partnerRule(id, r);
    return { ...all, [id]: r, ...(p ? { [p[0]]: p[1] } : {}) };
  };
  const [rules, setRules] = useState<Partial<Record<EventId, Rule>>>(() => {
    const start: Partial<Record<EventId, Rule>> = Object.fromEntries(
      events.filter((e) => e.detected).map((e) => [e.id, e.detected!])
    );
    /* One of the two detected, the other not: the detected pair links both. */
    for (const id of ["cart", "purchase"] as EventId[]) {
      const p = start[id] && partnerRule(id, start[id]!);
      if (p && !start[p[0]]) start[p[0]] = p[1];
    }
    return start;
  });
  const [extras, setExtras] = useState<Partial<Record<EventId, Extras>>>({});
  /** Fixes added to the shared pair apply to both events too. */
  const setExtrasFor = (id: EventId, x: Extras) =>
    setExtras((all) => {
      const to = id === "cart" ? "purchase" : id === "purchase" ? "cart" : undefined;
      return { ...all, [id]: x, ...(to && rules[to] && partnerRule(id, rules[id]!) ? { [to]: x } : {}) };
    });
  /** "Auto-link not sure": the user shows us every match in one form. Null = regular rows. */
  const [teachAt, setTeachAt] = useState<number | null>(scenario === "notConfident" ? 0 : null);
  const [estimate, setEstimate] = useState(false);
  const [skipped, setSkipped] = useState<Partial<Record<EventId, boolean>>>({});
  /** Open rows. Rows detection couldn't link start open, so the match dropdowns show upfront. */
  const [openIds, setOpenIds] = useState<EventId[]>(() =>
    events
      .filter((e) => !e.detected && e.volume > 0)
      .map((e) => e.id)
      // One row open at a time: start with the first that needs the user, the next opens once it's done.
      .slice(0, 1)
  );
  const [product, setProduct] = useState(0);
  /** The product page preview is closed until the user asks to see it. */
  const [previewOpen, setPreviewOpen] = useState(initialPreviewOpen);
  /** Every time the page opens: a card-sized loader while we read the events and compare them to the catalog. */
  const [loading, setLoading] = useState(analytics && !skipLoader);

  const statuses = Object.fromEntries(
    events.map((e) => {
      const r = rules[e.id];
      return [e.id, statusFor(e, r ? effectiveRule(e, r, extras[e.id] ?? NO_EXTRAS) : undefined, estimate, !!skipped[e.id])];
    })
  ) as Statuses;

  /* Linking animation: one wire at a time. Rows stay closed; the user opens the one they want. */
  useEffect(() => {
    if (phase !== "linking" || loading) return;
    if (revealed >= events.length) {
      const t = setTimeout(() => {
        setPhase("review");
        onLinked?.();
      }, 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRevealed((n) => n + 1), revealed === 0 ? 500 : 1100);
    return () => clearTimeout(t);
  }, [phase, revealed, events, loading]); // eslint-disable-line react-hooks/exhaustive-deps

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
    // Same loader as when the page opens; it skips straight to the results when done.
    setLoading(true);
  };

  const shown = (i: number) => phase === "review" || phase === "live" || i < revealed;
  /** Rows and their buttons are usable from the start, even while linking runs. */
  const ready = phase === "review" || phase === "linking";
  const visible = Object.fromEntries(
    events.map((e, i) => [e.id, shown(i) ? statuses[e.id] : undefined])
  ) as Record<EventId, Status | undefined>;

  /** Continue unlocks only when every event, purchases included, is green (Ready to use). */
  const notReady = events.filter((e) => statuses[e.id].state !== "good");
  const canContinue = notReady.length === 0;
  const notReadyNames = listNames(notReady.map((e) => e.id));
  /* Tell the switcher where this tool stands. */
  const checking = loading || phase !== "review";
  const notReadyKey = notReady.map((e) => e.id).join();
  useEffect(() => {
    onProgress?.({ checking, notReady: notReady.map((e) => e.id) });
  }, [checking, notReadyKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const goLive = () => {
    setPhase("live");
    onLive?.();
  };

  return (
    <div className={cn("[container-type:inline-size]", !embedded && (oneOfMany ? "pb-28" : "px-12 pb-28 pt-8"))}>
      {/* Top: the way back when standalone (the Getting started nav does it when embedded) */}
      {!embedded && !oneOfMany && (
        <div className="mb-8 flex items-center gap-3 text-sm">
          <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" onClick={onRestart}>
            <ArrowLeft aria-hidden /> Get started
          </Button>
        </div>
      )}

      {!oneOfMany && (
      <PageHeader
        title={phase === "live" ? "Your catalog is enriched with analytics data" : "Enrich catalog with analytics data"}
        embedded={embedded}
      >
        {phase === "live" ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Every view, add to cart and sale on louisvuitton.com now lands on the right product, across all{" "}
            {CATALOG_SIZE} of them. We re-check every day.
          </p>
        ) : events.some((e) => statuses[e.id].state === "unset" && !e.suggested) ? (
            <p className="mt-2 text-sm text-muted-foreground">
              For each signal, pick the property from {source.name} that equals a field in your Wingify catalog, like{" "}
              <span className="font-medium text-foreground">Page URL = Product URL</span>.
            </p>
          ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            In the last 30 days, shoppers viewed products{" "}
            <span className="font-medium text-foreground">{fmt(events[0].volume)}</span> times, added to cart{" "}
            <span className="font-medium text-foreground">{fmt(events[1].volume)}</span> times and bought{" "}
            <span className="font-medium text-foreground">{fmt(events[2].volume)}</span> times.{" "}
            Link each one to the right product in your Wingify catalog.{" "}
            {!loading && (events.every((e) => statuses[e.id].state === "good") ? "All of them are linked." : "Most are linked. A few need your help.")}
          </p>
        )}
      </PageHeader>
      )}

      <div
        className={cn(
          "grid items-start",
          !previewOpen || loading
            ? "grid-cols-1"
            : embedded
              ? "grid-cols-1 gap-6 [@container(min-width:880px)]:grid-cols-[minmax(0,1fr)_clamp(320px,30cqw,360px)]"
              : "grid-cols-[minmax(0,1fr)_400px] gap-10"
        )}
      >
        {/* ------------- Left: the wiring ------------- */}
        <div className="flex min-w-0 flex-col gap-4">
          {phase === "live" && <LiveBanner statuses={statuses} events={events} onReview={() => setPhase("review")} />}

          {teachAt !== null && phase !== "live" ? (
            <MatchForm
              events={events}
              statuses={statuses}
              rules={rules}
              customFields={customFields}
              onRule={(id, r) => {
                setRules((x) => withPartner(x, id, r));
                setSkipped((x) => ({ ...x, [id]: false }));
              }}
              onAddKey={(id, k) => setCustomKeys((all) => ({ ...all, [id]: [...(all[id] ?? []), k] }))}
              onDone={() => {
                setTeachAt(null);
                setOpenIds([]);
                setPhase("live");
                onLive?.();
              }}
            />
          ) : loading ? (
            <LoadingCard
              events={events}
              onDone={() => {
                setLoading(false);
                // The loader already did the matching: skip straight to the results.
                if (phase === "linking") setRevealed(events.length);
              }}
            />
          ) : (
          /* One outline in the page colour holds the top bar, a separate white card per event, and the bottom bar. */
          <section className="flex flex-1 flex-col overflow-clip rounded-lg border border-border bg-canvas [container-type:inline-size]">
            {/* Stays on top while scrolling, with the open event's header right under it. */}
            <div className="sticky top-0 z-20 flex h-[65px] flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-canvas px-4 text-xs text-muted-foreground">
              {analytics ? (
                <span className="flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-success-solid" aria-hidden />
                  <span>
                    {/* With several tools, the switcher right above already names this one. */}
                    {oneOfMany ? (
                      "Events from the last 30 days"
                    ) : (
                      <>
                        Events from <span className="text-foreground">{source.name}</span> · last 30 days
                      </>
                    )}
                  </span>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-muted-foreground/40" />
                  Analytics not connected
                </span>
              )}
              <span className="flex shrink-0 items-center gap-3">
                <span className="hidden [@container(min-width:600px)]:inline">Wingify catalog · {CATALOG_SIZE} products</span>
                {/* Re-runs detection for the whole card. Hidden when detection already wasn't sure. */}
                {analytics && phase !== "live" && scenario !== "notConfident" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={autoDetect}
                    disabled={phase === "linking"}
                    title="Checks your latest events again and picks the best pair for each one"
                  >
                    <RefreshCw className={cn(phase === "linking" && "animate-spin")} aria-hidden />
                    {phase === "linking" ? "Detecting…" : "Re-run the detection"}
                  </Button>
                )}
              </span>
            </div>

            {(() => {
              const row = (e: EventSetup, i: number) => (
                <li key={e.id} className="overflow-clip rounded-lg border border-border bg-background">
                  <div
                    className={cn(
                      openIds.includes(e.id) && ready && // Pinned right under the top bar, whose line is then the card's top edge.
                        "sticky top-[65px] z-10 bg-background"
                    )}
                  >
                  <Lane
                    event={e}
                    status={visible[e.id]}
                    rule={rules[e.id]}
                    active={phase === "linking" && i === revealed}
                    interactive={ready}
                    open={openIds.includes(e.id) && ready}
                    onToggle={() => setOpenIds((ids) => (ids.includes(e.id) ? [] : [e.id]))}
                  />
                  </div>
                  {openIds.includes(e.id) && ready && (
                    <div className="border-t border-border bg-background p-6">
                      <LaneDetail
                        event={e}
                        status={statuses[e.id]}
                        rule={rules[e.id]}
                        extras={extras[e.id] ?? NO_EXTRAS}
                        onExtras={(x) => setExtrasFor(e.id, x)}
                        sharedWith={
                          rules[e.id] && partnerRule(e.id, rules[e.id]!)
                            ? e.id === "cart"
                              ? "Purchases use"
                              : "Add to cart uses"
                            : undefined
                        }
                        estimate={estimate}
                        cartUsable={hasNumbers(statuses.cart)}
                        onRule={(r) => {
                          setRules((x) => withPartner(x, e.id, r));
                          // A match just confirmed: move on to the next row that still needs the user.
                          if (statuses[e.id].state === "unset") {
                            const next = events
                              .slice(i + 1)
                              .find((x) => ["unset", "improve", "low", "tooFew", "noProductInfo"].includes(statuses[x.id].state));
                            setOpenIds(next ? [next.id] : []);
                          }
                        }}
                        onEstimate={setEstimate}
                        onSkip={(v) => setSkipped((s) => ({ ...s, [e.id]: v }))}
                        customFields={customFields}
                        onAddKey={(k) => setCustomKeys((all) => ({ ...all, [e.id]: [...(all[e.id] ?? []), k] }))}
                        onAddField={(cf) => setCustomFields((all) => [...all, cf])}
                      />
                    </div>
                  )}
                </li>);
              return <ul className="space-y-3 p-4">{events.map((e, i) => row(e, i))}</ul>;
            })()}

            {/* Footer: the one action of the moment. Stays on screen at the bottom. */}
            <div className="sticky bottom-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-4 border-t border-border bg-canvas px-4 py-3">
              {!analytics ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Connect your analytics first to link shopper events to your products.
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
                    Connect the dots
                  </Button>
                </>
              ) : phase === "linking" ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <RefreshCw className="size-4 animate-spin" aria-hidden />
                  Linking {SIGNAL[events[Math.min(revealed, events.length - 1)].id].many} to your products…
                </p>
              ) : phase === "review" ? (
                <>
                  <p className="min-w-[200px] flex-1 text-sm text-muted-foreground">
                    {!canContinue
                      ? `Get ${notReadyNames} ready to ${doneLabel.toLowerCase()}`
                      : nextTool
                        ? nextTool.notReady.length > 0
                          ? `${nextTool.name} still has ${nextTool.notReady.length} to fix`
                          : `Still checking ${nextTool.name}`
                        : oneOfMany
                          ? "Both tools are ready"
                          : `All ${events.length} ready`}
                  </p>
                  <span className="ml-auto flex flex-wrap items-center justify-end gap-2">
                    {/* The outcome preview lives next to Next: see what changes before moving on. */}
                    {!previewOpen && (
                      <Button variant="ghost" onClick={() => setPreviewOpen(true)}>
                        <Eye aria-hidden /> See how your product page changes
                      </Button>
                    )}
                    {/* This tool is done but another isn't: the way forward is that tool, not a dead Continue. */}
                    {canContinue && nextTool ? (
                      <Button onClick={nextTool.open}>
                        Go to {nextTool.name} <ArrowRight aria-hidden />
                      </Button>
                    ) : (
                    /* A disabled button gets no hover, so the tooltip sits on a wrapper. */
                    <TooltipProvider delayDuration={150}>
                      <Tooltip open={canContinue ? false : undefined}>
                        <TooltipTrigger asChild>
                          <span tabIndex={canContinue ? -1 : 0} className="inline-flex rounded-sm">
                            <Button onClick={goLive} disabled={!canContinue}>
                              {doneLabel}
                              {doneLabel === "Continue" && <ArrowRight aria-hidden />}
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="top" sideOffset={8} className="max-w-64 overflow-visible border border-border bg-popover text-center text-popover-foreground shadow-lg">
                          Fix {notReadyNames} {oneOfMany && `in ${source.name} `}first. Each one needs to be Ready to use.
                          <TooltipArrow width={16} height={8} className="-mt-px fill-popover drop-shadow-sm" />
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    )}
                  </span>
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
        {previewOpen && !loading && (
        <div className="sticky top-6 self-start">
        <aside className="flex max-h-[calc(100vh-6.5rem)] flex-col gap-3 overflow-y-auto rounded-lg border border-border bg-background p-4">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                {phase === "live" ? "Live on louisvuitton.com" : "How your product page changes"}
              </p>
              <p className="mt-0.5 text-xs leading-[18px] text-muted-foreground">
                {phase === "live"
                  ? "Your products now show labels like Trending, how many people viewed them, and what’s often bought with them."
                  : "Each product can show labels like Trending, how many people viewed it, and what’s often bought with it."}
              </p>
            </div>
            <Button variant="ghost" size="icon" className="-mr-1 -mt-1 size-8 shrink-0" aria-label="Hide product page" onClick={() => setPreviewOpen(false)}>
              <X aria-hidden />
            </Button>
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
        )}
      </div>
    </div>
  );
}

/* ---------------- Loader: same size as the card, says what's happening and how long ---------------- */

const LOAD_STEP_MS = 1000;

function LoadingCard({ events, onDone }: { events: EventSetup[]; onDone: () => void }) {
  const source = useSource();
  const steps = [
    ...events.map((e) => `Reading ${fmt(e.volume)} ${SIGNAL[e.id].unit} from ${source.name}`),
    `Comparing them with ${CATALOG_SIZE} products in your Wingify catalog`,
  ];
  const total = steps.length * LOAD_STEP_MS;
  const [elapsed, setElapsed] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => {
      const ms = Date.now() - started;
      setElapsed(ms);
      if (ms >= total) {
        clearInterval(t);
        done.current();
      }
    }, 100);
    return () => clearInterval(t);
  }, [total]);
  const current = Math.min(steps.length - 1, Math.floor(elapsed / LOAD_STEP_MS));
  const left = Math.max(1, Math.ceil((total - elapsed) / 1000));
  const pct = Math.min(100, Math.round((elapsed / total) * 100));

  return (
    <section
      className="flex min-h-[420px] flex-1 flex-col justify-center rounded-lg border border-border bg-background px-8 py-10"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto w-full max-w-md">
        <RefreshCw className="size-6 animate-spin text-muted-foreground" aria-hidden />
        <h2 className="mt-4 text-base font-medium text-foreground">Linking your shopper events to your products</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {elapsed >= total ? "Almost done…" : `About ${left} second${left === 1 ? "" : "s"} left`}
        </p>

        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-foreground transition-[width] duration-100 ease-linear" style={{ width: `${pct}%` }} />
        </div>

        <ul className="mt-6 space-y-3">
          {steps.map((label, i) => {
            const state = i < current || elapsed >= total ? "done" : i === current ? "now" : "next";
            return (
              <li key={label} className={cn("flex items-center gap-3 text-sm", state === "next" ? "text-muted-foreground" : "text-foreground")}>
                {state === "done" ? (
                  <CheckCircle2 className="size-4 shrink-0 text-success-fg" aria-hidden />
                ) : state === "now" ? (
                  <RefreshCw className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
                ) : (
                  <span className="size-4 shrink-0 rounded-full border border-border" aria-hidden />
                )}
                {label}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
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
  if (/^\/[a-z]{3}-[a-z]{2}$/.test(part)) return "Language folder: the shopper was on a country site. Your catalog has one URL per product.";
  if (part.startsWith("?") || part.startsWith("&")) return "Tracking tag: added by a campaign (email, ads). Not part of the product URL.";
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
  prefix = "like",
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
    <div className="mt-1.5 text-xs leading-[18px] text-muted-foreground">
      <p className="break-all">
        {prefix && <>{prefix} </>}
        <span className="font-numeric text-foreground">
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
  /* GA4 page_view / view_item parameters. */
  view: [
    { path: "page_location", sample: "https://louisvuitton.com/fra-fr/products/neverfull-mm-monogram?utm_source=mail" },
    { path: "page_title", sample: "Neverfull MM Monogram | Louis Vuitton" },
    { path: "page_referrer", sample: "https://www.google.com/" },
    { path: "content_group", sample: "Product page" },
    { path: "items[].item_id", sample: "M40995" },
    { path: "items[].item_name", sample: "Neverfull MM Monogram" },
    { path: "items[].item_variant", sample: "Monogram" },
    { path: "items[].item_category", sample: "Handbags" },
    { path: "items[].price", sample: "2100" },
    { path: "language", sample: "fr-fr" },
  ],
  /* GA4 add_to_cart parameters. */
  cart: [
    { path: "items[].item_id", sample: "M41112-NEW" },
    { path: "items[].item_name", sample: "Speedy Bandoulière 25 Monogram" },
    { path: "items[].item_variant", sample: "Monogram" },
    { path: "items[].item_brand", sample: "Louis Vuitton" },
    { path: "items[].item_category", sample: "Handbags" },
    { path: "items[].price", sample: "1890" },
    { path: "items[].quantity", sample: "1" },
    { path: "currency", sample: "EUR" },
    { path: "value", sample: "1890.00" },
  ],
  /* GA4 purchase parameters, as sent by stores that leave out items[]. */
  purchase: [
    { path: "transaction_id", sample: "LV-884120" },
    { path: "value", sample: "2100.00" },
    { path: "currency", sample: "EUR" },
    { path: "tax", sample: "350.00" },
    { path: "shipping", sample: "0.00" },
    { path: "coupon", sample: "WELCOME10" },
    { path: "affiliation", sample: "louisvuitton.com" },
  ],
};

/** How well a value of this shape tends to find products, per built-in catalog field (dummy). */
function estimateRates(v: string): KeyOption["rates"] {
  if (/\/products\//.test(v)) return { link: v.includes("?") ? 88 : 96 };
  if (/^[A-Z]\d{4,5}$/.test(v)) return { id: 97, variantSku: 30 };
  if (/^[A-Z0-9]{6}-\d+$/.test(v)) return { variantSku: 95, id: 12 };
  if (/^[A-Z]\d{4,5}-/.test(v)) return { id: 88 };
  if (/ /.test(v) && !["Louis Vuitton", "Product page"].includes(v)) return { name: v.includes("|") ? 38 : 64 };
  return {};
}

/* ---------------- Add custom property (mirrors Commerce's field picker + live preview) ---------------- */

type PropGroup = "Page" | "Product" | "Order";
function propGroup(path: string): PropGroup {
  if (path.startsWith("items[]")) return "Product";
  if (path.startsWith("page_") || path === "content_group" || path === "language") return "Page";
  return "Order";
}
const isNumberValue = (v: string) => /^\d+(\.\d+)?$/.test(v);

/** abc / 123 glyph, like the Commerce app's type marks. */
function TypeGlyph({ value }: { value: string }) {
  return (
    <span className="w-6 shrink-0 font-numeric text-xs text-muted-foreground" aria-hidden>
      {isNumberValue(value) ? "123" : "abc"}
    </span>
  );
}

/** Ten recent events, one per catalog product (dummy). */
const RECENT_COUNT = 10;
function recentValue(event: EventId, path: string, i: number): string {
  const p = CATALOG_PRODUCTS[i % CATALOG_PRODUCTS.length];
  const s = slug(p.name);
  const price = String(500 + ((p.name.length * 397) % 6000));
  switch (path) {
    case "page_location":
      return i === RECENT_COUNT - 1
        ? "https://louisvuitton.com/fra-fr/stories/fashion-show"
        : `https://louisvuitton.com/fra-fr/products/${s}${["?utm_source=mail", "?utm_source=instagram", ""][i % 3]}`;
    case "page_title":
      return `${p.name} | Louis Vuitton`;
    case "page_referrer":
      return i % 2 ? "https://www.google.com/" : "https://www.instagram.com/";
    case "items[].item_id":
      return event === "cart" && i % 3 === 0 ? `${p.id}-NEW` : p.id;
    case "items[].item_name":
      return p.name;
    case "items[].price":
      return price;
    case "value":
      return `${price}.00`;
    case "transaction_id":
      return `LV-${884120 + i * 7}`;
    default:
      return EVENT_PROPERTIES[event].find((x) => x.path === path)?.sample ?? "";
  }
}

function extractPart(value: string, after: string, before: string): string {
  let x = value;
  if (after) {
    const i = x.indexOf(after);
    if (i < 0) return "";
    x = x.slice(i + after.length);
  }
  if (before) {
    const j = x.indexOf(before);
    if (j >= 0) x = x.slice(0, j);
  }
  return x;
}

type Cleanup = { spaces: boolean; caseless: boolean };
function findProduct(value: string, c: Cleanup): { product: CatalogProduct; field: CatalogField } | null {
  if (!value) return null;
  const norm = (x: string) => {
    let y = c.spaces ? x.replace(/\s+/g, "") : x;
    if (c.caseless) y = y.toLowerCase();
    return y;
  };
  const v = norm(value);
  for (const product of CATALOG_PRODUCTS) {
    const s = slug(product.name);
    const tries: [string, CatalogField][] = [
      [product.id, "id"],
      [product.name, "name"],
      [s, "link"],
      [`https://louisvuitton.com/products/${s}`, "link"],
    ];
    const hit = tries.find(([t]) => norm(t) === v);
    if (hit) return { product, field: hit[1] };
  }
  return null;
}

function CustomPropertyDialog({
  open,
  onOpenChange,
  event,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  event: EventSetup;
  customFields: CustomField[];
  onCreate: (k: KeyOption) => void;
}) {
  const source = useSource();
  const props = EVENT_PROPERTIES[event.id];
  const [path, setPath] = useState("");
  const [part, setPart] = useState(false);
  const [after, setAfter] = useState("");
  const [before, setBefore] = useState("");
  const [cleanOpen, setCleanOpen] = useState(false);
  const [clean, setClean] = useState<Cleanup>({ spaces: false, caseless: false });
  const [eventIndex, setEventIndex] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);

  const extract = (v: string) => {
    const x = part ? extractPart(v, after, before) : v;
    return clean.spaces ? x.replace(/\s+/g, "") : x;
  };
  const values = path ? Array.from({ length: RECENT_COUNT }, (_, i) => recentValue(event.id, path, i)) : [];
  const results = values.map((v) => findProduct(extract(v), clean));
  const hits = results.filter(Boolean).length;
  const original = values[eventIndex] ?? "";
  const extracted = extract(original);
  const match = results[eventIndex];
  const fieldCounts = results.reduce<Partial<Record<CatalogField, number>>>((acc, r) => {
    if (r) acc[r.field] = (acc[r.field] ?? 0) + 1;
    return acc;
  }, {});
  const bestField = (Object.entries(fieldCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? undefined) as CatalogField | undefined;
  const ready = !!path && (!part || !!after || !!before);

  const reset = () => {
    setPath("");
    setPart(false);
    setAfter("");
    setBefore("");
    setCleanOpen(false);
    setClean({ spaces: false, caseless: false });
    setEventIndex(0);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="gap-0 p-0 sm:max-w-[800px]">
        <DialogHeader className="border-b border-border px-6 py-5">
          <DialogTitle>Add custom property</DialogTitle>
          <DialogDescription>
            Pick the property in your {source.name} {SIGNAL[event.id].unit} that holds the product.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 px-6 py-6 md:grid-cols-2">
          {/* ---- Left: settings ---- */}
          <div className="space-y-6">
            <div>
              <p className="mb-2 text-sm font-medium text-foreground">Event property</p>
              <PropertyPicker
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                props={props}
                value={path}
                onPick={(p) => {
                  setPath(p);
                  setPickerOpen(false);
                }}
              />
            </div>

            <div className={cn(!path && "pointer-events-none opacity-50")}>
              <p className="mb-2 text-sm font-medium text-foreground">Value to use</p>
              <Tabs value={part ? "part" : "full"} onValueChange={(v) => setPart(v === "part")}>
                <TabsList>
                  <TabsTrigger value="full">Full value</TabsTrigger>
                  <TabsTrigger value="part">Part of the value</TabsTrigger>
                </TabsList>
              </Tabs>
              {part && (
                <div className="mt-3 space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1.5">
                      <span className="text-xs text-muted-foreground">Text after</span>
                      <Input className="font-numeric text-xs" value={after} onChange={(e) => setAfter(e.target.value)} placeholder="like /products/" />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-xs text-muted-foreground">Text before</span>
                      <Input className="font-numeric text-xs" value={before} onChange={(e) => setBefore(e.target.value)} placeholder="like ?" />
                    </label>
                  </div>
                  <p className="text-xs leading-[18px] text-muted-foreground">Keeps only what sits between these two.</p>
                </div>
              )}
            </div>

            <div className={cn("rounded-lg border border-border", !path && "pointer-events-none opacity-50")}>
              <button
                type="button"
                onClick={() => setCleanOpen((o) => !o)}
                aria-expanded={cleanOpen}
                className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-foreground"
              >
                <span>
                  Clean up value <span className="font-normal text-muted-foreground">(optional)</span>
                </span>
                <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", cleanOpen && "rotate-180")} aria-hidden />
              </button>
              {cleanOpen && (
                <div className="space-y-3 border-t border-border px-4 py-3">
                  {(
                    [
                      ["spaces", "Remove spaces"],
                      ["caseless", "Ignore upper and lower case"],
                    ] as const
                  ).map(([k, label]) => (
                    <label key={k} className="flex items-center justify-between gap-3 text-sm text-foreground">
                      {label}
                      <Switch checked={clean[k]} onCheckedChange={(v) => setClean((c) => ({ ...c, [k]: v }))} />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ---- Right: live preview on recent events ---- */}
          <div className="flex flex-col rounded-lg border border-border bg-muted">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <span className="shrink-0 text-xs text-muted-foreground">Preview with</span>
              <Select value={String(eventIndex)} onValueChange={(v) => setEventIndex(Number(v))} disabled={!path}>
                <SelectTrigger className="flex-1 bg-background text-xs" aria-label="Recent event">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: RECENT_COUNT }, (_, i) => (
                    <SelectItem key={i} value={String(i)} className="text-xs">
                      Recent event · {i * 3 + 2} min ago
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="sm"
                className="h-10 shrink-0 px-2 text-xs"
                disabled={!path}
                onClick={() => setEventIndex((i) => (i + 1 + Math.floor(Math.random() * (RECENT_COUNT - 1))) % RECENT_COUNT)}
              >
                Shuffle <RefreshCw aria-hidden />
              </Button>
            </div>

            {!path ? (
              <p className="flex flex-1 items-center justify-center px-6 py-12 text-center text-sm text-muted-foreground">
                Choose an event property to see it on your recent {SIGNAL[event.id].unit}.
              </p>
            ) : (
              <dl className="flex-1 divide-y divide-border text-sm">
                <div className="px-4 py-3">
                  <dt className="text-xs text-muted-foreground">Original value</dt>
                  <dd className="mt-1 break-all font-numeric text-xs text-foreground">
                    <Highlighted text={original} part={part && extracted ? extracted : ""} />
                  </dd>
                </div>
                <div className="px-4 py-3">
                  <dt className="text-xs text-muted-foreground">Value used</dt>
                  <dd className="mt-1 break-all font-numeric text-xs font-medium text-foreground">
                    {extracted || <span className="font-sans font-normal text-muted-foreground">No value found</span>}
                  </dd>
                </div>
                <div className="px-4 py-3">
                  <dt className="text-xs text-muted-foreground">Linked product</dt>
                  <dd className="mt-1.5">
                    {match ? (
                      <span className="flex items-center gap-2.5">
                        <ProductThumb name={match.product.name} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-foreground">{match.product.name}</span>
                          <span className="block text-xs text-muted-foreground">Product ID {match.product.id}</span>
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">No product found</span>
                    )}
                  </dd>
                </div>
              </dl>
            )}

            {path && (
              <div className="p-3">
                {hits > 0 ? (
                  <p className="flex items-center gap-2 rounded-lg bg-success-bg px-3 py-2.5 text-sm text-success-fg">
                    <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                    Finds a product in {hits} of {RECENT_COUNT} recent {SIGNAL[event.id].unit}
                  </p>
                ) : (
                  <p className="flex items-start gap-2 rounded-lg bg-warning-bg px-3 py-2.5 text-sm text-warning-fg">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      No product found in {RECENT_COUNT} recent {SIGNAL[event.id].unit}.{" "}
                      {part ? "Check the text before and after the value." : "Try Part of the value to keep only the product part."}
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="border-t border-border px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!ready}
            onClick={() => {
              const [a, b, c, isPart] = [after, before, clean, part];
              const run = (v: string) => {
                const x = isPart ? extractPart(v, a, b) : v;
                return c.spaces ? x.replace(/\s+/g, "") : x;
              };
              const rate = Math.min(98, Math.round((hits / RECENT_COUNT) * 100));
              const custom: CustomKey = {
                id: `custom-${Date.now()}`,
                extract: run,
                path: isPart ? `${path} → between “${a}” and “${b}”` : path,
                label: isPart ? `${path} (part)` : path,
                sample: extracted || path,
                rates: bestField ? { [bestField]: rate } : {},
                gains: {},
              };
              onCreate(custom);
              onOpenChange(false);
              reset();
            }}
          >
            Add property
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shows the kept part of a value in bold, the rest muted. */
function Highlighted({ text, part }: { text: string; part: string }) {
  const i = part ? text.indexOf(part) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      <span className="text-muted-foreground">{text.slice(0, i)}</span>
      <mark className="rounded bg-foreground/10 px-0.5 font-medium text-foreground">{part}</mark>
      <span className="text-muted-foreground">{text.slice(i + part.length)}</span>
    </>
  );
}

/** Commerce's field picker: search, filter tabs, list on the left, details on the right. */
function PropertyPicker({
  open,
  onOpenChange,
  props,
  value,
  onPick,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  props: { path: string; sample: string }[];
  value: string;
  onPick: (path: string) => void;
}) {
  const source = useSource();
  const [tab, setTab] = useState<"All" | PropGroup>("All");
  const [active, setActive] = useState("");
  const groups = (["Page", "Product", "Order"] as const).filter((g) => props.some((p) => propGroup(p.path) === g));
  const shown = props.filter((p) => tab === "All" || propGroup(p.path) === tab);
  const current = props.find((p) => p.path === value);
  const focus = props.find((p) => p.path.toLowerCase() === active.toLowerCase()) ?? shown[0];

  return (
    /* modal: inside a dialog, the list needs its own scroll lock or the wheel is blocked. */
    <Popover modal open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className="flex h-10 w-full items-center gap-2 rounded-sm border border-input bg-background px-3 text-left text-sm"
        >
          {current ? (
            <>
              <TypeGlyph value={current.sample} />
              <span className="flex-1 truncate font-medium text-foreground">{current.path}</span>
            </>
          ) : (
            <span className="flex-1 text-muted-foreground">Choose a property</span>
          )}
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[600px] p-0" align="start">
        <Command value={active} onValueChange={setActive}>
          <CommandInput placeholder="Search properties…" autoFocus />
          <div className="flex gap-1 border-b border-border px-3 py-2">
            {(["All", ...groups] as const).map((g) => (
              <Button
                key={g}
                variant={tab === g ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setTab(g)}
              >
                {g === "All" ? "All" : `${g} info`}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_240px]">
            <CommandList className="max-h-72 border-r border-border">
              <CommandEmpty>No property found</CommandEmpty>
              {shown.map((p) => (
                <CommandItem key={p.path} value={p.path} onSelect={() => onPick(p.path)} className="flex-col items-start gap-0.5 py-2 data-[selected=true]:bg-muted data-[selected=true]:text-foreground">
                  <span className="text-sm font-medium">{p.path}</span>
                  <span className="w-full truncate text-xs text-muted-foreground">{p.sample}</span>
                </CommandItem>
              ))}
            </CommandList>
            {focus && (
              <div className="space-y-3 p-4 text-sm">
                <p className="font-medium text-foreground">{focus.path}</p>
                <p className="text-xs uppercase text-muted-foreground">From {source.name}</p>
                <dl className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="text-foreground">{isNumberValue(focus.sample) ? "Number" : "Text"}</dd>
                  <dt className="text-muted-foreground">Example</dt>
                  <dd className="break-all text-foreground">{focus.sample}</dd>
                </dl>
              </div>
            )}
          </div>
        </Command>
      </PopoverContent>
    </Popover>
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
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Custom catalog field</DialogTitle>
          <DialogDescription>Link on any field in your Wingify catalog, not just the standard ones.</DialogDescription>
        </DialogHeader>

        {options.length === 0 ? (
          <p className="text-sm text-muted-foreground">All catalog fields are already added.</p>
        ) : (
          <div role="radiogroup" aria-label="Catalog field" className="space-y-2">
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
                    "flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors",
                    on ? "border-foreground bg-background" : "border-border hover:bg-muted"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{o.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      <span className="font-numeric">{o.attribute}</span> · like <span className="font-numeric">{o.sample}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {r > 0 ? (
                      <>
                        links <span className="font-medium text-foreground">{r}%</span>
                      </>
                    ) : (
                      "finds no product with this value"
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
  variantSku: "Is one size or variant of a product",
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


/** How good a link is, in plain words. Thresholds: 90%+ ready, 60–89% works, below 60% needs a fix. */
const QUALITY: Record<State, { label: string; hint: string; tone: BadgeTone }> = {
  good: { label: "Ready to use", hint: "Almost every one finds its product", tone: "green" },
  improve: { label: "Works, could be better", hint: "Most find their product; a fix links more", tone: "amber" },
  low: { label: "Needs improvement", hint: "Too few find their product to be useful", tone: "cherry" },
  noProductInfo: { label: "Waiting for fix", hint: "Nothing can be linked until your tracking sends the products", tone: "cherry" },
  notReceived: { label: "Not tracked yet", hint: "We don’t receive these events", tone: "cherry" },
  tooFew: { label: "Too early to tell", hint: "Not enough data yet to judge", tone: "neutral" },
  estimated: { label: "Estimated", hint: "Rebuilt from add to cart events until it’s fixed", tone: "ocean" },
  skipped: { label: "Skipped", hint: "Products won’t get this number", tone: "neutral" },
  unset: { label: "Needs improvement", hint: "We couldn’t link these on our own", tone: "cherry" },
};

/** The card's button answers its tag. Fixing is outlined, looking is a soft fill; the one black button is Continue. */
const ACTION: Record<State, { label: string; variant: "tertiary" | "outline" }> = {
  good: { label: "Review", variant: "tertiary" },
  improve: { label: "Fix now", variant: "outline" },
  low: { label: "Fix now", variant: "outline" },
  unset: { label: "Fix now", variant: "outline" },
  noProductInfo: { label: "Fix now", variant: "outline" },
  notReceived: { label: "Set up", variant: "tertiary" },
  tooFew: { label: "Review", variant: "tertiary" },
  estimated: { label: "Review", variant: "tertiary" },
  skipped: { label: "Review", variant: "tertiary" },
};

function QualityBadge({ state, label }: { state: State; label?: string }) {
  const q = QUALITY[state];
  return (
    <Badge
      tone={q.tone}
      className={cn(
        "shrink-0",
        state === "estimated" &&
          "!border-[var(--semantic-status-info-soft-border)] !bg-[var(--semantic-status-info-soft-bg)] !text-[var(--semantic-status-info-soft-text)]"
      )}
      title={q.hint}
    >
      {label ?? q.label}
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
  const linked = status ? Math.round((event.volume * status.rate) / 100) : 0;
  const showCounts = status && ["good", "improve", "low", "tooFew"].includes(status.state);

  const Icon = sig.icon;
  const rate = !status
    ? undefined
    : status.state === "estimated"
      ? ESTIMATE_COVERAGE
      : showCounts || status.state === "noProductInfo"
        ? status.rate
        : undefined;
  const { label: action, variant } = open
    ? { label: "Close", variant: "tertiary" as const }
    : ACTION[status?.state ?? "good"];

  return (
    <div
      className={cn(
        "relative flex flex-wrap items-center gap-x-6 gap-y-4 px-6 py-5",
        interactive && "transition-colors hover:bg-muted/50"
      )}
    >
      {/* What it is, how good it is, and the plain count */}
      <div className="flex min-w-[260px] flex-1 items-center gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted" aria-hidden>
          <Icon className="size-5 text-foreground" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-base font-medium text-foreground">{event.label}</span>
            {status && <QualityBadge state={status.state} />}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground" aria-live="polite">
            {!status ? (
              <>
                {fmt(event.volume)} in the last 30 days · {active ? "linking to products…" : "not linked to products yet"}
              </>
            ) : status.state === "noProductInfo" ? (
              "Purchases came without product details"
            ) : status.state === "notReceived" ? (
              <>We don’t receive {SIGNAL[event.id].many} yet</>
            ) : status.state === "skipped" ? (
              "Products won’t get this number"
            ) : status.state === "unset" ? (
              <>
                {fmt(event.volume)} in the last 30 days · {event.suggested ? "we picked a pair for you to check" : "not linked to products yet"}
              </>
            ) : status.state === "estimated" ? (
              "Estimated from add to cart events"
            ) : showCounts ? (
              <>
                Product found for <span className="font-medium text-foreground">{fmt(linked)}</span> of {fmt(event.volume)} {sig.unit}
              </>
            ) : null}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-6">
        {/* How many are linked. Coloured like the badge. */}
        <div className="flex w-48 items-center gap-3">
          <LinkedBar rate={rate} state={status?.state} active={active} />
          <span
            className={cn(
              "w-24 shrink-0 whitespace-nowrap text-right text-sm font-medium",
              (status && RATE_TONE[status.state]?.text) ?? "text-foreground"
            )}
          >
            {rate === undefined ? "–" : status?.state === "estimated" ? <span className="font-numeric">~{rate}%</span> : <><span className="font-numeric">{rate}%</span> linked</>}
          </span>
        </div>
        {interactive && (
          /* The button's hit area covers the whole header. */
          <Button
            variant={variant}
            size="sm"
            className="static w-28 after:absolute after:inset-0 active:!transform-none"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={`${action} ${event.label.toLowerCase()}`}
          >
            {action}
            <ChevronDown className={cn("transition-transform", open && "rotate-180")} aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}

/** Bar and number colours, matching the status badge. */
const RATE_TONE: Partial<Record<State, { bar: string; text: string }>> = {
  good: { bar: "bg-success-solid", text: "text-success-fg" },
  improve: { bar: "bg-warning-solid", text: "text-warning-fg" },
  low: { bar: "bg-danger-fg", text: "text-danger-fg" },
  noProductInfo: { bar: "bg-danger-fg", text: "text-danger-fg" },
  estimated: { bar: "bg-[var(--semantic-status-info-strong-bg)]", text: "text-[var(--semantic-status-info-soft-text)]" },
};

/** Share of events linked to a product, with the number beside it. */
function LinkedBar({ rate, state, active }: { rate?: number; state?: State; active: boolean }) {
  return (
    <span className="block h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--semantic-bg-track)]" aria-hidden>
      {rate === undefined ? (
        active && <span className="block h-full w-1/3 animate-pulse rounded-full bg-muted-foreground/40" />
      ) : (
        <span
          className={cn(
            "block h-full rounded-full transition-[width] duration-1000 ease-out",
            (state && RATE_TONE[state]?.bar) ?? "bg-[var(--semantic-bg-track-fill)]"
          )}
          style={{ width: `${rate}%` }}
        />
      )}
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
  sharedWith,
}: {
  event: EventSetup;
  status: Status;
  rule?: Rule;
  extras: Extras;
  onExtras: (x: Extras) => void;
  /** The other event that uses this same pair (add to cart ↔ purchases). */
  sharedWith?: string;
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
        <p className="text-muted-foreground">You skipped {SIGNAL[event.id].many}. Products won’t get this number.</p>
        <Button variant="outline" size="sm" onClick={() => onSkip(false)}>
          <RotateCcw aria-hidden /> Undo
        </Button>
      </div>
    );
  }
  if (status.state === "notReceived") {
    return (
      <div className="space-y-4 text-sm">
        <p className="max-w-xl text-muted-foreground">
          We haven’t received any {SIGNAL[event.id].many} from louisvuitton.com in the last 30 days.
          Your tech team can start sending <code className="rounded bg-muted px-1 font-numeric text-xs">{event.rawName}</code>, or
          you can skip it for now.
        </p>
        <div className="flex gap-2">
          <CopyButton text={TECH_MESSAGE} label="Copy message for your tech team" />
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
      sharedWith={sharedWith}
    />
  ) : null;
  if (status.state === "unset") return <RulePicker event={event} customFields={customFields} onRule={onRule} suggested={event.suggested} />;
  if (status.state === "noProductInfo" || status.state === "estimated") {
    return (
      <div className="space-y-8">
        {/* Try a rule first: the product may already be in the order under another property. */}
        {builder}
      <div className={cn("grid gap-6 md:grid-cols-2", builder && "border-t border-border pt-8")}>
        <div className="space-y-3 text-sm">
          <p className="font-medium text-foreground">Still not linked? Send products with every purchase</p>
          <p className="text-muted-foreground">
            {fmt(event.volume)} orders came in with a total but no products, like{" "}
            <code className="rounded bg-muted px-1 font-numeric text-xs">{event.samples[0]?.value.replace("Order ", "")}</code>. Each
            purchase needs the product ID of every item bought.
          </p>
          <FixInstructions />
        </div>
        <div className="space-y-3 rounded-lg border border-border bg-background p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium text-foreground">Use estimated sales for now</p>
            <Switch id={ESTIMATE_SWITCH_ID} checked={estimate} onCheckedChange={onEstimate} disabled={!cartUsable} aria-label="Use estimated sales for now" />
          </div>
          <p className="text-xs leading-[18px] text-muted-foreground">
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
  suggested,
}: {
  event: EventSetup;
  customFields: CustomField[];
  onRule: (r: Rule) => void;
  /** Our best guess, already picked. Nothing is linked until the user confirms it. */
  suggested?: Rule;
}) {
  const source = useSource();
  const [key, setKey] = useState<string | undefined>(suggested?.key);
  const [field, setField] = useState<CatalogField | undefined>(suggested?.field);
  const fields = [...CATALOG_FIELDS, ...customFields];
  const pick = (k?: string, f?: CatalogField) => {
    setKey(k);
    setField(f);
    if (k && f && !suggested) onRule({ key: k, field: f, cleanups: [] });
  };
  const preview = key && field ? rateFor(event, { key, field, cleanups: [] }) : 0;
  const keyOption = event.keys.find((k) => k.id === key);
  const fieldOption = fields.find((f) => f.id === field);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">Link each {SIGNAL[event.id].one} to a product</p>
          <p className="mt-0.5 text-xs leading-[18px] text-muted-foreground">
            {suggested
              ? "Check the pair we picked, or choose another. Then click Use this pair."
              : `Pick the property from ${source.name} that equals a field in your catalog.`}
          </p>
        </div>
      </div>
      <div className="overflow-hidden rounded-lg bg-canvas">
      <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-start gap-x-3 p-4">
        <RuleColumn label="Analytics">
          <Select value={key} onValueChange={(v) => pick(v, field)}>
            <SelectTrigger className="bg-background">
              <SelectValue placeholder="Choose a property">{keyOption?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {event.keys.map((k) => (
                <SelectItem key={k.id} value={k.id}>
                  {k.label}
                  <span className="ml-2 font-numeric text-xs text-muted-foreground">{shortUrl(k.sample)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {keyOption && <Example prefix="" value={shortUrl(keyOption.sample)} />}
        </RuleColumn>

        <span className="mt-[22px] flex h-10 items-center justify-center text-muted-foreground" aria-hidden>
          <span className="flex size-7 items-center justify-center rounded-full border border-border bg-background text-sm">=</span>
        </span>

        <RuleColumn label="Catalog">
          <Select value={field} onValueChange={(v) => pick(key, v as CatalogField)}>
            <SelectTrigger className="bg-background">
              <SelectValue placeholder="Choose a field">{fieldOption?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {fields.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.label}
                  <span className="ml-2 font-numeric text-xs text-muted-foreground">{shortUrl(f.sample)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldOption && <Example prefix="" value={shortUrl(fieldOption.sample)} />}
        </RuleColumn>
      </div>
      {suggested && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/60 px-4 py-3">
          <p className="text-sm text-foreground">
            {key && field ? (
              preview > 0 ? (
                <>
                  Finds the product for <span className="font-medium">{fmt(Math.round((event.volume * preview) / 100))}</span> of{" "}
                  {fmt(event.volume)} {SIGNAL[event.id].unit} · <span className="font-numeric tabular-nums">{preview}%</span>
                </>
              ) : (
                "This pair finds no products. Try another one."
              )
            ) : (
              "Pick both values to see how many products it finds."
            )}
          </p>
          <Button variant="outline" size="sm" disabled={!key || !field || preview === 0} onClick={() => key && field && onRule({ key, field, cleanups: [] })}>
            <Check aria-hidden /> Use this pair
          </Button>
        </div>
      )}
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
  sharedWith,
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
  sharedWith?: string;
}) {
  const source = useSource();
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
  /** What detection picked: the first run, or a re-run (which uses the best rule). */
  const autoPicks = [event.detected, best?.rule].filter((r): r is Rule => !!r);
  const autoKey = autoPicks.some((r) => r.key === rule.key);
  const autoField = autoPicks.some((r) => r.key === rule.key && r.field === rule.field);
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
    if (extra > 0) tips.push({ id: "params", label: "ignore tracking tags", extra, apply: () => onExtras(x) });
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
        <p className="text-sm font-medium text-foreground">Link each {SIGNAL[event.id].one} to a product</p>
        <p className="mt-0.5 text-xs leading-[18px] text-muted-foreground">
          Pick the property from {source.name} that equals a field in your catalog. Now:{" "}
          <span className="font-medium text-foreground">{key ? lowerWords(key.label) : "value"}</span> ={" "}
          <span className="font-medium text-foreground">
            {lowerWords(allFields.find((f) => f.id === eff.field)?.label ?? "product")}
          </span>
          .
        </p>
        {sharedWith && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs leading-[18px] text-muted-foreground">
            <Link2 className="size-3.5 shrink-0" aria-hidden />
            {sharedWith} this same pair. Changes here apply there too.
          </p>
        )}
        </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)] items-start gap-x-3 gap-y-5 rounded-lg bg-canvas p-4">
          <RuleColumn label="Analytics" auto={autoKey}>
            <Select value={rule.key} onValueChange={(v) => (v === CUSTOM ? setPropOpen(true) : changeKey(v))}>
              <SelectTrigger className="bg-background">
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

          <span className="mt-[22px] flex h-10 items-center justify-center text-muted-foreground" aria-hidden>
            <span className="flex size-7 items-center justify-center rounded-full border border-border bg-background text-sm">=</span>
          </span>

          <RuleColumn label="" className="order-last col-span-3">
            <div className="flex min-h-9 flex-wrap items-center gap-1.5">
              {url && extras.params.on && (
                <Chip
                  label="Tracking tags"
                  onRemove={() => onExtras({ ...extras, params: { ...extras.params, on: false } })}
                >
                  {extras.params.mode === "tracking" ? "Ignore tracking tags" : "Ignore all tracking tags"}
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
                  <SlidersHorizontal className="size-3 text-muted-foreground" aria-hidden />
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
                      <Plus className="size-3.5" aria-hidden /> Build your own rule
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Ignore tracking tags, the # part, upper and lower case, or any text you choose
                    </span>
                  </DropdownMenuItem>
                  {addable.length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      <p className="px-2 pb-1 pt-1.5 text-xs font-medium uppercase text-muted-foreground">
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

          <RuleColumn label="Catalog" auto={autoField}>
            <Select
              value={rule.field}
              onValueChange={(v) => (v === CUSTOM ? setFieldOpen(true) : onRule({ ...rule, field: v as CatalogField }))}
            >
              <SelectTrigger className="bg-background">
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
            <div className="text-xs leading-[18px] text-muted-foreground">
              {eff.field !== rule.field ? (
                "or any of its sizes and variants"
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
        const sig = SIGNAL[event.id];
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
          <div className="rounded-lg border border-border bg-background px-4 pt-3">
            <div className="flex flex-wrap items-center gap-x-2 pb-2 text-sm">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                {unknown > 0 && <AlertTriangle className="size-4 shrink-0 text-warning-fg" aria-hidden />}
                {/* The count sits in a badge, so it reads as a count, not a code. */}
                {unknown > 0 && (
                  <Badge tone="amber" className="font-numeric tabular-nums">
                    {fmt(unknown)}
                  </Badge>
                )}
                <span className="first-letter:uppercase">{SIGNAL[event.id].many}</span> with no product found
              </span>
              {delta !== 0 && (
                <span className={cn("text-xs font-medium", delta > 0 ? "text-success-fg" : "text-danger-fg")}>
                  {delta > 0 ? "+" : "−"}
                  {fmt(Math.abs(delta))} found with your changes
                </span>
              )}
            </div>
            {unknown === 0 || gaps.length === 0 ? (
              <p className="pb-3 text-xs leading-[18px] text-muted-foreground">Every {sig.one} is linked to a product.</p>
            ) : (
              <ul className="divide-y divide-border border-t border-border">
                {/* Fixable first; the ones nobody can fix go last, greyed out. */}
                {[...gaps].sort((x, y) => Number(!x.fix) - Number(!y.fix)).map((g) => (
                  <li key={g.what} className={cn("flex items-center gap-3 py-2.5", !g.fix && "opacity-60")}>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-sm text-foreground">
                        {g.what}
                        {g.where === "Catalog" && (
                          <span className="rounded-full border border-border px-1.5 text-xs font-medium text-muted-foreground">Catalog</span>
                        )}
                      </span>
                      <code className="block truncate font-numeric text-xs text-muted-foreground">{g.example}</code>
                    </span>
                    <span className="w-12 shrink-0 text-right text-sm font-numeric tabular-nums text-foreground">~{fmt(g.n)}</span>
                    <span className="w-24 shrink-0 whitespace-nowrap text-right">
                      {g.fix ? (
                        <Button variant="outline" size="sm" className="h-7 px-2" onClick={g.fix.apply}>
                          Fix
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">{g.where === "Catalog" ? "Check catalog" : "Nothing to fix"}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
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
              Use our best pick · {best.rate}%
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
          Only {fmt(event.volume)} {SIGNAL[event.id].many} so far. We need {MIN_EVENTS} to be sure the
          rule works, and keep measuring as data comes in.
        </p>
      )}

      {/* Click to reveal: real events → product, and the count compared with the analytics tool */}
      {status.rate > 0 && (
        <CheckLinks event={event} rule={rule} extras={extras} customFields={customFields} />
      )}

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
      ? "Links once tracking tags are ignored"
      : s.needs === "variantSku"
        ? "Links with “match every size and variant”"
        : s.needs && s.needs in CLEANUPS
          ? `Links with “${CLEANUPS[s.needs as CleanupId].label.toLowerCase()}”`
          : "No product has this value");
  const Col = ({ ok }: { ok: boolean }) => {
    const list = rows.filter((r) => r.ok === ok);
    return (
      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <p className="border-b border-border px-4 py-2.5 text-xs leading-[18px] font-medium text-muted-foreground">
          {ok ? "Linked" : "Not linked"} <span className="font-numeric tabular-nums">· {list.length}</span>
        </p>
        <ul className="divide-y divide-border">
          {list.map(({ s, after }) => (
            <li key={s.value} className="px-4 py-3">
              <code className="block truncate font-numeric text-xs text-muted-foreground">{s.value}</code>
              {after !== s.value && (
                <code className="block truncate font-numeric text-xs text-foreground">→ {after}</code>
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
      {title && <p className="mb-2 text-xs leading-[18px] font-medium text-muted-foreground">{title}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Col ok />
        <Col ok={false} />
      </div>
    </div>
  );
}


/* ---------- Check the links: real visits + compare with the analytics tool (click to reveal) ---------- */

/** The Wingify catalog products a link can point to (dummy). */
type CatalogProduct = { name: string; id: string; image?: string };
const CATALOG_PRODUCTS: CatalogProduct[] = [
  ...PREVIEW_PRODUCTS.map((p) => ({ name: p.name, id: p.id, image: p.image })),
  { name: "Neverfull MM Monogram", id: "M40995" },
  { name: "Keepall Bandoulière 45", id: "M41418" },
  { name: "Speedy Bandoulière 25", id: "M41113" },
  { name: "Capucines MM", id: "M46234" },
  { name: "Capucines BB", id: "M46235" },
  { name: "OnTheGo MM", id: "M45321" },
  { name: "Alma BB", id: "M53152" },
  { name: "LV Initiales Belt", id: "M0936" },
];
const slug = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type Mapping = { value: string; product: string };

/** The catalog product a value points to by itself: its URL holds the product's name, or its ID starts with the product ID. */
function productInValue(value: string): CatalogProduct | undefined {
  const v = value.toLowerCase();
  return CATALOG_PRODUCTS.filter((c) => v.includes(slug(c.name)) || value.toUpperCase().startsWith(c.id))
    .sort((a, b) => Math.max(slug(b.name).length, b.id.length) - Math.max(slug(a.name).length, a.id.length))[0];
}

/** A link whose value names a different product than the one it was linked to. */
function looksWrong(m: Mapping, linkedTo = m.product): CatalogProduct | undefined {
  const named = productInValue(m.value);
  return named && !linkedTo.startsWith(named.name) ? named : undefined;
}

/** Every value we linked this month for an event, with the product it went to. One is linked wrong on purpose. */
function allMappings(event: EventSetup, samples: Mapping[]): Mapping[] {
  const url = event.id === "view";
  const valueOf = (c: CatalogProduct) => (url ? `…/products/${slug(c.name)}` : c.id);
  const list: Mapping[] = [...samples];
  CATALOG_PRODUCTS.forEach((c) => {
    if (c.name === "Capucines BB") return;
    if (!list.some((m) => m.product.startsWith(c.name))) list.push({ value: valueOf(c), product: c.name });
  });
  // A look-alike linked to the wrong size: the kind of mistake the quick check catches.
  list.splice(Math.min(2, list.length), 0, { value: url ? "…/products/capucines-bb" : "M46235", product: "Capucines MM" });
  return list;
}

function ProductThumb({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const p = CATALOG_PRODUCTS.find((x) => name.startsWith(x.name) && x.image);
  const box = size === "lg" ? "size-24 rounded-lg" : size === "sm" ? "size-5 rounded" : "size-9 rounded-sm";
  return p?.image ? (
    <img src={p.image} alt="" className={cn("shrink-0 border border-border object-cover", box)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center border border-border bg-muted font-medium text-muted-foreground", box, size === "lg" ? "text-xl" : size === "sm" ? "text-xs" : "text-xs")} aria-hidden>
      {name.charAt(0)}
    </span>
  );
}

/** Searchable list of catalog products. Used inline (quick check) and inside a popover (Wrong product?). */
function ProductSearch({ current, value, onPick }: { current?: string; value?: string; onPick: (name: string) => void }) {
  // The product the value itself names goes first, so the likely answer is one click away.
  const likely = value ? productInValue(value) : undefined;
  const list = likely ? [likely, ...CATALOG_PRODUCTS.filter((c) => c.id !== likely.id)] : CATALOG_PRODUCTS;
  return (
    <Command className="rounded-lg border border-border">
      <CommandInput placeholder="Search your catalog by name or ID" autoFocus />
      <CommandList className="max-h-60">
        <CommandEmpty>No product found</CommandEmpty>
        {list.map((c) => (
          <CommandItem key={c.id} value={`${c.name} ${c.id}`} onSelect={() => onPick(c.name)} className="gap-2.5">
            <ProductThumb name={c.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{c.name}</span>
              {likely?.id === c.id && !current?.startsWith(c.name) && (
                <span className="block text-xs text-muted-foreground">Named in the URL</span>
              )}
            </span>
            <span className="font-numeric text-xs text-muted-foreground">{c.id}</span>
            {current?.startsWith(c.name) && <Check className="size-3.5 shrink-0" aria-hidden />}
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}

/** "Wrong product?" → choose the right one. After a change: the new product, and Undo. */
/** How many past events carried this value (dummy, stable per value). */
const pastCount = (value: string) => 40 + ([...value].reduce((n, c) => n + c.charCodeAt(0), 0) % 380);

/** After a new product is picked: also move the past events recorded on the old one, or only from now on. */
function PastQuestion({
  value,
  from,
  to,
  unit,
  onAnswer,
  onBack,
}: {
  value: string;
  from: string;
  to: string;
  unit: string;
  onAnswer: (past: boolean) => void;
  onBack: () => void;
}) {
  const n = pastCount(value);
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-foreground">Fix past {unit} too?</p>
        <p className="mt-1 text-xs leading-[18px] text-muted-foreground">
          In the last 30 days, {fmt(n)} {unit} from <code className="font-numeric">{value}</code> were counted for {from}.
        </p>
      </div>
      <div className="space-y-2 rounded-lg bg-muted px-3 py-2.5 text-sm">
        {[
          { label: "Was", name: from },
          { label: "Now", name: to },
        ].map((r) => (
          <div key={r.label} className="flex items-center gap-2.5">
            <span className="w-8 shrink-0 text-xs text-muted-foreground">{r.label}</span>
            <ProductThumb name={r.name} size="sm" />
            <span className={cn("min-w-0 truncate", r.label === "Was" ? "text-muted-foreground line-through" : "text-foreground")}>{r.name}</span>
          </div>
        ))}
      </div>
      <div className="grid gap-2">
        <Button variant="outline" className="h-auto justify-start whitespace-normal py-2 text-left" onClick={() => onAnswer(true)}>
          <span>
            <span className="block">Yes, move all {fmt(n)} past {unit}</span>
            <span className="block text-xs font-normal text-muted-foreground">Reports for both products update.</span>
          </span>
        </Button>
        <Button variant="outline" className="h-auto justify-start whitespace-normal py-2 text-left" onClick={() => onAnswer(false)}>
          <span>
            <span className="block">No, only from now on</span>
            <span className="block text-xs font-normal text-muted-foreground">Past reports stay as they are.</span>
          </span>
        </Button>
      </div>
      <Button variant="ghost" size="sm" className="h-7 px-2" onClick={onBack}>
        <ArrowLeft aria-hidden /> Pick another product
      </Button>
    </div>
  );
}

function WrongProduct({
  value,
  product,
  unit,
  corrected,
  onPick,
  onUndo,
}: {
  value: string;
  product: string;
  unit: string;
  corrected: boolean;
  onPick: (f: Fix) => void;
  onUndo: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  if (corrected)
    return (
      <Button variant="ghost" size="sm" className="h-7 justify-self-start px-2 [@container(min-width:560px)]:justify-self-end" onClick={onUndo}>
        <RotateCcw aria-hidden /> Undo
      </Button>
    );
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setChosen(undefined);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 justify-self-start px-2 [@container(min-width:560px)]:justify-self-end" aria-label={`Wrong product for ${value}`}>
          Wrong product?
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-2 p-3" align="end">
        {chosen ? (
          <PastQuestion
            value={value}
            from={product}
            to={chosen}
            unit={unit}
            onBack={() => setChosen(undefined)}
            onAnswer={(past) => {
              onPick({ name: chosen, past });
              setOpen(false);
              setChosen(undefined);
            }}
          />
        ) : (
          <>
            <p className="text-sm font-medium text-foreground">Which product is it?</p>
            <p className="truncate font-numeric text-xs leading-[18px] text-muted-foreground">{value}</p>
            <ProductSearch current={product} value={value} onPick={(name) => name !== product && setChosen(name)} />
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** One link: what the analytics tool sent → the product it went to. */
function MappingRow({ m, unit, fixed, onFix, onUndo }: { m: Mapping; unit: string; fixed?: Fix; onFix: (f: Fix) => void; onUndo: () => void }) {
  const product = fixed?.name ?? m.product;
  const named = looksWrong(m, product);
  return (
    <li
      className={cn(
        "grid items-center gap-3 px-3 py-2.5 [@container(min-width:560px)]:grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)_8rem]",
        named && "bg-warning-bg/40"
      )}
    >
      <span className="min-w-0">
        <code className="block truncate font-numeric text-xs text-muted-foreground" title={m.value}>{m.value}</code>
        <span className="block text-xs tabular-nums text-muted-foreground">
          {fmt(pastCount(m.value))} {unit}
        </span>
      </span>
      <ArrowRight className="hidden size-3.5 text-muted-foreground [@container(min-width:560px)]:block" aria-hidden />
      <span className="flex min-w-0 items-center gap-2.5">
        <ProductThumb name={product} />
        <span className="min-w-0">
          <span className="block truncate text-sm text-foreground">{product}</span>
          {named && (
            <span className="flex items-start gap-1 text-xs text-warning-fg">
              <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />
              <span>The URL says {named.name}</span>
            </span>
          )}
          {fixed && (
            <span className="block truncate text-xs text-muted-foreground">
              Was {m.product} · {fixed.past ? `${fmt(pastCount(m.value))} past ${unit} moved too` : "from now on"}
            </span>
          )}
        </span>
      </span>
      <WrongProduct value={m.value} product={product} unit={unit} corrected={!!fixed} onPick={onFix} onUndo={onUndo} />
    </li>
  );
}

type Fix = { name: string; past: boolean };
type Fixes = Record<string, Fix>;

/** All links for one signal, plus a quick same-or-different check. */
function AllMappingsDialog({
  open,
  onOpenChange,
  event,
  mappings,
  fixes,
  onFix,
  startMode = "list",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  event: EventSetup;
  mappings: Mapping[];
  fixes: Fixes;
  onFix: (value: string, fix?: Fix) => void;
  startMode?: "list" | "quiz";
}) {
  const source = useSource();
  const [mode, setMode] = useState<"list" | "quiz">(startMode);
  useEffect(() => {
    if (open) setMode(startMode);
  }, [open, startMode]);
  const [query, setQuery] = useState("");
  const sig = SIGNAL[event.id];
  const q = query.trim().toLowerCase();
  const [productFilter, setProductFilter] = useState<string | undefined>(undefined);
  const [filterOpen, setFilterOpen] = useState(false);
  const productOf = (m: Mapping) => fixes[m.value]?.name ?? m.product;
  const products = [...new Set(mappings.map(productOf))].sort((x, y) => x.localeCompare(y));
  // Links that look wrong come first, so nobody has to read every row to find them.
  const suspect = (m: Mapping) => (looksWrong(m, productOf(m)) ? 0 : 1);
  const shown = mappings
    .filter(
      (m) =>
        (!productFilter || productOf(m) === productFilter) &&
        (!q || m.value.toLowerCase().includes(q) || productOf(m).toLowerCase().includes(q))
    )
    .sort((a, b) => suspect(a) - suspect(b));
  const toCheck = mappings.filter((m) => looksWrong(m, productOf(m))).length;
  const changed = Object.keys(fixes).length;

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) setMode("list");
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto p-0 [container-type:inline-size] sm:max-w-[640px]">
        {mode === "quiz" ? (
          <div className="px-6 pb-6 pt-12">
            <QuickCheck event={event} mappings={mappings} fixes={fixes} onFix={onFix} onExit={() => setMode("list")} />
          </div>
        ) : (
          <>
            <SheetHeader className="space-y-1 border-b border-border px-6 py-5 text-left">
              <SheetTitle>All {event.label.toLowerCase()} links</SheetTitle>
              <SheetDescription>
                {fmt(mappings.length)} values from {source.name} in the last 30 days, and the product each one was linked to.
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-1 flex-col gap-4 px-6 py-5">
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-muted px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">Quick check: same or different?</span>
                  <span className="block text-xs text-muted-foreground">We show you pairs one by one. You tell us if they’re the same product.</span>
                </span>
                <Button variant="outline" size="sm" onClick={() => setMode("quiz")}>
                  Start <ArrowRight aria-hidden />
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${sig.unit}`} className="min-w-40 flex-1" />
                <Popover open={filterOpen} onOpenChange={setFilterOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="max-w-56" role="combobox" aria-expanded={filterOpen} aria-label="Filter by product">
                      {productFilter && <ProductThumb name={productFilter} size="sm" />}
                      <span className="truncate">{productFilter ?? "All products"}</span>
                      <ChevronDown className="text-muted-foreground" aria-hidden />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-0" align="end">
                    <Command>
                      <CommandInput placeholder="Search products" autoFocus />
                      <CommandList className="max-h-72">
                        <CommandEmpty>No product found</CommandEmpty>
                        <CommandItem
                          value="All products"
                          onSelect={() => {
                            setProductFilter(undefined);
                            setFilterOpen(false);
                          }}
                        >
                          <span className="flex-1">All products</span>
                          {!productFilter && <Check className="size-3.5" aria-hidden />}
                        </CommandItem>
                        {products.map((name) => (
                          <CommandItem
                            key={name}
                            value={name}
                            onSelect={() => {
                              setProductFilter(name);
                              setFilterOpen(false);
                            }}
                            className="gap-2.5"
                          >
                            <ProductThumb name={name} size="sm" />
                            <span className="min-w-0 flex-1 truncate">{name}</span>
                            <span className="text-xs font-numeric tabular-nums text-muted-foreground">{mappings.filter((m) => productOf(m) === name).length}</span>
                            {productFilter === name && <Check className="size-3.5" aria-hidden />}
                          </CommandItem>
                        ))}
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Showing {shown.length} of {mappings.length}
                  {productFilter && (
                    <>
                      {" · "}
                      <button type="button" className="underline underline-offset-2" onClick={() => setProductFilter(undefined)}>
                        Clear filter
                      </button>
                    </>
                  )}
                </span>
                <span className="flex items-center gap-3">
                  {toCheck > 0 && (
                    <span className="flex items-center gap-1 text-warning-fg">
                      <AlertTriangle className="size-3" aria-hidden />
                      {toCheck} to check
                    </span>
                  )}
                  {changed > 0 && <span>{changed} changed by you</span>}
                </span>
              </div>

              <ul className="divide-y divide-border rounded-lg border border-border">
                {shown.map((m) => (
                  <MappingRow key={m.value} m={m} unit={sig.unit} fixed={fixes[m.value]} onFix={(f) => onFix(m.value, f)} onUndo={() => onFix(m.value)} />
                ))}
                {shown.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">Nothing found</li>}
              </ul>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const QUIZ_LENGTH = 8;

/** Google-Photos-style check: one pair at a time, "Same" or "Different". Different → pick the right product. */
function QuickCheck({
  event,
  mappings,
  fixes,
  onFix,
  onExit,
}: {
  event: EventSetup;
  mappings: Mapping[];
  fixes: Fixes;
  onFix: (value: string, fix?: Fix) => void;
  onExit: () => void;
}) {
  const source = useSource();
  const deck = useMemo(() => mappings.slice(0, QUIZ_LENGTH), [mappings]);
  const [at, setAt] = useState(0);
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [tally, setTally] = useState({ same: 0, fixed: 0, unsure: 0 });
  const done = at >= deck.length;
  const m = deck[at];
  const product = m ? (fixes[m.value]?.name ?? m.product) : "";
  const catalog = CATALOG_PRODUCTS.find((c) => product.startsWith(c.name));
  const next = (k: keyof typeof tally) => {
    setTally((t) => ({ ...t, [k]: t[k] + 1 }));
    setPicking(false);
    setChosen(undefined);
    setAt((i) => i + 1);
  };

  if (done)
    return (
      <div className="space-y-5 py-4 text-center">
        <CheckCircle2 className="mx-auto size-10 text-success-fg" aria-hidden />
        <div>
          <DialogTitle>Thanks, all checked</DialogTitle>
          <DialogDescription className="mt-1">We use your answers to link {SIGNAL[event.id].many} better.</DialogDescription>
        </div>
        <div className="mx-auto grid max-w-sm grid-cols-3 gap-3">
          {[
            { label: "Same", n: tally.same },
            { label: "Fixed", n: tally.fixed },
            { label: "Not sure", n: tally.unsure },
          ].map((c) => (
            <div key={c.label} className="rounded-lg bg-muted px-3 py-3">
              <p className="text-xl font-medium font-numeric tabular-nums text-foreground">{c.n}</p>
              <p className="text-xs leading-[18px] text-muted-foreground">{c.label}</p>
            </div>
          ))}
        </div>
        <Button onClick={onExit}>Back to all links</Button>
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" className="h-8 px-2" onClick={onExit}>
          <ArrowLeft aria-hidden /> All links
        </Button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-foreground transition-all" style={{ width: `${(at / deck.length) * 100}%` }} />
        </div>
        <span className="text-xs tabular-nums text-muted-foreground">
          {at + 1} of {deck.length}
        </span>
      </div>

      <div className="text-center">
        <DialogTitle>Is this the same product?</DialogTitle>
        <DialogDescription className="mt-1">Compare what {source.name} sent with the product in your Wingify catalog.</DialogDescription>
      </div>

      <div className="grid items-stretch gap-3 [@container(min-width:560px)]:grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)]">
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border px-4 py-6 text-center">
          <p className="text-xs font-medium uppercase text-muted-foreground">From {source.name}</p>
          <code className="break-all font-numeric text-sm text-foreground">{m.value}</code>
          <p className="text-xs leading-[18px] text-muted-foreground">A shopper’s {SIGNAL[event.id].one}</p>
        </div>
        <span className="flex items-center justify-center text-sm text-muted-foreground" aria-hidden>
          =?
        </span>
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border px-4 py-6 text-center">
          <p className="text-xs font-medium uppercase text-muted-foreground">In your Wingify catalog</p>
          <ProductThumb name={product} size="lg" />
          <div>
            <p className="text-sm font-medium text-foreground">{product}</p>
            {catalog && <p className="font-numeric text-xs leading-[18px] text-muted-foreground">{catalog.id}</p>}
          </div>
        </div>
      </div>

      {picking && chosen ? (
        <div className="mx-auto max-w-md">
          <PastQuestion
            value={m.value}
            from={product}
            to={chosen}
            unit={SIGNAL[event.id].unit}
            onBack={() => setChosen(undefined)}
            onAnswer={(past) => {
              onFix(m.value, { name: chosen, past });
              next("fixed");
            }}
          />
        </div>
      ) : picking ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Which product is it?</p>
          <ProductSearch
            current={product}
            onPick={(name) => name !== product && setChosen(name)}
          />
          <div className="flex justify-between">
            <Button variant="ghost" size="sm" onClick={() => setPicking(false)}>
              Back
            </Button>
            <Button variant="ghost" size="sm" onClick={() => next("unsure")}>
              I don’t know
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button variant="outline" className="min-w-32" onClick={() => setPicking(true)}>
            <X aria-hidden /> Different
          </Button>
          <Button className="min-w-32" onClick={() => next("same")}>
            <Check aria-hidden /> Same
          </Button>
          <Button variant="ghost" onClick={() => next("unsure")}>
            Not sure
          </Button>
        </div>
      )}
    </div>
  );
}

function CheckLinks({
  event,
  rule,
  extras,
  customFields = [],
}: {
  event: EventSetup;
  rule: Rule;
  extras: Extras;
  customFields?: CustomField[];
}) {
  const [open, setOpen] = useState(false);
  const [fixes, setFixes] = useState<Fixes>({});
  const [allOpen, setAllOpen] = useState(false);
  const sig = SIGNAL[event.id];
  const rows = checkSamples(event, rule, extras, customFields);
  const linked = rows.filter((r) => r.ok);
  const mappings = useMemo(
    () => allMappings(event, linked.map(({ s }) => ({ value: s.value, product: s.product }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [event.id, linked.map((r) => r.s.value).join("|")]
  );
  const toCheck = mappings.filter((m) => looksWrong(m, fixes[m.value]?.name ?? m.product)).length;
  const fix = (value: string, next?: Fix) =>
    setFixes((f) => {
      const n = { ...f };
      if (next) n[value] = next;
      else delete n[value];
      return n;
    });

  return (
    <div className="rounded-lg border border-border bg-background">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">Check that the links are right</span>
          <span className="block text-xs text-muted-foreground">
            See which product each {sig.one} was linked to
          </span>
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div className="space-y-4 border-t border-border px-4 py-4">
            <div className="space-y-3">
              <p className="text-xs leading-[18px] text-muted-foreground">
                Recent {sig.unit} on louisvuitton.com. Check that each URL belongs to the product next to it.
              </p>
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {linked.map(({ s }) => (
                  <MappingRow key={s.value} m={{ value: s.value, product: s.product }} unit={sig.unit} fixed={fixes[s.value]} onFix={(f) => fix(s.value, f)} onUndo={() => fix(s.value)} />
                ))}
                {linked.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">None linked yet</li>}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="outline" size="sm" onClick={() => setAllOpen(true)}>
                  View all {fmt(mappings.length)} links
                  {toCheck > 0 && (
                    <span className="flex items-center gap-1 text-warning-fg">
                      · <AlertTriangle className="size-3.5" aria-hidden /> {toCheck} to check
                    </span>
                  )}
                </Button>
                {Object.keys(fixes).length > 0 && (
                  <span className="text-xs text-muted-foreground">{Object.keys(fixes).length} changed by you. We’ll link these to the product you picked.</span>
                )}
              </div>
              <AllMappingsDialog
                open={allOpen}
                onOpenChange={setAllOpen}
                event={event}
                mappings={mappings}
                fixes={fixes}
                onFix={fix}
              />
            </div>
        </div>
      )}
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
    <div className="rounded-lg border border-border bg-background p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-foreground">Tracking tags</p>
          <p className="mt-0.5 text-xs leading-[18px] text-muted-foreground">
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
                "rounded-sm px-2.5 py-1 transition-colors",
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
            className="inline-flex h-7 items-center gap-1 rounded-sm border border-border bg-muted pl-2 pr-1 font-numeric text-xs text-foreground"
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
          placeholder={params.mode === "tracking" ? "Add a tag, like ref" : "Keep a tag, like sku"}
          className="h-7 w-48 font-numeric text-xs"
        />
        {params.mode === "tracking" &&
          TRACKING_PARAMS.filter((t) => !params.ignore.includes(t)).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setList([...params.ignore, t])}
              className="inline-flex h-7 items-center gap-1 rounded-sm border border-dashed border-border px-2 font-numeric text-xs text-muted-foreground hover:text-foreground"
            >
              <Plus className="size-3" aria-hidden /> {t}
            </button>
          ))}
      </div>

      {/* Always: before / after + join % */}
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-6 border-t border-border pt-4">
        <dl className="min-w-0 space-y-1.5 font-numeric text-xs">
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
          <span className="block text-xl font-medium font-numeric tabular-nums text-foreground">{rate}%</span>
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
  params: { label: "Ignore tracking tags", sub: () => "Ignores the ? part of the URL, like ?utm_source=mail", urlOnly: true },
  fragment: { label: "Ignore the # part", sub: () => "Ignores text after # in the URL", urlOnly: true },
  locale: { label: "Ignore the language folder", sub: () => "Ignores folders like /fra-fr/ in the URL", urlOnly: true },
  lowercase: {
    label: "Ignore upper and lower case",
    sub: (url) => `Treats ABC and abc as the same in the ${url ? "URL" : "value"}`,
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
      : ["Keep the part before “-”", "Remove the extra ending _PART", "Match every size and variant"];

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

  const section = "rounded-lg border border-border bg-background";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Your rule for {keyLabel}</DialogTitle>
          <DialogDescription>Choose what to ignore before we look for the product in your catalog.</DialogDescription>
        </DialogHeader>

        <div className="max-h-[64vh] space-y-6 overflow-y-auto pr-1">
          {/* Configuration */}
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-xs leading-[18px] font-medium text-muted-foreground">Configuration</p>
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
                        <p className="text-xs leading-[18px] text-muted-foreground">{CONFIG_COPY[k].sub(url)}</p>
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
                          placeholder="Optional, like variant, color"
                          className="font-numeric text-xs"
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
            <p className="mb-1 text-xs leading-[18px] font-medium text-muted-foreground">Ignore text you choose</p>
            <p className="mb-2 text-xs leading-[18px] text-muted-foreground">
              Use * for any text, like <span className="font-numeric">/*-*/</span> or <span className="font-numeric">-*</span>. Need
              more control? Choose “Regex”.
            </p>
            <ul className="space-y-2">
              {patterns.map((p) => {
                const invalid = !!p.text && !removeRegex(p);
                return (
                  <li key={p.id}>
                    <div className="flex items-center gap-2">
                      <Select value={p.regex ? "regex" : "pattern"} onValueChange={(v) => update(p.id, { regex: v === "regex" })}>
                        <SelectTrigger className="w-40 text-sm" aria-label="Text type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pattern">Pattern</SelectItem>
                          <SelectItem value="regex">Regex</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        aria-label="Pattern"
                        aria-invalid={invalid}
                        value={p.text}
                        onChange={(e) => update(p.id, { text: e.target.value })}
                        placeholder={p.regex ? "^/[a-z]{3}-[a-z]{2}" : "like -NEW or /*-*/"}
                        className={cn("flex-1 font-numeric text-sm", invalid && "border-danger-fg")}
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
                    {invalid && <p className="mt-1 text-xs leading-[18px] text-danger-fg">This regex doesn’t work. Check it and try again.</p>}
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
            <p className="mb-2 text-xs leading-[18px] font-medium text-muted-foreground">More steps</p>
            {others.length > 0 && (
              <ol className="mb-2 space-y-2">
                {others.map((st, i) => (
                  <li key={st.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm">
                    <span className="w-5 text-xs font-numeric tabular-nums text-muted-foreground">{i + 1}</span>
                    <Select
                      value={st.kind}
                      onValueChange={(k) => setSteps((all) => all.map((x) => (x.id === st.id ? { ...newStep(k as Step["kind"]), id: st.id } : x)))}
                    >
                      <SelectTrigger className="w-52 text-sm">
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
                        className="w-16 text-center font-numeric"
                      />
                    )}
                    {st.kind === "suffix" && (
                      <Input
                        aria-label="Ending"
                        value={st.suffix}
                        onChange={(e) => update(st.id, { suffix: e.target.value })}
                        className="w-32 font-numeric"
                      />
                    )}
                    {st.kind === "replace" && (
                      <>
                        <Input
                          aria-label="Replace"
                          value={st.from}
                          onChange={(e) => update(st.id, { from: e.target.value.slice(0, 3) })}
                          className="w-14 text-center font-numeric"
                        />
                        <span className="text-muted-foreground">with</span>
                        <Input
                          aria-label="With"
                          value={st.to}
                          onChange={(e) => update(st.id, { to: e.target.value.slice(0, 3) })}
                          placeholder="space"
                          className="w-16 text-center font-numeric"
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
                    <p className="basis-full pl-7 text-xs leading-[18px] text-muted-foreground">{STEP_HINT[st.kind]}</p>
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
          <div className="rounded-lg border border-border bg-muted p-4">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground">
              <Sparkles className="size-3.5" aria-hidden /> Or describe it to Wingz
            </p>
            <div className="flex gap-2">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={2}
                placeholder="Like: ignore tracking tags, or keep the part before “-”"
                className="min-h-0 resize-none bg-background text-sm"
              />
              <Button variant="aiOutline" className="self-end" onClick={() => ask(prompt)} disabled={!prompt.trim() || thinking}>
                {thinking && <RefreshCw className="animate-spin" aria-hidden />}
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
            {note && <p className="mt-2 text-xs leading-[18px] text-muted-foreground">{note}</p>}
          </div>

          {/* Test a value */}
          <div>
            <p className="mb-2 text-xs leading-[18px] font-medium text-muted-foreground">Test a {url ? "URL" : "value"}</p>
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
                className="flex-1 font-numeric text-xs"
              />
              <Button variant="outline" onClick={validate} disabled={!testValue.trim()}>
                Test
              </Button>
            </div>
            {tested && (
              <div className="mt-2 rounded-lg border border-border bg-muted px-3 py-2 text-xs">
                <p className={cn("flex items-center gap-1.5 font-medium", tested.match ? "text-success-fg" : "text-warning-fg")}>
                  {tested.match ? <CheckCircle2 className="size-3.5" aria-hidden /> : <CircleHelp className="size-3.5" aria-hidden />}
                  {tested.match ? `Links to: ${tested.match}` : "No product found"}
                </p>
                <p className="mt-1 text-muted-foreground">
                  Value used → <span className="break-all font-numeric text-foreground">{tested.after || "(empty)"}</span>
                </p>
              </div>
            )}
          </div>

          {/* Before / after on real values */}
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-xs leading-[18px] font-medium text-muted-foreground">Before and after, on real events</p>
              <p className="text-sm">
                <span className="text-xl font-medium font-numeric tabular-nums text-foreground">{rate}%</span>{" "}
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

function RuleColumn({
  label,
  children,
  className,
  auto,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  /** Shows that we picked this automatically; gone once the user changes it. */
  auto?: boolean;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      {label && (
        <div className="mb-1.5 flex h-4 items-center gap-2">
          <p className="text-xs font-medium uppercase leading-4 text-muted-foreground">{label}</p>
          {auto && (
            <span
              className="rounded-full border border-border bg-background px-1.5 text-xs font-medium leading-4 text-muted-foreground"
              title="We picked this from your events. Change it any time."
            >
              Auto-detected
            </span>
          )}
        </div>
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
      className="inline-flex h-7 items-center gap-1 rounded-sm border border-border bg-background pl-2 pr-1 text-xs text-foreground"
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
        <CopyButton text={FIX_INSTRUCTIONS} label="Copy fix instructions" />
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Hide" : "Preview"}
        </Button>
      </div>
      <p className="text-xs leading-[18px] text-muted-foreground">
        Paste them into an AI assistant like ChatGPT or Claude to get the code, or share them with whoever manages your
        tracking.
      </p>
      {open && (
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-numeric text-xs leading-[18px] text-foreground">
          {FIX_INSTRUCTIONS}
        </pre>
      )}
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <Button
      variant="outline"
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
  customFields,
  onRule,
  onAddKey,
  onDone,
}: {
  events: EventSetup[];
  statuses: Statuses;
  rules: Partial<Record<EventId, Rule>>;
  customFields: CustomField[];
  onRule: (id: EventId, r: Rule) => void;
  onAddKey: (id: EventId, k: KeyOption) => void;
  onDone: () => void;
}) {
  const source = useSource();
  /** Every signal needs a match that finds products: there's no skipping here. */
  const settled = (e: EventSetup) => hasNumbers(statuses[e.id]);
  const ready = events.filter(settled).length;
  return (
    <section className="flex flex-1 flex-col rounded-lg border border-border bg-background [container-type:inline-size]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <h2 className="text-base font-medium text-foreground">Link each signal to your catalog</h2>
          <p className="mt-1 text-sm text-muted-foreground">Pick the property and the field that are the same for this product.</p>
        </div>
      </div>

      <ul className="divide-y divide-border">
        {events.map((e) => (
          <li key={e.id}>
            <MatchRow
              event={e}
              status={statuses[e.id]}
              rule={rules[e.id]}
              customFields={customFields}
              onRule={(r) => onRule(e.id, r)}
              onAddKey={(k) => onAddKey(e.id, k)}
            />
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-border px-6 py-5">
        <div className="min-w-0 text-sm">
          <p className="flex items-center gap-1.5 text-foreground">
            <span className="size-1.5 rounded-full bg-success-solid" aria-hidden />
            {source.name} connected
          </p>
          <p className="mt-0.5 text-xs leading-[18px] text-muted-foreground">
            {source.property} · {fmt(events.reduce((n, e) => n + e.volume, 0))} events · last 30 days · synced {source.synced}
          </p>
        </div>
        <span className="ml-auto text-sm text-muted-foreground">
          {ready} of {events.length} done
        </span>
        <Button disabled={ready < events.length} onClick={onDone}>
          Continue <ArrowRight aria-hidden />
        </Button>
      </div>
    </section>
  );
}

function MatchRow({
  event,
  status,
  rule,
  customFields,
  onRule,
  onAddKey,
}: {
  event: EventSetup;
  status: Status;
  rule?: Rule;
  customFields: CustomField[];
  onRule: (r: Rule) => void;
  onAddKey: (k: KeyOption) => void;
}) {
  const source = useSource();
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
  const paired = !!(key && field) && status.state !== "unset";
  const found = paired ? Math.round((event.volume * status.rate) / 100) : 0;

  return (
    <div className="space-y-4 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-base font-medium text-foreground">{event.label}</p>
          <p className="text-xs leading-[18px] text-muted-foreground">
            {fmt(event.volume)} in the last 30 days · {SHOPPER_DID[event.id].toLowerCase()}
          </p>
        </div>
      </div>

      {(
        <>
          <div className="grid items-start gap-3 [@container(min-width:640px)]:grid-cols-[minmax(0,1fr)_28px_minmax(0,1fr)]">
            <RuleColumn label={`From ${source.name}`}>
              <Select value={key} onValueChange={(v) => (v === CUSTOM ? setPropOpen(true) : pick(v, field))}>
                <SelectTrigger className="h-10" aria-label={`${event.label}: value from the event`}>
                  <SelectValue placeholder="Choose a property">{keyOption?.label}</SelectValue>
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
            <div className="space-y-2 rounded-lg bg-canvas p-4" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-foreground">
                  {found > 0 ? (
                    <>
                      Product found for <span className="font-medium">{fmt(found)}</span> of {fmt(event.volume)} {sig.unit}
                    </>
                  ) : (
                    "This pair finds no products. Try another one."
                  )}
                </p>
                {found > 0 && (
                  <span className="flex items-center gap-2">
                    <span className="text-base font-medium font-numeric tabular-nums text-foreground">{status.rate}%</span>
                    <QualityBadge state={status.state} />
                  </span>
                )}
              </div>
              <span className="flex"><LinkedBar rate={status.rate} state={status.state} active={false} /></span>
            </div>
          )}
          {paired && found > 0 && key && field && (
            <CheckLinks event={event} rule={{ key, field, cleanups: [] }} extras={NO_EXTRAS} customFields={customFields} />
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
      <span className="max-w-[320px] truncate font-numeric text-xs text-muted-foreground">{value}</span>
    </span>
  );
}

/** The picked value, shown in full under its dropdown. */
function ChosenValue({ value }: { value: string }) {
  return <p className="mt-2 break-all rounded-lg bg-muted px-3 py-2 font-numeric text-xs leading-[18px] text-foreground">{value}</p>;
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
    <section className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-background px-6 py-5">
      <span className="flex size-10 items-center justify-center rounded-full bg-success-bg">
        <Check className="size-5 text-success-fg" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-foreground">Linked to your {CATALOG_SIZE} products</p>
        <p className="text-sm text-muted-foreground">
          {events
            .map((e) => {
              const s = statuses[e.id];
              return `${e.label} ${s.state === "estimated" ? `~${ESTIMATE_COVERAGE}% estimated` : hasNumbers(s) ? `${s.rate}% linked` : "waiting for data"}`;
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
/** How each signal reads on the product page preview. */
const SIGNAL_TEXT: Record<Signal, string> = {
  views: "product views",
  "add-to-carts": "add to cart events",
  purchases: "purchases",
};

type Check =
  | { kind: "linked"; value: number; estimated: boolean }
  | { kind: "missing"; reason: string; sample?: string }
  | { kind: "pending" };

/** How one product's views, add to cart events and purchases link, given the event-level statuses. */
function checkProduct(p: PreviewProduct, visible: Record<EventId, Status | undefined>): Record<Signal, Check> {
  const one = (raw: number, s: Status | undefined, miss?: { sample: string; reason: string }): Check => {
    if (!s) return { kind: "pending" };
    if (s.state === "noProductInfo") return { kind: "missing", reason: "Purchases don’t say which products were bought" };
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
  { sig: "add-to-carts", label: "Add to cart", Icon: ShoppingCart },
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
          <Button variant="outline" className="w-full justify-start gap-2 bg-background px-2.5 text-left font-normal">
            <img src={p.image} alt="" className="size-6 shrink-0 rounded bg-muted object-contain" />
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{p.name}</span>
            <span className="font-numeric text-xs text-muted-foreground">{p.id}</span>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
          <Command>
            <CommandInput placeholder="Search by name, ID or link" />
            <CommandList>
              <CommandEmpty>No product found. Try a name, ID or URL.</CommandEmpty>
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
                  <img src={x.image} alt="" className="size-6 shrink-0 rounded bg-muted object-contain" />
                  <span className="min-w-0 flex-1 truncate">{x.name}</span>
                  <span className="font-numeric text-xs text-muted-foreground">{x.id}</span>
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
              "rounded-sm px-2.5 py-1 font-medium transition-colors",
              enriched === o.v ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      {/* The page, on a soft stage */}
      <div className="flex-1 rounded-lg bg-muted p-2.5">
        <div className="overflow-hidden rounded-lg border border-border bg-background shadow-sm">
          {/* Browser chrome */}
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <span className="flex gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-2 rounded-full bg-muted-foreground/25" />
              ))}
            </span>
            <span className="min-w-0 flex-1 truncate rounded-sm bg-muted px-2 py-1 font-numeric text-xs text-muted-foreground">
              louisvuitton.com/products/{slug}
            </span>
            {live && <span className="rounded-full bg-success-bg px-2 py-0.5 text-xs font-medium text-success-fg">Live</span>}
          </div>

          <div className="space-y-3 p-3">
            <div className="relative overflow-hidden rounded-lg bg-muted">
              <img src={p.image} alt={p.name} className="mx-auto aspect-[16/9] w-full object-contain p-3" />
              <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
                {show("views") && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background">
                    <Flame className="size-3" aria-hidden /> Trending
                  </span>
                )}
                {show("purchases") && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-xs font-medium text-foreground shadow-sm">
                    <Trophy className="size-3" aria-hidden /> Bestseller
                  </span>
                )}
              </div>
            </div>

            <div>
              <p className="text-base font-medium text-foreground">{p.name}</p>
              <p className="text-sm text-muted-foreground">€{fmt(PRICE[p.name])}</p>
            </div>

            {enriched ? (
              <>
                <div className="space-y-1.5">
                  <Enriched on={on.views} from="views" idle={idle} note={noteFor("views")}>
                    <Eye className="size-3.5 text-muted-foreground" aria-hidden />
                    <span>
                      <strong className="font-medium tabular-nums">{views ? fmt(views.value) : "–"}</strong> people viewed this
                    </span>
                  </Enriched>
                  <Enriched on={on["add-to-carts"]} from="add-to-carts" idle={idle} note={noteFor("add-to-carts")}>
                    <ShoppingCart className="size-3.5 text-muted-foreground" aria-hidden />
                    <span>
                      <strong className="font-medium tabular-nums">{carted ? fmt(carted.value) : "–"}</strong> added to cart
                    </span>
                  </Enriched>
                  <Enriched on={on.purchases} from="purchases" idle={idle} note={noteFor("purchases")}>
                    <Receipt className="size-3.5 text-muted-foreground" aria-hidden />
                    <span>
                      <strong className="font-medium tabular-nums">
                        {sold ? `${sold.estimated ? "~" : ""}${fmt(sold.value)}` : "–"}
                      </strong>{" "}
                      sold in the last 30 days{sold?.estimated && <span className="text-muted-foreground"> · estimated</span>}
                    </span>
                  </Enriched>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs leading-[18px] font-medium text-foreground">Bought together</p>
                    <SourceTag on={on["add-to-carts"]} from="add-to-carts" />
                  </div>
                  {on["add-to-carts"] ? (
                    <div className="grid grid-cols-2 gap-2">
                      {others.slice(0, 2).map((o) => (
                        <div key={o.id} className="rounded-lg border border-border p-2">
                          <div className="mb-1.5 rounded-sm bg-muted">
                            <img src={o.image} alt="" className="mx-auto h-10 w-full object-contain p-1" />
                          </div>
                          <p className="truncate text-xs leading-[18px] font-medium text-foreground">{o.name}</p>
                          <p className="text-xs leading-[18px] text-muted-foreground">€{fmt(PRICE[o.name])}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Waiting from="add-to-carts" idle={idle} />
                  )}
                </div>
              </>
            ) : (
              <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs leading-[18px] text-muted-foreground">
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
    <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">from {SIGNAL_TEXT[from]}</span>
  );
}

type Note = { text: string; why: string; sample?: string };

function Waiting({ from, idle, note }: { from: Signal; idle: boolean; note?: Note }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-dashed border-border px-2.5 py-1.5 text-xs text-muted-foreground">
      <Link2Off className="mt-px size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0">
        {idle ? `Appears once ${SIGNAL_TEXT[from]} are linked` : (note?.text ?? `Waiting for ${SIGNAL_TEXT[from]} to be linked`)}
        {note && !idle && (
          <span className="mt-0.5 block">
            {note.why}
            {note.sample && <span className="block truncate font-numeric text-xs">{note.sample}</span>}
          </span>
        )}
      </span>
    </div>
  );
}
