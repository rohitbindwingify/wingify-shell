/**
 * Commerce → Recommendations → Reporting (mockup for CW-548).
 * The point of this page is the "Direct contribution" box: its layout depends only on how wide
 * the box is, never on how long the numbers are.
 *   - Narrow box: one column. Medium box: revenue row + transactions row, two equal columns.
 *     Wide box: four blocks in a row.
 *   - Every number and its change share one baseline; the labels under them share another.
 * The rest of the page is light context. "Preview options" is a reviewer aid, not product UI:
 * ?numbers=short|typical|long and ?box=fit|wide|medium|narrow.
 */

import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, Columns2, Filter, Info, Settings, TrendingUp } from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type Figure = { value: string; change: string; label: string; info?: string; main?: boolean };
type NumbersKey = "short" | "typical" | "long";
type BoxKey = "fit" | "wide" | "medium" | "narrow";

const LABELS: Omit<Figure, "value" | "change">[] = [
  { label: "of assisted revenue", main: true },
  {
    label: "of total revenue",
    info: "Share of your site's total revenue that came after a click on a recommendation.",
  },
  {
    label: "assisted transactions",
    info: "Orders placed after a shopper clicked a recommended product.",
    main: true,
  },
  { label: "of total transactions" },
];

/** [value, change vs the previous period], in the same order as LABELS. */
const NUMBERS: Record<NumbersKey, [string, string][]> = {
  short: [["€57K", "+4.2%"], ["7.1%", "+1.1%"], ["786", "0%"], ["9.4%", "-0.3%"]],
  typical: [["€8M", "-6.4%"], ["7.92%", "-5.7%"], ["3.6K", "-0.1%"], ["28.48%", "+1.4%"]],
  long: [["€12.57M", "+15,494.9%"], ["100.00%", "+1,164.2%"], ["888.88K", "+15,494.9%"], ["100.00%", "+1,164.2%"]],
};

const BOX_WIDTH: Record<BoxKey, string> = {
  fit: "",
  wide: "w-[1120px]",
  medium: "w-[720px]",
  narrow: "w-[360px]",
};

function pick<T extends string>(raw: string | null, options: Record<T, unknown>, fallback: T): T {
  return raw && raw in options ? (raw as T) : fallback;
}

export default function RecommendationsReportingPage() {
  const [params, setParams] = useSearchParams();
  const numbers = pick(params.get("numbers"), NUMBERS, "typical");
  const box = pick(params.get("box"), BOX_WIDTH, "fit");
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
  const figures = LABELS.map((l, i) => ({ ...l, value: NUMBERS[numbers][i][0], change: NUMBERS[numbers][i][1] }));

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex min-h-full flex-col">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-background px-8 py-5">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Recommendations reporting</h1>
            <p className="mt-1 text-sm text-muted-foreground">Last refresh: about 1 hour ago</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm">
              <Columns2 aria-hidden /> Compare
            </Button>
            <Button variant="outline" size="sm">
              <Filter aria-hidden /> Filters
            </Button>
            <Button variant="outline" size="sm">
              <CalendarDays aria-hidden /> Nov 24 – Dec 23, 2026
            </Button>
          </div>
        </div>

        <div className="flex-1 bg-muted px-8 py-8 [container-type:inline-size]">
          <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border border-dashed border-border-strong px-4 py-3 text-sm">
            <span className="font-medium text-foreground">Preview options</span>
            <Choice
              label="Numbers"
              value={numbers}
              onChange={(v) => set("numbers", v)}
              options={[["short", "Short"], ["typical", "Typical"], ["long", "Very long"]]}
            />
            <Choice
              label="Box width"
              value={box}
              onChange={(v) => set("box", v)}
              options={[["fit", "Fit window"], ["wide", "Wide"], ["medium", "Medium"], ["narrow", "Narrow"]]}
            />
          </div>

          <div
            className={cn(
              "grid grid-cols-1 gap-8",
              box === "fit" && "[@container(min-width:960px)]:grid-cols-[2fr_1fr]"
            )}
          >
            <section className={cn("flex min-w-0 max-w-full flex-col", BOX_WIDTH[box])}>
              <SectionTitle
                title="Direct contribution"
                info="Revenue and orders from shoppers who clicked a recommendation, then bought."
                action={
                  <Button variant="link" size="sm" className="text-muted-foreground">
                    Accuracy settings <Settings aria-hidden />
                  </Button>
                }
              />
              <DirectContribution figures={figures} />
            </section>
            <section className="flex min-w-0 flex-col">
              <SectionTitle
                title="Part of the catalog displayed"
                info="Share of your products shown at least once in a recommendation."
              />
              <Card className="flex-1 p-6 shadow-none">
                <Stat value="100%" label="over period" change="0%" />
              </Card>
            </section>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 [@container(min-width:960px)]:grid-cols-2">
            <ChartCard
              title="Visitor exposition rate"
              info="Share of visitors who saw at least one recommendation."
              value="90%"
              change="-0.3%"
              bars={[74, 86, 86, 86, 37]}
            />
            <ChartCard
              title="Exposed visitors click rate"
              info="Share of those visitors who clicked a recommendation."
              value="36%"
              change="-0.9%"
              bars={[66, 77, 77, 77, 32]}
            />
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}

/* ------------------------------------------------------------------ Direct contribution */

function DirectContribution({ figures }: { figures: Figure[] }) {
  return (
    <Card className="flex-1 border-primary bg-primary p-6 text-primary-foreground shadow-none [container-type:inline-size] hover:border-primary hover:bg-primary hover:text-primary-foreground">
      <dl className="grid grid-cols-1 gap-6 [@container(min-width:560px)_and_(max-width:1039.98px)]:grid-cols-2 [@container(min-width:1040px)]:grid-cols-4">
        {figures.map((f) => (
          /* Each block borrows two rows of the shared grid, so numbers line up with numbers and labels with labels. */
          <div key={f.label} className="row-span-2 grid min-w-0 grid-rows-subgrid items-baseline gap-y-1">
            <dd className="flex items-baseline gap-2 whitespace-nowrap tabular-nums">
              <span className={cn("font-semibold", f.main ? "text-4xl leading-10" : "text-2xl leading-10")}>
                {f.value}
              </span>
              <Change value={f.change} onDark />
            </dd>
            <dt className="flex items-center gap-1.5 text-sm leading-5 text-primary-foreground/75">
              {f.label}
              {f.info && <InfoTip label={`About "${f.label}"`} text={f.info} />}
            </dt>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Change({ value, onDark = false }: { value: string; onDark?: boolean }) {
  const up = value.startsWith("+");
  const down = value.startsWith("-");
  const tone = up
    ? onDark ? "text-success-bg" : "text-success-fg"
    : down
      ? onDark ? "text-danger-bg" : "text-danger-fg"
      : onDark ? "text-primary-foreground/75" : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-baseline gap-1 text-sm tabular-nums", tone)}>
      {value}
      {(up || down) && <TrendingUp className={cn("size-3.5 shrink-0 self-center", down && "-scale-y-100")} aria-hidden />}
      <span className="sr-only">vs previous period</span>
    </span>
  );
}

/* ------------------------------------------------------------------ Shared bits */

/** 16px icon; the larger click area is invisible and takes no space. */
function InfoTip({ label, text }: { label: string; text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={label}
        className="relative size-4 shrink-0 rounded-full after:absolute after:-inset-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-current"
      >
        <Info className="size-4" aria-hidden />
      </TooltipTrigger>
      <TooltipContent className="max-w-64 border border-border bg-popover text-popover-foreground">{text}</TooltipContent>
    </Tooltip>
  );
}

function SectionTitle({ title, info, action }: { title: string; info: string; action?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-x-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        {title}
        <InfoTip label={`About ${title}`} text={info} />
      </h2>
      {action}
    </div>
  );
}

function Stat({ value, label, change }: { value: string; label: string; change: string }) {
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
      <div>
        <p className="text-4xl font-semibold leading-10 tabular-nums text-foreground">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </div>
      <div>
        <Change value={change} />
        <p className="mt-1 text-sm text-muted-foreground">vs previous period</p>
      </div>
    </div>
  );
}

const WEEKS = ["Nov 23", "Nov 30", "Dec 7", "Dec 14", "Dec 21"];

function ChartCard({ title, info, value, change, bars }: { title: string; info: string; value: string; change: string; bars: number[] }) {
  return (
    <section className="min-w-0">
      <SectionTitle title={title} info={info} />
      <Card className="p-6 shadow-none">
        <Stat value={value} label="average" change={change} />
        <div className="mt-6 flex h-40 items-end gap-4 border-b border-border" aria-hidden>
          {bars.map((h, i) => (
            <div key={WEEKS[i]} className="flex-1 rounded-t-sm bg-chart-1/30" style={{ height: `${h}%` }} />
          ))}
        </div>
        <div className="mt-2 flex gap-4 text-center text-xs text-muted-foreground">
          {WEEKS.map((w) => (
            <span key={w} className="flex-1">{w}</span>
          ))}
        </div>
      </Card>
    </section>
  );
}

function Choice({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground">{label}</span>
      <Tabs value={value} onValueChange={onChange}>
        <TabsList variant="segmented" aria-label={label}>
          {options.map(([v, text]) => (
            <TabsTrigger key={v} value={v}>{text}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
