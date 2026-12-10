/*
 * Commerce product nav, a standalone product on the same shell (rail, sub-nav, pinning,
 * breadcrumbs). Lives under COMMERCE_BASE so it never clashes with the suite's own
 * "/commerce" item. Re-exported through src/config/navigation.ts, so all nav still
 * derives from there.
 *
 * Mapping from the current Commerce sidebar:
 *   group 1: Get started, Catalog
 *   group 2: Recommendations, Merchandising, Search | Browse, Rules, Visuals (pinnable)
 *            | Usage dashboard, Health monitor, Settings (always shown); "|" = dividerBefore
 *   group 3: the shared utility bar (Activity, Help, Avatar), added by navForProduct.
 * Sub-items match the live Commerce sidebar. Icons are the closest matches in the shell's icon set
 * (Query rules / Sorting use ListFilter / ListOrdered; Reporting uses BarChart3 like the suite).
 */
import type { LucideIcon } from "@/components/icons/protoLucide";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Crosshair,
  Filter,
  LayoutGrid,
  ListFilter,
  ListOrdered,
  Puzzle,
  Rocket,
  Search,
  Settings,
  Shirt,
  SlidersHorizontal,
  Wrench,
  Zap,
} from "@/components/icons/protoLucide";
import { CommerceGetStartedIcon } from "@/components/icons/brand/CommerceGetStartedIcon";
import type { NavItem } from "../navigation";

export const COMMERCE_BASE = "/commerce-app";

const p = (path: string) => `${COMMERCE_BASE}${path}`;

export const COMMERCE_NAV: NavItem[] = [
  { label: "Get started", path: p("/get-started"), icon: CommerceGetStartedIcon as LucideIcon, group: 1, hideCreate: true },
  { label: "Catalog", path: p("/catalog"), icon: BookOpen as LucideIcon, group: 1, hideCreate: true },

  {
    label: "Recommendations",
    path: p("/recommendations"),
    icon: Shirt as LucideIcon,
    group: 2,
    pinnable: true,
    sections: [
      { items: [
        { label: "Strategies", path: p("/recommendations/strategies"), icon: Crosshair, hideCreate: true },
        { label: "Locations", path: p("/recommendations/locations"), icon: LayoutGrid, hideCreate: true },
        { label: "Reporting", path: p("/recommendations/reporting"), icon: BarChart3, hideCreate: true },
      ]},
    ],
  },
  {
    label: "Merchandising",
    path: p("/merchandising"),
    icon: Award as LucideIcon,
    group: 2,
    pinnable: true,
    sections: [
      { items: [
        { label: "Strategies", path: p("/merchandising/strategies"), icon: Crosshair, hideCreate: true },
        { label: "Reporting", path: p("/merchandising/reporting"), icon: BarChart3, hideCreate: true },
      ]},
    ],
  },
  {
    label: "Search",
    path: p("/search"),
    icon: Search as LucideIcon,
    group: 2,
    pinnable: true,
    sections: [
      { items: [
        { label: "Configuration", path: p("/search/configuration"), icon: Wrench, hideCreate: true },
        { label: "Query rules", path: p("/search/query-rules"), icon: ListFilter, hideCreate: true },
        { label: "Reporting", path: p("/search/reporting"), icon: BarChart3, hideCreate: true },
      ]},
    ],
  },
  {
    label: "Browse",
    path: p("/browse"),
    icon: SlidersHorizontal as LucideIcon,
    group: 2,
    dividerBefore: true,
    pinnable: true,
    sections: [
      { items: [
        { label: "Facets", path: p("/browse/facets"), icon: Filter, hideCreate: true },
        { label: "Sorting", path: p("/browse/sorting"), icon: ListOrdered, hideCreate: true },
      ]},
    ],
  },
  {
    label: "Rules",
    path: p("/rules"),
    icon: Zap as LucideIcon,
    group: 2,
    pinnable: true,
    sections: [
      { items: [
        { label: "Boost & Bury", path: p("/rules/boost-and-bury"), icon: Rocket, hideCreate: true },
      ]},
    ],
  },
  {
    label: "Visuals",
    path: p("/visuals"),
    icon: Puzzle as LucideIcon,
    group: 2,
    pinnable: true,
    sections: [
      { items: [
        { label: "Product widgets", path: p("/visuals/product-widgets"), icon: Puzzle, hideCreate: true, external: true },
        { label: "Templates", path: p("/visuals/templates"), icon: LayoutGrid, hideCreate: true },
      ]},
    ],
  },

  { label: "Usage dashboard", path: p("/usage-dashboard"), icon: BarChart3 as LucideIcon, group: 2, hideCreate: true, dividerBefore: true },
  { label: "Health monitor", path: p("/health-monitor"), icon: Activity as LucideIcon, group: 2, hideCreate: true },
  { label: "Settings", path: p("/settings"), icon: Settings as LucideIcon, group: 2, hideCreate: true },
];

export const COMMERCE_PINNABLE_PATHS = COMMERCE_NAV.filter((i) => i.pinnable).map(
  (i) => i.path
);

/** Every Commerce product starts on the rail, matching today's Commerce sidebar. */
export const COMMERCE_DEFAULT_PINNED_PATHS = [...COMMERCE_PINNABLE_PATHS];
