// @summary Per-user personalization: who you're viewing as (prototype), your own overrides on top of the
// persona template and team default, page visits (for Wingz pin suggestions), and the menu mode.

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PERSONAS, TEAM_DEFAULTS, type DetailLevel, type PersonaId } from "@/data/personas";

export type NavMode = "personal" | "classic";
export type UserPrefs = {
  shortcuts?: string[];
  /** Whole products the person chose to show on the rail (from All products). */
  products?: string[];
  tiles?: string[];
  detail?: DetailLevel;
  dismissedSuggestions?: string[];
  confirmed?: boolean;
};

type State = {
  viewAs: PersonaId;
  navMode: NavMode;
  users: Partial<Record<PersonaId, UserPrefs>>;
  visits: Partial<Record<PersonaId, Record<string, number>>>;
  setViewAs: (p: PersonaId) => void;
  setNavMode: (m: NavMode) => void;
  update: (p: Partial<UserPrefs>) => void;
  visit: (path: string) => void;
  resetUser: () => void;
};

export const usePersonalStore = create<State>()(
  persist(
    (set) => ({
      viewAs: "maya",
      navMode: "personal",
      users: {},
      visits: {},
      setViewAs: (viewAs) => set({ viewAs }),
      setNavMode: (navMode) => set({ navMode }),
      update: (p) => set((s) => ({ users: { ...s.users, [s.viewAs]: { ...s.users[s.viewAs], ...p } } })),
      visit: (path) =>
        set((s) => {
          const mine = s.visits[s.viewAs] ?? {};
          return { visits: { ...s.visits, [s.viewAs]: { ...mine, [path]: (mine[path] ?? 0) + 1 } } };
        }),
      resetUser: () => set((s) => ({ users: { ...s.users, [s.viewAs]: {} }, visits: { ...s.visits, [s.viewAs]: {} } })),
    }),
    { name: "wingify-personal-v1" }
  )
);

export type Source = "you" | "team" | "role";
const EMPTY: UserPrefs = {};
const EMPTY_VISITS: Record<string, number> = {};

/** The resolved view for the current user, with where each part came from. */
export function useResolvedView() {
  const viewAs = usePersonalStore((s) => s.viewAs);
  const users = usePersonalStore((s) => s.users);
  const visitsAll = usePersonalStore((s) => s.visits);
  const persona = PERSONAS[viewAs];
  const team = TEAM_DEFAULTS[viewAs];
  const prefs = users[viewAs] ?? EMPTY;
  const visits = visitsAll[viewAs] ?? EMPTY_VISITS;

  const pick = <T,>(mine: T | undefined, teamVal: T | undefined, roleVal: T): { value: T; source: Source } =>
    mine !== undefined ? { value: mine, source: "you" } : teamVal !== undefined ? { value: teamVal, source: "team" } : { value: roleVal, source: "role" };

  const shortcuts = pick(prefs.shortcuts, team?.shortcuts, persona.shortcuts);
  const tiles = pick(prefs.tiles, team?.tiles, persona.tiles);
  const detail = pick(prefs.detail, undefined, persona.detail);
  return { persona, team, prefs, visits, shortcuts, tiles, detail, products: prefs.products ?? [] };
}

/** Pages opened 3+ times that aren't shortcuts yet, and weren't dismissed. */
export function pinSuggestions(visits: Record<string, number>, shortcuts: string[], dismissed: string[] = []) {
  return Object.entries(visits)
    .filter(([path, n]) => n >= 3 && !shortcuts.includes(path) && !dismissed.includes(path) && !path.startsWith("/home"))
    .sort((a, b) => b[1] - a[1])
    .map(([path, n]) => ({ path, n }));
}
