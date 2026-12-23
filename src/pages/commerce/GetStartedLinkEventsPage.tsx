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
import { useSearchParams } from "react-router-dom";
import { useCommerceSetupProgress } from "@/store/commerceSetupProgress";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  PanelLeftOpen,
  SlidersHorizontal,
  ChevronUp,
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
  UserRound,
  X,
  Zap,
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Textarea } from "@/components/ui/textarea";
import LinkEventsV1 from "./GetStartedLinkEventsV1";
import LinkAndSeeResults from "./GetStartedLinkEventsV3";
import LinkEventsV4 from "./GetStartedLinkEventsV4";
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
  dropLocale: "a language folder (/fra-fr/…)",
  beforeDash: "a suffix (M46234-NEW)",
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

/*
 * Flow:
 *   1. Land on Get started → overview: progress and one "Next up" step to start.
 *   2. Open "Enrich catalog with analytics data" (from Next up or the checklist) → intro:
 *      what happens, what it needs, Start.
 *   3. Start → detection runs (about 2 min in real life, a few seconds here).
 *   4. Results → verdict, fixes, what already works, optional matching rules.
 *   5. Save and continue → step is checked off in the checklist, done screen hands off to
 *      the next step. "Do this later" goes back to the overview.
 * Other checklist steps are outside this prototype and show their title only.
 */

const ENRICH_STEP = "Enrich catalog with analytics data";
const NEXT_STEP = "Install JS tag";

type EnrichPhase = "intro" | "detecting" | "results" | "done";
type DoneSummary = { label: string; value: string; ok: boolean }[];

type SetupStep = { label: string; done?: boolean };
type SetupGroup = {
  title: string;
  /** Overrides the "x/y completed" line (the setup group shows its position instead). */
  progress?: string;
  icon?: typeof Eye;
  collapsible?: boolean;
  steps: SetupStep[];
};

function buildGroups(analyticsConnected: boolean, enrichDone: boolean): SetupGroup[] {
  return [
    {
      title: "Connect your catalog",
      icon: BookOpen,
      collapsible: true,
      steps: [
        /* The catalog and its custom fields are built before the analytics join, so matching can use them. */
        { label: "Connect catalog source", done: true },
        { label: "Set catalog basics", done: true },
      ],
    },
    {
      title: "Unleash algorithmic power",
      icon: Zap,
      collapsible: true,
      steps: [
        { label: "Connect analytics source", done: analyticsConnected },
        { label: ENRICH_STEP, done: enrichDone },
      ],
    },
    {
      title: "Unleash personalization power",
      icon: UserRound,
      collapsible: true,
      steps: [{ label: NEXT_STEP }, { label: "Set visitor context variables" }],
    },
  ];
}

type FlowVersion = "v1" | "v2" | "v3" | "v4";
const VERSIONS: { id: FlowVersion; label: string; note: string }[] = [
  { id: "v4", label: "V4 · Live storefront", note: "Reimagined: wires to your catalog, storefront lights up" },
  { id: "v3", label: "V3 · Link and see", note: "V2 cards + V1 linking, with live product numbers" },
  { id: "v2", label: "V2 · Fix list", note: "Guided flow with a checklist and fixes" },
  { id: "v1", label: "V1 · Original", note: "Per-event cards, the very first version" },
];

/** URL-safe name for a checklist step, e.g. "Enrich catalog with analytics data" → "enrich-catalog-with-analytics-data". */
function stepSlug(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Prototype-only: flip on to compare V1–V4 again. Hidden for now; V4 is the one. */
const SHOW_VERSION_SWITCHER = false;
/** Prototype-only: flip on to switch dummy-data use cases. Hidden; it read as a product step. */
const SHOW_USE_CASE = true;

export default function GetStartedLinkEventsPage() {
  const [version, setVersion] = useState<FlowVersion>("v4");
  return (
    <>
      {version === "v1" ? <LinkEventsV1 /> : <FixListFlow key={version} mode={version} />}

      {/* Prototype-only: compare flow versions. Sits under the Use case pill. */}
      {SHOW_VERSION_SWITCHER && (
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-1 rounded-full border border-border bg-popover py-1 pl-4 pr-1 text-popover-foreground shadow-lg">
        <span className="text-xs text-muted-foreground">Version</span>
        <Select value={version} onValueChange={(v) => setVersion(v as FlowVersion)}>
          <SelectTrigger className="h-8 w-44 rounded-full border-0 bg-transparent text-xs shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end" side="top">
            {VERSIONS.map((v) => (
              <SelectItem key={v.id} value={v.id} className="text-xs">
                <span className="font-medium">{v.label}</span>
                <span className="block text-muted-foreground">{v.note}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      )}
    </>
  );
}

function FixListFlow({ mode }: { mode: "v2" | "v3" | "v4" }) {
  const merged = mode === "v3";
  const [run, setRun] = useState(0);
  const [scenario, setScenario] = useState<ScenarioId>("typical");
  /** V4 has no overview: the checklist is the map, and we open straight on the next step. */
  const noOverview = mode === "v4";
  /** null = the Get started overview (V2/V3 only). Lives in the URL as ?step=…, so each step has its own link. */
  const [params, setParams] = useSearchParams();
  const stepLabels = buildGroups(true, true).flatMap((g) => g.steps.map((st) => st.label));
  const fromUrl = stepLabels.find((l) => stepSlug(l) === params.get("step")) ?? null;
  const selected = fromUrl ?? (noOverview ? ENRICH_STEP : null);
  const setSelected = (label: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (label) next.set("step", stepSlug(label));
      else next.delete("step");
      return next;
    });
  const [phase, setPhase] = useState<EnrichPhase>("intro");
  const nextUp = phase === "done" ? NEXT_STEP : ENRICH_STEP;
  const home = () => setSelected(noOverview ? nextUp : null);
  const top = useRef<HTMLDivElement>(null);
  /* A new step starts at the top of the page. */
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [selected]);
  /** "Do this later": move on to the next unfinished step in the checklist. */
  const later = () => {
    const other = buildGroups(scenario !== "noAnalytics", phase === "done")
      .flatMap((g) => g.steps)
      .find((st) => !st.done && st.label !== ENRICH_STEP);
    setSelected(noOverview ? (other?.label ?? ENRICH_STEP) : null);
  };
  const [summary, setSummary] = useState<DoneSummary>([]);

  const analyticsConnected = scenario !== "noAnalytics";
  const groups = buildGroups(analyticsConnected, phase === "done");
  // The top bar's "x/y completed" follows this checklist.
  const setProgress = useCommerceSetupProgress((st) => st.setProgress);
  const doneCount = groups.reduce((n, g) => n + g.steps.filter((st) => st.done).length, 0);
  const stepCount = groups.reduce((n, g) => n + g.steps.length, 0);
  useEffect(() => setProgress(doneCount, stepCount), [doneCount, stepCount, setProgress]);

  const changeScenario = (s: ScenarioId) => {
    setScenario(s);
    setSelected(ENRICH_STEP);
    setPhase(s === "detecting" ? "detecting" : "results");
    setRun((r) => r + 1);
  };

  return (
    <div ref={top} className="scroll-mt-16 [container-type:inline-size]">
    {/* Wide page: full checklist. Narrow page: a slim rail, so the step keeps its room. */}
    <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-8 px-8 pt-8 [@container(min-width:1380px)]:grid-cols-[300px_minmax(0,1fr)] [@container(min-width:1380px)]:gap-10 [@container(min-width:1380px)]:px-10">
      <StepsList groups={groups} selected={selected} onSelect={setSelected} onHome={home} />

      {/* Bottom space lives in the content column, so the sticky checklist never scrolls away with it. */}
      <div className={cn("min-w-0 pb-24", mode !== "v4" && "max-w-[880px]")}>
        {selected === null ? (
          <Overview groups={groups} onOpen={setSelected} />
        ) : selected === ENRICH_STEP && mode === "v4" ? (
          <LinkEventsV4
            key={`${scenario}-${run}`}
            embedded={{
              scenario,
              entry:
                // No separate "live" summary: the rows already show it. Coming back opens the rows.
                phase === "intro" || phase === "detecting" ? "linking" : "review",
              onBack: later,
              onLinked: () => setPhase("results"),
              onLive: () => {
                setPhase("done");
                setSelected(NEXT_STEP);
              },
            }}
          />
        ) : selected === ENRICH_STEP ? (
          <>
            <div className="mb-8 flex flex-wrap items-start justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-sm text-muted-foreground">Unleash algorithmic power · Step 2 of 2</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  Link shopper events to your products
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Your analytics tells us what shoppers do. Your catalog lists what you sell. We match
                  the two, so every product gets its own views, add-to-carts and sales.
                </p>
              </div>
            </div>

            {!analyticsConnected ? (
              <AnalyticsMissing />
            ) : phase === "intro" ? (
              <EnrichIntro onStart={() => setPhase("detecting")} onLater={() => setSelected(null)} />
            ) : phase === "detecting" ? (
              <Detecting onDone={() => setPhase("results")} />
            ) : phase === "results" && merged ? (
              <LinkAndSeeResults
                key={scenario}
                scenario={scenario === "detecting" ? "typical" : scenario}
                onSave={(s) => {
                  setSummary(s);
                  setPhase("done");
                }}
                onLater={() => setSelected(null)}
              />
            ) : phase === "results" ? (
              <LinkingResults
                key={scenario}
                scenario={scenario === "detecting" ? "typical" : scenario}
                onSave={(s) => {
                  setSummary(s);
                  setPhase("done");
                }}
                onLater={() => setSelected(null)}
              />
            ) : (
              <EnrichDone
                summary={summary}
                onNext={() => setSelected(NEXT_STEP)}
                onReview={() => setPhase("results")}
                onHome={home}
              />
            )}
          </>
        ) : (
          <OtherStep
            label={selected}
            onHome={home}
            backLabel={noOverview ? `Go to next step: ${nextUp}` : "Back to Get started"}
          />
        )}
      </div>

    </div>
      {/* Prototype-only: jump to a use case. Floats bottom-right like the guide dock. */}
      {SHOW_USE_CASE && (
      <div
        className={cn(
          "fixed right-5 z-50 flex items-center gap-1 rounded-full border border-border bg-popover py-1 pl-4 pr-1 text-popover-foreground shadow-lg",
          SHOW_VERSION_SWITCHER ? "bottom-[68px]" : "bottom-5"
        )}
      >
        <span className="text-xs text-muted-foreground">Use case</span>
        <Select value={scenario} onValueChange={(v) => changeScenario(v as ScenarioId)}>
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
      )}
    </div>
  );
}

/* ---------- Checklist ---------- */

function StepsList({
  groups,
  selected,
  onSelect,
  onHome,
}: {
  groups: SetupGroup[];
  selected: string | null;
  onSelect: (label: string) => void;
  onHome: () => void;
}) {
  const [peek, setPeek] = useState(false);
  const full = (
    <>
      <button
        type="button"
        onClick={() => {
          onHome();
          setPeek(false);
        }}
        className={cn(
          "-mx-2 rounded-lg px-2 py-1 text-left text-lg font-semibold tracking-tight text-foreground hover:bg-muted/60",
          selected === null && "bg-muted/60"
        )}
      >
        Getting started
      </button>
      <div className="mt-7 space-y-10">
        {groups.map((g) => (
          <SetupGroupBlock
            key={g.title}
            group={g}
            selected={selected}
            onSelect={(l) => {
              onSelect(l);
              setPeek(false);
            }}
          />
        ))}
      </div>
    </>
  );
  return (
    <nav aria-label="Getting started" className="sticky top-6 self-start">
      <div className="hidden max-h-[calc(100vh-6.5rem)] overflow-y-auto rounded-2xl border border-border bg-background px-5 py-6 [@container(min-width:1380px)]:block">
        {full}
      </div>

      {/* Slim rail: one icon per group, one dot per step. The top button opens the full list. */}
      <div className="flex max-h-[calc(100vh-6.5rem)] flex-col items-center gap-4 overflow-y-auto rounded-2xl border border-border bg-background py-4 [@container(min-width:1380px)]:hidden">
        <Popover open={peek} onOpenChange={setPeek}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Show all Getting started steps"
              className="flex size-9 items-center justify-center rounded-lg text-foreground hover:bg-muted/60"
            >
              <PanelLeftOpen className="size-5" aria-hidden />
            </button>
          </PopoverTrigger>
          <PopoverContent side="right" align="start" className="max-h-[calc(100vh-6.5rem)] w-[300px] overflow-y-auto px-5 py-6">
            {full}
          </PopoverContent>
        </Popover>
        <TooltipProvider delayDuration={100}>
          {groups.map((g) => {
            const Icon = g.icon ?? SlidersHorizontal;
            const done = g.steps.filter((st) => st.done).length;
            return (
              <div key={g.title} className="flex flex-col items-center gap-1.5 border-t border-border pt-4 first:border-t-0 first:pt-0">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="flex size-8 items-center justify-center text-muted-foreground">
                      <Icon className="size-4" aria-hidden />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    {g.title} · {g.progress ?? `${done}/${g.steps.length} completed`}
                  </TooltipContent>
                </Tooltip>
                {g.steps.map((st) => {
                  const current = st.label === selected;
                  return (
                    <Tooltip key={st.label}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => onSelect(st.label)}
                          aria-label={st.label}
                          aria-current={current ? "step" : undefined}
                          className={cn(
                            "flex size-8 items-center justify-center rounded-lg transition-colors",
                            current ? "bg-muted ring-1 ring-border" : "hover:bg-muted/60"
                          )}
                        >
                          <StepMark done={st.done} />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="right">{st.label}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            );
          })}
        </TooltipProvider>
      </div>
    </nav>
  );
}

function SetupGroupBlock({
  group,
  selected,
  onSelect,
}: {
  group: SetupGroup;
  selected: string | null;
  onSelect: (label: string) => void;
}) {
  const holdsSelected = group.steps.some((s) => s.label === selected);
  /* Every group starts open, like the live app. */
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (holdsSelected) setOpen(true);
  }, [holdsSelected]);
  const done = group.steps.filter((s) => s.done).length;
  const progress = group.progress ?? `${done}/${group.steps.length} completed`;
  const Icon = group.icon;
  const expanded = !group.collapsible || open;

  const header = (
    <span className="flex min-w-0 flex-1 items-start gap-3">
      {Icon && <Icon className="mt-0.5 size-5 shrink-0 text-foreground" aria-hidden />}
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold leading-snug text-foreground">{group.title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{progress}</span>
      </span>
    </span>
  );

  return (
    <section>
      {group.collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-start gap-2 text-left"
        >
          {header}
          <ChevronUp
            className={cn("mt-1 size-4 shrink-0 text-foreground transition-transform", !open && "rotate-180")}
            aria-hidden
          />
        </button>
      ) : (
        <div className="flex items-start">{header}</div>
      )}

      {expanded && (
        <ol className="mt-3 space-y-1 pl-4" /* step ticks line up with the group title, like the live app */>
          {group.steps.map((s) => {
            const current = s.label === selected;
            return (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => onSelect(s.label)}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg border px-4 py-2.5 text-left text-[13px] leading-snug text-foreground transition-colors",
                    current ? "border-border bg-muted/60" : "border-transparent hover:bg-muted/40"
                  )}
                >
                  <StepMark done={s.done} />
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function StepMark({ done }: { done?: boolean }) {
  return done ? (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success-solid">
      <Check className="size-3 text-background" aria-label="Done" />
    </span>
  ) : (
    <span className="size-5 shrink-0 rounded-full border-2 border-muted-foreground/70" aria-hidden />
  );
}

/* ---------- 1. Overview (landing) ---------- */

function Overview({ groups, onOpen }: { groups: SetupGroup[]; onOpen: (label: string) => void }) {
  const steps = groups.flatMap((g) => g.steps.map((s) => ({ ...s, group: g.title })));
  const doneCount = steps.filter((s) => s.done).length;
  const enrichDone = steps.find((s) => s.label === ENRICH_STEP)?.done;
  const next = enrichDone
    ? {
        label: NEXT_STEP,
        group: "Unleash personalization power",
        meta: "About 5 min",
        body: "Pick where recommendations show on your store, like the product page and the cart.",
      }
    : {
        label: ENRICH_STEP,
        group: "Unleash algorithmic power",
        meta: "Automatic · about 2 min",
        body: "Links your analytics events to your products, so recommendations and search know what shoppers view, add to cart and buy.",
      };
  const open = steps.filter((s) => !s.done && s.label !== next.label).slice(0, 3);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Welcome back, Rohit</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Finish setting up Commerce to start showing recommendations and smarter search on your store.
          Steps can be done in any order.
        </p>
        <div className="mt-6 max-w-md">
          <div className="mb-2 flex items-baseline justify-between text-xs">
            <span className="font-medium text-foreground">Setup progress</span>
            <span className="tabular-nums text-muted-foreground">
              {doneCount} of {steps.length} steps done
            </span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-foreground/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={doneCount}
            aria-label="Setup progress"
          >
            <div
              className="h-full rounded-full bg-foreground transition-[width] duration-500"
              style={{ width: `${(doneCount / steps.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-background px-6 py-6">
        <p className="text-xs font-medium text-muted-foreground">Next up · {next.group}</p>
        <h2 className="mt-1.5 text-lg font-semibold text-foreground">{next.label}</h2>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">{next.body}</p>
        <div className="mt-5 flex items-center gap-3">
          <Button onClick={() => onOpen(next.label)}>
            Start <ArrowRight aria-hidden />
          </Button>
          <span className="text-xs text-muted-foreground">{next.meta}</span>
        </div>
      </section>

      {open.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-foreground">Also to do</h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-background">
            {open.map((s) => (
              <li key={s.label}>
                <button
                  type="button"
                  onClick={() => onOpen(s.label)}
                  className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-muted/40"
                >
                  <StepMark />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">{s.label}</span>
                    <span className="block text-xs text-muted-foreground">{s.group}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ---------- 2. Step intro ---------- */

function EnrichIntro({ onStart, onLater }: { onStart: () => void; onLater: () => void }) {
  const how = [
    { title: "We read your last 30 days of events", body: "Product views, add-to-carts and purchases from your analytics." },
    { title: "We match them to your 4,860 products", body: "We try each value in the events against your catalog and keep the one that matches best." },
    { title: "You review what to fix", body: "Most stores need nothing. If something can be better, we show it with one fix each." },
  ];
  const needs = [
    { label: "Catalog connected", detail: "4,860 products" },
    { label: "Analytics connected", detail: "Google Analytics 4" },
  ];
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border bg-background px-6 py-6">
        <h2 className="text-base font-semibold text-foreground">How it works</h2>
        <ol className="mt-5 space-y-5">
          {how.map((h, i) => (
            <li key={h.title} className="flex gap-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium tabular-nums text-foreground">
                {i + 1}
              </span>
              <span>
                <span className="block text-sm font-medium text-foreground">{h.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{h.body}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-5">
          {needs.map((n) => (
            <span key={n.label} className="flex items-center gap-2 text-sm text-foreground">
              <StepMark done />
              {n.label}
              <span className="text-muted-foreground">· {n.detail}</span>
            </span>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <Button onClick={onStart}>Start linking</Button>
        <Button variant="ghost" onClick={onLater}>
          Do this later
        </Button>
        <span className="text-xs text-muted-foreground">Automatic · about 2 min · you can leave the page</span>
      </div>
    </div>
  );
}

/* ---------- 5. Done ---------- */

function EnrichDone({
  summary,
  onNext,
  onReview,
  onHome,
}: {
  summary: DoneSummary;
  onNext: () => void;
  onReview: () => void;
  onHome: () => void;
}) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border bg-background px-6 py-8">
        <div className="flex size-11 items-center justify-center rounded-full bg-success-bg">
          <Check className="size-5 text-success-fg" aria-hidden />
        </div>
        <h2 className="mt-5 text-xl font-semibold tracking-tight text-foreground">Your catalog is being enriched</h2>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Products start getting their numbers within the hour. We check your events every day and tell
          you if a match rate drops.
        </p>
        <ul className="mt-6 divide-y divide-border rounded-lg border border-border">
          {summary.map((s) => (
            <li key={s.label} className="flex items-center gap-3 px-4 py-3 text-sm">
              {s.ok ? (
                <Check className="size-4 shrink-0 text-success-fg" aria-hidden />
              ) : (
                <AlertCircle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span className="font-medium text-foreground">{s.label}</span>
              <span className="text-muted-foreground">{s.value}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onNext}>
          Next: {NEXT_STEP.toLowerCase()} <ArrowRight aria-hidden />
        </Button>
        <Button variant="ghost" onClick={onReview}>
          Review links
        </Button>
        <Button variant="ghost" onClick={onHome}>
          Back to Get started
        </Button>
      </div>
    </div>
  );
}

/* ---------- Steps outside this prototype ---------- */

function OtherStep({ label, onHome, backLabel }: { label: string; onHome: () => void; backLabel: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{label}</h1>
      <Button variant="ghost" className="mt-4 -ml-3" onClick={onHome}>
        {backLabel}
      </Button>
    </div>
  );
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

type Fix =
  | { kind: "suggest"; event: EventSetup; to: Rule; fromRate: number; toRate: number; extra: number }
  | { kind: "noProducts"; event: EventSetup }
  | { kind: "notReceived"; event: EventSetup }
  | { kind: "noMatch"; event: EventSetup };

function LinkingResults({
  scenario,
  onSave,
  onLater,
}: {
  scenario: ScenarioId;
  onSave: (summary: DoneSummary) => void;
  onLater: () => void;
}) {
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

      {(fixes.length > 0 || fixedIds.length > 0) && (
      <section aria-labelledby="fixes-heading">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="fixes-heading" className="text-base font-semibold text-foreground">
            {fixes.length === 0 ? "Fixed" : `${fixes.length} ${fixes.length === 1 ? "fix" : "fixes"} to look at`}
          </h2>
          {fixes.length > 0 && (
            <p className="text-xs text-muted-foreground">Ordered by what they block, then what they add</p>
          )}
        </div>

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
      </section>
      )}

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

      <div className="flex items-center gap-3">
          <Button
            onClick={() => {
              setSaved(true);
              onSave(
                events.map((e) => {
                  const st = statuses[e.id];
                  const value =
                    st.state === "estimated"
                      ? `~${ESTIMATE_COVERAGE}% estimated from add-to-carts until orders list their products`
                      : st.state === "noProductInfo"
                        ? "Waiting on your tech team to add products to orders"
                        : st.state === "notReceived"
                          ? "Not received yet"
                          : st.state === "skipped"
                            ? "Skipped"
                            : `${st.rate}% linked`;
                  return { label: e.label, value, ok: isUsable(st) };
                })
              );
            }}
            disabled={saved}
          >
            {saved ? (
              <>
                <Check aria-hidden /> Saved
              </>
            ) : (
              "Save and continue"
            )}
          </Button>
          <Button variant="ghost" onClick={onLater}>
            Do this later
          </Button>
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
