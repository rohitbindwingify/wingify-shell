// @summary Dummy data for the redesigned Shopify Connect flow (client-side only).



/** The store Shopify tells the app about (from its signed session token). */
export const SHOPIFY_STORE = {
  name: "Test Store",
  domain: "test-store-32rvcn6s.myshopify.com",
  ownerEmail: "merchant@teststore.com",
};

export const SIGNED_IN_AS = "merchant@teststore.com";

export interface CommerceSite {
  id: string;
  name: string;
  domain: string;
  /** Site ID shown once linked. */
  siteId: number;
  /** Why this site can't be linked; undefined when it can. */
  blockedReason?: string;
  matchesStore?: boolean;
}

export const COMMERCE_SITES: CommerceSite[] = [
  {
    id: "test-store",
    name: "Test Store",
    domain: "test-store-32rvcn6s.myshopify.com",
    siteId: 4242,
    matchesStore: true,
  },
  {
    id: "staging",
    name: "Test Store (staging)",
    domain: "staging.teststore.com",
    siteId: 4243,
  },
  {
    id: "global-demo",
    name: "Global Demo Account",
    domain: "demo.example.com",
    siteId: 1180,
    blockedReason: "Commerce isn't enabled on this site",
  },
  {
    id: "mock",
    name: "Mock site",
    domain: "mock.example.com",
    siteId: 1181,
    blockedReason: "Already linked to another Shopify store",
  },
];

/** The automatic setup the app runs once the store is linked. */
export const SETUP_STEPS = [
  { id: "link", label: "Link store to site", done: "Linked to {site}" },
  { id: "token", label: "Issue Commerce token", done: "Token stored on the server" },
  { id: "pixel", label: "Turn on event tracking", done: "Page, product and purchase events" },
  { id: "sync", label: "Sync your catalog", done: "1,248 products synced" },
] as const;

export type SetupStepId = (typeof SETUP_STEPS)[number]["id"];

export type ConnectScenario =
  | "new"
  | "reinstall"
  | "no-sites"
  | "error";

export const SCENARIOS: { value: ConnectScenario; label: string }[] = [
  { value: "new", label: "New store" },
  { value: "reinstall", label: "Reinstall (already linked)" },
  { value: "no-sites", label: "No Commerce access" },
  { value: "error", label: "Setup fails once" },
];

export const CONNECT_ERROR = {
  title: "We couldn't reach Wingify Commerce",
  cause: "The Commerce service didn't answer while issuing your token.",
  action: "This is usually temporary. Retry — the steps already done are kept.",
  code: "MERCH_API_UNREACHABLE",
};

/** Route of the standalone prototype (store admin with the app embedded). */
export const SHOPIFY_APP_PATH = "/shopify-app/wingify-commerce";

/** Mock store-admin navigation — prototype content, not Wingify nav. */
export const STORE_ADMIN_NAV = [
  "Home",
  "Orders",
  "Products",
  "Customers",
  "Marketing",
  "Discounts",
  "Content",
  "Markets",
  "Analytics",
] as const;

export const STORE_ADMIN_CHANNELS = ["Online Store", "Point of Sale"] as const;
