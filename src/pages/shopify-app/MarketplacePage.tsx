// @summary Stage 2 — Wingify Commerce's App Store listing, reached from the admin's
// Apps search. Layout follows the reference listing: app facts + Install on the left,
// media on the right, description, pricing, reviews. Unbranded store chrome; the
// app itself carries the Wingify bird. Ratings and reviews are prototype samples.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { MARKETPLACE_LISTING } from "@/data/shopifyConnect";
import PrototypeBar from "./PrototypeBar";
import { AppMark } from "./StoreAdminFrame";

const L = MARKETPLACE_LISTING;

/** Slides from the Figma artboard "Wingify Commerce listing · all products" (Shopify Connect file, node 108:9). */
const LISTING_MEDIA = [
  { src: "/shopify-app/listing/01-overview.png", alt: "Search, recommendations and merchandising, made easy" },
  { src: "/shopify-app/listing/02-search-typos.png", alt: "Shoppers find it, even with typos" },
  { src: "/shopify-app/listing/03-search-as-you-type.png", alt: "Show products as shoppers type" },
  { src: "/shopify-app/listing/04-search-test-changes.png", alt: "Test every change before it goes live" },
  { src: "/shopify-app/listing/05-recs-every-page.png", alt: "Smart picks on every page" },
  { src: "/shopify-app/listing/06-recs-bought-together.png", alt: "Bigger carts with bought together" },
  { src: "/shopify-app/listing/07-merch-best-sellers.png", alt: "Put best sellers front and center" },
  { src: "/shopify-app/listing/08-setup-live-in-minutes.png", alt: "Live on your store in minutes" },
];

function Stars({ count = 5, className }: { count?: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-0.5", className)} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <span key={i}>★</span>
      ))}
    </span>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm font-semibold text-foreground">{label}</dt>
      <dd className="text-sm text-muted-foreground">{children}</dd>
    </div>
  );
}

/** Shopify's listing gallery: one large image, three smaller ones stacked on its right,
 *  the last showing "+N" for the rest. Any image opens a viewer to page through all of them. */
function Gallery() {
  const [viewing, setViewing] = useState<number | null>(null);
  const extra = LISTING_MEDIA.length - 4;
  const open = (i: number) => setViewing(i);
  const step = (d: number) =>
    setViewing((v) => (v === null ? v : (v + d + LISTING_MEDIA.length) % LISTING_MEDIA.length));
  const shown = viewing === null ? null : LISTING_MEDIA[viewing];
  return (
    <>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,3.2fr)_minmax(0,1fr)]">
        <button type="button" onClick={() => open(0)} aria-label={`Open image: ${LISTING_MEDIA[0].alt}`}>
          <img
            src={LISTING_MEDIA[0].src}
            alt={LISTING_MEDIA[0].alt}
            className="aspect-video w-full rounded-xl border border-border object-cover"
          />
        </button>
        <div className="hidden flex-col justify-between gap-3 xl:flex">
          {[1, 2, 3].map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => open(i)}
              aria-label={i === 3 && extra > 0 ? `Show all ${LISTING_MEDIA.length} images` : `Open image: ${LISTING_MEDIA[i].alt}`}
              className="relative overflow-hidden rounded-lg border border-border"
            >
              <img src={LISTING_MEDIA[i].src} alt="" className="aspect-video w-full object-cover" />
              {i === 3 && extra > 0 && (
                <span className="absolute inset-0 flex items-center justify-center bg-foreground/55 text-lg font-semibold text-background">
                  +{extra}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <Dialog open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-5xl">
          <DialogTitle className="sr-only">{shown?.alt ?? "Images"}</DialogTitle>
          {shown && (
            <div className="space-y-3">
              <img src={shown.src} alt={shown.alt} className="aspect-video w-full rounded-lg border border-border object-cover" />
              <div className="flex items-center justify-between">
                <Button variant="outline" size="icon" onClick={() => step(-1)} aria-label="Previous image">
                  <ChevronLeft aria-hidden />
                </Button>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {viewing! + 1} of {LISTING_MEDIA.length}
                </span>
                <Button variant="outline" size="icon" onClick={() => step(1)} aria-label="Next image">
                  <ChevronRight aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function MarketplacePage() {
  const navigate = useNavigate();
  const install = () => navigate("/shopify-app/install");
  const total = L.ratingBreakdown.reduce((n, r) => n + r.count, 0);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto">
      {/* Header shares the page container (max-w-7xl px-10) so the logo lines up
          with the app column and the avatar with the media's right edge. */}
      <header className="sticky top-0 z-10 border-b border-border bg-background">
        <div className="mx-auto flex h-20 w-full max-w-7xl items-center gap-8 px-10">
        <span className="flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
          <span className="flex size-7 items-center justify-center rounded-md bg-foreground text-xs font-semibold text-background">
            S
          </span>
          App Store
        </span>
        <div className="ml-auto flex h-12 w-full max-w-xl items-center gap-3 rounded-full border border-border px-5 text-base text-muted-foreground">
          <Search className="size-4" strokeWidth={1.75} aria-hidden />
          Search apps, guides, and more
        </div>
        <span className="flex items-center gap-1 text-base text-foreground">
          Browse apps
          <ChevronDown className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-sm text-foreground">
          LV
        </span>
        </div>
      </header>

        <div className="mx-auto w-full max-w-7xl px-10 pb-16 pt-14">
          <div className="grid gap-14 lg:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <AppMark className="size-12 rounded-xl" />
                <h1 className="text-lg font-semibold tracking-tight text-foreground">
                  Wingify Commerce
                </h1>
              </div>
              <Separator />
              <dl className="flex flex-col gap-5">
                <Fact label="Pricing">{L.pricing}</Fact>
                <Fact label="Popular with">
                  <span className="flex items-center gap-1.5">
                    <Check className="size-3.5" strokeWidth={2} aria-hidden />
                    {L.popular}
                  </span>
                </Fact>
                <Fact label="Rating">
                  <span className="flex items-center gap-1 text-foreground">
                    {L.rating}
                    <span aria-hidden>★</span>
                    <span className="underline">({L.reviewCount})</span>
                  </span>
                </Fact>
                <Fact label="Developer">
                  <span className="text-foreground underline">{L.developer}</span>
                </Fact>
              </dl>
              <Button onClick={install} className="h-11 w-full rounded-full text-sm">
                Install
              </Button>
            </aside>

            <section className="flex flex-col gap-8">
              <Gallery />

              <div className="space-y-5">
                <h2 className="text-xl font-semibold text-foreground">{L.headline}</h2>
                <p className="text-base leading-relaxed text-muted-foreground">
                  {L.description}
                </p>
                <ul className="list-disc space-y-1.5 pl-5 text-base text-muted-foreground">
                  {L.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>

              <dl>
                {[
                  ["Languages", L.languages],
                  ["Works with", L.worksWith],
                  ["Categories", L.categories.join(", ")],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="grid grid-cols-[200px_1fr] gap-6 border-t border-border py-5"
                  >
                    <dt className="text-sm font-semibold text-foreground">{k}</dt>
                    <dd className="text-base text-foreground">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>

        <section className="bg-muted/60">
          <div className="mx-auto w-full max-w-7xl space-y-8 px-10 py-16">
            <div className="space-y-1.5">
              <h2 className="text-3xl font-semibold tracking-tight text-foreground">Pricing</h2>
              <p className="text-base text-muted-foreground">
                Choose the plan that best fits your business.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {L.plans.map((p) => (
                <Card key={p.name} className="shadow-sm">
                  <CardContent className="space-y-2 p-7">
                    <p className="text-sm text-muted-foreground">{p.name}</p>
                    <p className="text-2xl font-semibold text-foreground">{p.price}</p>
                    <p className="text-sm text-muted-foreground">{p.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              All charges are billed in USD.{" "}
              <span className="font-medium text-foreground underline">See all pricing options</span>
            </p>
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-7xl gap-16 px-10 pb-40 pt-16 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="space-y-6">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground">
              Reviews <span className="text-lg font-normal">({L.reviewCount})</span>
            </h2>
            <div className="space-y-3">
              <p className="text-lg font-semibold text-foreground">Overall rating</p>
              <div className="flex items-center gap-3 text-foreground">
                <span className="text-4xl font-semibold">{L.rating}</span>
                <Stars className="text-xl" />
              </div>
              <div className="space-y-2 pt-1">
                {L.ratingBreakdown.map((r) => (
                  <div key={r.stars} className="flex items-center gap-3 text-base text-foreground">
                    <span className="flex w-8 items-center gap-0.5">
                      {r.stars}
                      <span aria-hidden>★</span>
                    </span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-foreground"
                        style={{ width: `${(r.count / total) * 100}%` }}
                      />
                    </span>
                    <span className="w-8 text-right">{r.count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="rounded-full">
                Write a review
              </Button>
              <Button variant="outline" className="rounded-full">
                All reviews
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-10">
            <p className="text-xs text-muted-foreground">Sample reviews (prototype data)</p>
            {L.reviews.map((r) => (
              <article
                key={r.store}
                className="grid gap-6 sm:grid-cols-[200px_minmax(0,1fr)_auto]"
              >
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-foreground">{r.store}</p>
                  <p className="text-sm text-muted-foreground">{r.country}</p>
                  <p className="text-sm text-muted-foreground">{r.usage}</p>
                </div>
                <div className="space-y-3 text-foreground">
                  <Stars />
                  <p className="text-base">{r.text}</p>
                </div>
                <p className="text-sm text-muted-foreground">{r.date}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
      <PrototypeBar hint="Click Install to continue" />
    </div>
  );
}
