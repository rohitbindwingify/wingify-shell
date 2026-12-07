// @summary Stage 1 — the merchant is in their store admin. The home panel is left
// empty on purpose: "Apps ›" (or Search) in the sidebar opens the Apps search,
// where they find Wingify Commerce.
import { useState } from "react";
import AppsSearchDialog from "./AppsSearchDialog";
import PrototypeBar from "./PrototypeBar";
import StoreAdminFrame from "./StoreAdminFrame";

export default function AdminHomePage() {
  const [appsOpen, setAppsOpen] = useState(false);

  return (
    <>
      <StoreAdminFrame
        appInstalled={false}
        homeActive
        appsFocused={appsOpen}
        onAppsClick={() => setAppsOpen(true)}
      >
        <div className="min-h-full bg-background" />
      </StoreAdminFrame>
      <AppsSearchDialog open={appsOpen} onOpenChange={setAppsOpen} />
      <PrototypeBar hint="Click “Apps ›” in the sidebar and search “ab te”" />
    </>
  );
}
