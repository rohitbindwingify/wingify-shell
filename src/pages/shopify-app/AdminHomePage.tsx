// @summary Stage 1 — the merchant is on their store admin home. "Apps ›" (or Search)
// opens the Apps search, where they find Wingify Commerce.
import { useState } from "react";
import {
  History,
  Lock,
  Mic,
  Package,
  Plus,
  Rocket,
  Sparkles,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SHOPIFY_STORE } from "@/data/shopifyConnect";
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
        <div className="flex min-h-full flex-col items-center bg-background px-8 pb-32 pt-8">
          <p className="self-end text-xs text-muted-foreground">
            Questions? <span className="font-medium text-foreground underline">Contact support</span>
          </p>

          <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
            <div className="relative h-48 rounded-xl border border-border bg-muted">
              <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-md bg-foreground/70 px-2 py-1 text-xs text-background">
                <Lock className="size-3" strokeWidth={2} aria-hidden />
                Private
              </span>
            </div>
            <Button className="w-full gap-1.5 rounded-full">
              <Rocket className="size-4" strokeWidth={1.75} aria-hidden />
              Launch your online store
            </Button>
          </div>

          <h1 className="mt-10 text-center text-3xl font-semibold tracking-tight text-foreground">
            {SHOPIFY_STORE.name} is set up to take payments
            <br />
            What do you want to work on next?
          </h1>

          <div className="mt-6 w-full max-w-2xl rounded-2xl border border-border bg-background p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">Is my store ready to launch?</p>
            <div className="mt-6 flex items-center justify-between text-foreground">
              <Sparkles className="size-4" strokeWidth={1.75} aria-hidden />
              <div className="flex items-center gap-4 text-sm">
                <span className="flex items-center gap-1.5">
                  <History className="size-4" strokeWidth={1.75} aria-hidden />
                  Recents
                </span>
                <Plus className="size-4" strokeWidth={1.75} aria-hidden />
                <Mic className="size-4" strokeWidth={1.75} aria-hidden />
              </div>
            </div>
          </div>

          <Card className="mt-16 w-full max-w-sm shadow-none">
            <CardContent className="space-y-3 p-2 pb-5">
              <div className="flex h-40 items-center justify-center rounded-lg bg-muted">
                <span className="flex size-16 items-center justify-center rounded-lg border border-border bg-background">
                  <Package className="size-6 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                </span>
              </div>
              <div className="space-y-1 px-3">
                <p className="text-base font-medium text-foreground">
                  Import your product catalog
                </p>
                <p className="text-sm text-muted-foreground">
                  Get your existing products, images, and pricing into your store
                  all at once.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </StoreAdminFrame>
      <AppsSearchDialog open={appsOpen} onOpenChange={setAppsOpen} />
      <PrototypeBar hint="Click “Apps ›” in the sidebar and search “ab te”" />
    </>
  );
}
