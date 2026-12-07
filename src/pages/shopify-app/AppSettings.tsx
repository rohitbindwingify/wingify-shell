// @summary App settings inside the Wingify Commerce Shopify app: the connection
// (change site, disconnect), the logged-in account (switch), catalog sync, shopper
// tracking and the storefront block. Every change that breaks the link asks first.
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  RefreshCw,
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
import { CATALOG, SHOPIFY_STORE, SYNC_STAGES, type CommerceSite } from "@/data/shopifyConnect";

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
        <>
          <ol className="grid gap-2 sm:grid-cols-2">
            {SYNC_STAGES.map((s, i) => {
              const state = i < stageIndex || stageIndex === -1 ? "done" : i === stageIndex ? "active" : "next";
              return (
                <li key={s.id} className="flex items-center gap-2.5 text-sm">
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-full border",
                      state === "done" && "border-foreground bg-foreground text-background",
                      state === "active" && "border-foreground",
                      state === "next" && "border-dashed border-border"
                    )}
                    aria-hidden
                  >
                    {state === "done" ? <Check className="size-2.5" strokeWidth={3} /> : null}
                    {state === "active" ? <span className="size-1.5 rounded-full bg-foreground" /> : null}
                  </span>
                  <span className={state === "next" ? "text-muted-foreground" : "text-foreground"}>
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>
          {startedAt && expectedBy ? (
            <dl className="grid grid-cols-2 gap-4 rounded-xl bg-muted/40 p-4 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Started</dt>
                <dd className="font-medium text-foreground">{clock(startedAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Expected time</dt>
                <dd className="font-medium text-foreground">{clock(expectedBy)}</dd>
              </div>
            </dl>
          ) : null}
        </>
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
        Completed with no errors. New changes sync on their own.
      </p>
    </div>
  );
}

const THEME_STEPS = [
  {
    title: "Open the theme editor",
    body: "It opens on App embeds with Wingify Commerce already switched on.",
  },
  { title: "Press Save", body: "Top right of the theme editor. Nothing else to change." },
  { title: "Come back and check", body: "We confirm the embed is live in your theme." },
];

/**
 * The theme app embed. Shopify only runs app code that is turned on in the theme,
 * so without this step search and recommendations never reach shoppers, even
 * though the store is connected. Explains why, gives the steps and verifies.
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
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!checking) return;
    const t = window.setTimeout(() => {
      setChecking(false);
      onTagChange("on");
    }, 1200);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checking]);

  if (tag === "on") {
    return (
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Check className="mt-0.5 size-4 shrink-0 text-foreground" strokeWidth={2} aria-hidden />
        {firstSync
          ? "Saved in your theme. Search and recommendations switch on for shoppers by themselves when the catalog sync finishes."
          : "The app embed is on in your theme. Shoppers see Wingify search and recommendations on every page."}
      </p>
    );
  }

  const current = tag === "off" ? 0 : 1;
  return (
    <div className="space-y-6">
      <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
        <p className="text-sm font-medium text-foreground">Why this matters</p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Shopify only runs app code that's turned on in your theme. Until the Wingify
          Commerce app embed is saved there, shoppers keep seeing Shopify's default search
          and no recommendations, even though your store is connected.
          {firstSync ? " You can do it now: shoppers won't see anything until your catalog finishes syncing." : ""}
        </p>
      </div>

      <ol className="space-y-4">
        {THEME_STEPS.map((step, i) => {
          const state = i < current ? "done" : i === current || (current === 1 && i === 2) ? "now" : "next";
          return (
            <li key={step.title} className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
                  state === "done" && "border-foreground bg-foreground text-background",
                  state === "now" && "border-foreground text-foreground",
                  state === "next" && "border-dashed border-border text-muted-foreground"
                )}
                aria-hidden
              >
                {state === "done" ? <Check className="size-3.5" strokeWidth={2.5} /> : i + 1}
              </span>
              <div className="space-y-0.5 pt-0.5">
                <p className={cn("text-sm font-medium", state === "next" ? "text-muted-foreground" : "text-foreground")}>
                  {step.title}
                </p>
                <p className="text-sm text-muted-foreground">{step.body}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        {tag === "off" ? (
          <Button className="gap-1.5" onClick={() => onTagChange("opened")}>
            Open theme editor
            <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        ) : (
          <>
            <Button className="gap-1.5" disabled={checking} onClick={() => setChecking(true)}>
              {checking ? (
                <RefreshCw className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />
              ) : null}
              {checking ? "Checking your theme…" : "Check my theme"}
            </Button>
            <Button variant="ghost" className="gap-1.5" disabled={checking}>
              Open theme editor again
              <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
            </Button>
          </>
        )}
      </div>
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
      `Catalog sync and shopper tracking stop, and search and recommendations disappear from your storefront.`,
      `Data already in ${site.name} (Site ID ${site.siteId}) is kept. You can reconnect at any time.`,
    ],
    action: "Disconnect",
    destructive: true,
  },
  switch: {
    title: "Use a different account?",
    body: ({ account }) => [
      `This disconnects ${SHOPIFY_STORE.name} from ${account}.`,
      "You'll log in with the other account and pick a site. The catalog then syncs again from scratch, which can take up to 3 hours.",
    ],
    action: "Disconnect and switch",
    destructive: true,
  },
  site: {
    title: "Link a different site?",
    body: ({ account }) => [
      `You stay logged in as ${account} and pick another site.`,
      "The catalog syncs again to the new site, which can take up to 3 hours. Your storefront keeps the current results until it finishes.",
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
}: {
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
        description="The Wingify Commerce site this store sends its catalog and shopper activity to."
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
        description="The Wingify account this app is logged in with."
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
        description={`Products, attributes, collections and inventory. The first sync can take up to 3 hours. After that only changes sync, usually within minutes.`}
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
        description="Page views, product views and purchases. Search and recommendations learn from these."
      >
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-1">
            <Label htmlFor="tracking" className="text-sm font-medium text-foreground">
              Track shopper activity
            </Label>
            <p className="text-sm text-muted-foreground">
              {tracking
                ? "On. Results keep improving as shoppers browse."
                : "Paused. Search and recommendations stop learning until you turn this back on."}
            </p>
          </div>
          <Switch id="tracking" checked={tracking} onCheckedChange={setTracking} />
        </div>
      </Section>

      <Section
        title="Storefront"
        description="Required. Search and recommendations only reach shoppers once the Wingify Commerce app embed is on in your theme."
      >
        <dl className="space-y-4">
          <Row label="Status">
            <Badge tone={tag === "on" && !firstSync ? "green" : "amber"} size="md">
              {tag !== "on" ? "Not live yet" : firstSync ? "Turns on after sync" : "Live"}
            </Badge>
          </Row>
        </dl>
        <ThemeEmbedSetup tag={tag} onTagChange={onTagChange} firstSync={firstSync} />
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
