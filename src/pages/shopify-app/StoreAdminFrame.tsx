// @summary Generic, unbranded store-admin frame for the Shopify app prototype.
// `appInstalled` controls whether Wingify Commerce appears under Apps.
import type { ReactNode } from "react";
import {
  BarChart3,
  Bell,
  FileText,
  Globe,
  Home,
  LayoutGrid,
  Megaphone,
  Monitor,
  Package,
  Percent,
  Search,
  Settings,
  ShoppingCart,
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
  mark,
}: {
  label: string;
  icon?: typeof Home;
  active?: boolean;
  mark?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px]",
        active ? "bg-background/15 font-medium text-background" : "text-background/75"
      )}
    >
      {mark ? (
        <img src="/wingify-logo-dark.svg" alt="" className="size-4" />
      ) : Icon ? (
        <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      ) : null}
      {label}
    </div>
  );
}

export default function StoreAdminFrame({
  appInstalled,
  appActive = appInstalled,
  title,
  children,
}: {
  appInstalled: boolean;
  appActive?: boolean;
  /** Title strip above the content (the embedded app's bar). */
  title?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-foreground">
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
      <div className="flex min-h-0 flex-1">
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
            {appInstalled ? (
              <AdminNavItem label="Wingify Commerce" mark="bird" active={appActive} />
            ) : (
              <AdminNavItem label="Add apps" icon={LayoutGrid} active={appActive} />
            )}
          </nav>
          <AdminNavItem label="Settings" icon={Settings} />
        </aside>
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-tl-xl bg-muted">
          {title ? (
            <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border bg-background px-5">
              {title}
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </main>
      </div>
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
