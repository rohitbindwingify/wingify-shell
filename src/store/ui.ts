/* Change summary: saved "/insights" (Behavior Analytics) and "/pulse" (User Feedback) pins now map to the merged "/analytics" suite.
 * v1: Commerce is on the rail, so an existing pin list gains "/commerce" once.
 * Pins are kept per product: `pinnedPaths` (Wingify suite) and `commercePinnedPaths` (standalone
 * Commerce). pin / unpin pick the list from the path's product. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  defaultPinnedPathsFor,
  pinnablePathsFor,
  productForPath,
} from "../config/navigation";

/** At least this many pinnable products must stay on the main rail (outside Other). */
export const MIN_PINNED_PRODUCTS = 2;

export function canUnpinPath(pinnedPaths: string[], path: string): boolean {
  if (
    !pinnablePathsFor(productForPath(path)).includes(path) ||
    !pinnedPaths.includes(path)
  ) {
    return false;
  }
  return pinnedPaths.length > MIN_PINNED_PRODUCTS;
}

function clampPinned(paths: string[], pinnable: string[]): string[] {
  const ordered = pinnable.filter((p) => paths.includes(p));
  if (ordered.length >= MIN_PINNED_PRODUCTS) return ordered;
  const extras = pinnable.filter((p) => !ordered.includes(p));
  return [...ordered, ...extras].slice(0, MIN_PINNED_PRODUCTS);
}

type PinKey = "pinnedPaths" | "commercePinnedPaths";

function pinKeyFor(path: string): PinKey {
  return productForPath(path) === "commerce" ? "commercePinnedPaths" : "pinnedPaths";
}

type UIState = {
  /** docked = persistent embedded sub-nav panel; undocked = hover flyout */
  isDocked: boolean;
  /** Standalone Commerce keeps its own dock state, so it opens collapsed the first time. */
  commerceIsDocked: boolean;
  /** Wingify suite pins. Only pinnable paths may ever appear here. */
  pinnedPaths: string[];
  /** Standalone Commerce pins (paths under /commerce-app). */
  commercePinnedPaths: string[];
  toggleDock: (product?: "wingify" | "commerce") => void;
  setDocked: (docked: boolean, product?: "wingify" | "commerce") => void;
  unpin: (path: string) => void;
  pin: (path: string) => void;
};

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      isDocked: false,
      commerceIsDocked: false,
      pinnedPaths: [...defaultPinnedPathsFor("wingify")],
      commercePinnedPaths: [...defaultPinnedPathsFor("commerce")],
      toggleDock: (product = "wingify") =>
        set((s) =>
          product === "commerce"
            ? { commerceIsDocked: !s.commerceIsDocked }
            : { isDocked: !s.isDocked }
        ),
      setDocked: (docked, product = "wingify") =>
        set(product === "commerce" ? { commerceIsDocked: docked } : { isDocked: docked }),
      unpin: (path) =>
        set((s) => {
          const key = pinKeyFor(path);
          if (!canUnpinPath(s[key], path)) return s;
          return { [key]: s[key].filter((p) => p !== path) } as Partial<UIState>;
        }),
      pin: (path) =>
        set((s) => {
          const key = pinKeyFor(path);
          const pinnable = pinnablePathsFor(productForPath(path));
          if (!pinnable.includes(path) || s[key].includes(path)) return s;
          // keep nav order regardless of pin order
          return {
            [key]: pinnable.filter((p) => s[key].includes(p) || p === path),
          } as Partial<UIState>;
        }),
    }),
    {
      // v4: smaller default pin set + Hide from / Show in sidebar copy.
      name: "wingify-ui-v4",
      version: 1,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<UIState>;
        if (version < 1 && Array.isArray(state.pinnedPaths) && !state.pinnedPaths.includes("/commerce")) {
          return { ...state, pinnedPaths: [...state.pinnedPaths, "/commerce"] };
        }
        return state;
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<UIState>;
        return {
          ...current,
          ...p,
          commercePinnedPaths: clampPinned(
            Array.isArray(p.commercePinnedPaths)
              ? p.commercePinnedPaths
              : current.commercePinnedPaths,
            pinnablePathsFor("commerce")
          ),
          pinnedPaths: clampPinned(
            (Array.isArray(p.pinnedPaths) ? p.pinnedPaths : current.pinnedPaths).map(
              (path) => {
                if (path === "/web-experiment") return "/experimentation";
                if (path === "/wandz") return "/wingz";
                // Behavior Analytics pin carries over to the merged Analytics suite.
                if (path === "/insights") return "/analytics";
                // User Feedback pin also carries over to the Analytics suite.
                if (path === "/pulse") return "/analytics";
                return path;
              }
            ),
            pinnablePathsFor("wingify")
          ),
        };
      },
    }
  )
);

/** Pinned list for the product that owns `path` (any path in that product works). */
export function usePinnedPathsFor(path: string): string[] {
  return useUIStore((s) => s[pinKeyFor(path)]);
}
