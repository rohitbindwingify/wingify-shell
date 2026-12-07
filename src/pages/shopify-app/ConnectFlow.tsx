// @summary Wingify Commerce connect flow as the embedded app inside a store admin.
// Starts logged out: one login popup (no new tab, no "Back to Shopify"), the site is
// picked inline, setup runs by itself with live progress. Every state — loading,
// empty, pending, error, success — lives on this one screen.
// Client-side only: timers stand in for merch-api calls.
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Circle,
  Clock,
  ExternalLink,
  Info,
  X,
  Link2,
  Lock,
  RefreshCw,
} from "@/components/icons/protoLucide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import wordmarkUrl from "@/assets/wingify-wordmark.png";
import {
  CATALOG,
  COMMERCE_SITES,
  CONNECT_ERROR,
  SETUP_STEPS,
  SHOPIFY_STORE,
  SIGNED_IN_AS,
  type CommerceSite,
  type ConnectScenario,
} from "@/data/shopifyConnect";
import AppSettings, {
  LastSyncDetails,
  SyncProgress,
  syncMinutesLeft,
  type LastSync,
  type TagState,
} from "./AppSettings";
import { AppMark } from "./StoreAdminFrame";

/** Products in the dummy catalog. The first sync takes up to 3 hours in real life;
 *  the prototype runs it in about a minute and shows real-world times. */
const CATALOG_TOTAL = CATALOG.products;

const TIMING_COPY = "Depending on how many products and attributes you have, it can take anywhere from 20 minutes to 3 hours.";

export type Phase =
  | "detecting"
  | "login"
  | "choose"
  | "request"
  | "requested"
  | "connecting"
  | "done"
  | "settings";

function Spinner({ className }: { className?: string }) {
  return (
    <RefreshCw
      className={cn("size-4 animate-spin text-muted-foreground", className)}
      strokeWidth={1.75}
      aria-hidden
    />
  );
}

type StepState = "done" | "active" | "upcoming";

type StepModel = {
  state: StepState;
  summary?: string;
  onChange?: () => void;
  content: React.ReactNode;
};

/** What each step does, shown while it is still upcoming so nothing is hidden. */
const STEP_COPY = [
  {
    title: "Log in",
    time: "10 seconds",
    preview: "Log in with your Wingify Commerce account. Nothing to copy or type.",
  },
  {
    title: "Pick your site",
    time: "5 seconds",
    preview: "Choose the Wingify Commerce site for this store. We suggest the one that matches your domain.",
  },
  {
    title: "Automatic setup",
    time: "20 min to 3 hours",
    preview: "We link the store, add tracking and sync your catalog. The sync usually takes about 40 minutes and can take up to 3 hours. It runs in the background, so you can leave and come back.",
  },
] as const;

/**
 * One step in the vertical list. Every step is always visible:
 * done = one-line summary (+ Change), active = full content, upcoming = what will happen.
 */
function TimelineStep({
  index,
  state,
  summary,
  onChange,
  last,
  children,
}: {
  index: number;
  state: StepState;
  summary?: string;
  onChange?: () => void;
  last?: boolean;
  children?: React.ReactNode;
}) {
  const copy = STEP_COPY[index];
  return (
    <li className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-5">
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors duration-300",
            state === "done" && "bg-foreground text-background",
            state === "active" &&
              "bg-background text-foreground ring-1 ring-foreground outline outline-[5px] outline-muted",
            state === "upcoming" &&
              "border border-dashed border-muted-foreground/40 bg-background text-muted-foreground"
          )}
          aria-hidden
        >
          {state === "done" ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
        </span>
        {last ? null : (
          <span
            className={cn(
              "my-2 w-px flex-1 transition-colors duration-300",
              state === "done" ? "bg-foreground" : "bg-border"
            )}
            aria-hidden
          />
        )}
      </div>

      <div className={cn("min-w-0", last ? "pb-0" : state === "active" ? "pb-12" : "pb-9")}>
        <div className="flex min-h-8 items-center gap-3">
          <p
            className={cn(
              "text-[15px] font-semibold tracking-tight",
              state === "upcoming" ? "text-muted-foreground" : "text-foreground"
            )}
            aria-current={state === "active" ? "step" : undefined}
          >
            {copy.title}
          </p>
          {state === "done" ? (
            <span className="text-xs text-muted-foreground">Done</span>
          ) : (
            <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="size-3.5" strokeWidth={1.75} aria-hidden />
              {copy.time}
            </span>
          )}
        </div>

        {state === "done" && summary ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="truncate text-sm text-muted-foreground">{summary}</p>
            {onChange ? (
              <Button
                variant="link"
                className="h-auto p-0 text-sm text-foreground underline-offset-4"
                onClick={onChange}
              >
                Change
              </Button>
            ) : null}
          </div>
        ) : null}
        {state === "upcoming" ? (
          <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
            {copy.preview}
          </p>
        ) : null}
        {state === "active" ? <div className="mt-5">{children}</div> : null}
      </div>
    </li>
  );
}

/** Store monogram, as the store admin shows it. */
function StoreMark({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl bg-foreground text-xs font-semibold tracking-wide text-background",
        className
      )}
    >
      {initials}
    </span>
  );
}

/** The store on the left, Wingify Commerce on the right, and the link between them. */
function ConnectionVisual({ linked = false, siteName }: { linked?: boolean; siteName?: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 rounded-xl border border-border bg-muted/30 p-4">
      <div className="flex min-w-0 items-center gap-3">
        <StoreMark initials={SHOPIFY_STORE.initials} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{SHOPIFY_STORE.name}</p>
          <p className="truncate text-xs text-muted-foreground">{SHOPIFY_STORE.domain}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center" aria-hidden>
        <span
          className={cn(
            "w-6 border-t sm:w-10",
            linked ? "border-foreground" : "border-dashed border-muted-foreground/40"
          )}
        />
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-full",
            linked ? "bg-foreground text-background" : "border border-border bg-background text-muted-foreground"
          )}
        >
          <Link2 className="size-3.5" strokeWidth={linked ? 2.25 : 1.75} />
        </span>
        <span
          className={cn(
            "w-6 border-t sm:w-10",
            linked ? "border-foreground" : "border-dashed border-muted-foreground/40"
          )}
        />
      </div>
      <div className="flex min-w-0 items-center justify-end gap-3 text-right">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">Wingify Commerce</p>
          <p className="truncate text-xs text-muted-foreground">
            {linked && siteName ? siteName : "Your account"}
          </p>
        </div>
        <AppMark className="size-10 rounded-xl" />
      </div>
    </div>
  );
}

function DetectingCard({ reinstall }: { reinstall: boolean }) {
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="flex flex-col gap-5 p-8" aria-busy="true">
        <div className="flex items-center gap-3">
          <Spinner />
          <p className="text-sm text-foreground">
            {reinstall
              ? `Welcome back. Reconnecting ${SHOPIFY_STORE.name}…`
              : `Getting things ready for ${SHOPIFY_STORE.name}…`}
          </p>
        </div>
        <div className="space-y-3" aria-hidden>
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-12 animate-pulse rounded-lg bg-muted"
              style={{ opacity: 1 - i * 0.35 }}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/** Not logged in: the starting state for a new merchant. */
function LoginCard({
  onLogin,
  onRequest,
}: {
  onLogin: () => void;
  onRequest: () => void;
}) {
  return (
    <Card className="overflow-hidden rounded-2xl shadow-sm">
      <CardContent className="flex flex-col gap-7 p-8">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Connect your Wingify Commerce account
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
            Log in once and we'll handle the rest. We already know which store
            this is, so there's nothing to copy or type.
          </p>
        </div>
        <ConnectionVisual />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button onClick={onLogin} size="lg" className="gap-2 px-6">
            Log in to Wingify Commerce
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
          <Button variant="link" className="h-auto p-0 text-foreground underline-offset-4" onClick={onRequest}>
            No account? Request access
          </Button>
        </div>
      </CardContent>
      <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-8 py-3.5 text-xs text-muted-foreground">
        <Lock className="size-3.5" strokeWidth={1.75} aria-hidden />
        Login opens in a small window. You stay in your store admin the whole time.
      </div>
    </Card>
  );
}

/** Wingify login window (a popup over the store admin, not a new tab). */
function LoginDialog({
  open,
  initialEmail,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  initialEmail: string;
  onOpenChange: (open: boolean) => void;
  onDone: (email: string) => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setBusy(false);
      setPassword("");
    }
  }, [open]);

  useEffect(() => {
    if (!busy) return;
    // SSO with an empty field signs in the store's SSO account.
    const t = window.setTimeout(
      () => onDone(/\S+@\S+\.\S+/.test(email) ? email : `team@louisvuitton.com`),
      1000
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  const valid = /\S+@\S+\.\S+/.test(email) && password.length > 0;

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-4 py-2.5">
          <Lock className="size-3 text-muted-foreground" strokeWidth={1.75} aria-hidden />
          <span className="text-xs text-muted-foreground">login.wingify.com</span>
        </div>
        <form
          className="flex flex-col gap-6 p-8"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) setBusy(true);
          }}
        >
          <DialogHeader className="space-y-1.5 text-left">
<img src={wordmarkUrl} alt="Wingify" className="mb-4 h-7 w-auto self-start" />
            <DialogTitle className="font-sans text-lg">
              Log in to Wingify Commerce
            </DialogTitle>
            <DialogDescription>
              Use the account you already use for Wingify. You'll come straight back here.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-email">Work email</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
              />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Button type="submit" disabled={!valid || busy} className="w-full gap-1.5">
              {busy ? <Spinner className="text-current" /> : null}
              {busy ? "Logging in…" : "Log in"}
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => setBusy(true)}
            >
              Log in with SSO
            </Button>
            <Button type="button" variant="link" className="h-auto self-center p-0 text-xs text-muted-foreground">
              Forgot password?
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function initialsOf(name: string) {
  return name
    .split(" ")
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function SiteOption({ site, selected }: { site: CommerceSite; selected: boolean }) {
  const blocked = Boolean(site.blockedReason);
  return (
    <Label
      htmlFor={`site-${site.id}`}
      className={cn(
        "flex items-center gap-4 rounded-xl border bg-background px-4 py-3.5 font-normal transition-all",
        blocked
          ? "cursor-not-allowed border-border"
          : "cursor-pointer hover:border-border-hover",
        selected && !blocked ? "border-foreground shadow-sm" : "border-border"
      )}
    >
      <RadioGroupItem id={`site-${site.id}`} value={site.id} disabled={blocked} />
      <span
        aria-hidden
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold",
          blocked ? "bg-muted text-muted-foreground" : "bg-muted text-foreground"
        )}
      >
        {initialsOf(site.name)}
      </span>
      <span className={cn("min-w-0 flex-1", blocked && "opacity-60")}>
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-foreground">{site.name}</span>
          {site.matchesStore ? (
            <Badge tone="neutral" size="sm">
              Matches this store
            </Badge>
          ) : null}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {site.domain}
        </span>
      </span>
      {blocked ? (
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
          {site.blockedReason}
        </span>
      ) : null}
    </Label>
  );
}

function ChooseCard({
  siteId,
  onSiteChange,
  onConnect,
  onRequest,
}: {
  siteId: string;
  onSiteChange: (id: string) => void;
  onConnect: () => void;
  onRequest: () => void;
}) {
  const site = COMMERCE_SITES.find((s) => s.id === siteId);
  const available = COMMERCE_SITES.filter((s) => !s.blockedReason);
  const blocked = COMMERCE_SITES.filter((s) => s.blockedReason);
  return (
    <Card className="overflow-hidden rounded-2xl shadow-sm">
      <CardContent className="flex flex-col gap-6 p-8">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Pick the site for {SHOPIFY_STORE.name}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Only sites with Wingify Commerce turned on can be linked.
          </p>
        </div>
        <RadioGroup
          value={siteId}
          onValueChange={onSiteChange}
          className="gap-2.5"
          aria-label="Wingify Commerce site"
        >
          {available.map((s) => (
            <SiteOption key={s.id} site={s} selected={s.id === siteId} />
          ))}
          {blocked.length ? (
            <p className="pb-0.5 pt-3 text-xs font-medium text-muted-foreground">
              Can't be linked
            </p>
          ) : null}
          {blocked.map((s) => (
            <SiteOption key={s.id} site={s} selected={false} />
          ))}
        </RadioGroup>
      </CardContent>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border bg-muted/30 px-8 py-5">
        <Button onClick={onConnect} disabled={!site} size="lg" className="gap-2 px-6">
          Connect to {site?.name ?? "site"}
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
        </Button>
        <Button variant="link" className="h-auto p-0 text-foreground underline-offset-4" onClick={onRequest}>
          My site isn't listed
        </Button>
      </div>
    </Card>
  );
}

function RequestCard({
  empty,
  account,
  onBack,
  onSwitchAccount,
  onSent,
}: {
  empty: boolean;
  account: string;
  onBack: () => void;
  onSwitchAccount: () => void;
  onSent: (email: string) => void;
}) {
  const [email, setEmail] = useState(SHOPIFY_STORE.ownerEmail);
  const [sending, setSending] = useState(false);
  const valid = /\S+@\S+\.\S+/.test(email);

  useEffect(() => {
    if (!sending) return;
    const t = window.setTimeout(() => onSent(email), 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sending]);

  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="flex flex-col items-start gap-6 p-8">
        <span className="flex size-10 items-center justify-center rounded-full bg-muted">
          <Lock className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">
            {empty ? "No site you can link yet" : "Request access to Wingify Commerce"}
          </h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            {empty
              ? `${account} doesn't have a site with Wingify Commerce turned on yet. Request access and someone from our team will get in touch, usually within one business day. Or log in with a different account.`
              : `Tell us where to reach you and someone from our team will get in touch, usually within one business day, to set up Wingify Commerce for ${SHOPIFY_STORE.name}. Then you connect here in one click.`}
          </p>
        </div>
        <div className="w-full max-w-sm space-y-2">
          <Label htmlFor="access-email">Contact email</Label>
          <Input
            id="access-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={sending}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => setSending(true)}
            disabled={!valid || sending}
            className="gap-1.5"
          >
            {sending ? <Spinner className="text-current" /> : null}
            {sending ? "Sending request…" : "Request access"}
          </Button>
          {empty ? (
            <Button variant="ghost" onClick={onSwitchAccount} disabled={sending}>
              Use a different account
            </Button>
          ) : (
            <Button variant="ghost" onClick={onBack} disabled={sending}>
              Back
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function RequestedCard({
  email,
  loggedIn,
  onCheck,
}: {
  email: string;
  loggedIn: boolean;
  onCheck: () => void;
}) {
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    if (!checking) return;
    const t = window.setTimeout(onCheck, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checking]);
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="flex flex-col items-start gap-6 p-8">
        <Badge tone="amber" size="md">
          <Clock className="size-3" strokeWidth={2} aria-hidden />
          Access pending
        </Badge>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">Request sent</h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            Someone from our team will get in touch at {email}, usually within
            one business day, to set up Wingify Commerce for you. Once it's
            ready, come back to this app and{" "}
            {loggedIn ? "pick your site." : "log in. The store connects in one click."}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setChecking(true)}
          disabled={checking}
          className="gap-1.5"
        >
          <RefreshCw className={cn("size-4", checking && "animate-spin")} strokeWidth={1.75} aria-hidden />
          {checking ? "Checking…" : "Check again"}
        </Button>
      </CardContent>
    </Card>
  );
}

function StepIcon({ state }: { state: "pending" | "running" | "done" | "failed" }) {
  if (state === "done")
    return (
      <span className="flex size-6 items-center justify-center rounded-full bg-foreground text-background">
        <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
      </span>
    );
  if (state === "running")
    return (
      <span className="flex size-6 items-center justify-center">
        <Spinner />
      </span>
    );
  if (state === "failed")
    return (
      <span className="flex size-6 items-center justify-center">
        <AlertCircle className="size-5 text-foreground" strokeWidth={1.75} aria-hidden />
      </span>
    );
  return (
    <span className="flex size-6 items-center justify-center">
      <Circle className="size-5 text-border" strokeWidth={1.5} aria-hidden />
    </span>
  );
}

function SetupCard({
  site,
  reinstall,
  active,
  failed,
  onRetry,
  synced,
  syncRunning,
  syncStartedAt,
  syncDoneBy,
  onContinue,
  onSwitchAccount,
}: {
  site: CommerceSite;
  reinstall: boolean;
  active: number;
  failed: boolean;
  onRetry: () => void;
  synced: number;
  syncRunning: boolean;
  syncStartedAt?: number;
  syncDoneBy?: number;
  onContinue: () => void;
  onSwitchAccount: () => void;
}) {
  const syncIndex = SETUP_STEPS.findIndex((s) => s.id === "sync");
  const syncing = active === syncIndex && syncRunning;
  // The quick steps take seconds; the catalog sync is 20 minutes to 3 hours, so it carries most of the bar.
  const quickShare = 0.05;
  const progress =
    active > syncIndex
      ? 1
      : Math.min(active, syncIndex) * quickShare +
        (active === syncIndex ? (1 - syncIndex * quickShare) * (synced / CATALOG_TOTAL) : 0);
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardHeader className="gap-2 p-8 pb-6">
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-2">
            <CardTitle className="text-xl tracking-tight">
              {failed
                ? "Setup paused"
                : syncing
                  ? `${site.name} is connected. Syncing your catalog`
                  : reinstall
                  ? `Reconnecting to ${site.name}`
                  : `Setting up ${site.name}`}
            </CardTitle>
            <CardDescription className="leading-relaxed">
              {failed
                ? "One step needs a retry. Everything done so far is kept."
                : syncing && reinstall
                  ? "Your catalog is already in Wingify Commerce, so only changes sync. This usually takes a few minutes."
                  : syncing
                  ? `The first catalog sync usually takes about 40 minutes. ${TIMING_COPY} It keeps going in the background, so there's no need to wait on this page.`
                  : reinstall
                  ? "This store was connected before, so there's no login and nothing to pick."
                  : `Linking takes a few seconds. Then the catalog sync usually takes about 40 minutes. ${TIMING_COPY}`}
            </CardDescription>
          </div>
          <span className="shrink-0 pt-1 text-sm font-medium tabular-nums text-foreground">
            {Math.round(progress * 100)}%
          </span>
        </div>
        <div
          className="mt-3 h-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-label="Setup progress"
        >
          <div
            className="h-full rounded-full bg-foreground transition-all duration-700 ease-out"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-6 p-8 pt-0">
        {failed ? (
          <div role="alert" className="space-y-4 rounded-xl border border-border bg-muted/40 p-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="cherry" size="md">
                  Needs a retry
                </Badge>
                <p className="text-sm font-medium text-foreground">{CONNECT_ERROR.title}</p>
              </div>
              <p className="text-sm text-muted-foreground">{CONNECT_ERROR.cause}</p>
              <p className="text-sm text-muted-foreground">{CONNECT_ERROR.action}</p>
              <p className="font-mono text-xs text-muted-foreground">
                Error code: {CONNECT_ERROR.code}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={onRetry} className="gap-1.5">
                <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />
                Retry setup
              </Button>
              <Button variant="ghost">Contact support</Button>
            </div>
          </div>
        ) : null}
        <ol className="space-y-1" aria-live="polite">
          {SETUP_STEPS.map((step, i) => {
            const state =
              i < active ? "done" : i === active ? (failed ? "failed" : "running") : "pending";
            const label =
              step.id === "link" && reinstall ? "Reconnect store to site" : step.label;
            return (
              <li key={step.id} className="flex items-start gap-3 py-2">
                <StepIcon state={state} />
                <div className="min-w-0 flex-1 pt-0.5">
                  <p
                    className={cn(
                      "text-sm",
                      state === "pending" ? "text-muted-foreground" : "font-medium text-foreground"
                    )}
                  >
                    {label}
                  </p>
                  {state === "done" ? (
                    <p className="text-xs text-muted-foreground">
                      {step.done.replace("{site}", site.name)}
                    </p>
                  ) : state === "failed" ? (
                    <p className="text-xs text-muted-foreground">Paused at this step</p>
                  ) : "eta" in step ? (
                    state === "running" && syncRunning ? (
                      <div className="mt-3 w-full">
                        <SyncProgress
                          synced={synced}
                          total={CATALOG_TOTAL}
                          running
                          startedAt={syncStartedAt}
                          doneBy={syncDoneBy}
                          detailed
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">{step.eta}</p>
                    )
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>

        {syncing ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-5">
            <p className="max-w-md text-sm text-muted-foreground">
              You can start using the app now, or close it. We'll keep syncing and the
              catalog fills in as products arrive.
            </p>
            <Button onClick={onContinue} className="gap-1.5">
              Continue while it syncs
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Button>
          </div>
        ) : null}

        {reinstall && !failed ? (
          <p className="text-sm text-muted-foreground">
            Not the right account?{" "}
            <Button
              variant="link"
              className="h-auto p-0 text-sm text-foreground underline-offset-4"
              onClick={onSwitchAccount}
            >
              Connect a different one
            </Button>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function DoneCard({
  site,
  account,
  tag,
  setTag,
  synced,
  syncRunning,
  syncStartedAt,
  syncDoneBy,
  firstSync,
  notify,
  setNotify,
  onSyncAgain,
  lastSync,
  onOpenSettings,
}: {
  site: CommerceSite;
  account: string;
  tag: TagState;
  setTag: (t: TagState) => void;
  synced: number;
  syncRunning: boolean;
  syncStartedAt?: number;
  syncDoneBy?: number;
  firstSync: boolean;
  notify: boolean;
  setNotify: (on: boolean) => void;
  onSyncAgain: () => void;
  lastSync?: LastSync;
  onOpenSettings: () => void;
}) {
  const waitingOnSync = tag === "on" && firstSync;

  return (
    <div className="flex flex-col gap-6">
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="flex flex-col gap-6 p-8">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              {SHOPIFY_STORE.name} is connected
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              {syncRunning
                ? "Shopper tracking is already on. Your catalog is now syncing in the background. You can close this app, nothing is lost and you don't need to come back to finish it."
                : "Your products and shopper activity now flow to Wingify Commerce on their own."}
            </p>
          </div>
          <ConnectionVisual linked siteName={`${site.name} · Site ID ${site.siteId}`} />
          <Separator />
          <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-3">
            {[
              ["Wingify Commerce site", `${site.name} · Site ID ${site.siteId}`],
              ["Account", account],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="truncate text-sm font-medium text-foreground">{v}</dd>
              </div>
            ))}
            <div>
              <dt className="text-xs text-muted-foreground">Shopper tracking</dt>
              <dd className="pt-0.5">
                <Badge tone="green" size="md">
                  Active
                </Badge>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="flex flex-col gap-6 p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-foreground">Catalog sync</p>
                <Badge tone={syncRunning ? "neutral" : "green"} size="sm">
                  {syncRunning ? "In progress" : "Up to date"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {firstSync
                  ? `${CATALOG.products.toLocaleString()} products and ${CATALOG.attributes} attributes. The first sync usually takes about ${CATALOG.typicalMinutes} minutes. ${TIMING_COPY}`
                  : syncRunning
                  ? "Your catalog is already in Wingify Commerce, so only changes sync. This usually takes a few minutes."
                  : "Your full catalog is in Wingify Commerce. Changes sync on their own within minutes. Sync again if you need an update right away."}
              </p>
            </div>
            {syncRunning ? null : (
              <Button variant="outline" className="shrink-0 gap-1.5" onClick={onSyncAgain}>
                <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />
                Sync again
              </Button>
            )}
          </div>
          <SyncProgress
            synced={synced}
            total={CATALOG_TOTAL}
            running={syncRunning}
            startedAt={syncStartedAt}
            doneBy={syncDoneBy}
            detailed
          />
          {!syncRunning && lastSync ? <LastSyncDetails last={lastSync} /> : null}
          {syncRunning ? (
            <>
              <Separator />
              <div className="flex items-start justify-between gap-6">
                <div className="space-y-1">
                  <Label htmlFor="notify-done" className="text-sm font-medium text-foreground">
                    Email me when it's done
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    We'll write to {account}, and also if the sync stops and needs you. If
                    anything is interrupted, it picks up where it left off.
                  </p>
                </div>
                <Switch id="notify-done" checked={notify} onCheckedChange={setNotify} />
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="flex flex-wrap items-center justify-between gap-5 p-8">
          <div className="min-w-0 max-w-md space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-foreground">
                {tag === "on" && !firstSync
                  ? "Live on your storefront"
                  : firstSync
                    ? "While you wait: get your storefront ready"
                    : "Last step: make it live on your storefront"}
              </p>
              <Badge tone={tag === "on" && !firstSync ? "green" : "amber"} size="sm">
                {tag !== "on" ? "Not live yet" : waitingOnSync ? "Turns on after sync" : "Live"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {tag === "on"
                ? waitingOnSync
                  ? "Published. The block stays hidden from shoppers until the sync finishes, then switches on by itself."
                  : "Shoppers now see Wingify search and recommendations on every page."
                : tag === "opened"
                  ? "In the theme editor, press Save. Then come back and confirm."
                  : firstSync
                    ? "Publish the Wingify Commerce block now. Shoppers won't see it until your catalog is ready, so nobody sees half a catalog."
                    : "We've added the Wingify Commerce block to your theme. Open the theme editor and press Save to publish it."}
            </p>
          </div>
          {tag === "off" ? (
            <Button variant="outline" className="gap-1.5" onClick={() => setTag("opened")}>
              Open theme editor
              <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
            </Button>
          ) : tag === "opened" ? (
            <Button variant="outline" onClick={() => setTag("on")}>
              I've saved my theme
            </Button>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button asChild className="gap-1.5">
          <a href="/commerce/catalog" target="_blank" rel="noopener noreferrer">
            Open Wingify Commerce
            <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
          </a>
        </Button>
        <Button variant="ghost" onClick={onOpenSettings}>
          App settings
        </Button>
      </div>
    </div>
  );
}

export default function ConnectFlow({
  scenario,
  onPhaseChange,
  settingsSignal = 0,
}: {
  scenario: ConnectScenario;
  onPhaseChange?: (phase: Phase) => void;
  /** Bumped by the page's Settings button. */
  settingsSignal?: number;
}) {
  // Reinstall reconnects automatically, unless the merchant picks another account.
  const [reconnectMode, setReconnectMode] = useState(scenario === "reinstall");
  const reinstall = reconnectMode;

  const [phase, setPhase] = useState<Phase>("detecting");
  const [loginOpen, setLoginOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [siteId, setSiteId] = useState(
    COMMERCE_SITES.find((s) => s.matchesStore)?.id ?? ""
  );
  const [requestEmail, setRequestEmail] = useState(SHOPIFY_STORE.ownerEmail);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);
  const [account, setAccount] = useState(SIGNED_IN_AS);
  const [loginEmail, setLoginEmail] = useState(SIGNED_IN_AS);
  const [loginKey, setLoginKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [tag, setTag] = useState<TagState>("off");
  const [synced, setSynced] = useState(0);
  const [syncRunning, setSyncRunning] = useState(false);
  const [syncStartedAt, setSyncStartedAt] = useState<number>();
  const [syncDoneBy, setSyncDoneBy] = useState<number>();
  const [notify, setNotify] = useState(true);
  // Reinstall: the catalog is already in Wingify, so only changes sync.
  const [catalogReady, setCatalogReady] = useState(scenario === "reinstall");
  const firstSync = syncRunning && !catalogReady;

  /** Start a sync from `from` products; "done by" is planned on the worst case. */
  const [syncFrom, setSyncFrom] = useState(0);
  const [lastSync, setLastSync] = useState<LastSync>();

  const startSync = (from: number) => {
    const now = Date.now();
    setSyncFrom(from);
    setSynced(from);
    setSyncStartedAt(now);
    setSyncDoneBy(now + Math.ceil(syncMinutesLeft(from, CATALOG_TOTAL) / 5) * 5 * 60_000);
    setSyncRunning(true);
  };

  const site = useMemo(
    () => COMMERCE_SITES.find((s) => s.id === siteId) ?? COMMERCE_SITES[0],
    [siteId]
  );

  useEffect(() => {
    onPhaseChange?.(phase);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Store lookup (GET /stores/{shop}). A new store lands logged out.
  useEffect(() => {
    if (phase !== "detecting") return;
    const t = window.setTimeout(() => {
      if (reinstall) {
        setActive(0);
        setPhase("connecting");
      } else {
        setPhase("login");
      }
    }, 1100);
    return () => window.clearTimeout(t);
  }, [phase, reinstall]);

  // Automatic setup: link · token · pixel are quick; the catalog sync is long.
  useEffect(() => {
    if (phase !== "connecting" || failed) return;
    if (active >= SETUP_STEPS.length) {
      const t = window.setTimeout(() => setPhase("done"), 500);
      return () => window.clearTimeout(t);
    }
    if (SETUP_STEPS[active].id === "sync") {
      // The sync step stays open until the catalog is in; "Continue while it syncs" leaves early.
      // Reinstall: most of the catalog is already there, only changes sync.
      if (!syncRunning) startSync(reinstall ? Math.round(CATALOG_TOTAL * 0.85) : 0);
      return;
    }
    const t = window.setTimeout(
      () => {
        if (scenario === "error" && !retried && SETUP_STEPS[active].id === "token") {
          setFailed(true);
        } else {
          setActive((n) => n + 1);
        }
      },
      1000
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, active, failed, scenario, retried]);

  // Catalog sync ticks on in the background, whatever screen is showing.
  useEffect(() => {
    if (!syncRunning) return;
    const t = window.setInterval(() => {
      setSynced((n) => Math.min(CATALOG_TOTAL, n + Math.ceil(CATALOG_TOTAL / 120)));
    }, 500);
    return () => window.clearInterval(t);
  }, [syncRunning]);

  useEffect(() => {
    if (!syncRunning || synced < CATALOG_TOTAL) return;
    setSyncRunning(false);
    setCatalogReady(true);
    // Real-world duration: a little under the worst case planned at the start.
    setLastSync({
      finishedAt: Date.now(),
      minutes: Math.max(2, syncMinutesLeft(syncFrom, CATALOG_TOTAL) * 0.92),
      kind: syncFrom === 0 ? "full" : "changes",
      products: syncFrom === 0 ? CATALOG_TOTAL : CATALOG_TOTAL - syncFrom,
    });
    if (phase === "connecting") setActive(SETUP_STEPS.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [synced, syncRunning]);

  useEffect(() => {
    if (settingsSignal > 0 && (phase === "done" || phase === "settings")) setPhase("settings");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsSignal]);

  /** Back to step 1, logged out. Used by Disconnect, Use a different account and reinstall. */
  const resetToLogin = (message: string, openFreshLogin: boolean) => {
    setCatalogReady(false);
    setSyncRunning(false);
    setSynced(0);
    setActive(0);
    setFailed(false);
    setTag("off");
    setReconnectMode(false);
    setLoggedIn(false);
    setNotice(message);
    setPhase("login");
    if (openFreshLogin) {
      setLoginEmail("");
      setLoginKey((k) => k + 1);
      setLoginOpen(true);
    }
  };

  const afterLogin = (email: string) => {
    setLoginOpen(false);
    setLoggedIn(true);
    setAccount(email);
    setNotice(null);
    // No-access scenario: logged in, but no site has Commerce until access is granted.
    setPhase(scenario === "no-sites" && !accessGranted ? "request" : "choose");
  };

  const requestCard = (
    <RequestCard
      empty={scenario === "no-sites" && !accessGranted && loggedIn}
      account={account}
      onBack={() => setPhase(loggedIn ? "choose" : "login")}
      onSwitchAccount={() => {
        setLoggedIn(false);
        setPhase("login");
      }}
      onSent={(email) => {
        setRequestEmail(email);
        setPhase("requested");
      }}
    />
  );
  const requestedCard = (
    <RequestedCard
      email={requestEmail}
      loggedIn={loggedIn}
      onCheck={() => {
        // Prototype: access has been granted by the time the merchant checks.
        setAccessGranted(true);
        setPhase(loggedIn ? "choose" : "login");
      }}
    />
  );

  // Step states. Reinstall skips login and site picking: both show as done.
  const reconnecting = reinstall && phase === "connecting";
  const setupRunning = phase === "connecting";
  const step1: StepState = reconnecting || loggedIn ? "done" : "active";
  const step2: StepState =
    reconnecting || setupRunning ? "done" : loggedIn ? "active" : "upcoming";
  const step3: StepState = setupRunning ? "active" : "upcoming";

  const step1Content = (
    <>
      {phase === "detecting" ? <DetectingCard reinstall={reinstall} /> : null}
      {phase === "login" ? (
        <LoginCard onLogin={() => setLoginOpen(true)} onRequest={() => setPhase("request")} />
      ) : null}
      {phase === "request" ? requestCard : null}
      {phase === "requested" ? requestedCard : null}
    </>
  );
  const step2Content = (
    <>
      {phase === "choose" ? (
        <ChooseCard
          siteId={siteId}
          onSiteChange={setSiteId}
          onConnect={() => {
            setActive(0);
            setFailed(false);
            setPhase("connecting");
          }}
          onRequest={() => setPhase("request")}
        />
      ) : null}
      {phase === "request" ? requestCard : null}
      {phase === "requested" ? requestedCard : null}
    </>
  );
  const step3Content = (
    <SetupCard
      site={site}
      reinstall={reinstall}
      active={active}
      failed={failed}
      onRetry={() => {
        setRetried(true);
        setFailed(false);
      }}
      synced={synced}
      syncRunning={syncRunning}
      syncStartedAt={syncStartedAt}
      syncDoneBy={syncDoneBy}
      onContinue={() => setPhase("done")}
      onSwitchAccount={() =>
        resetToLogin("Stopped reconnecting. Log in with the account you want to use.", true)
      }
    />
  );

  const steps: StepModel[] = [
    {
      state: step1,
      summary: reconnecting ? "Connected before, no login needed" : `Logged in as ${account}`,
      onChange: setupRunning
        ? undefined
        : () => {
            setLoggedIn(false);
            setPhase("login");
          },
      content: step1Content,
    },
    {
      state: step2,
      summary: reconnecting ? `${site.name} (linked before)` : `${site.name} · Site ID ${site.siteId}`,
      onChange: setupRunning ? undefined : () => setPhase("choose"),
      content: step2Content,
    },
    { state: step3, content: step3Content },
  ];

  const body =
    phase === "settings" ? (
      <AppSettings
        site={site}
        account={account}
        tag={tag}
        onTagChange={setTag}
        synced={synced}
        total={CATALOG_TOTAL}
        syncRunning={syncRunning}
        syncStartedAt={syncStartedAt}
        syncDoneBy={syncDoneBy}
        firstSync={firstSync}
        lastSync={lastSync}
        notify={notify}
        onNotifyChange={setNotify}
        onSyncNow={() => startSync(Math.round(CATALOG_TOTAL * 0.97))}
        onBack={() => setPhase("done")}
        onDisconnect={() =>
          resetToLogin(
            `Disconnected from ${site.name} · Site ID ${site.siteId}. Log in to connect again.`,
            false
          )
        }
        onSwitchAccount={() =>
          resetToLogin(
            `Disconnected from ${account}. Log in with the account you want to use.`,
            true
          )
        }
        onChangeSite={() => {
          setCatalogReady(false);
          setSyncRunning(false);
          setSynced(0);
          setActive(0);
          setTag("off");
          setReconnectMode(false);
          setLoggedIn(true);
          setPhase("choose");
        }}
      />
    ) : phase === "done" ? (
      <DoneCard
        site={site}
        account={account}
        tag={tag}
        setTag={setTag}
        synced={synced}
        syncRunning={syncRunning}
        syncStartedAt={syncStartedAt}
        syncDoneBy={syncDoneBy}
        firstSync={firstSync}
        notify={notify}
        setNotify={setNotify}
        onSyncAgain={() => startSync(Math.round(CATALOG_TOTAL * 0.97))}
        lastSync={lastSync}
        onOpenSettings={() => setPhase("settings")}
      />
    ) : (
      <ol className="flex flex-col" aria-label="Connect steps">
        {steps.map((step, i) => (
          <TimelineStep
            key={i}
            index={i}
            state={step.state}
            summary={step.summary}
            onChange={step.onChange}
            last={i === steps.length - 1}
          >
            {step.content}
          </TimelineStep>
        ))}
      </ol>
    );

  return (
    <div className="flex flex-col gap-8">
      {notice && phase !== "done" && phase !== "settings" ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-background px-4 py-3 shadow-sm"
        >
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
          <p className="flex-1 text-sm text-foreground">{notice}</p>
          <Button
            variant="ghost"
            size="icon"
            className="size-6"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
          >
            <X className="size-3.5" strokeWidth={2} />
          </Button>
        </div>
      ) : null}
      {body}
      <LoginDialog
        key={loginKey}
        open={loginOpen}
        initialEmail={loginEmail}
        onOpenChange={setLoginOpen}
        onDone={afterLogin}
      />
    </div>
  );
}
