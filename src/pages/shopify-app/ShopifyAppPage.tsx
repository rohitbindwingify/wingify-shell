// @summary Stage 3 — the merchant opens Wingify Commerce in the store admin for the
// first time: a short welcome (what the app does) on the same screen as the
// connection, starting logged out. Once connected the page becomes the app home.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BookOpen,
  LifeBuoy,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import {
  CONNECT_DESIGNS,
  MARKETPLACE_LISTING,
  SCENARIOS,
  type ConnectDesign,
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

/** Help and docs. Always on screen; where it sits depends on the design option. */
function HelpLinks({ layout }: { layout: "bar" | "stack" | "inline" }) {
  if (layout === "bar") {
    return (
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="sm" className="gap-1.5">
          <LifeBuoy className="size-4" strokeWidth={1.75} aria-hidden />
          Get help
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5">
          <BookOpen className="size-4" strokeWidth={1.75} aria-hidden />
          Read the docs
        </Button>
      </div>
    );
  }
  if (layout === "stack") {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-foreground">Need a hand?</p>
        <div className="flex flex-col items-start gap-2">
          <Button variant="outline" size="sm" className="gap-1.5">
            <LifeBuoy className="size-4" strokeWidth={1.75} aria-hidden />
            Contact support
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5">
            <BookOpen className="size-4" strokeWidth={1.75} aria-hidden />
            Read the setup guide
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="mr-auto text-sm text-muted-foreground">
        Stuck on a step? Our team usually replies within a few hours.
      </p>
      <Button variant="outline" size="sm" className="gap-1.5">
        <BookOpen className="size-4" strokeWidth={1.75} aria-hidden />
        Read the setup guide
      </Button>
      <Button variant="secondary" size="sm" className="gap-1.5">
        <LifeBuoy className="size-4" strokeWidth={1.75} aria-hidden />
        Contact support
      </Button>
    </div>
  );
}

export default function ShopifyAppPage() {
  const [params, setParams] = useSearchParams();
  const scenario: ConnectScenario =
    SCENARIOS.find((s) => s.value === params.get("scenario"))?.value ?? "new";
  const design: ConnectDesign =
    CONNECT_DESIGNS.find((d) => d.value === params.get("design"))?.value ?? "timeline";
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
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
            {design === "timeline" ? <HelpLinks layout="bar" /> : null}
          </>
        }
      >
        <div
          className={
            design === "rail"
              ? "mx-auto w-full max-w-6xl px-8 pb-32 pt-10"
              : "mx-auto w-full max-w-4xl px-8 pb-32 pt-10"
          }
        >
          <div className="flex flex-col gap-8">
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
              design={design}
              help={<HelpLinks layout="stack" />}
              onPhaseChange={setPhase}
            />
          </div>
        </div>
        {design === "checklist" ? (
          <div className="sticky bottom-0 border-t border-border bg-background/95 backdrop-blur">
            <div className="mx-auto w-full max-w-4xl px-8 py-3">
              <HelpLinks layout="inline" />
            </div>
          </div>
        ) : null}
      </StoreAdminFrame>
      <PrototypeBar
        scenario={scenario}
        onScenario={(s) => setParam("scenario", s)}
        design={design}
        onDesign={(d) => setParam("design", d)}
        raised={design === "checklist"}
        onRestart={() => setRun((n) => n + 1)}
      />
    </>
  );
}
