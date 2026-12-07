// @summary Stage 4 — the merchant opens Wingify Commerce in the store admin for the
// first time: a short welcome (what the app does) above the connect steps, starting
// logged out. Help and docs sit in the app bar so they are always in reach.
// Once connected the page becomes the app home.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BookOpen,
  LifeBuoy,
  Settings,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import {
  MARKETPLACE_LISTING,
  SCENARIOS,
  SHOPIFY_STORE,
  type ConnectScenario,
} from "@/data/shopifyConnect";
import ConnectFlow, { type Phase } from "./ConnectFlow";
import PrototypeBar from "./PrototypeBar";
import StoreAdminFrame, { AppMark } from "./StoreAdminFrame";

/** One icon per feature, in the order of MARKETPLACE_LISTING.features. */
const FEATURE_ICONS = [Search, SlidersHorizontal, Sparkles];

/** What the app does: one calm strip, not three loud cards. */
function WelcomeStrip() {
  return (
    <section
      className="grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      aria-label="What you get"
    >
      {MARKETPLACE_LISTING.features.map((f, i) => {
        const Icon = FEATURE_ICONS[i] ?? Sparkles;
        return (
          <div key={f.title} className="flex flex-col gap-3 p-6">
            <span className="flex size-9 items-center justify-center rounded-xl bg-muted">
              <Icon className="size-4 text-foreground" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">{f.title}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** Help and docs, pinned in the app bar so they never scroll away. */
function HelpLinks({ onSettings }: { onSettings?: () => void }) {
  return (
    <div className="ml-auto flex items-center gap-1">
      {onSettings ? (
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-muted-foreground hover:text-foreground"
          onClick={onSettings}
        >
          <Settings className="size-4" strokeWidth={1.75} aria-hidden />
          Settings
        </Button>
      ) : null}
      <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
        <LifeBuoy className="size-4" strokeWidth={1.75} aria-hidden />
        Get help
      </Button>
      <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
        <BookOpen className="size-4" strokeWidth={1.75} aria-hidden />
        Read the docs
      </Button>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
      {children}
    </p>
  );
}

export default function ShopifyAppPage() {
  const [params, setParams] = useSearchParams();
  const scenario: ConnectScenario =
    SCENARIOS.find((s) => s.value === params.get("scenario"))?.value ?? "new";
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>("detecting");
  const [settingsSignal, setSettingsSignal] = useState(0);

  // Each new screen (connected, settings, back to login) starts at the top.
  useEffect(() => {
    if (phase === "done" || phase === "settings" || phase === "login") {
      document.querySelector("[data-app-scroll]")?.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [phase]);

  const firstOpen = phase === "detecting" || phase === "login";
  const connected = phase === "done";
  const inSettings = phase === "settings";
  const showWelcome = firstOpen && scenario !== "reinstall";

  return (
    <>
      <StoreAdminFrame
        appInstalled
        title={
          <>
            <AppMark />
            <span className="text-sm font-medium text-foreground">Wingify Commerce</span>
            <HelpLinks
              onSettings={
                connected || inSettings ? () => setSettingsSignal((n) => n + 1) : undefined
              }
            />
          </>
        }
      >
        <div className="mx-auto w-full max-w-3xl px-8 pb-32 pt-10">
          <header className="flex items-center gap-5">
            <AppMark className="size-14 rounded-2xl shadow-sm" />
            <div className="min-w-0 space-y-1">
              <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">
                {inSettings
                  ? "Settings"
                  : connected
                  ? "Wingify Commerce"
                  : scenario === "reinstall"
                    ? "Welcome back to Wingify Commerce"
                    : "Welcome to Wingify Commerce"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {inSettings
                  ? `Manage how ${SHOPIFY_STORE.name} connects to Wingify Commerce.`
                  : connected
                  ? `Search, merchandising and recommendations for ${SHOPIFY_STORE.name}.`
                  : scenario === "reinstall"
                    ? `${SHOPIFY_STORE.name} was connected before, so we're reconnecting it for you.`
                    : `Connect ${SHOPIFY_STORE.name} in about a minute. Your catalog then syncs in the background, usually in about 40 minutes. Large catalogs can take up to 3 hours.`}
              </p>
            </div>
          </header>

          {showWelcome ? (
            <div className="mt-8 space-y-3">
              <SectionLabel>What you get</SectionLabel>
              <WelcomeStrip />
            </div>
          ) : null}

          <div className="mt-10 space-y-5">
            {connected || inSettings ? null : <SectionLabel>Connect your store</SectionLabel>}
            <ConnectFlow
              key={`${scenario}-${run}`}
              scenario={scenario}
              onPhaseChange={setPhase}
              settingsSignal={settingsSignal}
            />
          </div>
        </div>
      </StoreAdminFrame>
      <PrototypeBar
        scenario={scenario}
        onScenario={(s) => {
          const next = new URLSearchParams(params);
          next.set("scenario", s);
          setParams(next, { replace: true });
        }}
        onRestart={() => setRun((n) => n + 1)}
      />
    </>
  );
}
