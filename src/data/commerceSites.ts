/** Dummy Commerce sites for the Commerce site switcher (Commerce scopes everything to a site). */
export type CommerceSite = {
  siteId: string;
  name: string;
  domain: string;
};

export const COMMERCE_SITES: CommerceSite[] = [
  { siteId: "1331", name: "Rohit", domain: "rohit-store.com" },
  { siteId: "1402", name: "Acme Retail", domain: "acme-retail.com" },
  { siteId: "1518", name: "Northwind Foods", domain: "northwind.shop" },
  { siteId: "1620", name: "Pinecrest Outdoors", domain: "pinecrest.co" },
  { siteId: "1777", name: "Sable Fashion", domain: "sable.fashion" },
  { siteId: "1893", name: "Willow Home", domain: "willowhome.com" },
  { siteId: "1954", name: "Yonder Hotels", domain: "yonder.travel" },
];
