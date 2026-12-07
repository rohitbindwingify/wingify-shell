// @summary Generic, unbranded store-admin frame for the Shopify app prototype.
// Layout follows the reference admin: dark sidebar with search, nav, Sales channels,
// an "Apps ›" entry that opens the Apps search, and the store chip at the bottom.
import type { ReactNode } from "react";
import {
  BarChart3,
  Bell,
  Bot,
  ChevronRight,
  CreditCard,
  FileText,
  Globe,
  Home,
  Monitor,
  Package,
  PanelLeft,
  Percent,
  Search,
  Settings,
  ShoppingCart,
  TrendingUp,
  Users,
} from "@/components/icons/protoLucide";
import { cn } from "@/lib/utils";
import {
  SHOPIFY_STORE,
  STORE_ADMIN_CHANNELS,
  STORE_ADMIN_NAV,
} from "@/data/shopifyConnect";

const NAV_ICONS: Record<(typeof STORE_ADMIN_NAV)[number], typeof Home> = {
  Home,
  Orders: ShoppingCart,
  Products: Package,
  Customers: Users,
  Growth: TrendingUp,
  Discounts: Percent,
  Content: FileText,
  Markets: Globe,
  Finance: CreditCard,
  Analytics: BarChart3,
};

const CHANNEL_ICONS: Record<(typeof STORE_ADMIN_CHANNELS)[number], typeof Home> = {
  "Online Store": Monitor,
  Agentic: Bot,
};

function AdminNavItem({
  label,
  icon: Icon,
  active,
  bird,
  onClick,
}: {
  label: string;
  icon?: typeof Home;
  active?: boolean;
  bird?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
        active
          ? "bg-background/15 font-medium text-background"
          : "text-background/80 hover:bg-background/10"
      )}
    >
      {bird ? (
        <img src="/wingify-logo-dark.svg" alt="" className="size-4" />
      ) : Icon ? (
        <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      ) : null}
      {label}
    </button>
  );
}

function SectionLabel({
  children,
  onClick,
  focused,
}: {
  children: ReactNode;
  onClick?: () => void;
  focused?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "mt-5 flex w-fit items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-background/55 transition-colors hover:text-background",
        focused && "ring-1 ring-background/60 text-background"
      )}
    >
      {children}
      <ChevronRight className="size-3" strokeWidth={2} aria-hidden />
    </button>
  );
}

export default function StoreAdminFrame({
  appInstalled,
  appActive = appInstalled,
  homeActive = false,
  appsFocused = false,
  onAppsClick,
  title,
  children,
}: {
  appInstalled: boolean;
  appActive?: boolean;
  homeActive?: boolean;
  /** Highlights "Apps ›" (e.g. while its search is open). */
  appsFocused?: boolean;
  onAppsClick?: () => void;
  /** Title strip above the content (the embedded app's bar). */
  title?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-foreground">
      <aside className="flex w-64 shrink-0 flex-col px-3 pb-3 pt-4">
        <div className="mb-4 flex items-center justify-between px-1.5">
          <span className="flex size-7 items-center justify-center rounded-md bg-background/15 text-xs font-semibold text-background">
            S
          </span>
          <PanelLeft className="size-4 text-background/60" strokeWidth={1.75} aria-hidden />
        </div>
        <button
          type="button"
          onClick={onAppsClick}
          className="mb-4 flex h-9 items-center gap-2 rounded-lg bg-background/10 px-3 text-sm text-background/55"
        >
          <Search className="size-4" strokeWidth={1.75} aria-hidden />
          <span className="flex-1 text-left">Search</span>
          <span className="text-xs">⌘K</span>
        </button>

        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto" aria-label="Store admin">
          {STORE_ADMIN_NAV.map((label) => (
            <AdminNavItem
              key={label}
              label={label}
              icon={NAV_ICONS[label]}
              active={label === "Home" && homeActive}
            />
          ))}
          <SectionLabel>Sales channels</SectionLabel>
          {STORE_ADMIN_CHANNELS.map((label) => (
            <AdminNavItem key={label} label={label} icon={CHANNEL_ICONS[label]} />
          ))}
          <SectionLabel onClick={onAppsClick} focused={appsFocused}>
            Apps
          </SectionLabel>
          {appInstalled ? (
            <AdminNavItem label="Wingify Commerce" bird active={appActive} />
          ) : null}
        </nav>

        <div className="flex flex-col gap-1 pt-3">
          <AdminNavItem label="Settings" icon={Settings} />
          <div className="flex items-center gap-2 px-2.5 py-1.5 text-sm text-background">
            <span className="flex size-5 items-center justify-center rounded bg-background/20 text-[9px] font-semibold">
              LV
            </span>
            <span className="truncate">{SHOPIFY_STORE.name}</span>
            <span className="rounded bg-background/15 px-1.5 text-[11px] text-background/70">
              dev
            </span>
            <Bell className="ml-auto size-4 text-background/60" strokeWidth={1.75} aria-hidden />
          </div>
        </div>
      </aside>

      <main className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-background">
        {title ? (
          <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border bg-background px-5">
            {title}
          </div>
        ) : null}
        <div data-app-scroll className="min-h-0 flex-1 overflow-y-auto bg-muted/40">{children}</div>
      </main>
    </div>
  );
}

/** Wingify bird as the app icon: a bordered light tile with the bird inside. */
export function AppMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-background",
        className
      )}
    >
      <img src="/wingify-logo.svg" alt="" className="size-[72%]" />
    </span>
  );
}

/** Neutral monogram tile for other (non-Wingify) apps. */
export function OtherAppMark({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-semibold text-muted-foreground",
        className
      )}
    >
      {initials}
    </span>
  );
}
