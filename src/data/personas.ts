// @summary Persona templates for the personalised shell: what each role starts with (rail shortcuts,
// Home number tiles, feed order, Ask suggestions, detail level). Resolution order per user:
// product default → persona template → team default (admin) → the person's own choices.
// Names and roles follow the design agent's persona library (skills/personas).

export type PersonaId = "maya" | "daniel" | "ananya" | "lukas" | "sofia" | "raj" | "chloe";
export type DetailLevel = "summary" | "full";

export type Tile = {
  id: string;
  label: string;
  value: string;
  sub: string;
  trend: number[];
  tone: "good" | "bad" | "neutral";
  /** Item on Home that explains a change on this tile (shows a dot). */
  itemId?: string;
  href?: string;
};

export const TILES: Record<string, Tile> = {
  conversion: { id: "conversion", label: "Purchase conversion", value: "2.24%", sub: "Goal 2.3% by 31 Mar", trend: [2.1, 2.12, 2.11, 2.16, 2.19, 2.22, 2.24], tone: "good", href: "/home/playbook#goal" },
  "safari-checkout": { id: "safari-checkout", label: "Checkout · Safari 17", value: "0.4%", sub: "Was 2.3% before 8:30 AM", trend: [2.3, 2.3, 2.2, 2.3, 2.3, 0.5, 0.4], tone: "bad", itemId: "safari" },
  "tests-running": { id: "tests-running", label: "Tests running", value: "3", sub: "1 close to a result", trend: [2, 2, 3, 3, 3, 3, 3], tone: "neutral", href: "/web-experiment" },
  "win-rate": { id: "win-rate", label: "Win rate this quarter", value: "38%", sub: "8 of 21 tests won", trend: [30, 31, 33, 35, 34, 37, 38], tone: "good", href: "/home/account-overview" },
  "program-impact": { id: "program-impact", label: "Impact this quarter", value: "₹18.4L", sub: "Measured from tests", trend: [4, 7, 9, 11, 14, 16, 18.4], tone: "good", href: "/home/account-overview" },
  "rage-clicks": { id: "rage-clicks", label: "Rage clicks", value: "1,240", sub: "+34% on booking form", trend: [900, 920, 880, 950, 1010, 1180, 1240], tone: "bad", itemId: "booking-form" },
  "survey-responses": { id: "survey-responses", label: "Survey answers", value: "388", sub: "UAE shipping survey", trend: [0, 40, 120, 210, 290, 350, 388], tone: "neutral", href: "/pulse/surveys" },
  activation: { id: "activation", label: "Activation (7-day)", value: "41.3%", sub: "+4.1% with onboarding v2", trend: [37, 37.4, 38, 39.2, 40.1, 40.8, 41.3], tone: "good", itemId: "onboarding-v2" },
  "flag-errors": { id: "flag-errors", label: "Errors on new-checkout-api", value: "3.1%", sub: "Normal is under 1%", trend: [0.8, 0.7, 0.9, 0.8, 2.4, 2.9, 3.1], tone: "bad", itemId: "flag-errors" },
  "rollouts-live": { id: "rollouts-live", label: "Rollouts in progress", value: "4", sub: "1 paused by a guardrail", trend: [3, 3, 4, 4, 5, 4, 4], tone: "neutral", href: "/feature-management/flag-rollout" },
  "ga4-gap": { id: "ga4-gap", label: "Purchases vs GA4", value: "+6.2%", sub: "Usually within ±1%", trend: [0.4, 0.6, 0.3, 0.8, 3.9, 5.8, 6.2], tone: "bad", itemId: "ga4-gap" },
  "event-health": { id: "event-health", label: "Events arriving", value: "99.2%", sub: "Of expected volume", trend: [99, 99.4, 99.1, 99.3, 99.2, 99.1, 99.2], tone: "good", href: "/data-360/events" },
  "search-zero": { id: "search-zero", label: "Searches with no results", value: "9%", sub: "Top: \"kurta set\"", trend: [5, 5.5, 6, 7, 8, 8.6, 9], tone: "bad", itemId: "zero-results" },
  "reco-revenue": { id: "reco-revenue", label: "Revenue from recommendations", value: "₹6.8L", sub: "This week · +12%", trend: [5.1, 5.4, 5.8, 6.0, 6.2, 6.5, 6.8], tone: "good", href: "/commerce/recommendation/reporting" },
  "deploys-week": { id: "deploys-week", label: "Changes this week", value: "12", sub: "4 flags, 6 tests, 2 releases", trend: [6, 9, 7, 10, 8, 11, 12], tone: "neutral", href: "/settings/accounts/activity-timeline" },
  "message-revenue": { id: "message-revenue", label: "Revenue from messages", value: "₹1.2L", sub: "This month", trend: [0.2, 0.35, 0.5, 0.7, 0.85, 1.0, 1.2], tone: "good", itemId: "cart-flow" },
  "store-health": { id: "store-health", label: "Store setup", value: "3 of 4", sub: "Add your logo to messages", trend: [0, 1, 2, 2, 3, 3, 3], tone: "neutral", href: "/home/get-started" },
};

export type Persona = {
  id: PersonaId;
  name: string;
  initials: string;
  role: string;
  northStar: string;
  /** How Wingz guessed this role, shown on Your view. */
  inferredFrom: string;
  shortcuts: string[];
  tiles: string[];
  /** Home feed: item ids in priority order. Items not listed don't show for this persona. */
  feed: string[];
  ask: string[];
  detail: DetailLevel;
  greeting: string;
};

export const PERSONAS: Record<PersonaId, Persona> = {
  maya: {
    id: "maya", name: "Maya", initials: "MR", role: "CRO lead", northStar: "Speed to a valid result",
    inferredFrom: "Title \"Optimization Manager\" and daily use of Web Experimentation",
    shortcuts: ["/web-experiment", "/personalize", "/insights/heatmaps", "/insights/session-recordings"],
    tiles: ["conversion", "safari-checkout", "tests-running", "win-rate"],
    feed: ["safari", "sizes", "uae", "search", "uae-question", "survey-paused", "coupons"],
    ask: ["Which running test is closest to a result?", "How are we doing on the goal?", "Why did revenue dip on Tuesday?"],
    detail: "full", greeting: "Two tests need a decision today.",
  },
  daniel: {
    id: "daniel", name: "Daniel", initials: "DK", role: "UX lead", northStar: "Evidence and fidelity",
    inferredFrom: "Title \"UX Research and Design Lead\" and daily use of heatmaps and recordings",
    shortcuts: ["/insights/heatmaps", "/insights/session-recordings", "/pulse/surveys", "/insights/forms"],
    tiles: ["rage-clicks", "survey-responses", "conversion"],
    feed: ["booking-form", "sizes", "uae", "safari", "coupons"],
    ask: ["Where are people rage-clicking this week?", "Which page loses the most money on mobile?"],
    detail: "full", greeting: "There's new evidence on the booking form.",
  },
  ananya: {
    id: "ananya", name: "Ananya", initials: "AR", role: "Product manager", northStar: "A clear \"did it work?\" answer",
    inferredFrom: "Title \"Group Product Manager\" and use of Feature Management",
    shortcuts: ["/feature-management/feature-flags", "/feature-management/flag-testing", "/insights/funnel-reports"],
    tiles: ["activation", "rollouts-live", "flag-errors"],
    feed: ["onboarding-v2", "flag-errors", "safari", "coupons"],
    ask: ["Did onboarding v2 move activation?", "What did you do on your own this week?"],
    detail: "summary", greeting: "Onboarding v2 is working. One call to make.",
  },
  lukas: {
    id: "lukas", name: "Lukas", initials: "LB", role: "Analytics lead", northStar: "Verifiability",
    inferredFrom: "Title \"Digital Analytics Lead\" and use of Data Platform",
    shortcuts: ["/data-360/events", "/data-360/metrics", "/data-360/audiences", "/configuration/integrations"],
    tiles: ["ga4-gap", "event-health", "conversion"],
    feed: ["ga4-gap", "sizes", "safari", "coupons"],
    ask: ["Why does Wingify differ from GA4?", "How was the size-label test measured?"],
    detail: "full", greeting: "Purchases don't match GA4 since 2 Dec.",
  },
  sofia: {
    id: "sofia", name: "Sofia", initials: "SM", role: "Head of ecommerce", northStar: "Control without dependency",
    inferredFrom: "Title \"Head of Ecommerce\" and daily use of Commerce",
    shortcuts: ["/commerce/search", "/commerce/merchandising/strategies", "/commerce/recommendation"],
    tiles: ["search-zero", "reco-revenue", "conversion"],
    feed: ["zero-results", "sale-schedule", "sizes", "coupons"],
    ask: ["Which searches return nothing?", "What did recommendations earn last season?"],
    detail: "summary", greeting: "9% of searches find nothing. Wingz has a fix ready.",
  },
  raj: {
    id: "raj", name: "Raj", initials: "RN", role: "Engineering lead", northStar: "Performance, security, data residency",
    inferredFrom: "Title \"Engineering Lead\" and use of Feature Flags and Environments",
    shortcuts: ["/feature-management/feature-flags", "/feature-management/environments", "/settings/accounts/activity-timeline"],
    tiles: ["flag-errors", "deploys-week", "rollouts-live"],
    feed: ["flag-errors", "safari", "ga4-gap"],
    ask: ["What changed in production this week?", "Who changed new-checkout-api yesterday?"],
    detail: "summary", greeting: "new-checkout-api is throwing errors at 25%.",
  },
  chloe: {
    id: "chloe", name: "Chloe", initials: "CL", role: "Founder", northStar: "Zero-friction onboarding",
    inferredFrom: "Self-serve plan and owner of the account",
    shortcuts: ["/home/get-started", "/engage"],
    tiles: ["message-revenue", "store-health"],
    feed: ["cart-flow", "store-ready"],
    ask: ["How much did my messages earn this month?", "What should I send for the weekend sale?"],
    detail: "summary", greeting: "Your messages earned ₹1.2L this month.",
  },
};

export const PERSONA_ORDER: PersonaId[] = ["maya", "daniel", "ananya", "lukas", "sofia", "raj", "chloe"];

/** Team defaults set by an admin, per role (layer 3). Only one exists in the prototype. */
export const TEAM_DEFAULTS: Partial<Record<PersonaId, { by: string; shortcuts?: string[]; tiles?: string[] }>> = {
  maya: { by: "Arjun M. (admin)", tiles: ["conversion", "safari-checkout", "tests-running", "program-impact"] },
};
