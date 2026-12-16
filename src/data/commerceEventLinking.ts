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
  { id: "link", label: "Product link", sample: "https://maison-fromage.fr/comte-18-mois-200g" },
  { id: "id", label: "Product ID", sample: "3245" },
  { id: "variantSku", label: "Variant SKU", sample: "3245-200G" },
  { id: "name", label: "Product name", sample: "Comté AOP 18 mois 200 g" },
];

export const CLEANUPS: Record<CleanupId, { label: string; detail: string }> = {
  dropQuery: {
    label: "Ignore tracking parameters",
    detail: "Removes everything after “?”, like ?utm_source=newsletter",
  },
  dropLocale: {
    label: "Ignore the language folder",
    detail: "Treats /fr/comte-18-mois and /comte-18-mois as the same page",
  },
  beforeDash: {
    label: "Keep the part before “-”",
    detail: "Turns 3245-200G into 3245",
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
  /** Rule picked by detection. Undefined when nothing can be linked. */
  detected?: Rule;
  samples: Sample[];
}

export type ScenarioId =
  | "typical"
  | "healthy"
  | "variants"
  | "newStore"
  | "detecting"
  | "noAnalytics";

export const SCENARIOS: { id: ScenarioId; label: string; note: string }[] = [
  { id: "typical", label: "Typical store", note: "One event to improve, orders without products" },
  { id: "healthy", label: "Everything linked", note: "All events above 90%" },
  { id: "variants", label: "Carts use variant codes", note: "Add-to-carts send size codes" },
  { id: "newStore", label: "New store", note: "Little data, add-to-cart not tracked" },
  { id: "detecting", label: "First detection running", note: "Right after analytics is connected" },
  { id: "noAnalytics", label: "Analytics not connected", note: "Step can’t start yet" },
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
    sample: "https://maison-fromage.fr/fr/comte-18-mois-200g?utm_source=mail",
    rates: { link: 74, name: 0, id: 0, variantSku: 0 },
    gains: { dropQuery: 9, dropLocale: 13, lowercase: 1 },
  },
  {
    id: "page_path",
    path: "page_path",
    label: "Page path",
    sample: "/fr/comte-18-mois-200g",
    rates: { link: 61, name: 0, id: 0, variantSku: 0 },
    gains: { dropLocale: 21, lowercase: 1 },
  },
  {
    id: "page_title",
    path: "page_title",
    label: "Page title",
    sample: "Comté AOP 18 mois 200 g | Maison Fromage",
    rates: { name: 38, link: 0, id: 0, variantSku: 0 },
    gains: { lowercase: 4 },
  },
];

const cartKeys: KeyOption[] = [
  {
    id: "sku",
    path: "items[].item_id",
    label: "Item ID",
    sample: "5521-50CL",
    rates: { id: 88, variantSku: 41, name: 0, link: 0 },
    gains: { beforeDash: 9, lowercase: 1 },
  },
  {
    id: "item_name",
    path: "items[].item_name",
    label: "Item name",
    sample: "Huile d’olive vierge extra 50 cl",
    rates: { name: 64, id: 0, variantSku: 0, link: 0 },
    gains: { lowercase: 6 },
  },
];

const viewSamples: Sample[] = [
  { value: "…/comte-18-mois-200g", product: "Comté AOP 18 mois 200 g" },
  { value: "…/beurre-demi-sel-250g", product: "Beurre demi-sel 250 g" },
  { value: "…/fr/brie-de-meaux", product: "Brie de Meaux AOP", needs: "dropLocale" },
  { value: "…/roquefort?utm_source=mail", product: "Roquefort Papillon", needs: "dropQuery" },
  { value: "…/blog/accords-vins", product: "", reason: "Blog page, not a product" },
  { value: "…/panier", product: "", reason: "Cart page, not a product" },
];

const cartSamples = (variants: boolean): Sample[] =>
  variants
    ? [
        { value: "3245-200G", product: "Comté AOP 18 mois · 200 g", needs: "variantSku" },
        { value: "3245-500G", product: "Comté AOP 18 mois · 500 g", needs: "variantSku" },
        { value: "5521", product: "Huile d’olive vierge extra" },
        { value: "8810-1KG", product: "Sel de Guérande · 1 kg", needs: "variantSku" },
        { value: "GIFT-CARD", product: "", reason: "Gift card, not in your catalog" },
      ]
    : [
        { value: "5521", product: "Huile d’olive vierge extra 50 cl" },
        { value: "3245", product: "Comté AOP 18 mois 200 g" },
        { value: "7702-NEW", product: "Miel de lavande 250 g", needs: "beforeDash" },
        { value: "GIFT-CARD", product: "", reason: "Gift card, not in your catalog" },
      ];

export function eventsFor(scenario: ScenarioId): EventSetup[] {
  const variants = scenario === "variants";
  const healthy = scenario === "healthy";
  const newStore = scenario === "newStore";

  const view: EventSetup = {
    id: "view",
    label: "Product views",
    rawName: "page_view",
    powers: "Trending picks and popularity in search",
    volume: newStore ? 340 : 10000,
    keys: healthy
      ? viewKeys.map((k) => (k.id === "page_url" ? { ...k, rates: { ...k.rates, link: 95 } } : k))
      : viewKeys,
    detected: { key: "page_url", field: "link", cleanups: [] },
    samples: viewSamples,
  };

  const cartKeyset = variants
    ? cartKeys.map((k) =>
        k.id === "sku" ? { ...k, rates: { ...k.rates, id: 32, variantSku: 94 }, gains: { lowercase: 1 } } : k
      )
    : healthy
      ? cartKeys.map((k) => (k.id === "sku" ? { ...k, rates: { ...k.rates, id: 97 } } : k))
      : cartKeys;

  const cart: EventSetup = {
    id: "cart",
    label: "Add-to-carts",
    rawName: "add_to_cart",
    powers: "“Bought together” picks and cart rates",
    volume: newStore ? 0 : 4210,
    keys: cartKeyset,
    detected: { key: "sku", field: "id", cleanups: [] },
    samples: cartSamples(variants),
  };

  const purchase: EventSetup = {
    id: "purchase",
    label: "Purchases",
    rawName: "purchase",
    powers: "Best sellers and sorting by revenue",
    volume: newStore ? 12 : 1597,
    keys: healthy || newStore
      ? [
          {
            id: "items_id",
            path: "items[].item_id",
            label: "Item ID",
            sample: "3245",
            rates: { id: 98, variantSku: 20, name: 0, link: 0 },
            gains: {},
          },
        ]
      : [],
    detected: healthy || newStore ? { key: "items_id", field: "id", cleanups: [] } : undefined,
    samples:
      healthy || newStore
        ? [{ value: "3245", product: "Comté AOP 18 mois 200 g" }]
        : [
            { value: "Order LGE-884120", product: "", reason: "The order has a total but no product lines" },
            { value: "Order LGE-884121", product: "", reason: "The order has a total but no product lines" },
          ],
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

/** Estimated purchases rebuilt from add-to-carts in visits that ended in an order. */
export const ESTIMATE_COVERAGE = 71;

export const TECH_MESSAGE = `Hi team,

Our purchase events don't say which products were bought, so Wingify Commerce can't count sales per product.

Could you add the products to each purchase event? For every order line, send:
• item_id: the product ID, the same one as in our product feed
• quantity and price

Example (GA4): purchase → items: [{ item_id: "3245", quantity: 1, price: 12.90 }]

Once it's live, Wingify will detect it automatically within a day.`;

export const PREVIEW_PRODUCTS = [
  { name: "Comté AOP 18 mois 200 g", views: 1284, carts: 312, purchases: 96, revenue: 1238 },
  { name: "Huile d’olive vierge extra 50 cl", views: 902, carts: 240, purchases: 71, revenue: 1065 },
  { name: "Brie de Meaux AOP", views: 655, carts: 118, purchases: 40, revenue: 476 },
];
