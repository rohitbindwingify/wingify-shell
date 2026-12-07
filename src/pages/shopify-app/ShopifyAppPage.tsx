// @summary Stage 3 — the merchant opens Wingify Commerce in the store admin for the
// first time: a short welcome (what the app does) on the same screen as the
// connection, starting logged out. Once connected the page becomes the app home.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, Sparkles } from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  MARKETPLACE_LISTING,
  SCENARIOS,
  type ConnectScenario,
} from "@/data/shopifyConnect";
import ConnectFlow, { type Phase } from "./ConnectFlow";
import PrototypeBar from "./PrototypeBar";
import StoreAdminFrame, { AppMark } from "./StoreAdminFrame";

/** One icon per feature, in the order of MARKETPLACE_LISTING.features. */
const FEATURE_ICONS = [Search, SlidersHorizontal, Sparkles];

function WelcomeStrip() {
  return (
    <section className="grid gap-3 sm:grid-cols-3" aria-label="What you get">
      {MARKETPLACE_LISTING.features.map((f, i) => {
        const Icon = FEATURE_ICONS[i] ?? Sparkles;
        return (
        <div key={f.title} className="space-y-1 rounded-xl border border-border bg-background px-5 py-4">
          <span className="mb-3 flex size-8 items-center justify-center rounded-lg bg-muted">
            <Icon className="size-4 text-foreground" strokeWidth={1.75} aria-hidden />
          </span>
          <p className="text-sm font-medium text-foreground">{f.title}</p>
          <p className="text-xs text-muted-foreground">{f.body}</p>
        </div>
        );
      })}
    </section>
  );
}

function AppAside() {
  return (
    <div className="flex flex-col gap-6">
      <Card className="shadow-none">
        <CardContent className="space-y-2 p-6">
          <p className="text-sm font-medium text-foreground">What happens next</p>
          <ol className="list-decimal space-y-1.5 pl-4 text-sm text-muted-foreground">
            <li>Log in to Wingify Commerce</li>
            <li>Pick the site for this store</li>
            <li>We sync your catalog and turn on tracking</li>
            <li>Press Save once in the theme editor</li>
          </ol>
        </CardContent>
      </Card>
      <Card className="shadow-none">
        <CardContent className="space-y-2 p-6">
          <p className="text-sm font-medium text-foreground">Need a hand?</p>
          <p className="text-sm text-muted-foreground">
            Our team can walk you through setup in a 15-minute call.
          </p>
          <Button variant="link" className="h-auto p-0 text-sm">
            Contact support
          </Button>
          <Button variant="link" className="block h-auto p-0 text-sm">
            Read the documentation
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ShopifyAppPage() {
  const [params, setParams] = useSearchParams();
  const scenario: ConnectScenario =
    SCENARIOS.find((s) => s.value === params.get("scenario"))?.value ?? "new";
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>("detecting");

  const firstOpen = phase === "detecting" || phase === "login";
  const connected = phase === "done";

  return (
    <>
      <StoreAdminFrame
        appInstalled
        title={
          <>
            <AppMark />
            <span className="text-sm font-medium text-foreground">Wingify Commerce</span>
          </>
        }
      >
        <div className="mx-auto grid w-full max-w-5xl gap-8 px-8 pb-32 pt-10 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="flex flex-col gap-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {connected ? "Wingify Commerce" : "Welcome to Wingify Commerce"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {connected
                  ? "Your store is connected. Here's where things stand."
                  : "Thanks for installing. Connect your account and we'll set up the rest in about a minute."}
              </p>
            </div>
            {firstOpen && scenario !== "reinstall" ? <WelcomeStrip /> : null}
            <ConnectFlow
              key={`${scenario}-${run}`}
              scenario={scenario}
              onPhaseChange={setPhase}
            />
          </div>
          {connected ? null : <AppAside />}
        </div>
      </StoreAdminFrame>
      <PrototypeBar
        scenario={scenario}
        onScenario={(s) => setParams({ scenario: s }, { replace: true })}
        onRestart={() => setRun((n) => n + 1)}
      />
    </>
  );
}
