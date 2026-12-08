// @summary Dummy data for the redesigned Shopify Connect flow (client-side only).



/** The store Shopify tells the app about (from its signed session token). */
export const SHOPIFY_STORE = {
  name: "Louis Vuitton",
  initials: "LV",
  domain: "louisvuitton.myshopify.com",
  ownerEmail: "merchant@louisvuitton.com",
};

export const SIGNED_IN_AS = "merchant@louisvuitton.com";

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
    id: "louis-vuitton",
    name: "Louis Vuitton",
    domain: "louisvuitton.com",
    siteId: 4242,
    matchesStore: true,
  },
  {
    id: "staging",
    name: "Louis Vuitton (staging)",
    domain: "staging.louisvuitton.com",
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
  { id: "link", label: "Link your store to the site", done: "Linked to {site}" },
  { id: "token", label: "Secure the connection", done: "Secure connection created" },
  { id: "pixel", label: "Turn on shopper tracking", done: "Tracking shoppers who accept cookies" },
  {
    id: "sync",
    label: "Sync your catalog",
    done: "48,600 products synced",
    eta: "20 minutes to 3 hours, depending on catalog size",
  },
] as const;

/**
 * The first catalog sync. Real time depends on products and attributes: 20 minutes
 * to 3 hours, around 40 minutes on average. The UI is designed for the worst case:
 * nobody waits for it, it shows stages and a finish time, and it emails when done.
 * The prototype compresses it to about a minute but shows real-world times.
 */
export const CATALOG = {
  products: 48_600,
  attributes: 212,
  typicalMinutes: 40,
  worstCaseMinutes: 180,
} as const;

/** What the sync does, in order, with the share of the work each part takes. */
export const SYNC_STAGES = [
  { id: "products", label: "Products and variants", until: 0.55 },
  { id: "attributes", label: "Attributes and filters", until: 0.8 },
  { id: "collections", label: "Collections and inventory", until: 0.9 },
  { id: "index", label: "Building your search index", until: 1 },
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
  title: "Wingify Commerce didn't respond",
  cause: "We couldn't secure the connection between your store and Wingify Commerce.",
  action: "Usually temporary. Retry and we'll pick up where we left off.",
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
  "Growth",
  "Discounts",
  "Content",
  "Markets",
  "Finance",
  "Analytics",
] as const;

export const STORE_ADMIN_CHANNELS = ["Online Store", "Agentic"] as const;

/** Prototype journey stages, each with its own URL. */
export const SHOPIFY_PROTO_STAGES = [
  { label: "Store admin", path: "/shopify-app/admin" },
  { label: "App Store", path: "/shopify-app/marketplace" },
  { label: "Install", path: "/shopify-app/install" },
  { label: "App", path: SHOPIFY_APP_PATH },
] as const;

/** Apps the store already has (shown in the Apps search before typing). */
export const INSTALLED_APPS = [{ name: "Review Collector", initials: "RC" }];

/** Results in the Apps search. Prototype data: names, ratings and plans are samples. */
export const APP_SEARCH_RESULTS = [
  {
    id: "wingify-commerce",
    name: "Wingify Commerce",
    rating: "4.8",
    plan: "Free plan available",
    keywords: "wingify commerce search merchandising recommendations ab testing personalization",
  },
  {
    id: "split-lab",
    name: "Split Lab A/B Testing",
    initials: "SL",
    rating: "4.6",
    plan: "Free plan available",
    keywords: "split lab ab testing experiments",
  },
  {
    id: "smart-search",
    name: "Smart Product Search",
    initials: "SP",
    rating: "4.5",
    plan: "Paid plan available",
    keywords: "smart product search filters",
  },
  {
    id: "upsell-kit",
    name: "Upsell Kit Recommendations",
    initials: "UK",
    rating: "4.4",
    plan: "Free plan available",
    keywords: "upsell kit recommendations cross sell",
  },
];

/** Dummy marketplace listing for Wingify Commerce. Ratings and reviews are samples. */
export const MARKETPLACE_LISTING = {
  tagline: "Search, merchandising and recommendations that learn from your shoppers.",
  headline: "Turn browsing into buying with search and recommendations that learn from every visit.",
  description:
    "Wingify Commerce syncs your catalog and storefront events, then powers typo-tolerant search, merchandising rules and product recommendations on your theme. Connect your Wingify account once. There are no keys to copy and nothing to code. Results update as shoppers browse, and every block can be A/B tested from Wingify.",
  bullets: [
    "Search and filters ranked by what converts in your store",
    "Boost, bury and pin products across collections without theme edits",
    "“Frequently bought together” and “You may also like” blocks on any page",
  ],
  developer: "Wingify",
  pricing: "Free to install",
  popular: "Fashion and luxury stores",
  rating: "4.8",
  reviewCount: 126,
  ratingBreakdown: [
    { stars: 5, count: 108 },
    { stars: 4, count: 12 },
    { stars: 3, count: 4 },
    { stars: 2, count: 1 },
    { stars: 1, count: 1 },
  ],
  languages: "English",
  worksWith: "Store admin, Online Store, Theme app blocks",
  categories: ["Search and discovery", "Product recommendations"],
  highlights: [
    "Works with your current theme",
    "No code to copy or paste",
    "Connect in about a minute",
  ],
  features: [
    {
      title: "Search that sells",
      body: "Typo-tolerant search and filters ranked by what converts in your store.",
    },
    {
      title: "Merchandising rules",
      body: "Boost, bury and pin products across collections without touching the theme.",
    },
    {
      title: "Recommendations",
      body: "“Frequently bought together” and “You may also like” blocks on any page.",
    },
  ],
  screenshots: ["Search results", "Merchandising rules", "Recommendation blocks"],
  plans: [
    { name: "Free", price: "Free", body: "Install, connect and sync your catalog." },
    {
      name: "Growth",
      price: "Included in your Wingify plan",
      body: "Search, merchandising and recommendations on your storefront.",
    },
  ],
  reviews: [
    {
      store: "Harbour Supply Co.",
      country: "United States",
      usage: "About 2 months using the app",
      date: "November 21, 2026",
      text: "Setup took a few minutes and search results got noticeably better the first week.",
    },
    {
      store: "Maison Lune",
      country: "France",
      usage: "5 months using the app",
      date: "November 4, 2026",
      text: "Les recommandations sur la fiche produit ont fait monter notre panier moyen.",
    },
    {
      store: "Kora Living",
      country: "India",
      usage: "3 weeks using the app",
      date: "October 30, 2026",
      text: "Pinning products in collections without touching the theme saves us hours.",
    },
  ],
};

/** Access the app asks for in the Install app modal (grouped like the reference). */
export const INSTALL_SCOPES = [
  {
    title: "View staff and contributor data",
    summary: "Store owner",
    details: [
      "Store owner's name and email, to match you to your Wingify Commerce account",
    ],
  },
  {
    title: "View and edit store data",
    summary: "Products, Online Store, Customer events",
    details: [
      "Products and collections (read), to sync your catalog",
      "Online Store themes (edit), to add the Wingify Commerce app block",
      "Customer events (edit), to add the tracking pixel for page, product and purchase events",
      "Metafields (edit), to store your Wingify site ID on the shop",
    ],
  },
];

/** Settings navigation of the store admin (prototype content). */
export const STORE_SETTINGS_NAV = [
  "General",
  "Plan",
  "Billing",
  "Payments",
  "Checkout",
  "Customer accounts",
  "Shipping and delivery",
  "Taxes and duties",
  "Locations",
  "Apps",
  "Sales channels",
  "Domains",
  "Customer events",
  "Notifications",
  "Metafields and metaobjects",
  "Languages",
  "Customer privacy",
  "Policies",
] as const;

/**
 * App blocks the merchant places in the theme editor. Shopify never adds blocks for an
 * app, so each placement gets its own row, status and deep link (addAppBlockId on the
 * template, previewPath on a bestseller so the editor opens on a real product).
 */
export type BlockId = "fbt" | "ymal-product" | "ymal-cart" | "merch-grid" | "merch-grid-custom";

export const BLOCK_PLACEMENTS: {
  id: BlockId;
  page: string;
  name: string;
  /** Theme template the deep link targets. */
  template: string;
  /** Set when collections use a custom template the default block doesn't reach. */
  customTemplate?: { collections: string[] };
}[] = [
  { id: "fbt", page: "Product page", name: "Frequently bought together", template: "product" },
  { id: "ymal-product", page: "Product page", name: "You may also like", template: "product" },
  { id: "ymal-cart", page: "Cart", name: "You may also like", template: "cart" },
  { id: "merch-grid", page: "Collection pages", name: "Merchandising grid", template: "collection" },
  {
    id: "merch-grid-custom",
    page: "Collection pages",
    name: "Merchandising grid",
    template: "collection.sale",
    customTemplate: { collections: ["Summer Sale", "Last chance"] },
  },
];
