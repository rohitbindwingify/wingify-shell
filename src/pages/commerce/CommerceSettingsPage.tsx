/**
 * Commerce → Settings ("Account settings").
 * Tabs each have their own URL (?tab=<slug>). Only Integrations has real content; the other
 * tabs show a short placeholder. Brand logos are stood in for by neutral icons.
 *
 * Catalog enrichment (linking shopper events to catalog products) lives here too, so it
 * doesn't depend on Get started:
 *   - A "Catalog enrichment" card in Integrations shows whether it's set up, and opens it
 *     (?enrich=1). Connected analytics tiles also offer "Enrich catalog" in their ⋯ menu.
 *   - Connecting a new analytics source (?connect=<slug>&step=…) runs Details → Check data →
 *     Enrich catalog → Done. The enrich step can be skipped; the card then asks for it.
 * The enrich screen itself is the same one Get started uses (LinkEventsV4, embedded).
 */

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Blocks,
  Braces,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CodeXml,
  Code2,
  Database,
  FileText,
  FlaskConical,
  Globe,
  LineChart,
  Link2,
  MoreHorizontal,
  Package,
  PieChart,
  Plug,
  RefreshCw,
  Rows3,
  Settings,
  ShoppingCart,
  Sparkles,
  UserCircle,
  Users,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import TopBarActions from "@/components/layout/TopBarActions";
import LinkEventsV4 from "./GetStartedLinkEventsV4";
import { cn } from "@/lib/utils";

type Icon = ComponentType<{ className?: string }>;

const TABS: { slug: string; label: string; icon: Icon }[] = [
  { slug: "general-info", label: "General info", icon: Settings },
  { slug: "integrations", label: "Integrations", icon: Plug },
  { slug: "variables", label: "Variables", icon: Braces },
  { slug: "organization-members", label: "Organization members", icon: Users },
  { slug: "profile-preferences", label: "Profile preferences", icon: UserCircle },
];
const DEFAULT_TAB = "integrations";

type Kind = "catalog" | "analytics";
type Integration = {
  slug: string;
  name: string;
  icon: Icon;
  kind: Kind;
  /** connected = green pill; disabled = greyed-out Connect; available = active Connect. */
  state: "connected" | "disabled" | "available";
  connectedAt?: string;
  /** Shows the green dot before "Connected" and the ⋯ menu. */
  managed?: boolean;
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const make = (kind: Kind) => (i: Omit<Integration, "slug" | "kind">): Integration => ({ ...i, kind, slug: slugify(i.name) });

const INITIAL: Integration[] = [
  ...[
    { name: "Catalog Feed", icon: BookOpen, state: "disabled" as const },
    { name: "Shopify", icon: ShoppingCart, state: "disabled" as const },
    { name: "Shopify Markets", icon: Globe, state: "disabled" as const },
    { name: "Salesforce Commerce Cloud", icon: Building2, state: "disabled" as const },
    { name: "Prestashop", icon: Package, state: "disabled" as const },
    { name: "Magento", icon: Blocks, state: "disabled" as const },
    { name: "Catalog API", icon: CodeXml, state: "disabled" as const },
    { name: "Google Sheet", icon: Rows3, state: "connected" as const, connectedAt: "Dec 23, 11:12", managed: true },
    { name: "Manual Upload", icon: FileText, state: "disabled" as const },
  ].map(make("catalog")),
  ...[
    { name: "Google Analytics 4", icon: BarChart3, state: "disabled" as const },
    { name: "Wingify Data 360", icon: Database, state: "connected" as const },
    { name: "Piano", icon: Sparkles, state: "disabled" as const },
    { name: "Adobe analytics", icon: PieChart, state: "disabled" as const },
    { name: "Matomo", icon: LineChart, state: "disabled" as const },
    { name: "SFTP analytics feed", icon: Database, state: "available" as const },
    { name: "Random data", icon: FlaskConical, state: "connected" as const, connectedAt: "Dec 23, 11:12", managed: true },
  ].map(make("analytics")),
];

/** Steps when connecting a source. Analytics sources end by enriching the catalog. */
const CONNECT_STEPS = [
  { slug: "details", label: "Connection details" },
  { slug: "check", label: "Check the data" },
  { slug: "enrich", label: "Enrich catalog" },
] as const;
type StepSlug = (typeof CONNECT_STEPS)[number]["slug"] | "done";

/** Which analytics sources still have to be linked to the catalog. */
type Enrichment = { lastChecked: string; pending: string[] };

export default function CommerceSettingsPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab = TABS.some((t) => t.slug === requested) ? requested! : DEFAULT_TAB;

  const [integrations, setIntegrations] = useState(INITIAL);
  const [enrichment, setEnrichment] = useState<Enrichment>({ lastChecked: "today, 06:00", pending: [] });
  /** One-line confirmation after an enrich or a new connection. */
  const [notice, setNotice] = useState<string | null>(null);

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next);
  };
  const backToIntegrations = () => go({ tab: "integrations", enrich: null, connect: null, step: null });

  const connectSlug = params.get("connect");
  const connecting = integrations.find((i) => i.slug === connectSlug && i.kind === "analytics");
  const enrichOpen = params.get("enrich") === "1";

  /* Each new view starts at the top. */
  useEffect(() => {
    document.querySelector("main")?.scrollTo?.({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [connectSlug, enrichOpen, params.get("step")]); // eslint-disable-line react-hooks/exhaustive-deps

  const markConnected = (slug: string) =>
    setIntegrations((list) =>
      list.map((i) => (i.slug === slug ? { ...i, state: "connected", connectedAt: "Dec 23, just now", managed: true } : i))
    );

  if (enrichOpen) {
    return (
      <EnrichView
        allLinked={enrichment.pending.length === 0}
        onBack={backToIntegrations}
        onLive={() => {
          setEnrichment({ lastChecked: "just now", pending: [] });
          setNotice("Links saved. Every connected analytics source counts toward its products.");
          backToIntegrations();
        }}
      />
    );
  }

  if (connecting) {
    const raw = params.get("step");
    const step: StepSlug = raw === "check" || raw === "enrich" || raw === "done" ? raw : "details";
    return (
      <ConnectFlow
        source={connecting}
        step={step}
        onStep={(s) => go({ step: s })}
        onCancel={backToIntegrations}
        onConnected={() => markConnected(connecting.slug)}
        onSkipEnrich={() => {
          setEnrichment((e) => ({ ...e, pending: [...new Set([...e.pending, connecting.name])] }));
          go({ step: "done" });
        }}
        onEnriched={() => {
          setEnrichment({ lastChecked: "just now", pending: enrichment.pending.filter((n) => n !== connecting.name) });
          go({ step: "done" });
        }}
        enriched={!enrichment.pending.includes(connecting.name)}
        onFinish={() => {
          setNotice(`${connecting.name} is connected.`);
          backToIntegrations();
        }}
      />
    );
  }

  const changeTab = (slug: string) => go({ tab: slug });
  const openEnrich = () => go({ enrich: "1" });

  return (
    <div className="flex min-h-full flex-col">
      <SubCrumbs current={TABS.find((t) => t.slug === tab)!.label} />
      <Tabs value={tab} onValueChange={changeTab} className="flex flex-1 flex-col">
        <div className="bg-background px-8 pt-6">
          <h1 className="text-lg font-semibold text-foreground">Account settings</h1>
          <TabsList variant="underline" className="mt-5 flex w-full gap-8">
            {TABS.map(({ slug, label, icon: TabIcon }) => (
              <TabsTrigger key={slug} value={slug} className="gap-1.5">
                <TabIcon className="size-4" aria-hidden />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <div className="flex-1 bg-muted px-8 py-8">
          <TabsContent value="integrations" className="mt-0 flex flex-col gap-8">
            {notice && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground">
                <CheckCircle2 className="size-4 shrink-0 text-success-fg" aria-hidden />
                <span className="flex-1">{notice}</span>
                <Button variant="ghost" size="sm" onClick={() => setNotice(null)}>
                  Dismiss
                </Button>
              </div>
            )}
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              <LinkCard icon={Code2} label="API access" />
              <LinkCard icon={Database} label="SFTP Storage" />
            </div>
            <EnrichmentCard
              enrichment={enrichment}
              catalog={integrations.filter((i) => i.kind === "catalog" && i.state === "connected").map((i) => i.name)}
              analytics={integrations.filter((i) => i.kind === "analytics" && i.state === "connected").map((i) => i.name)}
              onOpen={openEnrich}
            />
            <IntegrationGroup
              title="Catalog integrations"
              items={integrations.filter((i) => i.kind === "catalog")}
              pending={enrichment.pending}
              onConnect={(i) => go({ connect: i.slug, step: "details" })}
              onEnrich={openEnrich}
            />
            <IntegrationGroup
              title="Analytics integrations"
              items={integrations.filter((i) => i.kind === "analytics")}
              pending={enrichment.pending}
              onConnect={(i) => go({ connect: i.slug, step: "details" })}
              onEnrich={openEnrich}
            />
          </TabsContent>

          {TABS.filter((t) => t.slug !== "integrations").map((t) => (
            <TabsContent key={t.slug} value={t.slug} className="mt-0">
              <Card className="p-8 shadow-none">
                <h2 className="text-base font-semibold text-foreground">{t.label}</h2>
                <p className="mt-2 text-sm text-muted-foreground">This section isn't part of the prototype yet.</p>
              </Card>
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </div>
  );
}

/* ─────────────────────────── Integrations tab ─────────────────────────── */

function LinkCard({ icon: LinkIcon, label }: { icon: Icon; label: string }) {
  return (
    <Card className="shadow-none">
      <button
        type="button"
        className="flex w-full items-center gap-3 rounded-xl px-6 py-5 text-left text-base font-medium text-foreground"
      >
        <LinkIcon className="size-4 text-muted-foreground" aria-hidden />
        <span className="flex-1">{label}</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </button>
    </Card>
  );
}

/** Whether shopper events from analytics are linked to catalog products, and the way in. */
function EnrichmentCard({
  enrichment,
  catalog,
  analytics,
  onOpen,
}: {
  enrichment: Enrichment;
  catalog: string[];
  analytics: string[];
  onOpen: () => void;
}) {
  const needsWork = enrichment.pending.length > 0;
  const list = (names: string[]) => names.join(" and ");
  return (
    <Card className="p-8 shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex max-w-3xl gap-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            <Link2 className="size-5 text-foreground" aria-hidden />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold text-foreground">Catalog enrichment</h2>
              {needsWork ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-3 py-0.5 text-sm font-medium text-warning-fg">
                  Needs your help
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-0.5 text-sm font-medium text-success-fg">
                  <span className="size-1.5 rounded-full bg-success-solid" aria-hidden />
                  Enriched
                </span>
              )}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {needsWork ? (
                <>
                  Shopper events from{" "}
                  <span className="font-medium text-foreground">{list(enrichment.pending)}</span> aren't linked to your
                  products yet, so they don't count toward each product's views, add to cart events and sales.
                </>
              ) : (
                <>
                  Product views, add to cart events and purchases from{" "}
                  <span className="font-medium text-foreground">{list(analytics)}</span> are linked to the 4,860
                  products in <span className="font-medium text-foreground">{list(catalog)}</span>.
                </>
              )}
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <RefreshCw className="size-3" aria-hidden />
              Checked every day · last check {enrichment.lastChecked}
            </p>
          </div>
        </div>
        <Button variant={needsWork ? "default" : "outline"} onClick={onOpen} className="gap-2">
          {needsWork ? "Enrich catalog" : "Review links"}
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </Card>
  );
}

function IntegrationGroup({
  title,
  items,
  pending,
  onConnect,
  onEnrich,
}: {
  title: string;
  items: Integration[];
  pending: string[];
  onConnect: (i: Integration) => void;
  onEnrich: () => void;
}) {
  return (
    <Card className="p-8 shadow-none">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {items.map((item) => (
          <IntegrationTile
            key={item.slug}
            item={item}
            needsEnrich={pending.includes(item.name)}
            onConnect={() => onConnect(item)}
            onEnrich={onEnrich}
          />
        ))}
      </div>
    </Card>
  );
}

function IntegrationTile({
  item,
  needsEnrich,
  onConnect,
  onEnrich,
}: {
  item: Integration;
  needsEnrich: boolean;
  onConnect: () => void;
  onEnrich: () => void;
}) {
  const { name, icon: TileIcon, state, connectedAt, managed, kind } = item;
  return (
    <Card className="flex min-h-[124px] min-w-0 flex-col gap-4 rounded-lg p-5 shadow-none">
      <div className="flex min-w-0 items-center gap-2.5">
        <TileIcon className="size-5 shrink-0 text-foreground" aria-hidden />
        <span className="truncate text-base font-medium text-foreground" title={name}>
          {name}
        </span>
        {managed && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="ml-auto size-7 shrink-0" aria-label={`${name} options`}>
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {kind === "analytics" && (
                <>
                  <DropdownMenuItem onSelect={onEnrich}>Enrich catalog</DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem>Edit connection</DropdownMenuItem>
              <DropdownMenuItem>Sync now</DropdownMenuItem>
              <DropdownMenuItem>Disconnect</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {state === "connected" ? (
        <div className="flex flex-col items-start gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-bg px-3 py-0.5 text-sm font-medium text-success-fg">
            {managed && <span className="size-1.5 rounded-full bg-success-solid" aria-hidden />}
            Connected
          </span>
          {connectedAt && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" aria-hidden />
              {connectedAt}
            </span>
          )}
          {needsEnrich && (
            <Button variant="link" size="sm" className="gap-1 text-xs text-foreground underline underline-offset-4" onClick={onEnrich}>
              Not linked to catalog · Enrich
              <ArrowRight className="size-3" aria-hidden />
            </Button>
          )}
        </div>
      ) : (
        <div>
          <Button
            variant="outline"
            size="sm"
            disabled={state === "disabled"}
            onClick={onConnect}
            className={cn("gap-2", state === "disabled" && "bg-muted")}
          >
            Connect
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </Card>
  );
}

/* ─────────────────────────── Enrich (from Settings) ─────────────────────────── */

/**
 * Continues the top-bar breadcrumb after "Settings".
 * Tabs page: / <open tab>. Deeper screens: / Integrations / <this screen>, where Integrations goes back.
 */
function SubCrumbs({
  current,
  parent,
}: {
  current: string;
  parent?: { label: string; onClick: () => void };
}) {
  const slash = (
    <span className="text-muted-foreground" aria-hidden>
      /
    </span>
  );
  return (
    <TopBarActions slot="context">
      <nav aria-label="Breadcrumb" data-subcrumbs className="-ml-2 flex min-w-0 items-center gap-1 text-sm">
        {parent && (
          <>
            {slash}
            <Button variant="ghost" size="sm" className="h-7 px-1.5 text-sm font-normal text-muted-foreground" onClick={parent.onClick}>
              {parent.label}
            </Button>
          </>
        )}
        {slash}
        <span className="truncate px-1 font-semibold text-foreground" aria-current="page">
          {current}
        </span>
      </nav>
    </TopBarActions>
  );
}

/** Already enriched → the "everything linked" case; a source still waiting → the usual store with fixes. */
function EnrichView({ allLinked, onBack, onLive }: { allLinked: boolean; onBack: () => void; onLive: () => void }) {
  return (
    <div className="px-12 pb-28 pt-8">
      <SubCrumbs current="Enrich catalog" parent={{ label: "Integrations", onClick: onBack }} />
      <LinkEventsV4 embedded={{ scenario: allLinked ? "healthy" : "typical", entry: "review", onBack, onLinked: () => {}, onLive, previewOpen: true, doneLabel: "Save", skipLoader: allLinked }} />
    </div>
  );
}

/* ─────────────────────────── Connect flow ─────────────────────────── */

function ConnectFlow({
  source,
  step,
  onStep,
  onCancel,
  onConnected,
  onSkipEnrich,
  onEnriched,
  enriched,
  onFinish,
}: {
  source: Integration;
  step: StepSlug;
  onStep: (s: StepSlug) => void;
  onCancel: () => void;
  onConnected: () => void;
  onSkipEnrich: () => void;
  onEnriched: () => void;
  enriched: boolean;
  onFinish: () => void;
}) {
  const current = step === "done" ? CONNECT_STEPS.length : CONNECT_STEPS.findIndex((s) => s.slug === step);
  const SourceIcon = source.icon;

  return (
    <div className="px-12 pb-28 pt-8">
      <SubCrumbs current={`Connect ${source.name}`} parent={{ label: "Integrations", onClick: onCancel }} />

      <div className="flex items-center gap-3">
        <SourceIcon className="size-6 text-foreground" aria-hidden />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Connect {source.name}</h1>
      </div>

      {/* Steps: the last one links this source's shopper events to your catalog. */}
      <ol className="mt-6 flex flex-wrap items-center gap-3 text-sm">
        {CONNECT_STEPS.map((s, i) => {
          // A skipped enrich step stays open on the last screen, not ticked.
          const skipped = step === "done" && !enriched && s.slug === "enrich";
          const done = i < current && !skipped;
          const active = i === current;
          return (
            <li key={s.slug} className="flex items-center gap-3">
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full border text-xs font-medium",
                    done && "border-foreground bg-foreground text-background",
                    active && "border-foreground text-foreground",
                    !done && !active && "border-border text-muted-foreground"
                  )}
                >
                  {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                </span>
                <span className={cn(active || done ? "font-medium text-foreground" : "text-muted-foreground")}>
                  {s.label}
                  {skipped && " · skipped"}
                </span>
              </span>
              {i < CONNECT_STEPS.length - 1 && <span className="h-px w-10 bg-border" aria-hidden />}
            </li>
          );
        })}
      </ol>

      <div className="mt-10">
        {step === "details" && <DetailsStep onCancel={onCancel} onNext={() => onStep("check")} />}
        {step === "check" && (
          <CheckStep
            onBack={() => onStep("details")}
            onNext={() => {
              onConnected();
              onStep("enrich");
            }}
          />
        )}
        {step === "enrich" && <EnrichStep source={source.name} onSkip={onSkipEnrich} onLive={onEnriched} />}
        {step === "done" && <DoneStep source={source.name} enriched={enriched} onFinish={onFinish} />}
      </div>
    </div>
  );
}

function StepFooter({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-end gap-3 border-t border-border px-8 py-5">{children}</div>;
}

function DetailsStep({ onCancel, onNext }: { onCancel: () => void; onNext: () => void }) {
  const field = (id: string, label: string, value: string, hint?: string) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} defaultValue={value} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  return (
    <Card className="max-w-3xl shadow-none">
      <div className="flex flex-col gap-6 p-8">
        <div>
          <h2 className="text-base font-semibold text-foreground">Where's your analytics feed?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            We read the daily export of shopper events from your SFTP server.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-[1fr_120px]">
          {field("host", "Host", "sftp.louisvuitton.com")}
          {field("port", "Port", "22")}
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {field("user", "Username", "lv-analytics")}
          <div className="flex flex-col gap-2">
            <Label>Sign in with</Label>
            <Select defaultValue="key">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="key">SSH key (we generate it)</SelectItem>
                <SelectItem value="password">Password</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {field("path", "Folder", "/exports/events/", "We pick up every new file in this folder.")}
      </div>
      <StepFooter>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onNext} className="gap-2">
          Check connection <ArrowRight className="size-4" aria-hidden />
        </Button>
      </StepFooter>
    </Card>
  );
}

const FOUND_EVENTS = [
  { label: "Product views", count: "10,000" },
  { label: "Add to cart", count: "4,210" },
  { label: "Purchases", count: "1,597" },
];

function CheckStep({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setChecking(false), 1400);
    return () => clearTimeout(t);
  }, []);

  return (
    <Card className="max-w-3xl shadow-none">
      <div className="flex flex-col gap-6 p-8">
        {checking ? (
          <div className="flex items-center gap-3 py-6 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" aria-hidden />
            Connecting to sftp.louisvuitton.com and reading the latest files…
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success-fg" aria-hidden />
              <div>
                <h2 className="text-base font-semibold text-foreground">Connected. Your feed looks good.</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  3 files in /exports/events/ · newest from 5 min ago. Here's what shoppers did in the last 30 days.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {FOUND_EVENTS.map((e) => (
                <div key={e.label} className="rounded-lg border border-border p-4">
                  <p className="text-sm text-muted-foreground">{e.label}</p>
                  <p className="mt-1 text-xl font-semibold text-foreground">{e.count}</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Next, we link these events to the products in your catalog, so each product gets its own numbers.
            </p>
          </>
        )}
      </div>
      <StepFooter>
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext} disabled={checking} className="gap-2">
          Next: Enrich catalog <ArrowRight className="size-4" aria-hidden />
        </Button>
      </StepFooter>
    </Card>
  );
}

function EnrichStep({ source, onSkip, onLive }: { source: string; onSkip: () => void; onLive: () => void }) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-muted px-5 py-4 text-sm">
        <span className="text-muted-foreground">
          <span className="font-medium text-foreground">{source} is connected.</span> Last step: link its events to
          your products. You can also do this later from Settings → Integrations.
        </span>
        <Button variant="outline" size="sm" onClick={onSkip}>
          Skip for now
        </Button>
      </div>
      <LinkEventsV4 embedded={{ scenario: "typical", entry: "linking", onBack: onSkip, onLinked: () => {}, onLive, previewOpen: true }} />
    </div>
  );
}

function DoneStep({ source, enriched, onFinish }: { source: string; enriched: boolean; onFinish: () => void }) {
  return (
    <Card className="max-w-3xl shadow-none">
      <div className="flex flex-col gap-4 p-8">
        <CheckCircle2 className="size-8 text-success-fg" aria-hidden />
        <h2 className="text-xl font-semibold text-foreground">{source} is connected</h2>
        <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <Check className="size-4 text-success-fg" aria-hidden /> Shopper events arrive every day from
            sftp.louisvuitton.com
          </li>
          <li className="flex items-center gap-2">
            {enriched ? (
              <>
                <Check className="size-4 text-success-fg" aria-hidden /> Events are linked to your 4,860 products
              </>
            ) : (
              <>
                <Clock className="size-4" aria-hidden /> Not linked to your catalog yet. Finish it any time from
                Settings → Integrations → Catalog enrichment.
              </>
            )}
          </li>
        </ul>
      </div>
      <StepFooter>
        <Button onClick={onFinish}>Back to integrations</Button>
      </StepFooter>
    </Card>
  );
}
