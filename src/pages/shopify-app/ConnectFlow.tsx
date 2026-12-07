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
import { cn } from "@/lib/utils";
import wordmarkUrl from "@/assets/wingify-wordmark.png";
import {
  COMMERCE_SITES,
  CONNECT_ERROR,
  SETUP_STEPS,
  SHOPIFY_STORE,
  SIGNED_IN_AS,
  type CommerceSite,
  type ConnectScenario,
} from "@/data/shopifyConnect";

export type Phase =
  | "detecting"
  | "login"
  | "choose"
  | "request"
  | "requested"
  | "connecting"
  | "done";

const STAGES = ["Log in", "Pick site", "Automatic setup"] as const;

function stageIndex(phase: Phase) {
  if (phase === "choose") return 1;
  if (phase === "connecting") return 2;
  if (phase === "done") return 3;
  return 0;
}

function Spinner({ className }: { className?: string }) {
  return (
    <RefreshCw
      className={cn("size-4 animate-spin text-muted-foreground", className)}
      strokeWidth={1.75}
      aria-hidden
    />
  );
}

function Stepper({ phase }: { phase: Phase }) {
  const current = stageIndex(phase);
  return (
    <ol className="flex flex-wrap items-center gap-3" aria-label="Progress">
      {STAGES.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex items-center gap-3">
            <span
              className={cn(
                "flex items-center gap-2 text-sm",
                active || done ? "text-foreground" : "text-muted-foreground"
              )}
              aria-current={active ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full border text-[11px] font-medium",
                  done
                    ? "border-foreground bg-foreground text-background"
                    : active
                      ? "border-foreground text-foreground"
                      : "border-border text-muted-foreground"
                )}
              >
                {done ? <Check className="size-3" strokeWidth={2.5} /> : i + 1}
              </span>
              <span className={cn(active && "font-medium")}>{label}</span>
            </span>
            {i < STAGES.length - 1 ? (
              <span className="h-px w-8 bg-border" aria-hidden />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function DetectingCard({ reinstall }: { reinstall: boolean }) {
  return (
    <Card className="shadow-none">
      <CardContent className="flex flex-col gap-5 p-8" aria-busy="true">
        <div className="flex items-center gap-3">
          <Spinner />
          <p className="text-sm text-foreground">
            {reinstall
              ? "Found an earlier link for this store. Reconnecting…"
              : `Checking ${SHOPIFY_STORE.domain}…`}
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
    <Card className="shadow-none">
      <CardContent className="flex flex-col items-start gap-6 p-8">
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">
            Connect your Wingify Commerce account
          </h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            Log in with your usual Wingify Commerce account and pick the site
            for this store. We already know which store this is — there's
            nothing to copy or type.
          </p>
        </div>
        <div className="flex w-full items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
          <span className="text-xs text-muted-foreground">This store</span>
          <span className="truncate text-sm font-medium text-foreground">
            {SHOPIFY_STORE.domain}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button onClick={onLogin} className="gap-1.5">
            Log in to Wingify Commerce
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
          <Button variant="link" className="h-auto p-0" onClick={onRequest}>
            No account? Request access
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Wingify login window (a popup over the store admin, not a new tab). */
function LoginDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const [email, setEmail] = useState(SIGNED_IN_AS);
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
    const t = window.setTimeout(onDone, 1000);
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
              You'll come straight back to your store. Nothing else to open.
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
                placeholder="Any value works in this prototype"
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
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              disabled={busy}
              onClick={() => setBusy(true)}
            >
              Log in with SSO
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SiteOption({ site, selected }: { site: CommerceSite; selected: boolean }) {
  const blocked = Boolean(site.blockedReason);
  return (
    <Label
      htmlFor={`site-${site.id}`}
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3.5 font-normal transition-colors",
        blocked
          ? "cursor-not-allowed border-border opacity-60"
          : "cursor-pointer hover:border-border-hover",
        selected && !blocked ? "border-foreground" : "border-border"
      )}
    >
      <RadioGroupItem
        id={`site-${site.id}`}
        value={site.id}
        disabled={blocked}
        className="mt-0.5"
      />
      <span className="min-w-0 flex-1">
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
          {site.blockedReason ? ` · ${site.blockedReason}` : ""}
        </span>
      </span>
    </Label>
  );
}

function ChooseCard({
  siteId,
  onSiteChange,
  onConnect,
  onRequest,
  onLogout,
}: {
  siteId: string;
  onSiteChange: (id: string) => void;
  onConnect: () => void;
  onRequest: () => void;
  onLogout: () => void;
}) {
  const site = COMMERCE_SITES.find((s) => s.id === siteId);
  return (
    <Card className="shadow-none">
      <CardHeader className="gap-1 p-8 pb-5">
        <CardTitle className="text-lg">Pick the site for this store</CardTitle>
        <CardDescription>
          Logged in as {SIGNED_IN_AS}.{" "}
          <Button variant="link" className="h-auto p-0 text-sm" onClick={onLogout}>
            Not you?
          </Button>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 p-8 pt-0">
        <RadioGroup
          value={siteId}
          onValueChange={onSiteChange}
          className="gap-2.5"
          aria-label="Wingify Commerce site"
        >
          {COMMERCE_SITES.map((s) => (
            <SiteOption key={s.id} site={s} selected={s.id === siteId} />
          ))}
        </RadioGroup>
        <div className="flex flex-wrap items-center gap-4">
          <Button onClick={onConnect} disabled={!site} className="gap-1.5">
            Connect to {site?.name ?? "site"}
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
          <Button variant="link" className="h-auto p-0" onClick={onRequest}>
            My site isn't listed
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function RequestCard({
  empty,
  onBack,
  onSent,
}: {
  empty: boolean;
  onBack: () => void;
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
    <Card className="shadow-none">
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
              ? `${SIGNED_IN_AS} has no site with Wingify Commerce turned on. Ask our team to set one up — it usually takes a business day.`
              : "Tell us where to reach you and we'll set up Wingify Commerce for this store. You'll connect it here in one click afterwards."}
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
          {empty ? null : (
            <Button variant="ghost" onClick={onBack} disabled={sending}>
              Back
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function RequestedCard({ email, onCheck }: { email: string; onCheck: () => void }) {
  return (
    <Card className="shadow-none">
      <CardContent className="flex flex-col items-start gap-6 p-8">
        <Badge tone="amber" size="md">
          <Clock className="size-3" strokeWidth={2} aria-hidden />
          Access pending
        </Badge>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">Request sent</h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            We'll email {email} when your access is ready — usually within one
            business day. Then come back to this app: log in once and the store
            connects.
          </p>
        </div>
        <Button variant="outline" onClick={onCheck} className="gap-1.5">
          <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />
          Check again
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
}: {
  site: CommerceSite;
  reinstall: boolean;
  active: number;
  failed: boolean;
  onRetry: () => void;
}) {
  return (
    <Card className="shadow-none">
      <CardHeader className="gap-1 p-8 pb-5">
        <CardTitle className="text-lg">
          {reinstall ? `Reconnecting to ${site.name}` : `Setting up ${site.name}`}
        </CardTitle>
        <CardDescription>
          {reinstall
            ? "This store was connected before, so there's no login and nothing to pick."
            : "This runs by itself and takes under a minute. You can leave this page."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 p-8 pt-0">
        <ol className="space-y-1" aria-live="polite">
          {SETUP_STEPS.map((step, i) => {
            const state =
              i < active ? "done" : i === active ? (failed ? "failed" : "running") : "pending";
            const label =
              step.id === "link" && reinstall ? "Reconnect store to site" : step.label;
            return (
              <li key={step.id} className="flex items-start gap-3 py-2">
                <StepIcon state={state} />
                <div className="min-w-0 pt-0.5">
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
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>

        {failed ? (
          <div role="alert" className="space-y-4 rounded-xl border border-border bg-muted/40 p-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="cherry" size="md">
                  Setup paused
                </Badge>
                <p className="text-sm font-medium text-foreground">{CONNECT_ERROR.title}</p>
              </div>
              <p className="text-sm text-muted-foreground">{CONNECT_ERROR.cause}</p>
              <p className="text-sm text-muted-foreground">{CONNECT_ERROR.action}</p>
              <p className="font-mono text-xs text-muted-foreground">
                Code: {CONNECT_ERROR.code}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={onRetry} className="gap-1.5">
                <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden />
                Retry
              </Button>
              <Button variant="ghost">Contact support</Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function DoneCard({ site }: { site: CommerceSite }) {
  const [tag, setTag] = useState<"off" | "opened" | "on">("off");

  return (
    <div className="flex flex-col gap-6">
      <Card className="shadow-none">
        <CardContent className="flex flex-col gap-6 p-8">
          <div className="flex items-start gap-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
              <Check className="size-5" strokeWidth={2.5} aria-hidden />
            </span>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-foreground">
                {SHOPIFY_STORE.name} is connected
              </h2>
              <p className="text-sm text-muted-foreground">
                Products and storefront events now flow to Wingify Commerce on
                their own. Reinstalling the app reconnects it automatically.
              </p>
            </div>
          </div>
          <Separator />
          <dl className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
            {[
              ["Wingify Commerce site", `${site.name} · Site ID ${site.siteId}`],
              ["Account", SIGNED_IN_AS],
              ["Catalog", "1,248 products synced"],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="truncate text-sm font-medium text-foreground">{v}</dd>
              </div>
            ))}
            <div>
              <dt className="text-xs text-muted-foreground">Event tracking</dt>
              <dd className="pt-0.5">
                <Badge tone="green" size="md">
                  Active
                </Badge>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardContent className="flex flex-wrap items-center justify-between gap-5 p-8">
          <div className="min-w-0 max-w-md space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-foreground">
                {tag === "on" ? "Storefront tag is on" : "One thing left: turn on the storefront tag"}
              </p>
              <Badge tone={tag === "on" ? "green" : "amber"} size="sm">
                {tag === "on" ? "On" : "Needs one Save"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {tag === "on"
                ? "Search and recommendations can now show on every storefront page."
                : "We've switched the Wingify Commerce block on in your theme. The store only applies it after you press Save in the theme editor."}
            </p>
          </div>
          {tag === "off" ? (
            <Button variant="outline" className="gap-1.5" onClick={() => setTag("opened")}>
              Open theme editor
              <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden />
            </Button>
          ) : tag === "opened" ? (
            <Button variant="outline" onClick={() => setTag("on")}>
              I've pressed Save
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
        <Button variant="ghost">App settings</Button>
      </div>
    </div>
  );
}

export default function ConnectFlow({
  scenario,
  onPhaseChange,
}: {
  scenario: ConnectScenario;
  onPhaseChange?: (phase: Phase) => void;
}) {
  const reinstall = scenario === "reinstall";

  const [phase, setPhase] = useState<Phase>("detecting");
  const [loginOpen, setLoginOpen] = useState(false);
  const [accessGranted, setAccessGranted] = useState(false);
  const [siteId, setSiteId] = useState(
    COMMERCE_SITES.find((s) => s.matchesStore)?.id ?? ""
  );
  const [requestEmail, setRequestEmail] = useState(SHOPIFY_STORE.ownerEmail);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);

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

  // Automatic setup: link · token · pixel · first sync.
  useEffect(() => {
    if (phase !== "connecting" || failed) return;
    if (active >= SETUP_STEPS.length) {
      const t = window.setTimeout(() => setPhase("done"), 500);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(
      () => {
        if (scenario === "error" && !retried && SETUP_STEPS[active].id === "token") {
          setFailed(true);
        } else {
          setActive((n) => n + 1);
        }
      },
      SETUP_STEPS[active].id === "sync" ? 1600 : 1000
    );
    return () => window.clearTimeout(t);
  }, [phase, active, failed, scenario, retried]);

  const afterLogin = () => {
    setLoginOpen(false);
    // No-access scenario: logged in, but no site has Commerce until access is granted.
    setPhase(scenario === "no-sites" && !accessGranted ? "request" : "choose");
  };

  return (
    <div className="flex flex-col gap-8">
      <Stepper phase={phase} />

      {phase === "detecting" ? <DetectingCard reinstall={reinstall} /> : null}

      {phase === "login" ? (
        <LoginCard onLogin={() => setLoginOpen(true)} onRequest={() => setPhase("request")} />
      ) : null}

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
          onLogout={() => setPhase("login")}
        />
      ) : null}

      {phase === "request" ? (
        <RequestCard
          empty={scenario === "no-sites" && !accessGranted}
          onBack={() => setPhase("login")}
          onSent={(email) => {
            setRequestEmail(email);
            setPhase("requested");
          }}
        />
      ) : null}

      {phase === "requested" ? (
        <RequestedCard
          email={requestEmail}
          onCheck={() => {
            // Prototype: access has been granted by the time the merchant checks.
            setAccessGranted(true);
            setPhase("login");
          }}
        />
      ) : null}

      {phase === "connecting" ? (
        <SetupCard
          site={site}
          reinstall={reinstall}
          active={active}
          failed={failed}
          onRetry={() => {
            setRetried(true);
            setFailed(false);
          }}
        />
      ) : null}

      {phase === "done" ? <DoneCard site={site} /> : null}

      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} onDone={afterLogin} />
    </div>
  );
}
