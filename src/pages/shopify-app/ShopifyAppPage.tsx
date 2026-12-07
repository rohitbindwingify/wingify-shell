// @summary Standalone prototype: Wingify Commerce onboarding inside a store admin.
// Not part of the Wingify shell — a generic, unbranded store-admin frame with the
// Wingify Commerce app embedded. A floating prototype bar switches scenarios.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BarChart3,
  Bell,
  FileText,
  Globe,
  Home,
  Megaphone,
  Monitor,
  Package,
  Percent,
  Puzzle,
  RefreshCw,
  Search,
  Settings,
  ShoppingCart,
  Users,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  SCENARIOS,
  SHOPIFY_STORE,
  STORE_ADMIN_CHANNELS,
  STORE_ADMIN_NAV,
  type ConnectScenario,
} from "@/data/shopifyConnect";
import ConnectFlow from "./ConnectFlow";

const NAV_ICONS: Record<(typeof STORE_ADMIN_NAV)[number], typeof Home> = {
  Home,
  Orders: ShoppingCart,
  Products: Package,
  Customers: Users,
  Marketing: Megaphone,
  Discounts: Percent,
  Content: FileText,
  Markets: Globe,
  Analytics: BarChart3,
};

function AdminNavItem({
  label,
  icon: Icon,
  active,
}: {
  label: string;
  icon: typeof Home;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px]",
        active
          ? "bg-background/15 font-medium text-background"
          : "text-background/75"
      )}
    >
      <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      {label}
    </div>
  );
}

function StoreAdminSidebar() {
  return (
    <aside className="flex w-60 shrink-0 flex-col bg-foreground px-3 pb-4 pt-3">
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Store admin">
        {STORE_ADMIN_NAV.map((label) => (
          <AdminNavItem key={label} label={label} icon={NAV_ICONS[label]} />
        ))}
        <p className="mt-5 px-2.5 pb-1 text-[11px] font-medium text-background/50">
          Sales channels
        </p>
        {STORE_ADMIN_CHANNELS.map((label) => (
          <AdminNavItem key={label} label={label} icon={Monitor} />
        ))}
        <p className="mt-5 px-2.5 pb-1 text-[11px] font-medium text-background/50">
          Apps
        </p>
        <AdminNavItem label="Wingify Commerce" icon={Puzzle} active />
      </nav>
      <AdminNavItem label="Settings" icon={Settings} />
    </aside>
  );
}

function StoreAdminTopBar() {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-4 bg-foreground px-4">
      <div className="flex w-56 items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md bg-background/15 text-xs font-semibold text-background">
          S
        </span>
        <span className="text-sm font-medium text-background">Store admin</span>
      </div>
      <div className="flex h-8 w-full max-w-md items-center gap-2 rounded-md bg-background/10 px-3 text-[13px] text-background/60">
        <Search className="size-3.5" strokeWidth={1.75} aria-hidden />
        Search
      </div>
      <div className="flex w-56 items-center justify-end gap-3">
        <Bell className="size-4 text-background/75" strokeWidth={1.75} aria-hidden />
        <span className="flex items-center gap-2 rounded-md bg-background/10 px-2 py-1 text-[13px] text-background">
          <span className="flex size-5 items-center justify-center rounded bg-background/20 text-[10px] font-semibold">
            TS
          </span>
          {SHOPIFY_STORE.name}
        </span>
      </div>
    </header>
  );
}

function AppAside() {
  return (
    <div className="flex flex-col gap-6">
      <Card className="shadow-none">
        <CardContent className="space-y-2 p-6">
          <p className="text-sm font-medium text-foreground">
            Why connect Wingify Commerce?
          </p>
          <p className="text-sm text-muted-foreground">
            Search, merchandising and product recommendations on your
            storefront, powered by your catalog and shopper behaviour.
          </p>
          <Button variant="link" className="h-auto p-0 text-sm">
            Read the documentation
          </Button>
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
        </CardContent>
      </Card>
    </div>
  );
}

function PrototypeBar({
  scenario,
  onScenario,
  onRestart,
}: {
  scenario: ConnectScenario;
  onScenario: (s: ConnectScenario) => void;
  onRestart: () => void;
}) {
  return (
    <div className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 shadow-lg">
      <Label htmlFor="proto-scenario" className="text-xs text-muted-foreground">
        Prototype
      </Label>
      <Select value={scenario} onValueChange={(v) => onScenario(v as ConnectScenario)}>
        <SelectTrigger id="proto-scenario" className="h-8 w-[200px] text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SCENARIOS.map((s) => (
            <SelectItem key={s.value} value={s.value} className="text-xs">
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={onRestart}>
        <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden />
        Restart
      </Button>
    </div>
  );
}

export default function ShopifyAppPage() {
  const [params, setParams] = useSearchParams();
  const scenario: ConnectScenario =
    SCENARIOS.find((s) => s.value === params.get("scenario"))?.value ?? "new";
  const [run, setRun] = useState(0);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-foreground">
      <StoreAdminTopBar />
      <div className="flex min-h-0 flex-1">
        <StoreAdminSidebar />
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-tl-xl bg-muted">
          <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border bg-background px-5">
            <span className="flex size-6 items-center justify-center rounded-md bg-foreground text-[11px] font-semibold text-background">
              W
            </span>
            <span className="text-sm font-medium text-foreground">Wingify Commerce</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto grid w-full max-w-5xl gap-8 px-8 py-10 lg:grid-cols-[minmax(0,1fr)_280px]">
              <div className="flex flex-col gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Set up Wingify Commerce
                </h1>
                <p className="mb-6 text-sm text-muted-foreground">
                  Connect this store in about a minute. Nothing to copy or paste.
                </p>
                <ConnectFlow key={`${scenario}-${run}`} scenario={scenario} />
              </div>
              <AppAside />
            </div>
          </div>
        </main>
      </div>
      <PrototypeBar
        scenario={scenario}
        onScenario={(s) => setParams({ scenario: s }, { replace: true })}
        onRestart={() => setRun((n) => n + 1)}
      />
    </div>
  );
}
