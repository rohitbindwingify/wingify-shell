// @summary Personal menu: turns NAV into the tested layout for the current user —
// Home and Ask Wingz, then the user's shortcuts (pages, not whole products), then any products they
// chose to show, with everything else under "All products". Settings stays at the bottom.
// Classic mode (and standalone Commerce) returns today's menu unchanged.

import { useMemo } from "react";
import type { LucideIcon } from "@/components/icons/protoLucide";
import { flattenNavLeaves, productForPath, visibleNav, type NavItem } from "@/config/navigation";
import { canUnpinPath, useUIStore, usePinnedPathsFor } from "@/store/ui";
import { usePersonalStore, useResolvedView } from "@/store/personalization";
import { findItemByPath, pageLabel, resolveBreadcrumb } from "./nav";

/** Short, plain labels for pages used as shortcuts (from the tree test). */
const SHORT_LABELS: Record<string, string> = {
  "/web-experiment": "Experiments",
  "/personalize": "Personalization",
  "/insights/heatmaps": "Heatmaps",
  "/insights/session-recordings": "Recordings",
  "/insights/forms": "Form analytics",
  "/insights/funnel-reports": "Funnels",
  "/pulse/surveys": "Surveys",
  "/feature-management/feature-flags": "Feature flags",
  "/feature-management/flag-testing": "Feature results",
  "/feature-management/environments": "Environments",
  "/settings/accounts/activity-timeline": "Audit log",
  "/configuration/integrations": "Integrations",
  "/commerce/search": "Search",
  "/commerce/merchandising/strategies": "Merchandising",
  "/commerce/recommendation": "Recommendations",
  "/engage": "Messages",
  "/home/get-started": "Get started",
  "/data-360/events": "Events",
  "/data-360/metrics": "Metrics",
  "/data-360/audiences": "Audiences",
};

export function shortcutLabel(path: string): string {
  return SHORT_LABELS[path] ?? pageLabel(path);
}

export function shortcutIcon(path: string): LucideIcon | undefined {
  const { leaf } = resolveBreadcrumb(path);
  return leaf?.icon ?? findItemByPath(path)?.icon;
}

export type PersonalNav = {
  personal: boolean;
  nav: NavItem[];
  pinnedPaths: string[];
  pin: (path: string) => void;
  unpin: (path: string) => void;
  canUnpin: (path: string) => boolean;
  moreLabel: string;
  shortcutPaths: string[];
};

export function usePersonalNav(pathname: string): PersonalNav {
  const product = productForPath(pathname);
  const classicPinned = usePinnedPathsFor(pathname);
  const classicPin = useUIStore((s) => s.pin);
  const classicUnpin = useUIStore((s) => s.unpin);
  const navMode = usePersonalStore((s) => s.navMode);
  const update = usePersonalStore((s) => s.update);
  const view = useResolvedView();
  const shortcuts = view.shortcuts.value;
  const products = view.products;
  const persona = view.persona;
  const personal = navMode === "personal" && product === "wingify";

  const nav = useMemo(() => {
    const base = visibleNav(product);
    if (!personal) return base;
    const shortcutItems: NavItem[] = shortcuts.map((path) => ({
      label: shortcutLabel(path),
      path,
      icon: (shortcutIcon(path) ?? base[0].icon) as LucideIcon,
      group: 2,
      pinnable: true,
      hideCreate: true,
      shortcut: true,
    }));
    const out: NavItem[] = [];
    for (const item of base) {
      if (item.path === "/home") {
        out.push({
          ...item,
          sections: [
            {
              items: [
                { label: "Home", path: "/home/wingz", hideCreate: true },
                { label: "Impact report", path: "/home/account-overview", hideCreate: true },
                { label: "Get started", path: "/home/get-started", hideCreate: true },
              ],
            },
          ],
        });
        continue;
      }
      if (item.path === "/wingz") {
        out.push({ ...item, label: "Ask Wingz" });
        out.push(...shortcutItems);
        continue;
      }
      if (item.path === "/profile") {
        const sections = (item.sections ?? []).map((s, i) =>
          i === 0 ? { ...s, items: [{ label: "Your view", path: "/home/your-view", hideCreate: true }, { label: "Wingz settings", path: "/home/playbook", hideCreate: true }, ...s.items] } : s
        );
        out.push({ ...item, label: persona.name, initials: persona.initials, sections });
        continue;
      }
      // A product whose own page is already a shortcut (e.g. Web Personalization) shows once, as the shortcut.
      if (shortcuts.includes(item.path)) continue;
      out.push(item);
    }
    return out;
  }, [personal, product, shortcuts, persona]);

  if (!personal) {
    return {
      personal: false,
      nav,
      pinnedPaths: classicPinned,
      pin: classicPin,
      unpin: classicUnpin,
      canUnpin: (p) => canUnpinPath(classicPinned, p),
      moreLabel: "Other",
      shortcutPaths: [],
    };
  }

  return {
    personal: true,
    nav,
    pinnedPaths: [...shortcuts, ...products],
    pin: (path) => update({ products: [...products.filter((p) => p !== path), path] }),
    unpin: (path) =>
      shortcuts.includes(path)
        ? update({ shortcuts: shortcuts.filter((p) => p !== path) })
        : update({ products: products.filter((p) => p !== path) }),
    canUnpin: (path) => shortcuts.includes(path) || products.includes(path),
    moreLabel: "All products",
    shortcutPaths: shortcuts,
  };
}

/** Every page in the suite (for adding shortcuts), product label first. */
export function allPages(): { product: string; label: string; path: string }[] {
  return visibleNav("wingify")
    .filter((i) => i.group !== 3 && i.sections)
    .flatMap((i) => flattenNavLeaves(i.sections ?? []).map((l) => ({ product: i.label, label: l.label, path: l.path })))
    .filter((p, idx, all) => all.findIndex((x) => x.path === p.path) === idx);
}
