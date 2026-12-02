// Dummy visitor attributes for Data360 → Attributes (Standard + My Attribute / custom).
// Change: +50 Standard and +50 My Attribute rows generated below for sticky-header / scroll testing.

export type AttributeKind = "Standard" | "My Attribute";
export type AttributeDataType = "Text" | "Number" | "Boolean" | "Date";

export type Attribute = {
  id: string;
  name: string;
  apiName: string;
  kind: AttributeKind;
  dataType: AttributeDataType;
  description: string;
  createdBy: string;
  createdOn: string; // ISO
  /** Display label under name for some custom attrs (e.g. user_id → User ID). */
  displayName?: string;
  sampleValues: string[];
  /** Regex patterns shown under Store Data Config (custom only). */
  unmaskedList?: string[];
};

function iso(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m - 1, d)).toISOString();
}

const SEED_ATTRIBUTES: Attribute[] = [
  {
    id: "std-1",
    name: "Session Landing Page URL",
    apiName: "sessionLandingPageUrl",
    kind: "Standard",
    dataType: "Text",
    description:
      "Target visitors based on the specific URL they landed on when they started their current session. Useful for campaign-entry and acquisition analysis.",
    createdBy: "Wingify",
    createdOn: iso(2024, 1, 15),
    sampleValues: ["https://vwo.com/", "https://vwo.com/pricing", "https://app.vwo.com"],
  },
  {
    id: "std-2",
    name: "Minute of the Hour",
    apiName: "minuteOfTheHour",
    kind: "Standard",
    dataType: "Number",
    description:
      "Use this to segment visitors who arrive on your test page during specific minutes of an hour. For this, Wingify considers the visitor's local time zone.",
    createdBy: "Wingify",
    createdOn: iso(2024, 1, 15),
    sampleValues: ["0", "15", "30", "45"],
  },
  {
    id: "std-3",
    name: "Average Time Spent per Page in a Session",
    apiName: "avgTimeSpentPerPage",
    kind: "Standard",
    dataType: "Number",
    description:
      "Use this to segment visitors based on the average time (in seconds) they spend on a page during their current session.",
    createdBy: "Wingify",
    createdOn: iso(2024, 1, 15),
    sampleValues: ["12", "45", "120"],
  },
  {
    id: "std-4",
    name: "Days Since Last Visit",
    apiName: "daysSinceLastVisit",
    kind: "Standard",
    dataType: "Number",
    description:
      "Segment returning visitors by how many days have passed since their previous visit.",
    createdBy: "Wingify",
    createdOn: iso(2024, 1, 15),
    sampleValues: ["0", "3", "14", "30"],
  },
  {
    id: "std-5",
    name: "Time Spent in a Session",
    apiName: "timeSpentInSession",
    kind: "Standard",
    dataType: "Number",
    description:
      "Total time (in seconds) the visitor has spent in the current session across pages.",
    createdBy: "Wingify",
    createdOn: iso(2024, 1, 15),
    sampleValues: ["60", "180", "600"],
  },
  {
    id: "std-6",
    name: "Browser Language",
    apiName: "browserLanguage",
    kind: "Standard",
    dataType: "Text",
    description:
      "The preferred language reported by the visitor's browser (e.g. en-US, fr-FR).",
    createdBy: "Wingify",
    createdOn: iso(2024, 1, 15),
    sampleValues: ["en-US", "en-GB", "hi-IN"],
  },
  {
    id: "std-7",
    name: "App Version (Feature Experience)",
    apiName: "appVersion",
    kind: "Standard",
    dataType: "Text",
    description:
      "Mobile or embedded app version string, used for Feature Experience targeting.",
    createdBy: "Wingify",
    createdOn: iso(2024, 3, 2),
    sampleValues: ["3.2.1", "3.3.0"],
  },
  {
    id: "std-8",
    name: "Browser Version (Feature Experience)",
    apiName: "browserVersion",
    kind: "Standard",
    dataType: "Text",
    description: "Browser version string captured for Feature Experience campaigns.",
    createdBy: "Wingify",
    createdOn: iso(2024, 3, 2),
    sampleValues: ["126.0", "125.0"],
  },
  {
    id: "std-9",
    name: "OS Version (Feature Experience)",
    apiName: "osVersion",
    kind: "Standard",
    dataType: "Text",
    description: "Operating system version for Feature Experience targeting.",
    createdBy: "Wingify",
    createdOn: iso(2024, 3, 2),
    sampleValues: ["17.5", "14.4"],
  },
  {
    id: "std-10",
    name: "Manufacturer",
    apiName: "manufacturer",
    kind: "Standard",
    dataType: "Text",
    description: "Device manufacturer name when available from the client environment.",
    createdBy: "Wingify",
    createdOn: iso(2024, 3, 2),
    sampleValues: ["Apple", "Samsung", "Google"],
  },
  {
    id: "std-11",
    name: "Device Model",
    apiName: "deviceModel",
    kind: "Standard",
    dataType: "Text",
    description: "Device model identifier for mobile and tablet visitors.",
    createdBy: "Wingify",
    createdOn: iso(2024, 3, 2),
    sampleValues: ["iPhone15,2", "Pixel 8"],
  },
  {
    id: "std-12",
    name: "Locale",
    apiName: "locale",
    kind: "Standard",
    dataType: "Text",
    description: "Visitor locale used for regional experiences and formatting.",
    createdBy: "Wingify",
    createdOn: iso(2024, 3, 2),
    sampleValues: ["en_US", "de_DE"],
  },
  {
    id: "std-13",
    name: "Visitor ID",
    apiName: "visitorId",
    kind: "Standard",
    dataType: "Text",
    description: "Persistent anonymous visitor identifier assigned by Wingify.",
    createdBy: "Wingify",
    createdOn: iso(2024, 1, 10),
    sampleValues: ["vwo_a1b2c3", "vwo_d4e5f6"],
  },
  {
    id: "custom-1",
    name: "propTest",
    apiName: "propTest",
    kind: "My Attribute",
    dataType: "Text",
    description: "",
    createdBy: "Akshay Patel",
    createdOn: iso(2026, 6, 18),
    sampleValues: [],
    unmaskedList: [".*"],
  },
  {
    id: "custom-2",
    name: "AB Tasty visitor id",
    apiName: "abTastyVisitorId",
    kind: "My Attribute",
    dataType: "Text",
    description: "",
    createdBy: "Ankit Jain",
    createdOn: iso(2026, 6, 18),
    sampleValues: [],
    unmaskedList: [".*"],
  },
  {
    id: "custom-3",
    name: "AB Tasty EAI segment",
    apiName: "abTastyEaiSegment",
    kind: "My Attribute",
    dataType: "Text",
    description: "Segment label synced from AB Tasty EAI for cross-tool targeting.",
    createdBy: "Ankit Jain",
    createdOn: iso(2026, 5, 12),
    sampleValues: ["high_intent", "trial"],
    unmaskedList: [".*"],
  },
  {
    id: "custom-4",
    name: "user_id",
    apiName: "user_id",
    displayName: "User ID",
    kind: "My Attribute",
    dataType: "Text",
    description: "Authenticated product user id from your identity system.",
    createdBy: "Akshay Patel",
    createdOn: iso(2026, 4, 2),
    sampleValues: ["usr_1001", "usr_2044"],
    unmaskedList: [".*"],
  },
  {
    id: "custom-5",
    name: "test_attr",
    apiName: "test_attr",
    kind: "My Attribute",
    dataType: "Text",
    description: "Temporary attribute used for integration and QA checks.",
    createdBy: "Randeep",
    createdOn: iso(2026, 3, 20),
    sampleValues: ["alpha", "beta"],
    unmaskedList: [".*"],
  },
  {
    id: "custom-6",
    name: "logged_in",
    apiName: "logged_in",
    kind: "My Attribute",
    dataType: "Boolean",
    description: "Whether the visitor is authenticated in the current session.",
    createdBy: "Divyanshu Kalra",
    createdOn: iso(2026, 2, 8),
    sampleValues: ["true", "false"],
    unmaskedList: [".*"],
  },
  {
    id: "custom-7",
    name: "account_id",
    apiName: "account_id",
    kind: "My Attribute",
    dataType: "Text",
    description: "Billing or workspace account identifier for B2B visitors.",
    createdBy: "Anita Shah",
    createdOn: iso(2026, 1, 22),
    sampleValues: ["acc_88", "acc_91"],
    unmaskedList: [".*"],
  },
  {
    id: "custom-8",
    name: "Login",
    apiName: "Login",
    kind: "My Attribute",
    dataType: "Boolean",
    description: "Legacy login flag used by older funnels.",
    createdBy: "Vikas Gupta",
    createdOn: iso(2025, 11, 4),
    sampleValues: ["true", "false"],
  },
  {
    id: "custom-9",
    name: "UserRole",
    apiName: "UserRole",
    kind: "My Attribute",
    dataType: "Text",
    description: "Application role such as admin, editor, or viewer.",
    createdBy: "Akshay Patel",
    createdOn: iso(2025, 10, 15),
    sampleValues: ["admin", "editor", "viewer"],
    unmaskedList: [".*"],
  },
  {
    id: "custom-10",
    name: "Lead_Score",
    apiName: "Lead_Score",
    kind: "My Attribute",
    dataType: "Number",
    description: "Marketing lead score synced from CRM for prioritization.",
    createdBy: "Ankit Jain",
    createdOn: iso(2025, 9, 1),
    sampleValues: ["12", "48", "91"],
  },
  {
    id: "custom-11",
    name: "Business_type",
    apiName: "Business_type",
    kind: "My Attribute",
    dataType: "Text",
    description: "Self-reported business type from onboarding (SaaS, agency, ecommerce).",
    createdBy: "Randeep",
    createdOn: iso(2025, 8, 18),
    sampleValues: ["saas", "agency", "ecommerce"],
  },
  {
    id: "custom-12",
    name: "Converting URL",
    apiName: "convertingUrl",
    kind: "My Attribute",
    dataType: "Text",
    description: "Last URL where the visitor completed a conversion goal.",
    createdBy: "Wingify Support",
    createdOn: iso(2025, 7, 9),
    sampleValues: ["https://app.vwo.com/checkout/success"],
  },
];

const DATA_TYPES: AttributeDataType[] = ["Text", "Number", "Boolean", "Date"];

const CUSTOM_CREATORS = [
  "Akshay Patel",
  "Ankit Jain",
  "Randeep",
  "Divyanshu Kalra",
  "Anita Shah",
  "Vikas Gupta",
  "Wingify Support",
] as const;

/** Extra Standard attributes (std-14 … std-63) for list scroll / sticky headers. */
const EXTRA_STANDARD: Attribute[] = [
  "Hour of the Day",
  "Day of the Week",
  "Traffic Source",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "UTM Content",
  "UTM Term",
  "Referrer Domain",
  "Landing Page Path",
  "Exit Page URL",
  "Pages Viewed in Session",
  "Session Count",
  "New vs Returning",
  "Device Type",
  "Screen Width",
  "Screen Height",
  "Viewport Width",
  "Connection Type",
  "Country",
  "Region",
  "City",
  "DMA Code",
  "IP Organization",
  "Browser Name",
  "Browser Engine",
  "OS Name",
  "Is Mobile",
  "Is Tablet",
  "Is Desktop",
  "Touch Support",
  "Cookie Enabled",
  "Do Not Track",
  "Ad Blocker Detected",
  "JavaScript Enabled",
  "Campaign ID Seen",
  "Variation ID Seen",
  "Goal Reached Count",
  "Last Goal Name",
  "Cart Value",
  "Cart Item Count",
  "Product Category Viewed",
  "Search Query",
  "Form Field Count",
  "Scroll Depth Max",
  "Rage Click Count",
  "Dead Click Count",
  "Error Click Count",
  "Heatmap Page Key",
  "Recording Eligible",
].map((name, i) => {
  const n = i + 14;
  const dataType = DATA_TYPES[i % DATA_TYPES.length]!;
  const apiName = name
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, c: string) => c.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, "");
  const camel = apiName.charAt(0).toLowerCase() + apiName.slice(1);
  return {
    id: `std-${n}`,
    name,
    apiName: camel || `standardAttr${n}`,
    kind: "Standard" as const,
    dataType,
    description: `Use this standard attribute to segment visitors by ${name.toLowerCase()}.`,
    createdBy: "Wingify",
    createdOn: iso(2024, ((i % 12) + 1) as number, ((i % 27) + 1) as number),
    sampleValues:
      dataType === "Boolean"
        ? ["true", "false"]
        : dataType === "Number"
          ? [String(i + 1), String((i + 1) * 3), String((i + 1) * 10)]
          : dataType === "Date"
            ? ["2024-01-15", "2025-06-01", "2026-03-20"]
            : [`sample_${n}_a`, `sample_${n}_b`],
  };
});

/** Extra My Attribute rows (custom-13 … custom-62) for list scroll / sticky headers. */
const EXTRA_CUSTOM: Attribute[] = [
  "plan_tier",
  "subscription_status",
  "trial_days_left",
  "mrr_band",
  "company_size",
  "industry",
  "lifecycle_stage",
  "nps_score",
  "csat_score",
  "last_purchase_date",
  "purchase_count",
  "avg_order_value",
  "preferred_channel",
  "email_opt_in",
  "sms_opt_in",
  "push_opt_in",
  "feature_flag_beta",
  "onboarding_step",
  "workspace_count",
  "seat_count",
  "integration_count",
  "api_calls_30d",
  "support_tickets_open",
  "churn_risk",
  "expansion_ready",
  "persona",
  "job_title",
  "department",
  "seniority",
  "region_code",
  "timezone",
  "currency",
  "language_pref",
  "ab_cohort",
  "experiment_bucket",
  "referral_code",
  "affiliate_id",
  "partner_id",
  "discount_eligible",
  "loyalty_tier",
  "points_balance",
  "wishlist_count",
  "cart_abandoned",
  "checkout_started",
  "payment_method",
  "shipping_speed",
  "fulfillment_region",
  "inventory_alert",
  "content_affinity",
  "last_campaign_touch",
].map((name, i) => {
  const n = i + 13;
  const dataType = DATA_TYPES[i % DATA_TYPES.length]!;
  const creator = CUSTOM_CREATORS[i % CUSTOM_CREATORS.length]!;
  const display =
    name.includes("_")
      ? name
          .split("_")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ")
      : undefined;
  return {
    id: `custom-${n}`,
    name,
    apiName: name,
    ...(display ? { displayName: display } : {}),
    kind: "My Attribute" as const,
    dataType,
    description: `Custom attribute synced for ${display ?? name} targeting and reporting.`,
    createdBy: creator,
    createdOn: iso(2025, ((i % 12) + 1) as number, ((i % 27) + 1) as number),
    sampleValues:
      dataType === "Boolean"
        ? ["true", "false"]
        : dataType === "Number"
          ? [String(i + 2), String((i + 2) * 5), String((i + 2) * 12)]
          : dataType === "Date"
            ? ["2025-02-01", "2025-09-15", "2026-01-10"]
            : [`${name}_a`, `${name}_b`],
    unmaskedList: [".*"],
  };
});

export const ATTRIBUTES: Attribute[] = [
  ...SEED_ATTRIBUTES,
  ...EXTRA_STANDARD,
  ...EXTRA_CUSTOM,
];

