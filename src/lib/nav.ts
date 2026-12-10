/* Change summary: Settings/Configuration drill-ins highlight the rail gear; profile details highlight the avatar.
 * Page tabs: added leafOwnsPath (row stays highlighted on its tab pages) and findTabbedLeaf (used by
 * PageTabs); breadcrumb siblings list nav rows only. Reuses the existing flattenNavLeaves helper.
 * Suites: suiteProducts / activeProductIndex drive the product switcher (SuiteProductSwitcher).
 * findItemByPath searches the active product's nav (Commerce under /commerce-app, else the suite). */
import type { LucideIcon } from "lucide-react";
import {
  NAV,
  PROFILE_DETAILS_PATH,
  PROFILE_MODES,
  WEB_EXPERIMENT_OLD_PATH,
  findDrillInLeaf,
  findProfileMode,
  firstModePath,
  flattenNavLeaves,
  leafLandPath,
  navForProduct,
  productForPath,
  type NavItem,
  type NavLeaf,
  type NavSection,
} from "../config/navigation";

/** Width of the primary rail in px — shared by the rail, its flyout, and the app grid. */
export const RAIL_WIDTH = 56;

/** Width of the detail-surface utility rail (right) in px. */
export const UTILITY_RAIL_WIDTH = 56;

/** Width of the Profile-mode (Settings, …) drill-in sidebar in px. */
export const SETTINGS_NAV_WIDTH = 240;

/** Height of TopBar / shell chrome headers (logo slot, detail/drill-in headers). */
export const TOP_CHROME_HEIGHT = 56;

/** The main-nav item whose path (or a section leaf path) owns the pathname. */
export function findItemByPath(pathname: string): NavItem | undefined {
  const mode = findProfileMode(pathname);
  if (mode) {
    // Profile details stay on the avatar; Settings/Configuration light the gear.
    if (
      pathname === PROFILE_DETAILS_PATH ||
      pathname.startsWith(`${PROFILE_DETAILS_PATH}/`)
    ) {
      return NAV.find((i) => i.path === "/profile");
    }
    if (mode.id === "settings" || mode.id === "configuration") {
      return NAV.find((i) => i.path === "/settings" && i.flyoutOnly);
    }
    return NAV.find((i) => i.path === "/profile");
  }
  // Prefer the longest matching path among the item and its leaves so a leaf
  // like `/web-experiment` wins over a shorter parent when both could apply.
  let best: NavItem | undefined;
  let bestLen = -1;
  for (const item of navForProduct(productForPath(pathname))) {
    const candidates = [item.path];
    if (item.sections) {
      for (const leaf of flattenNavLeaves(item.sections)) {
        candidates.push(leaf.path);
      }
    }
    for (const path of candidates) {
      if (pathname === path || pathname.startsWith(`${path}/`)) {
        if (path.length > bestLen) {
          best = item;
          bestLen = path.length;
        }
      }
    }
  }
  return best;
}

/**
 * Icon for a path: sub-nav items have no icon of their own, so they inherit the
 * icon of the main-nav item that owns their path. For a main-nav item's own
 * path, that's its own icon.
 */
export function iconForPath(pathname: string): LucideIcon | undefined {
  return findItemByPath(pathname)?.icon;
}

/** First sub-nav item path for items with sections, else the item's own path. */
export function firstChildPath(item: NavItem): string {
  if (item.path === "/profile") {
    const first = PROFILE_MODES[0];
    return first ? firstModePath(first) : item.path;
  }
  const first = item.sections?.[0]?.items[0];
  return first ? leafLandPath(first) : item.path;
}

export type Breadcrumb = {
  item?: NavItem;
  /** Active sub-nav leaf, when the main-nav item has sections. */
  leaf?: NavLeaf;
  /** Sibling sub-nav items across all sections, for the jump dropdown. */
  siblings: NavLeaf[];
};

export function resolveBreadcrumb(pathname: string): Breadcrumb {
  const item = findItemByPath(pathname);
  if (!item || !item.sections) return { item, siblings: [] };
  // Siblings are the nav rows only; tab pages are reached from the page's tab strip.
  // In a suite, siblings are the current product's pages only.
  const products = suiteProducts(item);
  const siblings = flattenNavLeaves(
    products ? [products[activeProductIndex(products, pathname)]] : item.sections,
    { includeTabs: false }
  );
  const leaf = [...flattenNavLeaves(item.sections)]
    .sort((a, b) => b.path.length - a.path.length)
    .find(
      (l) => pathname === l.path || pathname.startsWith(l.path + "/")
    );
  return { item, leaf, siblings };
}

/** True when `pathname` is on this nav row's page or one of its tab pages (or their detail pages). */
export function leafOwnsPath(leaf: NavLeaf, pathname: string): boolean {
  return [leaf, ...(leaf.tabs ?? [])].some(
    (l) => pathname === l.path || pathname.startsWith(`${l.path}/`)
  );
}

/** Nav row with page tabs whose own page or a tab page is exactly `pathname` (detail pages show no tabs). */
export function findTabbedLeaf(pathname: string): NavLeaf | undefined {
  for (const item of NAV) {
    if (!item.sections) continue;
    for (const leaf of flattenNavLeaves(item.sections, { includeTabs: false })) {
      if (!leaf.tabs?.length) continue;
      if ([leaf, ...leaf.tabs].some((l) => l.path === pathname)) return leaf;
    }
  }
  return undefined;
}

/** Product sections of a suite item (every section has `product`), else null. */
export function suiteProducts(item: NavItem): NavSection[] | null {
  const sections = item.sections;
  if (!sections?.length || !sections.every((s) => s.product)) return null;
  return sections;
}

/** Index of the product that owns `pathname`; the first product when none does. */
export function activeProductIndex(
  products: NavSection[],
  pathname: string
): number {
  const index = products.findIndex((product) =>
    flattenNavLeaves([product]).some(
      (l) => pathname === l.path || pathname.startsWith(`${l.path}/`)
    )
  );
  return index === -1 ? 0 : index;
}

/** Href for the main-nav breadcrumb segment: the current leaf's path, falling back to the section's first child. */
export function mainNavCrumbPath(pathname: string): string {
  const { item, leaf } = resolveBreadcrumb(pathname);
  if (leaf) return leaf.path;
  return item ? firstChildPath(item) : "/";
}

/** Whether the top bar's Create button shows on this path, per nav config. */
export function showsCreate(pathname: string): boolean {
  if (findProfileMode(pathname)) return false;
  // Workflow editor — CTAs live in WorkflowEditorTopBar, not Create.
  if (/^\/wingz\/workflows\/[^/]+/.test(pathname)) return false;
  const { item, leaf } = resolveBreadcrumb(pathname);
  if (leaf) return !leaf.hideCreate;
  return !item?.hideCreate;
}

/** Feature Management report listings — Summarise here, not on Feature Flags. */
const FEATURE_MANAGEMENT_SUMMARISE_PATHS = [
  "/feature-management/flag-rollout",
  "/feature-management/flag-testing",
  "/feature-management/flag-personalize",
  "/feature-management/flag-multivariate",
] as const;

/** Summarise never shows on these routes (even when Create does). */
const SUMMARISE_EXCLUDED_PATHS = new Set([
  "/insights/dashboard",
  "/feature-management/feature-flags",
  "/data-360/profiles",
  "/data-360/attributes",
  "/data-360/events",
  "/data-360/segments",
  "/data-360/metrics",
  "/data-360/funnels",
  "/data-360/audiences",
  "/data-360/introduction",
  "/data-360/triggers",
  "/analytics/overview",
  "/analytics/browse",
  "/plan/observations",
  "/plan/hypotheses",
  "/plan/ideas",
  "/wingz/workflows",
  "/wingz/synthetic-ab",
]);

/** Summarise on these listing routes without a Create button. */
const SUMMARISE_EXTRA_PATHS = new Set([
  ...FEATURE_MANAGEMENT_SUMMARISE_PATHS,
  "/commerce/catalog",
]);

/** Summarise CTA — beside Create on create pages, plus selected report/catalog listings. */
export function showsSummarise(pathname: string): boolean {
  if (findProfileMode(pathname)) return false;
  if (SUMMARISE_EXCLUDED_PATHS.has(pathname)) return false;
  if (SUMMARISE_EXTRA_PATHS.has(pathname)) return true;
  return showsCreate(pathname);
}

/** Pages that mount WingzPanel themselves (AppLayout uses a global dock elsewhere). */
export function hasInlineWingzHost(pathname: string): boolean {
  if (pathname === "/wingz" || pathname.startsWith("/wingz/")) return true;
  if (
    pathname === "/web-experiment" ||
    pathname.startsWith("/web-experiment/")
  ) {
    return !pathname.startsWith(WEB_EXPERIMENT_OLD_PATH);
  }
  return pathname === "/personalize" || pathname.startsWith("/personalize/");
}

/** Label for the current page: drill-in leaf, sub-nav leaf, direct item, or fallback. */
export function pageLabel(pathname: string): string {
  const mode = findProfileMode(pathname);
  if (mode) {
    for (const section of mode.nav) {
      if (section.items) {
        const leaf = findDrillInLeaf(pathname, section);
        if (leaf) return leaf.label;
      }
      if (pathname === section.path || pathname.startsWith(section.path + "/")) {
        return section.label;
      }
    }
    return mode.label;
  }
  const { item, leaf } = resolveBreadcrumb(pathname);
  return leaf?.label ?? item?.label ?? "Not Found";
}

/** True when `path` belongs to a Profile-mode drill-in (outside AppLayout). */
export function isProfileModePath(path: string): boolean {
  return Boolean(findProfileMode(path));
}
