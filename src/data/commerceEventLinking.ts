/**
 * Commerce → Get started → "Link events to products".
 * Dummy model of how shopper events are matched to catalog products.
 *
 * A rule = take a value from the event (key), optionally clean it up, and find the
 * product whose catalog field holds the same value. The match rate is looked up from
 * the tables below, as if it were measured on the last 30 days of real events.
 */

export type EventId = "view" | "cart" | "purchase";
export type CatalogField = "link" | "id" | "variantSku" | "name";
export type CleanupId = "dropQuery" | "dropLocale" | "beforeDash" | "lowercase";

export const CATALOG_FIELDS: { id: CatalogField; label: string; sample: string }[] = [
  { id: "link", label: "Product URL", sample: "https://louisvuitton.com/products/lv-trainer-sneaker" },
  { id: "id", label: "Product ID", sample: "1A9JH1" },
  { id: "variantSku", label: "Variant SKU", sample: "1A9JH1-42" },
  { id: "name", label: "Product name", sample: "LV Trainer Sneaker" },
];

export const CLEANUPS: Record<CleanupId, { label: string; detail: string }> = {
  dropQuery: {
    label: "Ignore tracking parameters",
    detail: "Removes everything after “?”, like ?utm_source=newsletter",
  },
  dropLocale: {
    label: "Ignore the language folder",
    detail: "Treats /fra-fr/neverfull-mm and /neverfull-mm as the same page",
  },
  beforeDash: {
    label: "Keep the part before “-”",
    detail: "Turns M46234-NEW into M46234",
  },
  lowercase: {
    label: "Ignore upper and lower case",
    detail: "Treats ABC-12 and abc-12 as the same",
  },
};

export interface KeyOption {
  id: string;
  /** Where the value sits in the event, as the analytics tool sends it. */
  path: string;
  label: string;
  sample: string;
  /** Share of events linked (0–100) for each catalog field, with no cleanup. */
  rates: Partial<Record<CatalogField, number>>;
  /** Extra points each cleanup adds for this key. */
  gains: Partial<Record<CleanupId, number>>;
}

export interface Rule {
  key: string;
  field: CatalogField;
  cleanups: CleanupId[];
}

export interface Sample {
  value: string;
  product: string;
  /** Set on values that only link once this cleanup or field is used. */
  needs?: CleanupId | CatalogField;
  /** Why it doesn't link, when no rule can fix it. */
  reason?: string;
}

export interface EventSetup {
  id: EventId;
  label: string;
  rawName: string;
  /** What this event powers, in shopper-facing terms. */
  powers: string;
  /** Events received in the last 30 days. 0 = not tracked. */
  volume: number;
  keys: KeyOption[];
  /** Rule picked by detection. Undefined when detection wasn't sure enough to pick one. */
  detected?: Rule;
  /** When detection isn't sure: the pair we'd try first. The user confirms or changes it. */
  suggested?: Rule;
  samples: Sample[];
}

export type ScenarioId =
  | "typical"
  | "twoTools"
  | "healthy"
  | "variants"
  | "purchasesNoProducts"
  | "notConfident"
  | "detecting"
  | "noAnalytics";

export const SCENARIOS: { id: ScenarioId; label: string; note: string }[] = [
  { id: "typical", label: "Typical store", note: "Add to cart and purchases share a pair that needs one fix" },
  { id: "twoTools", label: "Two analytics tools", note: "Each tool is linked on its own; Continue waits for both" },
  { id: "healthy", label: "Everything linked", note: "All events above 90%" },
  { id: "variants", label: "Add to cart uses variant codes", note: "Add to cart events send size codes" },
  { id: "purchasesNoProducts", label: "Purchases without products", note: "Orders don’t say what was bought; the tech team must fix it" },
  { id: "notConfident", label: "Auto-link not sure", note: "We couldn’t link on our own; you pick the fields" },
  { id: "detecting", label: "First detection running", note: "Right after analytics is connected" },
  { id: "noAnalytics", label: "Analytics not connected", note: "Step can’t start yet" },
];

/** An analytics tool the store connected. */
export interface AnalyticsSource {
  id: string;
  name: string;
  property: string;
  synced: string;
}

/** "Two analytics tools": each tool sends its own events, so each has its own links and numbers. */
export const CONNECTED_TOOLS: (AnalyticsSource & { scenario: ScenarioId; volumes: Record<EventId, number> })[] = [
  {
    id: "ga4",
    name: "Google Analytics 4",
    property: "louisvuitton.com (G-8KD2LV41QX)",
    synced: "5 min ago",
    scenario: "typical",
    volumes: { view: 10000, cart: 4210, purchase: 1597 },
  },
  {
    id: "data360",
    name: "Wingify Data 360",
    property: "louisvuitton.com",
    synced: "2 min ago",
    scenario: "healthy",
    volumes: { view: 9640, cart: 4075, purchase: 1582 },
  },
];

export const MIN_EVENTS = 100;
export const GOOD_RATE = 90;
export const OK_RATE = 60;

/* ------------------------------------------------------------------ */

const viewKeys: KeyOption[] = [
  {
    id: "page_url",
    path: "page_location",
    label: "Page URL",
    sample: "https://louisvuitton.com/fra-fr/products/lv-trainer-sneaker?utm_source=mail",
    rates: { link: 98, name: 0, id: 0, variantSku: 0 },
    gains: { dropQuery: 1, dropLocale: 1 },
  },
  {
    id: "page_path",
    path: "page_path",
    label: "Page path",
    sample: "/fra-fr/products/lv-trainer-sneaker",
    rates: { link: 61, name: 0, id: 0, variantSku: 0 },
    gains: { dropLocale: 21, lowercase: 1 },
  },
  {
    id: "page_title",
    path: "page_title",
    label: "Page title",
    sample: "LV Trainer Sneaker | Louis Vuitton",
    rates: { name: 38, link: 0, id: 0, variantSku: 0 },
    gains: { lowercase: 4 },
  },
];

const cartKeys: KeyOption[] = [
  {
    id: "sku",
    path: "items[].item_id",
    label: "Item ID",
    sample: "1A9JH1-NEW",
    rates: { id: 88, variantSku: 41, name: 0, link: 0 },
    gains: { beforeDash: 9, lowercase: 1 },
  },
  {
    id: "item_name",
    path: "items[].item_name",
    label: "Item name",
    sample: "LV Trainer Sneaker",
    rates: { name: 64, id: 0, variantSku: 0, link: 0 },
    gains: { lowercase: 6 },
  },
];

const viewSamples: Sample[] = [
  { value: "…/neverfull-mm-monogram", product: "Neverfull MM Monogram" },
  { value: "…/keepall-bandouliere-45", product: "Keepall Bandoulière 45" },
  { value: "…/fra-fr/capucines-mm", product: "Capucines MM", needs: "dropLocale" },
  { value: "…/lv-trainer-sneaker?utm_source=mail", product: "LV Trainer Sneaker", needs: "dropQuery" },
  { value: "…/stories/fashion-show", product: "", reason: "Editorial page, not a product" },
  { value: "…/cart", product: "", reason: "Cart page, not a product" },
];

const cartSamples = (variants: boolean): Sample[] =>
  variants
    ? [
        { value: "1A9JGG-42", product: "LV Trainer Sneaker · size 42", needs: "variantSku" },
        { value: "1A9JGG-43", product: "LV Trainer Sneaker · size 43", needs: "variantSku" },
        { value: "M40995", product: "Neverfull MM Monogram" },
        { value: "M0936-90", product: "LV Initiales Belt · 90 cm", needs: "variantSku" },
        { value: "GIFT-CARD", product: "", reason: "Gift card, not in your catalog" },
      ]
    : [
        { value: "M41112", product: "Speedy Bandoulière 25 Monogram" },
        { value: "M40995", product: "Neverfull MM Monogram" },
        { value: "M46234-NEW", product: "Capucines MM", needs: "beforeDash" },
        { value: "GIFT-CARD", product: "", reason: "Gift card, not in your catalog" },
      ];

export function eventsFor(scenario: ScenarioId): EventSetup[] {
  const variants = scenario === "variants";
  const healthy = scenario === "healthy";
  /** Detection wasn't confident enough to link anything: the user picks every match. */
  const unsure = scenario === "notConfident";

  const view: EventSetup = {
    id: "view",
    label: "Product views",
    rawName: "page_view",
    powers: "Trending picks and popularity in search",
    volume: 10000,
    keys: healthy
      ? viewKeys.map((k) => (k.id === "page_url" ? { ...k, rates: { ...k.rates, link: 99 } } : k))
      : viewKeys,
    detected: unsure ? undefined : { key: "page_url", field: "link", cleanups: [] },
    samples: viewSamples,
  };

  const cartKeyset = variants
    ? cartKeys.map((k) =>
        k.id === "sku" ? { ...k, sample: "1A9JH1-42", rates: { ...k.rates, id: 32, variantSku: 94 }, gains: { lowercase: 1 } } : k
      )
    : healthy
      ? cartKeys.map((k) => (k.id === "sku" ? { ...k, rates: { ...k.rates, id: 97 } } : k))
      : cartKeys;

  const cart: EventSetup = {
    id: "cart",
    label: "Add to cart",
    rawName: "add_to_cart",
    powers: "“Bought together” picks and cart rates",
    volume: 4210,
    keys: cartKeyset,
    detected: unsure ? undefined : { key: "sku", field: "id", cleanups: [] },
    samples: cartSamples(variants),
  };

  /*
   * Purchases carry the same product properties as add to cart (item ID, item name), so they
   * share its pair. Most sites link both the same way; only the rates differ, since it's other data.
   * One exception: orders that send no products at all, so there is nothing to link.
   */
  const noProducts = scenario === "purchasesNoProducts";
  const purchaseKeys: KeyOption[] = cartKeyset.map((k) => {
    const id = k.id === "sku" ? "items_id" : "items_name";
    if (k.id === "sku" && healthy) return { ...k, id, rates: { ...k.rates, id: 98 } };
    return { ...k, id };
  });
  const purchase: EventSetup = {
    id: "purchase",
    label: "Purchases",
    rawName: "purchase",
    powers: "Best sellers and sorting by revenue",
    volume: 1597,
    keys: noProducts
      ? [
          /* Orders carry an order number but no product lines: every rule finds 0 products. */
          {
            id: "transaction_id",
            path: "transaction_id",
            label: "Order ID",
            sample: "LV-884120",
            rates: { id: 0, variantSku: 0, name: 0, link: 0 },
            gains: {},
          },
        ]
      : purchaseKeys,
    detected: unsure
      ? undefined
      : { key: noProducts ? "transaction_id" : "items_id", field: "id", cleanups: [] },
    samples: noProducts
      ? [
          { value: "Order LV-884120", product: "", reason: "The order has a total but no products" },
          { value: "Order LV-884121", product: "", reason: "The order has a total but no products" },
        ]
      : healthy
        ? [
            { value: "M40995", product: "Neverfull MM Monogram" },
            { value: "M41112", product: "Speedy Bandoulière 25" },
            { value: "1A9JH1", product: "LV Trainer Sneaker" },
            { value: "GIFT-CARD", product: "", reason: "Gift cards aren’t in your catalog" },
          ]
        : cartSamples(variants),
  };

  return [view, cart, purchase];
}

/* ------------------------------------------------------------------ */

export function rateFor(event: EventSetup, rule: Rule): number {
  const key = event.keys.find((k) => k.id === rule.key);
  if (!key) return 0;
  const base = key.rates[rule.field] ?? 0;
  if (base === 0) return 0;
  const gain = rule.cleanups.reduce((sum, c) => sum + (key.gains[c] ?? 0), 0);
  return Math.min(99, base + gain);
}

/** Best rule we could find by trying every key, field and cleanup combination. */
export function bestRule(event: EventSetup): { rule: Rule; rate: number } | undefined {
  let best: { rule: Rule; rate: number } | undefined;
  for (const key of event.keys) {
    const useful = (Object.keys(key.gains) as CleanupId[]).filter((c) => (key.gains[c] ?? 0) >= 3);
    for (const field of Object.keys(key.rates) as CatalogField[]) {
      const rule = { key: key.id, field, cleanups: useful };
      const rate = rateFor(event, rule);
      if (!best || rate > best.rate) best = { rule, rate };
    }
  }
  return best;
}

export function sampleLinks(sample: Sample, rule: Rule): boolean {
  if (sample.reason) return false;
  if (!sample.needs) return true;
  return rule.cleanups.includes(sample.needs as CleanupId) || rule.field === sample.needs;
}

/** Estimated purchases rebuilt from add to cart events in visits that ended in an order. */
export const ESTIMATE_COVERAGE = 71;

export const TECH_MESSAGE = `Hi team,

Our purchase events don’t say which products were bought, so Wingify Commerce can’t count sales per product.

Could you add the products to each purchase event? For every order line, send:
• item_id: the product ID, the same one as in our product feed
• quantity and price

Example (GA4): purchase → items: [{ item_id: "M40995", quantity: 1, price: 2100.00 }]

Once it's live, Wingify will detect it automatically within a day.`;

/** Fix instructions that work for a person or an AI assistant: context, the change, an example, how to check. */
export const FIX_INSTRUCTIONS = `Task: add the products to every purchase (order) event on louisvuitton.com.

Why: purchase events arrive with an order total but no products, so sales can’t be counted per product.

What to change: for every order, send one entry per product bought, with
- item_id: the product ID, the same one used in the product catalog (e.g. M40995)
- quantity
- price

Example (GA4 purchase event):
gtag("event", "purchase", {
  transaction_id: "LV-884120",
  value: 2100.00,
  currency: "EUR",
  items: [{ item_id: "M40995", quantity: 1, price: 2100.00 }]
});

Not using a gtag snippet? Send the same fields in the purchase event your Google Analytics 4 setup uses, for example through Google Tag Manager.

How to check: place a test order and confirm the purchase event lists each product's item_id. Wingify picks it up automatically within a day.`;

/** Products shown in the storefront preview. Images are placeholders from public/commerce/products. */
export type NotLinked = { sample: string; reason: string };

export type PreviewProduct = {
  name: string;
  /** Catalog product ID. */
  id: string;
  image: string;
  views: number;
  carts: number;
  purchases: number;
  revenue: number;
  /** Signals that didn't link for this product, with an example event value and why. */
  notLinked?: { views?: NotLinked; carts?: NotLinked };
};

/** Products the tester can look up. Images are placeholders from public/commerce/products. */
export const PREVIEW_PRODUCTS: PreviewProduct[] = [
  { name: "LV Trainer Sneaker", id: "1A9JH1", image: "/commerce/products/sports-sneakers.webp", views: 1284, carts: 312, purchases: 96, revenue: 123840 },
  { name: "Millionaire Sunglasses", id: "Z1165W", image: "/commerce/products/black-sun-glasses.webp", views: 902, carts: 240, purchases: 71, revenue: 48990 },
  { name: "Tambour Watch", id: "QBB169", image: "/commerce/products/brown-leather-belt-watch.webp", views: 655, carts: 118, purchases: 40, revenue: 276000 },
  {
    name: "Floral Evening Gown",
    id: "1AB4XW",
    image: "/commerce/products/black-womens-gown.webp",
    views: 512,
    carts: 64,
    purchases: 12,
    revenue: 54000,
    notLinked: {
      views: { sample: "/fra-fr/products/floral-evening-gown?utm_source=mail", reason: "Its URL has a language folder, like /fra-fr" },
    },
  },
  {
    name: "Tartan Dress",
    id: "1AC1NQ",
    image: "/commerce/products/tartan-dress.webp",
    views: 430,
    carts: 88,
    purchases: 19,
    revenue: 39900,
    notLinked: {
      carts: { sample: "1AC1NQ-NEW", reason: "Its item ID has an extra ending, like -NEW" },
    },
  },
];
