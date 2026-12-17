// @summary Small charts for feed cards and number tiles. Grayscale by default; a bad or good change uses
// the vitals tokens (allowed for vitals per CLAUDE.md). The picture carries the message, the text supports it.

import type { Chart } from "@/data/aiFirst";
import { cn } from "@/lib/utils";

const toneClass = (tone?: Chart["tone"]) =>
  tone === "bad" ? "text-vitals-unhealthy" : tone === "good" ? "text-vitals-healthy" : "text-foreground";

export function Sparkline({ values, tone, className }: { values: number[]; tone?: Chart["tone"]; className?: string }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${28 - ((v - min) / span) * 24}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={cn("h-8 w-full", toneClass(tone), className)} aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function MiniChart({ chart, className }: { chart: Chart; className?: string }) {
  return (
    <figure className={cn("space-y-1.5", className)}>
      {chart.kind === "line" ? <LineChart chart={chart} /> : <BarChart chart={chart} />}
      <figcaption className="text-xs text-muted-foreground">{chart.caption}</figcaption>
    </figure>
  );
}

function LineChart({ chart }: { chart: Chart }) {
  const { values, marker } = chart;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => (i / (values.length - 1)) * 100;
  const y = (v: number) => 54 - ((v - min) / span) * 46;
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return (
    <div className="relative">
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className={cn("h-20 w-full", toneClass(chart.tone))} role="img" aria-label={chart.caption}>
        {marker && (
          <line x1={x(marker.at)} x2={x(marker.at)} y1="0" y2="60" className="text-border" stroke="currentColor" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
        )}
        <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2.25" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      {marker && (
        <span className="absolute top-0 text-[11px] text-muted-foreground" style={{ left: `calc(${x(marker.at)}% + 6px)` }}>
          {marker.label}
        </span>
      )}
    </div>
  );
}

function BarChart({ chart }: { chart: Chart }) {
  const max = Math.max(...chart.values) || 1;
  const last = chart.highlight ?? chart.values.length - 1;
  return (
    <div className="flex h-24 items-end gap-2" role="img" aria-label={chart.caption}>
      {chart.values.map((v, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span className="text-[11px] tabular-nums text-muted-foreground">{v}</span>
          <div
            className={cn("w-full rounded-t-sm", i === last && chart.tone !== "neutral" ? (chart.tone === "bad" ? "bg-vitals-unhealthy" : "bg-vitals-healthy") : "bg-muted-foreground/30")}
            style={{ height: `${Math.max(4, (v / max) * 56)}px` }}
          />
          {chart.labels?.[i] && <span className="w-full truncate text-center text-[11px] text-muted-foreground">{chart.labels[i]}</span>}
        </div>
      ))}
    </div>
  );
}
