/*
 * New file: Commerce site switcher, the first crumb of the standalone Commerce shell (stands in for
 * the suite's WorkspaceSwitcher). Lists dummy Commerce sites with a search field and a #site id,
 * using the same trigger chrome as the workspace crumb. Data lives in src/data/commerceSites.ts.
 */
import { useMemo, useState } from "react";
import { Check, ChevronDown, Globe, Search } from "@/components/icons/protoLucide";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { COMMERCE_SITES } from "@/data/commerceSites";
import { useCommerceSiteStore } from "@/store/commerceSite";
import { cn } from "@/lib/utils";

export default function CommerceSiteSwitcher() {
  const siteId = useCommerceSiteStore((s) => s.siteId);
  const setSiteId = useCommerceSiteStore((s) => s.setSiteId);
  const [query, setQuery] = useState("");
  const active =
    COMMERCE_SITES.find((site) => site.siteId === siteId) ?? COMMERCE_SITES[0];

  const sites = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMERCE_SITES;
    return COMMERCE_SITES.filter(
      (site) =>
        site.name.toLowerCase().includes(q) ||
        site.domain.toLowerCase().includes(q) ||
        site.siteId.includes(q)
    );
  }, [query]);

  return (
    <DropdownMenu modal={false} onOpenChange={(open) => !open && setQuery("")}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={`${active.name} · ${active.domain}`}
          className="group flex min-w-0 shrink-[999] items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
        >
          <Globe className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
          <span className="min-w-0 truncate">{active.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">#{active.siteId}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="w-[320px] p-1.5">
        <div className="relative px-1 pb-1.5 pt-0.5">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // Keep typing in the field instead of the menu's typeahead.
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Search sites"
            aria-label="Search sites"
            className="h-8 pl-8"
          />
        </div>
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
          Sites
        </DropdownMenuLabel>
        <div className="max-h-[280px] overflow-y-auto">
          {sites.map((site) => {
            const selected = site.siteId === active.siteId;
            return (
              <DropdownMenuItem
                key={site.siteId}
                onSelect={() => setSiteId(site.siteId)}
                className={cn("flex items-center gap-2.5 px-2 py-2", selected && "bg-accent")}
              >
                <Globe className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm text-foreground">{site.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {site.domain} · #{site.siteId}
                  </span>
                </span>
                {selected && <Check className="h-4 w-4 shrink-0 text-foreground" aria-hidden />}
              </DropdownMenuItem>
            );
          })}
          {sites.length === 0 && (
            <p className="px-2 py-3 text-sm text-muted-foreground">No sites match “{query}”.</p>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
