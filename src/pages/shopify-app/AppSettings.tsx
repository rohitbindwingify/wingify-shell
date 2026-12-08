// @summary App settings inside the Wingify Commerce Shopify app: the connection
// (change site, disconnect), the logged-in account (switch), catalog sync, shopper
// tracking and the storefront block. Every change that breaks the link asks first.
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  Sparkles,
} from "@/components/icons/protoLucide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  BLOCK_PLACEMENTS,
  CATALOG,
  SHOPIFY_STORE,
  SYNC_STAGES,
  type BlockId,
  type CommerceSite,
} from "@/data/shopifyConnect";

export type TagState = "off" | "opened" | "on";

/** "2 h 40 min", "35 min". */
export function formatDuration(minutes: number) {
  const m = Math.max(1, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
}

function clock(ms: number) {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Share of the first sync left, in real-world minutes, planned for the worst case. */
export function syncMinutesLeft(synced: number, total: number) {
  return CATALOG.worstCaseMinutes * (1 - synced / total);
}

/** A small spinner for the stage the system is working on right now. */
function Spinner() {
  return (
    <span
      className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-foreground/15 border-t-foreground"
      aria-hidden
    />
  );
}

/**
 * Sync stages and times, hidden until asked for. Revealed like an AI "show steps"
 * panel: each line fades in, the current stage has its own loader.
 */
function SyncDetails({
  stageIndex,
  startedAt,
  expectedBy,
}: {
  stageIndex: number;
  startedAt?: number;
  expectedBy?: number;
}) {
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="space-y-3">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Sparkles className="size-3.5" strokeWidth={1.75} aria-hidden />
        {open ? "Hide what's happening" : "Show what's happening"}
        <Chevron className="size-3.5" strokeWidth={1.75} aria-hidden />
      </Button>
      {open ? (
        <ul className="space-y-2.5 border-l border-border pl-4">
          {SYNC_STAGES.map((s, i) => {
            const state =
              i < stageIndex || stageIndex === -1 ? "done" : i === stageIndex ? "active" : "next";
            return (
              <li
                key={s.id}
                className="flex items-center gap-2.5 text-sm duration-300 animate-in fade-in slide-in-from-top-1 fill-mode-both"
                style={{ animationDelay: `${i * 90}ms` }}
              >
                {state === "done" ? (
                  <Check className="size-3.5 shrink-0 text-foreground" strokeWidth={2.5} aria-hidden />
                ) : state === "active" ? (
                  <Spinner />
                ) : (
                  <span className="flex size-3.5 shrink-0 items-center justify-center" aria-hidden>
                    <span className="size-1 rounded-full bg-muted-foreground/50" />
                  </span>
                )}
                <span
                  className={cn(
                    state === "done" && "text-muted-foreground",
                    state === "active" && "font-medium text-foreground",
                    state === "next" && "text-muted-foreground/70"
                  )}
                >
                  {s.label}
                  {state === "active" ? <span className="animate-pulse">…</span> : null}
                </span>
                <span className="sr-only">
                  {state === "done" ? "(done)" : state === "active" ? "(in progress)" : "(up next)"}
                </span>
              </li>
            );
          })}
          {startedAt && expectedBy ? (
            <li
              className="flex items-center gap-2.5 text-xs text-muted-foreground duration-300 animate-in fade-in slide-in-from-top-1 fill-mode-both"
              style={{ animationDelay: `${SYNC_STAGES.length * 90}ms` }}
            >
              <span className="size-3.5 shrink-0" aria-hidden />
              Started {clock(startedAt)} · Expected by {clock(expectedBy)}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Catalog sync status. The first sync can take up to 3 hours, so it says what is
 * happening (stage), how long is left, when it should be done, and that it's alive.
 * `detailed` adds the stage list and the started / expected times.
 */
export function SyncProgress({
  synced,
  total,
  running,
  startedAt,
  doneBy,
  detailed = false,
}: {
  synced: number;
  total: number;
  running: boolean;
  /** Real clock time the sync started (prototype runs it fast). */
  startedAt?: number;
  /** Latest real clock time it should finish, from the worst case. */
  doneBy?: number;
  detailed?: boolean;
}) {
  const fraction = Math.min(1, synced / total);
  const pct = Math.round(fraction * 100);
  const products = Math.min(total, Math.round((Math.min(fraction, 0.55) / 0.55) * total));
  const stageIndex = SYNC_STAGES.findIndex((s) => fraction < s.until);
  const stage = SYNC_STAGES[stageIndex === -1 ? SYNC_STAGES.length - 1 : stageIndex];
  const estimating = running && fraction < 0.04;
  const left = syncMinutesLeft(synced, total);
  const expectedBy = doneBy;

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="font-medium tabular-nums text-foreground">
            {running
              ? `${stage.label} · ${pct}%`
              : `${total.toLocaleString()} products synced`}
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {!running
              ? "Up to date"
              : estimating
                ? "Working out time left…"
                : `About ${formatDuration(left)} left`}
          </span>
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label="Catalog sync"
        >
          <div
            className="h-full rounded-full bg-foreground transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        {running ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="relative flex size-1.5" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-foreground/40" />
              <span className="relative inline-flex size-1.5 rounded-full bg-foreground" />
            </span>
            {products.toLocaleString()} of {total.toLocaleString()} products · updated just now
          </p>
        ) : null}
      </div>

      {detailed && running ? (
        <SyncDetails stageIndex={stageIndex} startedAt={startedAt} expectedBy={expectedBy} />
      ) : null}
    </div>
  );
}

/** The last sync that finished. Durations are real-world (the prototype runs fast). */
export type LastSync = {
  finishedAt: number;
  minutes: number;
  kind: "full" | "changes";
  products: number;
};

/** When the last sync finished, what kind it was, how long it took and what it updated. */
export function LastSyncDetails({ last }: { last: LastSync }) {
  const items: [string, string][] = [
    ["Last synced", `Today at ${clock(last.finishedAt)}`],
    ["Type", last.kind === "full" ? "Full sync" : "Changes only"],
    ["Took", formatDuration(last.minutes)],
    [last.kind === "full" ? "Products synced" : "Products updated", last.products.toLocaleString()],
  ];
  return (
    <div className="space-y-3 rounded-xl bg-muted/40 p-4">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="truncate text-sm font-medium tabular-nums text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Check className="size-3.5 text-foreground" strokeWidth={2} aria-hidden />
        No errors. New changes sync automatically.
      </p>
    </div>
  );
}

/** The store's published theme. App embeds are saved per theme, so this is the one that counts. */
const LIVE_THEME = { name: "Dawn", version: "15.2" };

type ItemState = "off" | "opened" | "checking" | "on";

/**
 * Turning Wingify Commerce on in the Shopify theme. Built on how Shopify works:
 * - The app embed (search, results page, tracking) is off after install. Our deep link
 *   opens the theme editor with it switched on, but the merchant still has to press Save.
 * - It's saved per theme, so we name the live theme and say it must be redone on a new one.
 * - We read the live theme's settings to confirm it, so the merchant doesn't have to tell us.
 */
export function ThemeEmbedSetup({
  tag,
  onTagChange,
  firstSync,
}: {
  tag: TagState;
  onTagChange: (t: TagState) => void;
  firstSync: boolean;
}) {
  const [embed, setEmbed] = useState<ItemState>(tag === "on" ? "on" : tag === "opened" ? "opened" : "off");

  // Prototype: we "notice" the merchant pressed Save a few seconds after the editor opens,
  // as the real app would by re-reading the live theme when they come back.
  useEffect(() => {
    if (embed !== "opened") return;
    const t = window.setTimeout(() => setEmbed("checking"), 4000);
    return () => window.clearTimeout(t);
  }, [embed]);
  useEffect(() => {
    if (embed !== "checking") return;
    const t = window.setTimeout(() => {
      setEmbed("on");
      onTagChange("on");
    }, 1200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embed]);

  const openEmbed = () => {
    setEmbed("opened");
    onTagChange("opened");
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-muted/40 px-4 py-3 text-sm">
        <span className="text-muted-foreground">
          Live theme{" "}
          <span className="font-medium text-foreground">
            {LIVE_THEME.name} {LIVE_THEME.version}
          </span>
        </span>
      </div>

      <ul className="rounded-xl border border-border">
        <li className="flex flex-wrap items-start gap-4 p-5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-foreground">Wingify Commerce app embed</p>
              <Badge tone={embed === "on" ? "green" : "amber"} size="sm">
                {embed === "on" ? "On" : "Required"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {embed === "on"
                ? "Saved in your live theme."
                : embed === "opened"
                  ? "Switched on in the theme editor. Press Save there and we'll detect it."
                  : embed === "checking"
                    ? "Checking your live theme…"
                    : "Powers search, the results page and tracking."}
            </p>
          </div>
          {embed === "off" ? (
            <Button className="gap-1.5" onClick={openEmbed}>
              Turn on in theme
              <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
            </Button>
          ) : embed === "opened" ? (
            <Button variant="outline" className="gap-1.5" onClick={() => setEmbed("checking")}>
              <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />
              Check now
            </Button>
          ) : null}
        </li>
      </ul>

      <p className="text-xs leading-relaxed text-muted-foreground">
        {firstSync && embed === "on"
          ? "Goes live for shoppers when the catalog sync finishes. "
          : firstSync
            ? "Do it now; shoppers see it once the sync finishes. "
            : ""}
        Saved per theme. If you switch themes, we'll flag it here.
      </p>
    </div>
  );
}

/** Which blocks are placed in the live theme, keyed by placement. */
export type BlocksPlaced = Partial<Record<BlockId, boolean>>;

export function blocksAdded(placed: BlocksPlaced) {
  return BLOCK_PLACEMENTS.filter((b) => placed[b.id]).length;
}

/**
 * "Place your blocks": recommendations and merchandising only show where the merchant
 * places an app block, and Shopify never places them for an app. One row per placement,
 * each with a status and a deep link into the theme editor on the right template
 * (addAppBlockId, previewPath on a bestseller). The button becomes Manage once placed.
 * Locked until the app embed is on, so there's only ever one next action.
 */
export function BlocksChecklist({
  embedOn,
  placed,
  onPlaced,
}: {
  embedOn: boolean;
  placed: BlocksPlaced;
  onPlaced: (id: BlockId) => void;
}) {
  // Opened in the editor / being checked; placed state lives with the parent.
  const [pending, setPending] = useState<Partial<Record<BlockId, "opened" | "checking">>>({});

  // Prototype: detect the Save a few seconds after the editor opens, as the real app
  // would by re-reading the theme's templates when the merchant comes back.
  useEffect(() => {
    const timers = Object.entries(pending).map(([id, st]) =>
      window.setTimeout(
        () => {
          if (st === "opened") setPending((p) => ({ ...p, [id]: "checking" }));
          else {
            setPending((p) => {
              const next = { ...p };
              delete next[id as BlockId];
              return next;
            });
            onPlaced(id as BlockId);
          }
        },
        st === "opened" ? 4000 : 1200
      )
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  return (
    <div className={cn("space-y-4", !embedOn && "opacity-60")}>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {BLOCK_PLACEMENTS.map((b) => {
          const isPlaced = !!placed[b.id];
          const st = pending[b.id];
          return (
            <li key={b.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">
                    {b.page}
                    <span className="font-normal text-muted-foreground"> · {b.name}</span>
                  </p>
                  {b.customTemplate ? (
                    <Badge tone="amber" size="sm">
                      Custom template
                    </Badge>
                  ) : null}
                </div>
                {b.customTemplate ? (
                  <p className="text-xs text-muted-foreground">
                    {b.customTemplate.collections.join(" and ")} use{" "}
                    <span className="font-mono">{b.template}</span>, so the grid isn't there by
                    default.
                  </p>
                ) : null}
                {st ? (
                  <p className="text-xs text-muted-foreground">
                    {st === "opened"
                      ? "Placed in the theme editor. Press Save there and we'll detect it."
                      : "Checking your theme…"}
                  </p>
                ) : null}
              </div>
              <Badge tone={isPlaced ? "green" : "neutral"} size="sm">
                {isPlaced ? "Added" : "Not added"}
              </Badge>
              {st === "opened" ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setPending((p) => ({ ...p, [b.id]: "checking" }))}
                >
                  <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden />
                  Check now
                </Button>
              ) : st === "checking" ? (
                <Button variant="outline" size="sm" disabled>
                  Checking…
                </Button>
              ) : (
                <Button
                  variant={isPlaced ? "ghost" : "outline"}
                  size="sm"
                  className="w-24 gap-1.5"
                  disabled={!embedOn}
                  onClick={() => (isPlaced ? undefined : setPending((p) => ({ ...p, [b.id]: "opened" })))}
                >
                  {isPlaced ? "Manage" : "Add"}
                  <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {embedOn ? "" : "Turn on the app embed first, then place your blocks. "}
        The theme editor shows sample products; your real recommendations appear on the live
        store.
      </p>
    </div>
  );
}

type Confirm = "disconnect" | "switch" | "site" | null;

function Section({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden rounded-2xl shadow-sm">
      <CardContent className="grid gap-6 p-8 md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{title}</h2>
          {description ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <div className="min-w-0 space-y-5">{children}</div>
      </CardContent>
      {footer ? (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border bg-muted/30 px-8 py-4">
          {footer}
        </div>
      ) : null}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-6">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

const CONFIRM_COPY: Record<
  Exclude<Confirm, null>,
  { title: string; body: (p: { site: CommerceSite; account: string }) => string[]; action: string; destructive: boolean }
> = {
  disconnect: {
    title: `Disconnect ${SHOPIFY_STORE.name}?`,
    body: ({ site }) => [
      `Sync and tracking stop, and search and recommendations leave your storefront.`,
      `Data in ${site.name} is kept. You'll confirm it's you first.`,
    ],
    action: "Disconnect",
    destructive: true,
  },
  switch: {
    title: "Use a different account?",
    body: ({ account }) => [
      `This disconnects ${SHOPIFY_STORE.name} from ${account}.`,
      "You'll log in, pick a site and resync the catalog (up to 3 hours).",
    ],
    action: "Disconnect and switch",
    destructive: true,
  },
  site: {
    title: "Link a different site?",
    body: ({ account }) => [
      `You'll confirm it's you as ${account}, then pick another site.`,
      "The catalog resyncs to the new site (up to 3 hours). Current results stay live until then.",
    ],
    action: "Choose another site",
    destructive: false,
  },
};

export default function AppSettings({
  site,
  account,
  tag,
  onTagChange,
  onBack,
  onDisconnect,
  onSwitchAccount,
  onChangeSite,
  synced,
  total,
  syncRunning,
  onSyncNow,
  syncStartedAt,
  syncDoneBy,
  firstSync,
  lastSync,
  notify,
  onNotifyChange,
  blocks,
  onBlockPlaced,
}: {
  blocks: BlocksPlaced;
  onBlockPlaced: (id: BlockId) => void;
  syncStartedAt?: number;
  syncDoneBy?: number;
  /** The first full sync is running: the storefront block waits for it. */
  firstSync: boolean;
  lastSync?: LastSync;
  notify: boolean;
  onNotifyChange: (on: boolean) => void;
  synced: number;
  total: number;
  syncRunning: boolean;
  onSyncNow: () => void;
  site: CommerceSite;
  account: string;
  tag: TagState;
  onTagChange: (t: TagState) => void;
  onBack: () => void;
  onDisconnect: () => void;
  onSwitchAccount: () => void;
  onChangeSite: () => void;
}) {
  const [tracking, setTracking] = useState(true);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!busy || !confirm) return;
    const t = window.setTimeout(() => {
      const kind = confirm;
      setBusy(false);
      setConfirm(null);
      if (kind === "disconnect") onDisconnect();
      else if (kind === "switch") onSwitchAccount();
      else onChangeSite();
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  const copy = confirm ? CONFIRM_COPY[confirm] : null;

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="-ml-3 gap-1.5 self-start" onClick={onBack}>
        <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
        Back to overview
      </Button>

      <Section
        title="Connection"
        description="Where this store sends its catalog and shopper activity."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirm("site")}>
              Change site
            </Button>
            <Button variant="destructive" onClick={() => setConfirm("disconnect")}>
              Disconnect
            </Button>
          </>
        }
      >
        <dl className="space-y-4">
          <Row label="Store">
            {SHOPIFY_STORE.name}
            <span className="block text-xs font-normal text-muted-foreground">
              {SHOPIFY_STORE.domain}
            </span>
          </Row>
          <Row label="Linked site">
            {site.name}
            <span className="block text-xs font-normal text-muted-foreground">
              Site ID {site.siteId} · {site.domain}
            </span>
          </Row>
          <Row label="Status">
            <Badge tone="green" size="md">
              Connected
            </Badge>
          </Row>
          <Row label="Connected">December 7, 2026 by {account}</Row>
        </dl>
      </Section>

      <Section
        title="Account"
        description="The Wingify account this app uses."
        footer={
          <Button variant="outline" onClick={() => setConfirm("switch")}>
            Use a different account
          </Button>
        }
      >
        <dl className="space-y-4">
          <Row label="Logged in as">{account}</Row>
        </dl>
      </Section>

      <Section
        title="Catalog sync"
        description="Products, attributes, collections and inventory. Changes sync within minutes."
        footer={
          <Button
            variant="outline"
            className="gap-1.5"
            disabled={syncRunning}
            onClick={onSyncNow}
          >
            <RefreshCw className={cn("size-4", syncRunning && "animate-spin")} strokeWidth={1.75} aria-hidden />
            {syncRunning ? "Syncing…" : "Sync changes now"}
          </Button>
        }
      >
        <SyncProgress
          synced={synced}
          total={total}
          running={syncRunning}
          startedAt={syncStartedAt}
          doneBy={syncDoneBy}
          detailed
        />
        <dl className="space-y-4">
          <Row label="Status">
            {syncRunning ? (
              <Badge tone="neutral" size="md">
                Syncing in the background
              </Badge>
            ) : (
              <Badge tone="green" size="md">
                Up to date
              </Badge>
            )}
          </Row>
          <Row label="Catalog">
            {total.toLocaleString()} products · {CATALOG.attributes} attributes
          </Row>
        </dl>
        {!syncRunning && lastSync ? <LastSyncDetails last={lastSync} /> : null}
        <Separator />
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-1">
            <Label htmlFor="notify" className="text-sm font-medium text-foreground">
              Email me when a sync finishes
            </Label>
            <p className="text-sm text-muted-foreground">
              Sent to {account}. Also if a sync stops and needs you.
            </p>
          </div>
          <Switch id="notify" checked={notify} onCheckedChange={onNotifyChange} />
        </div>
      </Section>

      <Section
        title="Shopper tracking"
        description="Page views, product views and purchases, only from shoppers who accept cookies. Shoppers who decline still see recommendations, just less personalised."
      >
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-1">
            <Label htmlFor="tracking" className="text-sm font-medium text-foreground">
              Track shopper activity
            </Label>
            <p className="text-sm text-muted-foreground">
              {tracking
                ? "On. Results improve as shoppers browse."
                : "Paused. Results stop learning until you turn it back on."}
            </p>
          </div>
          <Switch id="tracking" checked={tracking} onCheckedChange={setTracking} />
        </div>
      </Section>

      <Section
        title="Storefront"
        description="Required. Shoppers only see Wingify once the app embed is on in your theme."
      >
        <dl className="space-y-4">
          <Row label="Status">
            <Badge tone={tag === "on" && !firstSync ? "green" : "amber"} size="md">
              {tag !== "on" ? "Not live yet" : firstSync ? "Turns on after sync" : "Live"}
            </Badge>
          </Row>
        </dl>
        <ThemeEmbedSetup tag={tag} onTagChange={onTagChange} firstSync={firstSync} />
        <div className="space-y-1 pt-2">
          <p className="text-sm font-medium text-foreground">Blocks</p>
          <p className="text-sm text-muted-foreground">
            Recommendations and merchandising show only where you place them.
          </p>
        </div>
        <BlocksChecklist embedOn={tag === "on"} placed={blocks} onPlaced={onBlockPlaced} />
      </Section>

      <Separator />
      <p className="text-xs text-muted-foreground">Wingify Commerce app · version 1.0.0</p>

      <Dialog open={confirm !== null} onOpenChange={(o) => !o && !busy && setConfirm(null)}>
        <DialogContent className="max-w-md">
          {copy ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-sans text-lg">{copy.title}</DialogTitle>
                <DialogDescription asChild>
                  <div className="space-y-2 pt-1 text-sm leading-relaxed text-muted-foreground">
                    {copy.body({ site, account }).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 pt-2">
                <Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>
                  Cancel
                </Button>
                <Button
                  variant={copy.destructive ? "destructive" : "default"}
                  disabled={busy}
                  className="gap-1.5"
                  onClick={() => setBusy(true)}
                >
                  {busy ? (
                    <RefreshCw className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />
                  ) : null}
                  {copy.action}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
