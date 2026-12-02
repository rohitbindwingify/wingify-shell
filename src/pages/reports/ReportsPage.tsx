/*
 * Change summary: the "Results" report tab now reads "Metrics" via TAB_LABELS (display only —
 * the tab value stays "results", so URLs and tab logic are unchanged). Reuses the existing tabs.
 * @undo: render `{tab}` in the TabsTrigger again and remove TAB_LABELS.
 * Follow-up: Surveys metrics filter also lists report.secondaryMetrics.
 */
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { type CSSProperties, type ReactNode, type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  ArrowUpLeft,
  ArrowUpRight,
  ChevronDown,
  Info,
  RefreshCw,
  Trophy,
  X,
} from "@/components/icons/protoLucide";
import {
  hasReport,
  type Campaign,
  type CampaignStatus,
} from "../../data/campaigns";
import { useVisibleCampaigns } from "../../store/rows";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VitalsGlyph } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";
import { ReportDataProvider, useReportData } from "./reportDataContext";
import type { ReportConclusionSnapshot } from "./reportDataContext";
import ConclusionStateIcon from "@/components/reports/ConclusionStateIcon";
import {
  previewHero,
  StatTile,
  UpliftPill,
  VariantChip,
  WebpagePreview,
} from "@/components/reports/variationCard";
import { conclusionCopy } from "../../data/conclusionCopy";
import {
  COLLECT_MIN_CONVERSIONS,
  COLLECT_MIN_VISITORS,
} from "../../data/campaignConclusion";
import { formatNumber } from "./reportMetrics";
import ResultsTab, { ResultsFilterPanel } from "./ResultsTab";
import { SURVEYS } from "@/data/surveys";
// @undo Vitals tab removed from report chrome — restore when Vitals returns to TABS.
// import VitalsTab from "./VitalsTab";
import WingzPanel from "../../components/wingz/WingzPanel";
import DetailSidePanel from "../../components/detail-panels/DetailSidePanel";
import ReportsEmptyState from "../../components/reports/ReportsEmptyState";
import { useDetailPanelsStore } from "../../store/detailPanels";
import { useWingzStore } from "../../store/wingz";

// ---------------------------------------------------------------------------
// Overview UI — numbers always come from ReportDataProvider (one reactive source).
// PREVIEW_HERO only supplies marketing copy for variation preview cards.

type BadgeTone = "green" | "blue" | "purple" | "neutral";

type ReportVariant = {
  label: string;
  name: string;
  rank: number | null;
  tone: BadgeTone;
  isControl: boolean;
  isWinner: boolean;
  headline: string;
  sub: string;
  cta: string;
  conversions: number;
  ctaRate: string;
  visitors: string;
  confidence: string;
  upliftLabel: string;
};

/** Overview surfaces share listing-page corner radius. */
const overviewRadius = "rounded-lg";

type OverviewData = {
  lastUpdated: string;
  headline: string;
  body: string;
  stats: { value: string; label: string; accent: boolean }[];
  revenue: {
    best: { label: string; name: string };
    control: { label: string; name: string };
    projectedImpact: number;
    perVisitor: number;
    transactionRateLift: number;
    aovLift: number;
  };
  hypothesis: { expect: string; address: string };
  comparison: {
    heading: string;
    metric: string;
    variants: ReportVariant[];
  };
};

const VARIANT_TONES: BadgeTone[] = ["neutral", "green", "purple", "blue", "purple"];

function useOverviewData(): OverviewData {
  const { campaign, overview } = useReportData();
  return useMemo(() => {
    const variants: ReportVariant[] = overview.comparison.rows.map((row, index) => {
      const hero = previewHero(index);
      return {
        label: row.label,
        name: row.name,
        rank: row.rank,
        tone: VARIANT_TONES[index % VARIANT_TONES.length]!,
        isControl: row.isControl,
        isWinner: row.isWinner,
        headline: hero.headline,
        sub: hero.sub,
        cta: hero.cta,
        conversions: row.conversions,
        ctaRate: row.ctaRate,
        visitors: row.visitors,
        confidence: row.confidence,
        upliftLabel: row.upliftLabel,
      };
    });
    return {
      lastUpdated: overview.lastUpdated,
      headline: overview.headline,
      body: overview.body,
      stats: overview.stats,
      revenue: overview.revenue,
      hypothesis: {
        expect: campaign.hypothesis,
        address: campaign.addresses,
      },
      comparison: {
        heading: overview.comparison.heading,
        metric: overview.comparison.metric,
        variants,
      },
    };
  }, [campaign.hypothesis, campaign.addresses, overview]);
}

// ---------------------------------------------------------------------------

/** Sticky report tab bar height — Results metrics nav stacks below it. */
const reportsTabsStickyHeightFallback = "3.25rem";

function LinkButton({ children }: { children: ReactNode }) {
  return (
    <Button variant="link" className="h-auto p-0 text-sm font-medium">
      {children}
    </Button>
  );
}

type BannerStat = { value: string; label: string; accent: boolean };
type ProgressStat = { label: string; value: string; sub: string; pct?: number };

/** Winner-style value/label stat row (used by winner / baseline / inconclusive). */
function BannerStatRow({ stats }: { stats: BannerStat[] }) {
  return (
    <div className="flex flex-wrap items-center gap-6">
      {stats.map((stat, i) => (
        <div key={stat.label} className="flex items-center gap-6">
          {i > 0 && (
            <Separator orientation="vertical" className="h-10 bg-border" />
          )}
          <div>
            <p
              className={cn(
                "text-2xl font-semibold tabular-nums",
                stat.accent ? "text-success-fg" : "text-foreground"
              )}
            >
              {stat.value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{stat.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Completion percent of a current value against its target (clamped 0–100). */
function progressPct(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.max(0, (current / target) * 100));
}

/** "current / target" trio used by progress + collecting. */
function BannerProgressRow({ items }: { items: ProgressStat[] }) {
  return (
    <div className="grid max-w-3xl grid-cols-3 gap-3">
      {items.map((it) => (
        <div
          key={it.label}
          className="flex min-w-0 flex-col rounded-lg bg-muted/40 px-4 py-3.5"
        >
          <div className="text-xs text-muted-foreground">{it.label}</div>
          <div className="mt-1.5 tabular-nums">
            <span className="text-lg font-semibold text-foreground">
              {it.value}
            </span>{" "}
            <span className="text-sm text-muted-foreground">{it.sub}</span>
          </div>
          {it.pct !== undefined && (
            <div
              className="mt-3 h-1.5 overflow-hidden rounded-full bg-border/70"
              role="progressbar"
              aria-valuenow={Math.round(it.pct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${it.label} progress`}
            >
              <div
                className="h-full rounded-full bg-chart-positive transition-[width] duration-500"
                style={{ width: `${Math.min(100, Math.max(3, it.pct))}%` }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** Plain grayscale info banner for the two report-only override states. */
function InfoBanner({ body, fullWidth }: { body: string; fullWidth: boolean }) {
  return (
    <Card
      className={cn(
        overviewRadius,
        "border-border bg-background shadow-none",
        fullWidth ? "lg:col-span-3" : "lg:col-span-2"
      )}
    >
      <div className="flex items-start gap-3 px-8 py-8">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{body}</p>
      </div>
    </Card>
  );
}

function DecisionBanner({
  overview,
  conclusion,
  onViewFullStats,
  fullWidth,
}: {
  overview: OverviewData;
  conclusion: ReportConclusionSnapshot;
  onViewFullStats: () => void;
  /** True when the winner-only Revenue card is hidden (banner spans full row). */
  fullWidth: boolean;
}) {
  // Precedence: allDisabled > filtersActive > kind.
  if (conclusion.allDisabled) {
    return (
      <InfoBanner body={conclusionCopy("allDisabled").body} fullWidth={fullWidth} />
    );
  }
  if (conclusion.filtersActive) {
    return (
      <InfoBanner
        body={conclusionCopy("filtersApplied").body}
        fullWidth={fullWidth}
      />
    );
  }

  const { kind, progress } = conclusion;
  const [, confidenceStat] = overview.stats;
  const lastUpdatedStat: BannerStat = {
    value: overview.lastUpdated,
    label: "Last updated",
    accent: false,
  };

  let statsBlock: ReactNode = null;
  if (kind === "winner") {
    statsBlock = <BannerStatRow stats={overview.stats} />;
  } else if (kind === "baseline" || kind === "inconclusive") {
    statsBlock = (
      <BannerStatRow stats={[confidenceStat!, lastUpdatedStat]} />
    );
  } else if (kind === "progress") {
    statsBlock = (
      <BannerProgressRow
        items={[
          {
            label: "Duration",
            value: String(progress.elapsedDays),
            sub: `/ ${progress.requiredDays} days`,
            pct: progressPct(progress.elapsedDays, progress.requiredDays),
          },
          {
            label: "Unique visitors",
            value: formatNumber(progress.visitors),
            sub: `/ ${formatNumber(progress.requiredVisitors)} required`,
            pct: progressPct(progress.visitors, progress.requiredVisitors),
          },
          {
            label: "Conversions",
            value: formatNumber(progress.uniqueConversions),
            sub: `/ ${formatNumber(progress.requiredConversions)} required`,
            pct: progressPct(progress.uniqueConversions, progress.requiredConversions),
          },
        ]}
      />
    );
  } else {
    // collecting — data-threshold floors only, no runtime.
    statsBlock = (
      <BannerProgressRow
        items={[
          {
            label: "Duration",
            value: String(progress.elapsedDays),
            sub: progress.elapsedDays === 1 ? "day" : "days",
          },
          {
            label: "Unique visitors",
            value: formatNumber(progress.visitors),
            sub: `/ ${formatNumber(COLLECT_MIN_VISITORS)}`,
            pct: progressPct(progress.visitors, COLLECT_MIN_VISITORS),
          },
          {
            label: "Conversions",
            value: formatNumber(progress.uniqueConversions),
            sub: `/ ${formatNumber(COLLECT_MIN_CONVERSIONS)}`,
            pct: progressPct(progress.uniqueConversions, COLLECT_MIN_CONVERSIONS),
          },
        ]}
      />
    );
  }

  return (
    <Card
      className={cn(
        overviewRadius,
        "border-border bg-background shadow-none",
        fullWidth ? "lg:col-span-3" : "lg:col-span-2"
      )}
    >
      <div className="flex h-full flex-col gap-6 px-8 py-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <ConclusionStateIcon kind={kind} size={20} />
            <h3 className="text-2xl font-semibold tracking-tight text-foreground">
              {overview.headline}
            </h3>
          </div>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            {overview.body}
          </p>
        </div>

        <div className="mt-auto space-y-6">
          {statsBlock}

          <div className="flex items-center gap-6">
            {kind === "winner" && (
              <Button className="rounded-md px-5">Rollout variation</Button>
            )}
            {kind === "inconclusive" && (
              <Button
                type="button"
                variant="outline"
                className="rounded-md"
                // TODO: wire up clone & modify flow
                onClick={() => {}}
              >
                Clone &amp; modify
              </Button>
            )}
            <Button
              type="button"
              variant="link"
              onClick={onViewFullStats}
              className="h-auto p-0 text-sm font-medium text-muted-foreground"
            >
              View full stats
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function GraphChip({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-5 min-w-[21px] items-center justify-center rounded-md border border-border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
      {children}
    </span>
  );
}

function RevenueRow({
  label,
  value,
  pct,
  barClass,
}: {
  label: string;
  value: ReactNode;
  pct: number;
  barClass: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1">
        <p className="text-sm font-medium text-foreground/80">{label}</p>
        <Info className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
      </div>
      <div className="flex items-baseline">{value}</div>
      <div className="flex h-1 w-full overflow-hidden rounded-full">
        <div className={cn("h-full", barClass)} style={{ width: `${pct}%` }} />
        <div className="h-full flex-1 bg-muted" />
      </div>
    </div>
  );
}

function RevenueImpactCard({ overview }: { overview: OverviewData }) {
  return (
    <Card className={cn(overviewRadius, "flex flex-col gap-6 border-border bg-background p-6 shadow-none")}>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm font-semibold text-foreground">Revenue Impact</p>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5 text-foreground">
            <GraphChip>{overview.revenue.best.label}</GraphChip>
            {overview.revenue.best.name}
          </span>
          <span>vs</span>
          <span className="flex items-center gap-1.5 text-foreground">
            <GraphChip>{overview.revenue.control.label}</GraphChip>
            {overview.revenue.control.name}
          </span>
        </div>
      </div>

      <RevenueRow
        label="Projected impact"
        pct={Math.min(100, Math.max(12, overview.revenue.projectedImpact / 40))}
        barClass="bg-chart-1"
        value={
          <>
            <span className="text-2xl font-semibold leading-8 tabular-nums text-success-fg">
              +${overview.revenue.projectedImpact.toLocaleString("en-US")}
            </span>
            <span className="ml-0.5 text-sm text-muted-foreground">/ month</span>
            <span className="ml-1.5 text-sm font-medium text-foreground">
              (${overview.revenue.perVisitor.toFixed(2)}
            </span>
            <span className="ml-0.5 text-sm text-muted-foreground">/ visitor</span>
            <span className="ml-0.5 text-sm font-medium text-foreground">)</span>
            <ArrowUpRight className="ml-1 h-3.5 w-3.5 self-center text-success-fg" aria-hidden />
          </>
        }
      />
      <RevenueRow
        label="Transaction rate"
        pct={Math.min(
          100,
          Math.max(12, Math.abs(overview.revenue.transactionRateLift) * 20)
        )}
        barClass="bg-chart-2"
        value={
          <>
            <span className="text-2xl font-semibold leading-8 tabular-nums text-success-fg">
              {overview.revenue.transactionRateLift >= 0 ? "+" : ""}
              {overview.revenue.transactionRateLift.toFixed(2)}%
            </span>
            <ArrowUpRight className="ml-1 h-3.5 w-3.5 self-center text-success-fg" aria-hidden />
          </>
        }
      />
      <RevenueRow
        label="Average order value"
        pct={Math.min(100, Math.max(12, overview.revenue.aovLift * 20))}
        barClass="bg-chart-3"
        value={
          <>
            <span className="text-2xl font-semibold leading-8 tabular-nums text-success-fg">
              +${overview.revenue.aovLift.toFixed(2)}
            </span>
            <span className="ml-1 text-sm text-muted-foreground">/ order</span>
            <ArrowUpLeft className="ml-1 h-3.5 w-3.5 self-center text-success-fg" aria-hidden />
          </>
        }
      />
    </Card>
  );
}

function HypothesisSection({ overview }: { overview: OverviewData }) {
  return (
    <section className="space-y-4">
      <h2 className="text-sm font-medium text-muted-foreground">
        What is being tested
      </h2>
      <Card className={cn(overviewRadius, "border-border bg-background shadow-none")}>
        <div className="space-y-4 p-6">
          <p className="text-sm font-semibold text-foreground">Hypothesis</p>
          <div className="max-w-6xl space-y-3 text-sm leading-6 text-muted-foreground">
            <p>I expect that {overview.hypothesis.expect}</p>
            <p>Will address: {overview.hypothesis.address}</p>
          </div>
          <LinkButton>View details</LinkButton>
        </div>
      </Card>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Variation comparison cards

function VariationCard({
  variant,
  metricLabel,
}: {
  variant: ReportVariant;
  metricLabel: string;
}) {
  const { isControl, isWinner } = variant;

  return (
    <article
      className={cn(
        "shrink-0 border border-border bg-background p-4",
        overviewRadius,
        isControl ? "w-[420px]" : "w-[450px]"
      )}
    >
      <div className="flex h-[34px] items-center gap-2">
        <VariantChip>{variant.label}</VariantChip>
        <span className="text-sm font-semibold text-foreground">{variant.name}</span>
        {variant.rank !== null && <VariantChip>#{variant.rank}</VariantChip>}
        {isWinner && (
          <span className="ml-auto flex h-[25px] items-center gap-1 rounded-md border border-border bg-muted px-2.5">
            <Trophy className="h-3 w-3 text-decision-winner-fg" aria-hidden />
            <span className="text-xs font-medium text-decision-winner-fg">Winner</span>
          </span>
        )}
        {isControl && <span className="ml-auto text-xs text-muted-foreground">Original</span>}
      </div>

      <div className="mt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[30px] font-semibold leading-none tabular-nums tracking-tight text-foreground">
              {variant.conversions}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Unique conversions
            </p>
          </div>
          <UpliftPill label={variant.upliftLabel} />
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2">
          <StatTile label={metricLabel} value={variant.ctaRate} />
          <StatTile label="Visitors" value={variant.visitors} />
          <StatTile label="Confidence" value={variant.confidence} />
        </dl>
      </div>

      <WebpagePreview
        headline={variant.headline}
        sub={variant.sub}
        cta={variant.cta}
        conversionsLabel={`${variant.conversions} unique conversions · ${variant.ctaRate}`}
        isControl={isControl}
      />
    </article>
  );
}

function VariationComparison({ overview }: { overview: OverviewData }) {
  const [control, ...rest] = overview.comparison.variants;

  return (
    <section className="space-y-4">
      <h3 className="max-w-2xl text-sm font-semibold text-foreground">
        {overview.comparison.heading}
      </h3>

      <div className="flex items-start gap-5">
        <div className="sticky top-6 z-10 flex shrink-0 items-start">
          <VariationCard variant={control} metricLabel={overview.comparison.metric} />
          <span className="z-10 -mx-8 mt-[18px] flex h-[25px] shrink-0 translate-x-[26px] items-center rounded-md border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground shadow-sm">
            vs
          </span>
        </div>
        <div className="flex min-w-0 flex-1 items-start gap-5 overflow-x-auto overscroll-x-contain pb-2 pl-8">
          {rest.map((variant) => (
            <VariationCard
              key={variant.label}
              variant={variant}
              metricLabel={overview.comparison.metric}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function VitalsBreachSection({ onViewDetails }: { onViewDetails: () => void }) {
  const { campaign } = useReportData();
  if (campaign.vitals !== "unhealthy") return null;

  return (
    <Card
      className={cn(
        overviewRadius,
        "border-border bg-background shadow-none"
      )}
    >
      <div className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-vitals-unhealthy">
            <VitalsGlyph size={18} className="text-current" title="Vitals unhealthy" />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-vitals-unhealthy text-background">
              <X className="h-2.5 w-2.5" strokeWidth={3} aria-hidden />
            </span>
          </span>
          <div className="min-w-0 space-y-1.5">
            <p className="text-sm font-semibold text-foreground">
              Experiment vitals breach
            </p>
            <p className="text-sm font-medium leading-snug text-vitals-unhealthy">
              Fault in experiment configuration as Metric was changed in a running
              campaign.
            </p>
            <p className="text-sm leading-5 text-muted-foreground">
              We recommend you flush data in this campaign for reliable results.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          onClick={onViewDetails}
        >
          View details
        </Button>
      </div>
    </Card>
  );
}

/** @undo Kept for when Overview returns to report tabs. */
export function ReportsOverview({
  onViewFullStats,
  onViewVitalsDetails,
}: {
  onViewFullStats: () => void;
  onViewVitalsDetails: () => void;
}) {
  const overview = useOverviewData();
  const { conclusion } = useReportData();
  // Revenue + Rollout are winner-only, and never under an override.
  const showWinnerLayout =
    conclusion.kind === "winner" &&
    !conclusion.filtersActive &&
    !conclusion.allDisabled;
  return (
    <div className="mx-auto max-w-[1384px] space-y-10 px-12 pb-12 pt-8">
      <VitalsBreachSection onViewDetails={onViewVitalsDetails} />
      <div className="grid gap-4 lg:grid-cols-3">
        <DecisionBanner
          overview={overview}
          conclusion={conclusion}
          onViewFullStats={onViewFullStats}
          fullWidth={!showWinnerLayout}
        />
        {showWinnerLayout && <RevenueImpactCard overview={overview} />}
      </div>
      <HypothesisSection overview={overview} />
      <VariationComparison overview={overview} />
    </div>
  );
}

function ReportsChrome({
  activeTab,
  setActiveTab,
  tabsBarRef,
  tabsBarHeight,
  leadingControls,
  reportHeader,
  emptyMessage,
  featureFlagReport = false,
  resultsTable,
}: {
  resultsTable?: ReactNode;
  featureFlagReport?: boolean;
  leadingControls?: ReactNode;
  reportHeader?: ReactNode;
  emptyMessage?: string;
  activeTab: string;
  setActiveTab: (value: string) => void;
  tabsBarRef: RefObject<HTMLDivElement | null>;
  tabsBarHeight: string;
}) {
  const { campaign, overview } = useReportData();
  const wingzOpen = useWingzStore((s) => s.open);
  const wingzFullPreview = useWingzStore((s) => s.fullPreview);
  const detailPanelOpen = useDetailPanelsStore((s) => s.openId) !== null;

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col",
        "bg-canvas"
      )}
      style={{ "--reports-tabs-height": tabsBarHeight } as CSSProperties}
    >
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="flex h-full min-h-0 flex-col"
      >
        <div
          ref={tabsBarRef}
          className={cn("z-40 shrink-0 gap-4 border-b border-border bg-background px-4", featureFlagReport ? "grid min-h-12 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center bg-canvas" : "flex h-[52px] items-end justify-between")}
        >
          <div className={cn("flex min-w-0 gap-4 overflow-x-auto", featureFlagReport ? "h-full items-center overflow-y-hidden" : "items-end")}>
          {leadingControls}
          <TabsList className={cn("gap-5 rounded-none bg-transparent p-0", featureFlagReport ? "h-full" : "h-auto")}>
            {TABS.filter((tab) => !featureFlagReport || (tab !== "Overview" && tab !== "Vitals")).map((tab) => (
              <TabsTrigger
                key={tab}
                value={tabValue(tab)}
                className={featureFlagReport ? "mb-0 px-2 py-1.5 font-normal data-[state=active]:font-medium" : cn("relative rounded-none border-0 bg-transparent px-1 text-sm font-medium text-muted-foreground shadow-none data-[state=active]:bg-transparent data-[state=active]:font-medium data-[state=active]:text-foreground data-[state=active]:shadow-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:bg-foreground after:transition-transform data-[state=active]:after:scale-x-100", featureFlagReport ? "h-full py-0" : "pb-3 pt-2")}
              >
                {/* @undo {tab} */}
                {TAB_LABELS[tab] ?? tab}
              </TabsTrigger>
            ))}
          </TabsList>
          </div>

          {featureFlagReport ? <div className="flex min-w-0 items-center justify-end gap-4">{reportHeader}<TooltipProvider><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Refresh report" onClick={() => window.location.reload()}><img src="/feature-flags/report-layout/refresh.svg" alt="" /></Button></TooltipTrigger><TooltipContent>Last updated {overview.lastUpdated}</TooltipContent></Tooltip></TooltipProvider></div> : <div className={cn("flex shrink-0 items-center gap-2", !featureFlagReport && "pb-2.5")}>
            <span className="whitespace-nowrap text-sm text-muted-foreground">
              Last updated {overview.lastUpdated}
            </span>
            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Refresh report">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>}
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 items-stretch overflow-hidden">
          {emptyMessage ? <div className="flex flex-1 items-center justify-center p-12 text-sm text-muted-foreground">{emptyMessage}</div> : activeTab === "metrics" || activeTab === "results" ? (
            <ResultsTab
              key={campaign.id}
              campaign={campaign}
              resultsTable={resultsTable}
              featureFlagReport={featureFlagReport}
              onNavigateToVitals={() => setActiveTab("metrics")}
            />
          ) : (
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
              <TabsContent value="heatmaps" className="mt-0 focus-visible:outline-none">
                <ReportSectionComingSoon title="Heatmaps" />
              </TabsContent>
              <TabsContent value="session-recordings" className="mt-0 focus-visible:outline-none">
                <ReportSectionComingSoon title="Session Recordings" />
              </TabsContent>
              <TabsContent value="audit" className="mt-0 focus-visible:outline-none">
                <ReportSectionComingSoon title="Audit" />
              </TabsContent>
            </div>
          )}
          {wingzOpen && wingzFullPreview ? <WingzPanel /> : null}
          {wingzOpen && !wingzFullPreview ? (
            <div className="relative z-30 flex h-full min-h-0 shrink-0 flex-col py-4 pl-2 pr-4">
              <WingzPanel fillHeight className="min-h-0" />
            </div>
          ) : null}
          {detailPanelOpen ? (
            <div className="relative z-30 flex h-full min-h-0 shrink-0 flex-col py-4 pl-2 pr-4">
              <DetailSidePanel fillHeight className="min-h-0" />
            </div>
          ) : null}
        </div>
      </Tabs>
    </div>
  );
}

/** Report chrome tabs — matches live product: Metrics / Heatmaps / Session Recordings / Audit. */
const TABS = ["Metrics", "Heatmaps", "Session Recordings", "Audit"];
const tabValue = (tab: string) => tab.toLowerCase().replace(/\s+/g, "-");
const TAB_LABELS: Record<string, string> = {};
const REPORT_TAB_VALUES = new Set([
  ...TABS.map(tabValue),
  "results", // legacy URL compat → Metrics
]);

function defaultReportTab(_status: CampaignStatus): string {
  return "metrics";
}

function ReportSectionComingSoon({ title }: { title: string }) {
  return (
    <div className="flex min-h-[min(28rem,calc(100dvh-12rem))] flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        This report section is not wired in the prototype yet.
      </p>
    </div>
  );
}

function BehaviourIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 180"
      className={className}
      aria-hidden
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Browser frame */}
      <rect
        x="36"
        y="20"
        width="208"
        height="128"
        rx="12"
        stroke="var(--border)"
        strokeWidth="1.5"
        fill="var(--background)"
      />
      <rect x="36" y="20" width="208" height="26" rx="12" fill="var(--muted)" />
      <rect x="36" y="34" width="208" height="12" fill="var(--muted)" />
      <circle cx="54" cy="33" r="3.5" fill="rgb(from var(--muted-foreground) r g b / 0.35)" />
      <circle cx="66" cy="33" r="3.5" fill="rgb(from var(--muted-foreground) r g b / 0.25)" />
      <circle cx="78" cy="33" r="3.5" fill="rgb(from var(--muted-foreground) r g b / 0.18)" />
      <rect
        x="96"
        y="27"
        width="100"
        height="12"
        rx="6"
        fill="var(--background)"
        stroke="var(--border)"
        strokeWidth="1"
      />

      {/* Page blocks */}
      <rect
        x="52"
        y="58"
        width="72"
        height="10"
        rx="3"
        fill="var(--muted)"
      />
      <rect
        x="52"
        y="74"
        width="176"
        height="48"
        rx="6"
        fill="rgb(from var(--muted) r g b / 0.55)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <rect
        x="52"
        y="130"
        width="48"
        height="8"
        rx="3"
        fill="var(--muted)"
      />
      <rect
        x="108"
        y="130"
        width="64"
        height="8"
        rx="3"
        fill="rgb(from var(--muted) r g b / 0.7)"
      />

      {/* Heatmap blobs */}
      <circle cx="88" cy="92" r="18" fill="rgb(from var(--foreground) r g b / 0.06)" />
      <circle cx="88" cy="92" r="11" fill="rgb(from var(--foreground) r g b / 0.1)" />
      <circle cx="88" cy="92" r="5" fill="rgb(from var(--foreground) r g b / 0.18)" />
      <circle cx="148" cy="98" r="14" fill="rgb(from var(--foreground) r g b / 0.05)" />
      <circle cx="148" cy="98" r="7" fill="rgb(from var(--foreground) r g b / 0.1)" />
      <circle cx="196" cy="86" r="10" fill="rgb(from var(--foreground) r g b / 0.05)" />
      <circle cx="196" cy="86" r="4" fill="rgb(from var(--foreground) r g b / 0.12)" />

      {/* Click path */}
      <path
        d="M74 108 C98 100, 120 94, 148 98 C170 101, 184 92, 196 86"
        stroke="var(--muted-foreground)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeDasharray="3 4"
        strokeOpacity="0.55"
      />
      <circle cx="74" cy="108" r="3.5" fill="var(--foreground)" fillOpacity="0.45" />
      <circle cx="148" cy="98" r="3.5" fill="var(--foreground)" fillOpacity="0.4" />
      <circle cx="196" cy="86" r="3.5" fill="var(--foreground)" fillOpacity="0.35" />

      {/* Cursor */}
      <path
        d="M202 90 L208 108 L211 102 L217 110 L220 108 L214 99 L221 97 Z"
        fill="var(--foreground)"
        fillOpacity="0.55"
      />

      {/* Caption bars */}
      <rect
        x="98"
        y="158"
        width="84"
        height="8"
        rx="4"
        fill="var(--muted)"
      />
      <rect
        x="114"
        y="170"
        width="52"
        height="5"
        rx="2.5"
        fill="var(--muted)"
        fillOpacity="0.7"
      />
    </svg>
  );
}

/** @undo Kept for when Behaviour returns to report tabs. */
export function BehaviourComingSoon() {
  return (
    <div className="flex min-h-[min(28rem,calc(100dvh-12rem))] flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <BehaviourIllustration className="h-auto w-full max-w-[280px] text-foreground" />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">Behaviour coming soon</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Session replays, heatmaps, and click paths for this campaign will show
          up here.
        </p>
      </div>
    </div>
  );
}

function SurveysIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 180"
      className={className}
      aria-hidden
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="36"
        y="18"
        width="208"
        height="144"
        rx="12"
        stroke="var(--border)"
        strokeWidth="1.5"
        fill="var(--background)"
      />
      <rect
        x="56"
        y="36"
        width="112"
        height="10"
        rx="3"
        fill="var(--foreground)"
        fillOpacity="0.55"
      />
      <rect
        x="56"
        y="54"
        width="160"
        height="6"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.28)"
      />
      <rect
        x="56"
        y="74"
        width="168"
        height="22"
        rx="6"
        fill="rgb(from var(--muted) r g b / 0.55)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <circle cx="72" cy="85" r="5" stroke="var(--foreground)" strokeOpacity="0.45" strokeWidth="1.25" />
      <rect
        x="86"
        y="81"
        width="72"
        height="7"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.28)"
      />
      <rect
        x="56"
        y="104"
        width="168"
        height="22"
        rx="6"
        fill="rgb(from var(--muted) r g b / 0.4)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <circle cx="72" cy="115" r="5" fill="var(--foreground)" fillOpacity="0.45" />
      <rect
        x="86"
        y="111"
        width="88"
        height="7"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.28)"
      />
    </svg>
  );
}

type SurveyReportScenario = 1 | 2 | 3;

/** Dummy split so each campaign report shows one of the three survey states. */
function surveyReportScenario(campaignId: string): SurveyReportScenario {
  const remainder = Number(campaignId) % 3;
  if (remainder === 1) return 1;
  if (remainder === 2) return 2;
  return 3;
}

/** @undo Kept for when Surveys returns to report tabs. */
export function SurveysTabBody({ campaign }: { campaign: Campaign }) {
  const scenario = surveyReportScenario(campaign.id);
  const canAdd = scenario !== 3;
  const defaultIds =
    scenario === 1 ? SURVEYS.slice(0, 2).map((survey) => survey.id) : [];
  const [linkedIds, setLinkedIds] = useState<string[]>(defaultIds);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    defaultIds[0] ?? null
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  const linked = linkedIds
    .map((id) => SURVEYS.find((survey) => survey.id === id))
    .filter((survey): survey is (typeof SURVEYS)[number] => Boolean(survey));
  const pickerSurveys = SURVEYS.filter((survey) => !defaultIds.includes(survey.id));
  const selected = linked.find((survey) => survey.id === selectedId) ?? null;

  const addSurvey = (id: string) => {
    setLinkedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setAddedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setSelectedId((current) => current ?? id);
  };

  const removeAdded = (id: string) => {
    if (!addedIds.includes(id)) return;
    const remaining = linkedIds.filter((item) => item !== id);
    setAddedIds((prev) => prev.filter((item) => item !== id));
    setLinkedIds(remaining);
    setSelectedId((current) => (current === id ? remaining[0] ?? null : current));
  };

  const togglePickerSurvey = (id: string, checked: boolean) => {
    if (checked) addSurvey(id);
    else removeAdded(id);
  };

  return (
    <div className="mx-auto w-full min-w-[44rem] max-w-[1120px] px-8 pb-8 pt-8 sm:px-12">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={selected?.id}
          onValueChange={setSelectedId}
          disabled={linked.length === 0}
        >
          <SelectTrigger className="h-9 w-[min(100%,22rem)] bg-background shadow-none">
            <SelectValue placeholder="Select a survey" />
          </SelectTrigger>
          <SelectContent>
            {linked.map((survey) => {
              const removable = addedIds.includes(survey.id);
              return (
                <SelectItem
                  key={survey.id}
                  value={survey.id}
                  className={cn(
                    "data-[state=checked]:bg-accent [&>span.absolute]:hidden",
                    removable && "pr-9"
                  )}
                >
                  <span className="block truncate">{survey.name}</span>
                  {removable ? (
                    <span
                      className="absolute right-2 top-1/2 z-10 -translate-y-1/2"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <Checkbox
                        checked
                        aria-label={`Remove ${survey.name}`}
                        onCheckedChange={() => removeAdded(survey.id)}
                      />
                    </span>
                  ) : null}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        {canAdd ? (
          <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="link" className="h-9 px-1">
                Add Existing Survey Report
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-1.5">
              <div className="max-h-72 space-y-0.5 overflow-y-auto">
                {pickerSurveys.map((survey) => (
                  <label
                    key={survey.id}
                    className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
                    onPointerDown={(event) => event.preventDefault()}
                  >
                    <Checkbox
                      checked={addedIds.includes(survey.id)}
                      onCheckedChange={(checked) =>
                        togglePickerSurvey(survey.id, checked === true)
                      }
                    />
                    <span className="min-w-0 flex-1 truncate text-foreground">
                      {survey.name}
                    </span>
                  </label>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}
      </div>

      {selected ? (
        <>
          <div className="mt-8 space-y-3">
            <ResultsFilterPanel campaignId={campaign.id} />
            <SurveysViewBar campaign={campaign} />
          </div>
          <SurveysComingSoon />
        </>
      ) : (
        <SurveysEmptyState canAdd={canAdd} />
      )}
    </div>
  );
}

function SurveysEmptyState({ canAdd }: { canAdd: boolean }) {
  return (
    <div className="flex min-h-[min(28rem,calc(100dvh-12rem))] flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <SurveysIllustration className="h-auto w-full max-w-[280px] text-foreground" />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">No survey report</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          {canAdd
            ? "Add an existing survey to view its report for this campaign."
            : "This campaign has no surveys, and none can be added."}
        </p>
      </div>
    </div>
  );
}

const SURVEY_VIEWS = ["Overview", "Respondents", "Questions"] as const;
type SurveyView = (typeof SURVEY_VIEWS)[number];

function SurveysFilterMenu({
  label,
  options,
}: {
  label: string;
  options: string[];
}) {
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (option: string) => {
    setSelected((prev) =>
      prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option]
    );
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-8 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm text-foreground transition-colors hover:bg-muted/60 data-[state=open]:bg-muted/60"
        >
          <span>{label}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-2">
        <div className="max-h-60 space-y-0.5 overflow-y-auto">
          {options.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
            >
              <Checkbox
                checked={selected.includes(option)}
                onCheckedChange={() => toggle(option)}
              />
              <span className="min-w-0 flex-1 truncate">{option}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SurveysViewBar({ campaign }: { campaign: Campaign }) {
  const [view, setView] = useState<SurveyView>("Overview");
  const variations = campaign.report.variants.map((variant) => variant.name);
  const metrics = [
    campaign.primaryMetric,
    ...campaign.report.otherMetrics.map((metric) => metric.name),
    ...campaign.report.secondaryMetrics.map((metric) => metric.name),
  ];

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-sm text-muted-foreground">Filter by</span>
        <SurveysFilterMenu label="Variations" options={variations} />
        <SurveysFilterMenu label="Metrics" options={metrics} />
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="text-sm text-muted-foreground">View by</span>
        <div className="inline-flex overflow-hidden rounded-md border border-border bg-background">
          {SURVEY_VIEWS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={view === item}
              onClick={() => setView(item)}
              className={cn(
                "h-8 border-l border-border px-3 text-sm first:border-l-0",
                view === item
                  ? "bg-secondary font-medium text-foreground"
                  : "bg-background text-foreground hover:bg-muted/60"
              )}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SurveysComingSoon() {
  return (
    <div className="flex min-h-[min(28rem,calc(100dvh-12rem))] flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <SurveysIllustration className="h-auto w-full max-w-[280px] text-foreground" />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">Surveys coming soon</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          In-campaign surveys and responses will show up here.
        </p>
      </div>
    </div>
  );
}

function LiveHitsIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 180"
      className={className}
      aria-hidden
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Feed panel */}
      <rect
        x="36"
        y="18"
        width="208"
        height="136"
        rx="12"
        stroke="var(--border)"
        strokeWidth="1.5"
        fill="var(--background)"
      />

      {/* Live badge */}
      <rect
        x="52"
        y="32"
        width="52"
        height="18"
        rx="9"
        fill="var(--muted)"
      />
      <circle cx="64" cy="41" r="3.5" fill="var(--foreground)" fillOpacity="0.55" />
      <rect
        x="72"
        y="37"
        width="22"
        height="8"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.35)"
      />

      {/* Pulse rings */}
      <circle
        cx="214"
        cy="41"
        r="10"
        stroke="var(--muted-foreground)"
        strokeOpacity="0.2"
        strokeWidth="1.25"
      />
      <circle
        cx="214"
        cy="41"
        r="6"
        stroke="var(--muted-foreground)"
        strokeOpacity="0.35"
        strokeWidth="1.25"
      />
      <circle cx="214" cy="41" r="2.5" fill="var(--foreground)" fillOpacity="0.45" />

      {/* Hit rows */}
      <rect
        x="52"
        y="62"
        width="176"
        height="22"
        rx="6"
        fill="rgb(from var(--muted) r g b / 0.55)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <circle cx="66" cy="73" r="5" fill="var(--foreground)" fillOpacity="0.2" />
      <rect
        x="78"
        y="68"
        width="72"
        height="6"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.28)"
      />
      <rect
        x="78"
        y="78"
        width="44"
        height="4"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.16)"
      />
      <rect
        x="188"
        y="69"
        width="28"
        height="8"
        rx="4"
        fill="rgb(from var(--foreground) r g b / 0.12)"
      />

      <rect
        x="52"
        y="92"
        width="176"
        height="22"
        rx="6"
        fill="rgb(from var(--muted) r g b / 0.4)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <circle cx="66" cy="103" r="5" fill="var(--foreground)" fillOpacity="0.14" />
      <rect
        x="78"
        y="98"
        width="64"
        height="6"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.22)"
      />
      <rect
        x="78"
        y="108"
        width="36"
        height="4"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.12)"
      />
      <rect
        x="196"
        y="99"
        width="20"
        height="8"
        rx="4"
        fill="rgb(from var(--foreground) r g b / 0.08)"
      />

      <rect
        x="52"
        y="122"
        width="176"
        height="22"
        rx="6"
        fill="rgb(from var(--muted) r g b / 0.28)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <circle cx="66" cy="133" r="5" fill="var(--foreground)" fillOpacity="0.1" />
      <rect
        x="78"
        y="128"
        width="56"
        height="6"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.16)"
      />
      <rect
        x="78"
        y="138"
        width="28"
        height="4"
        rx="2"
        fill="rgb(from var(--muted-foreground) r g b / 0.1)"
      />
      <rect
        x="200"
        y="129"
        width="16"
        height="8"
        rx="4"
        fill="rgb(from var(--foreground) r g b / 0.06)"
      />

      {/* Caption bars */}
      <rect
        x="98"
        y="162"
        width="84"
        height="8"
        rx="4"
        fill="var(--muted)"
      />
      <rect
        x="114"
        y="174"
        width="52"
        height="5"
        rx="2.5"
        fill="var(--muted)"
        fillOpacity="0.7"
      />
    </svg>
  );
}

/** @undo Kept for when Live hits returns to report tabs. */
export function LiveHitsComingSoon() {
  return (
    <div className="flex min-h-[min(28rem,calc(100dvh-12rem))] flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <LiveHitsIllustration className="h-auto w-full max-w-[280px] text-foreground" />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">Live hits coming soon</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Real-time conversions and visitor activity for this campaign will stream
          in here.
        </p>
      </div>
    </div>
  );
}

export default function ReportsPage({ campaignOverride, leadingControls, reportHeader, emptyMessage, featureFlagReport = false, resultsTable }: { campaignOverride?: Campaign; leadingControls?: ReactNode; reportHeader?: ReactNode; emptyMessage?: string; featureFlagReport?: boolean; resultsTable?: ReactNode } = {}) {
  const { entityId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const campaigns = useVisibleCampaigns();
  const campaign = campaignOverride ?? campaigns.find((c) => c.id === entityId);
  const tabsBarRef = useRef<HTMLDivElement>(null);
  const [tabsBarHeight, setTabsBarHeight] = useState(reportsTabsStickyHeightFallback);

  const defaultTab = featureFlagReport ? "metrics" : campaign ? defaultReportTab(campaign.status) : "metrics";
  const tabParamRaw = searchParams.get("tab");
  const tabParam = tabParamRaw === "results" ? "metrics" : tabParamRaw;
  const activeTab =
    tabParam && REPORT_TAB_VALUES.has(tabParam) ? tabParam : defaultTab;

  const setActiveTab = (value: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === defaultTab) next.delete("tab");
        else next.set("tab", value);
        return next;
      },
      { replace: true }
    );
  };

  useLayoutEffect(() => {
    const el = tabsBarRef.current;
    if (!el) return;
    const sync = () => setTabsBarHeight(`${el.getBoundingClientRect().height}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [campaign?.id, activeTab]);

  if (!campaign) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas">
        <p className="text-sm text-muted-foreground">Campaign not found.</p>
      </div>
    );
  }

  if (!campaignOverride && !hasReport(campaign.status)) {
    return <ReportsEmptyState campaign={campaign} />;
  }

  return (
    <ReportDataProvider campaign={campaign}>
      <ReportsChrome
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        tabsBarRef={tabsBarRef}
        tabsBarHeight={tabsBarHeight}
        leadingControls={leadingControls}
        reportHeader={reportHeader}
        emptyMessage={emptyMessage}
        featureFlagReport={featureFlagReport}
        resultsTable={resultsTable}
      />
    </ReportDataProvider>
  );
}
