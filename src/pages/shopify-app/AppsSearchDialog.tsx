// @summary Apps search popup in the store admin (opened from "Apps ›" or Search).
// Empty: installed apps. Typing: matching apps with rating + plan, then
// "Search App Store". Picking Wingify Commerce opens its App Store listing.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ExternalLink,
  LayoutGrid,
  ListFilter,
  Search,
  Settings,
  X,
} from "@/components/icons/protoLucide";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { APP_SEARCH_RESULTS, INSTALLED_APPS } from "@/data/shopifyConnect";
import { AppMark, OtherAppMark } from "./StoreAdminFrame";

const LISTING_PATH = "/shopify-app/marketplace";

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q);
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="font-semibold">{text.slice(i, i + q.length)}</span>
      {text.slice(i + q.length)}
    </>
  );
}

function Kbd({ children }: { children: string }) {
  return (
    <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
      {children}
    </span>
  );
}

export default function AppsSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const results = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];
    return APP_SEARCH_RESULTS.filter((a) =>
      tokens.every((t) => a.keywords.split(" ").some((k) => k.startsWith(t)))
    );
  }, [query]);

  useEffect(() => setActive(0), [query]);

  const openApp = (id: string) => {
    if (id === "wingify-commerce") {
      onOpenChange(false);
      navigate(LISTING_PATH);
    }
  };

  const hasQuery = query.trim().length > 0;
  // Rows: results, then "Search App Store".
  const rowCount = hasQuery ? results.length + 1 : INSTALLED_APPS.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[560px] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:rounded-2xl [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">Search apps</DialogTitle>
        <DialogDescription className="sr-only">
          Find installed apps or search the App Store.
        </DialogDescription>

        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-4">
          <Search className="size-5 text-foreground" strokeWidth={1.75} aria-hidden />
          <span className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-sm text-foreground">
            Apps
            <X className="size-3.5 text-muted-foreground" strokeWidth={2} aria-hidden />
          </span>
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, rowCount - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && hasQuery && results[active]) {
                openApp(results[active].id);
              }
            }}
            placeholder="Search"
            aria-label="Search apps"
            className="h-9 flex-1 border-0 px-0 text-sm shadow-none focus-visible:ring-0"
          />
          {hasQuery ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" strokeWidth={2} />
            </button>
          ) : null}
          <ListFilter className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {!hasQuery ? (
            <>
              <p className="px-2 pb-2 pt-2 text-sm font-medium text-foreground">
                Installed apps ({INSTALLED_APPS.length})
              </p>
              {INSTALLED_APPS.map((a, i) => (
                <div
                  key={a.name}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-2 py-2",
                    i === active && "bg-muted"
                  )}
                >
                  <OtherAppMark initials={a.initials} />
                  <span className="text-sm text-foreground">{a.name}</span>
                  <ExternalLink className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                </div>
              ))}
              <p className="px-2 pt-6 text-xs text-muted-foreground">
                Try “search”, “recommendations” or “ab testing”.
              </p>
            </>
          ) : (
            <ul className="flex flex-col gap-1" role="listbox" aria-label="Apps">
              {results.map((a, i) => (
                <li key={a.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => openApp(a.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left",
                      i === active && "bg-muted"
                    )}
                  >
                    {a.id === "wingify-commerce" ? (
                      <AppMark className="size-8 rounded-md" />
                    ) : (
                      <OtherAppMark initials={a.initials ?? ""} />
                    )}
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm text-foreground">
                        <Highlight text={a.name} query={query} />
                        <ExternalLink className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                      </span>
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        {a.rating}
                        <span aria-hidden>★</span>
                        {a.plan}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              <li>
                <div
                  onMouseEnter={() => setActive(results.length)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-2 py-2.5",
                    active === results.length && "bg-muted"
                  )}
                >
                  <span className="flex size-8 items-center justify-center">
                    <LayoutGrid className="size-4 text-foreground" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="text-sm text-foreground">Search App Store</span>
                  <span className="text-sm text-muted-foreground">“{query.trim()}”</span>
                </div>
              </li>
            </ul>
          )}
        </div>

        <div className="flex h-14 shrink-0 items-center justify-between border-t border-border px-4 text-sm text-muted-foreground">
          {hasQuery ? (
            <div className="flex items-center gap-5">
              <span className="flex items-center gap-2">Ask assistant <Kbd>⌘ ↵</Kbd></span>
              <span className="flex items-center gap-2">Search in App Store <Kbd>⌘ ⇧ ↵</Kbd></span>
            </div>
          ) : (
            <div className="flex items-center gap-5 text-foreground">
              <span className="flex items-center gap-1.5">
                <LayoutGrid className="size-3.5" strokeWidth={1.75} aria-hidden />
                All recommended apps
              </span>
              <span className="flex items-center gap-1.5">
                <Settings className="size-3.5" strokeWidth={1.75} aria-hidden />
                App settings
              </span>
            </div>
          )}
          <span className="flex items-center gap-2">
            Open <Kbd>↵</Kbd>
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
