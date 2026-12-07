/** Dummy customer accounts an internal (Wingify staff) user can open, plus seeded visit history. */

export type InternalAccount = {
  accountId: string;
  name: string;
  plan: string;
};

export type AccountVisit = {
  count: number;
  /** Epoch ms of the latest visit. */
  lastVisitedAt: number;
};

export const INTERNAL_ACCOUNTS: InternalAccount[] = [
  { accountId: "1029384", name: "Acme Retail", plan: "Enterprise" },
  { accountId: "1183920", name: "Bluefin Travel", plan: "Pro" },
  { accountId: "1250047", name: "Northwind Foods", plan: "Enterprise" },
  { accountId: "1311852", name: "Lumen Health", plan: "Growth" },
  { accountId: "1407736", name: "Orbit Fintech", plan: "Enterprise" },
  { accountId: "1562019", name: "Pinecrest Outdoors", plan: "Pro" },
  { accountId: "1688203", name: "Quanta Learning", plan: "Growth" },
  { accountId: "1734451", name: "Redwood Insurance", plan: "Enterprise" },
  { accountId: "1849002", name: "Sable Fashion", plan: "Pro" },
  { accountId: "1903377", name: "Tidal Media", plan: "Starter" },
  { accountId: "2017548", name: "Umbra Gaming", plan: "Growth" },
  { accountId: "2136690", name: "Vertex Logistics", plan: "Enterprise" },
  { accountId: "2241105", name: "Willow Home", plan: "Pro" },
  { accountId: "2389214", name: "Xenon Telecom", plan: "Enterprise" },
  { accountId: "2450931", name: "Yonder Hotels", plan: "Growth" },
  { accountId: "2578816", name: "Zephyr Mobility", plan: "Starter" },
];

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Seed history so Recent / Top visited are populated on first load. */
export function seedAccountVisits(now = Date.now()): Record<string, AccountVisit> {
  return {
    "1407736": { count: 42, lastVisitedAt: now - 12 * MIN },
    "1029384": { count: 31, lastVisitedAt: now - 2 * HOUR },
    "1734451": { count: 8, lastVisitedAt: now - 5 * HOUR },
    "2136690": { count: 27, lastVisitedAt: now - 1 * DAY },
    "1311852": { count: 3, lastVisitedAt: now - 1 * DAY - 4 * HOUR },
    "2389214": { count: 19, lastVisitedAt: now - 3 * DAY },
    "1183920": { count: 14, lastVisitedAt: now - 6 * DAY },
    "1849002": { count: 2, lastVisitedAt: now - 9 * DAY },
    "2450931": { count: 11, lastVisitedAt: now - 14 * DAY },
  };
}

export function formatVisitedAgo(ts: number, now = Date.now()): string {
  const diff = Math.max(0, now - ts);
  if (diff < MIN) return "Just now";
  if (diff < HOUR) return `${Math.floor(diff / MIN)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  const days = Math.floor(diff / DAY);
  return days === 1 ? "Yesterday" : `${days}d ago`;
}
