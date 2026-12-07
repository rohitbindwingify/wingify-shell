// @summary Stage 3 — Install from the App Store lands on Settings › Apps with the
// "Install app" modal: the app, the access it needs (expandable), Cancel / Install.
// Install opens the app's first-open screen. (The reference's identity-verification
// error is intentionally left out.)
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  ChevronLeft,
  FileText,
  Globe,
  Home,
  LayoutGrid,
  Package,
  Percent,
  RefreshCw,
  Search,
  Settings,
  ShoppingCart,
  TrendingUp,
  Users,
  X,
} from "@/components/icons/protoLucide";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  INSTALL_SCOPES,
  INSTALLED_APPS,
  SHOPIFY_APP_PATH,
  SHOPIFY_STORE,
  SIGNED_IN_AS,
  STORE_SETTINGS_NAV,
} from "@/data/shopifyConnect";
import PrototypeBar from "./PrototypeBar";
import { AppMark, OtherAppMark } from "./StoreAdminFrame";

const RAIL_ICONS = [Search, Home, ShoppingCart, Package, Users, TrendingUp, Percent, FileText, Globe, BarChart3];

function IconRail() {
  return (
    <aside className="flex w-14 shrink-0 flex-col items-center gap-1 py-4">
      <span className="mb-4 flex size-7 items-center justify-center rounded-md bg-background/15 text-xs font-semibold text-background">
        S
      </span>
      {RAIL_ICONS.map((Icon, i) => (
        <span key={i} className="flex size-9 items-center justify-center text-background/55">
          <Icon className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
      ))}
      <span className="flex size-9 items-center justify-center text-background/55">
        <LayoutGrid className="size-4" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="mt-auto flex flex-col items-center gap-2">
        <span className="flex size-9 items-center justify-center rounded-lg bg-background/15 text-background">
          <Settings className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
        <Bell className="size-4 text-background/55" strokeWidth={1.75} aria-hidden />
        <span className="mt-2 flex size-6 items-center justify-center rounded bg-background/20 text-[9px] font-semibold text-background">
          TS
        </span>
      </div>
    </aside>
  );
}

function SettingsNav() {
  return (
    <aside className="flex w-72 shrink-0 flex-col py-4 pr-3">
      <p className="flex items-center gap-2 px-3 text-sm font-medium text-background">
        <ChevronLeft className="size-4" strokeWidth={1.75} aria-hidden />
        Settings
      </p>
      <div className="mx-1 mt-4 flex h-9 items-center gap-2 rounded-lg bg-background/10 px-3 text-sm text-background/55">
        <Search className="size-4" strokeWidth={1.75} aria-hidden />
        Search settings
      </div>

      <div className="mt-5 space-y-0.5 border-b border-background/10 px-3 pb-4">
        <p className="text-sm text-background/80">Test Organization</p>
        <p className="text-xs text-background/50">3 stores</p>
        <p className="flex items-center gap-2 pt-3 text-sm text-background/80">
          <Users className="size-4" strokeWidth={1.75} aria-hidden />
          Users
        </p>
      </div>

      <div className="flex items-center justify-between px-3 pt-4">
        <div className="min-w-0">
          <p className="text-sm text-background/80">{SHOPIFY_STORE.name}</p>
          <p className="truncate text-xs text-background/50">{SHOPIFY_STORE.domain}</p>
        </div>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-background/20 text-[10px] font-semibold text-background">
          TS
        </span>
      </div>

      <nav className="mt-3 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto" aria-label="Settings">
        {STORE_SETTINGS_NAV.map((label) => (
          <span
            key={label}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm",
              label === "Apps"
                ? "bg-background/15 font-medium text-background"
                : "text-background/75"
            )}
          >
            {label}
          </span>
        ))}
      </nav>

      <div className="mt-3 flex items-center gap-3 border-t border-background/10 px-3 pt-4">
        <span className="flex size-8 items-center justify-center rounded-full bg-background/20 text-[11px] font-semibold text-background">
          SO
        </span>
        <div className="min-w-0">
          <p className="text-sm text-background">Store owner</p>
          <p className="truncate text-xs text-background/55">{SIGNED_IN_AS}</p>
        </div>
      </div>
    </aside>
  );
}

function AppsSettingsPage() {
  return (
    <div className="flex h-full flex-col px-6 pt-4">
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" className="rounded-full">
          Develop apps
        </Button>
        <Button size="sm" className="rounded-full">
          App Store
        </Button>
      </div>
      <div className="mx-auto w-full max-w-4xl space-y-6 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Apps</h1>
        <Card className="shadow-none">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <div className="flex gap-1 text-sm">
              {["All", "Installed", "Uninstalled"].map((t) => (
                <span
                  key={t}
                  className={cn(
                    "rounded-lg px-3 py-1.5",
                    t === "Installed" ? "bg-muted font-medium text-foreground" : "text-muted-foreground"
                  )}
                >
                  {t}
                </span>
              ))}
            </div>
            <Search className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden />
          </div>
          {INSTALLED_APPS.map((a) => (
            <div key={a.name} className="flex items-center gap-3 px-5 py-4">
              <OtherAppMark initials={a.initials} />
              <span className="flex-1 text-sm text-foreground">{a.name}</span>
              <span className="text-sm text-muted-foreground">Installed 3 days ago</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

export default function InstallPage() {
  const navigate = useNavigate();
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (!installing) return;
    const t = window.setTimeout(() => navigate(SHOPIFY_APP_PATH), 1400);
    return () => window.clearTimeout(t);
  }, [installing, navigate]);

  const cancel = () => navigate("/shopify-app/marketplace");

  return (
    <>
      <div className="flex h-screen overflow-hidden bg-foreground">
        <IconRail />
        <SettingsNav />
        <main className="my-2 mr-2 min-w-0 flex-1 overflow-hidden rounded-xl bg-background">
          <AppsSettingsPage />
        </main>
      </div>

      <Dialog open onOpenChange={(o) => !o && !installing && cancel()}>
        <DialogContent className="max-w-xl gap-0 rounded-2xl p-0 sm:rounded-2xl [&>button:last-child]:hidden">
          <div className="flex items-center justify-between px-6 pb-2 pt-5">
            <DialogTitle className="font-sans text-base font-medium">Install app</DialogTitle>
            <DialogClose asChild>
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-full"
                aria-label="Close"
                disabled={installing}
              >
                <X className="size-4" strokeWidth={2} />
              </Button>
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">
            Review what Wingify Commerce can access before installing it.
          </DialogDescription>

          <div className="flex flex-col gap-5 px-6 pb-6 pt-4">
            <div className="flex items-center gap-3">
              <AppMark className="size-11 rounded-lg" />
              <div>
                <p className="text-sm font-medium text-foreground">Wingify Commerce</p>
                <p className="text-sm text-muted-foreground">Wingify</p>
              </div>
            </div>

            <p className="text-sm font-medium text-foreground">This app needs access to:</p>

            <Accordion type="multiple" className="overflow-hidden rounded-xl border border-border">
              {INSTALL_SCOPES.map((s, i) => (
                <AccordionItem
                  key={s.title}
                  value={s.title}
                  className={cn(i === INSTALL_SCOPES.length - 1 && "border-b-0")}
                >
                  <AccordionTrigger className="px-4 py-3.5 text-left hover:no-underline">
                    <span className="space-y-1">
                      <span className="block text-sm font-medium text-foreground">{s.title}</span>
                      <span className="block text-sm font-normal text-muted-foreground">
                        {s.summary}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="px-4">
                    <ul className="list-disc space-y-1.5 pl-4 text-muted-foreground">
                      {s.details.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>

            <p className="text-sm text-muted-foreground">
              Why do apps need data access? Check the developer's{" "}
              <span className="text-foreground underline">privacy policy</span>.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                className="rounded-full"
                onClick={cancel}
                disabled={installing}
              >
                Cancel
              </Button>
              <Button
                className="gap-1.5 rounded-full"
                onClick={() => setInstalling(true)}
                disabled={installing}
              >
                {installing ? (
                  <RefreshCw className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />
                ) : null}
                {installing ? "Installing…" : "Install"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <PrototypeBar hint="Review access, then Install" />
    </>
  );
}
