// @summary Stage 1 — the merchant finds Wingify Commerce in the app marketplace.
// Generic, unbranded marketplace chrome. "Install" leads to the install screen.
import { useNavigate } from "react-router-dom";
import {
  Check,
  ChevronRight,
  Image,
  Search,
} from "@/components/icons/protoLucide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { MARKETPLACE_LISTING, SHOPIFY_STORE } from "@/data/shopifyConnect";
import wordmarkUrl from "@/assets/wingify-wordmark.png";
import PrototypeBar from "./PrototypeBar";
import { AppMark } from "./StoreAdminFrame";

export default function MarketplacePage() {
  const navigate = useNavigate();
  const install = () => navigate("/shopify-app/install");
  const L = MARKETPLACE_LISTING;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <header className="flex h-16 shrink-0 items-center justify-between gap-6 border-b border-border px-10">
        <span className="text-base font-semibold tracking-tight text-foreground">
          App Marketplace
        </span>
        <div className="flex h-9 w-full max-w-md items-center gap-2 rounded-md border border-border px-3 text-sm text-muted-foreground">
          <Search className="size-4" strokeWidth={1.75} aria-hidden />
          Search apps
        </div>
        <span className="flex items-center gap-2 text-sm text-foreground">
          <span className="flex size-6 items-center justify-center rounded bg-muted text-[10px] font-semibold">
            TS
          </span>
          {SHOPIFY_STORE.name}
        </span>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-10 pb-32 pt-8">
          <nav className="flex items-center gap-1.5 text-sm text-muted-foreground" aria-label="Breadcrumb">
            <span>Apps</span>
            <ChevronRight className="size-3.5" strokeWidth={1.75} aria-hidden />
            <span>{L.categories[0]}</span>
            <ChevronRight className="size-3.5" strokeWidth={1.75} aria-hidden />
            <span className="text-foreground">Wingify Commerce</span>
          </nav>

          <section className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex flex-col gap-6">
              <div className="flex items-start gap-5">
                <AppMark className="size-20 rounded-2xl" />
                <div className="space-y-1.5">
                  <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                    Wingify Commerce
                  </h1>
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    by <img src={wordmarkUrl} alt={L.developer} className="h-4 w-auto" />
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {L.categories.map((c) => (
                      <Badge key={c} tone="neutral" size="md">
                        {c}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
              <p className="max-w-2xl text-lg text-foreground">{L.tagline}</p>
              <ul className="flex flex-col gap-2.5">
                {L.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-2.5 text-sm text-foreground">
                    <Check className="size-4" strokeWidth={2} aria-hidden />
                    {h}
                  </li>
                ))}
              </ul>
            </div>

            <Card className="h-fit shadow-none">
              <CardContent className="flex flex-col gap-5 p-6">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Pricing</p>
                  <p className="text-sm font-medium text-foreground">{L.pricing}</p>
                </div>
                <Button size="lg" className="w-full" onClick={install}>
                  Install
                </Button>
                <p className="text-xs text-muted-foreground">
                  Installs on {SHOPIFY_STORE.domain}. You'll review what the app can
                  access before anything changes.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="grid gap-4 sm:grid-cols-3" aria-label="Screenshots">
            {L.screenshots.map((s) => (
              <div
                key={s}
                className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted text-sm text-muted-foreground"
              >
                <Image className="size-6" strokeWidth={1.5} aria-hidden />
                {s}
              </div>
            ))}
          </section>

          <Separator />

          <section className="grid gap-10 sm:grid-cols-3">
            {L.features.map((f) => (
              <div key={f.title} className="space-y-2">
                <h2 className="text-base font-semibold text-foreground">{f.title}</h2>
                <p className="text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border px-8 py-6">
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">
                Ready when you are
              </p>
              <p className="text-sm text-muted-foreground">
                Install, log in once, and your catalog starts syncing.
              </p>
            </div>
            <Button onClick={install}>Install</Button>
          </section>
        </div>
      </div>
      <PrototypeBar />
    </div>
  );
}
