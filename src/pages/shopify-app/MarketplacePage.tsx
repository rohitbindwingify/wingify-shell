// @summary Stage 2 — Wingify Commerce's App Store listing, reached from the admin's
// Apps search. Layout follows the reference listing: app facts + Install on the left,
// media on the right, description, pricing, reviews. Unbranded store chrome; the
// app itself carries the Wingify bird. Ratings and reviews are prototype samples.
import { useNavigate } from "react-router-dom";
import {
  Check,
  ChevronDown,
  Search,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { MARKETPLACE_LISTING } from "@/data/shopifyConnect";
import PrototypeBar from "./PrototypeBar";
import { AppMark } from "./StoreAdminFrame";

const L = MARKETPLACE_LISTING;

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
      <dd className="text-base text-muted-foreground">{children}</dd>
    </div>
  );
}

/** Grayscale hero: what the storefront looks like with Wingify Commerce. */
function Hero() {
  return (
    <div className="relative flex aspect-[16/9] overflow-hidden rounded-xl bg-foreground p-10 text-background">
      <div className="flex w-1/2 flex-col justify-between">
        <span className="flex items-center gap-2 text-sm">
          <img src="/wingify-logo-dark.svg" alt="" className="size-5" />
          Wingify Commerce
        </span>
        <div className="space-y-4">
          <p className="text-4xl font-semibold leading-tight tracking-tight">
            Search that learns from every shopper
          </p>
          <span className="block h-0.5 w-8 bg-background/60" />
          <p className="max-w-xs text-sm text-background/75">
            Smarter results, merchandising rules and recommendations on your
            storefront.
          </p>
        </div>
        <span />
      </div>
      <div className="flex w-1/2 flex-col justify-center gap-4 pl-8">
        <div className="rounded-lg bg-background p-3 text-foreground shadow-lg">
          <div className="flex h-8 items-center gap-2 rounded-md border border-border px-2 text-xs text-muted-foreground">
            <Search className="size-3.5" strokeWidth={1.75} aria-hidden />
            linen shirt
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-1.5">
                <div className="aspect-square rounded-md bg-muted" />
                <div className="h-1.5 w-3/4 rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg bg-background p-3 text-foreground shadow-lg">
          <p className="text-xs font-medium">Frequently bought together</p>
          <div className="mt-2 flex items-center gap-2">
            <div className="size-10 rounded-md bg-muted" />
            <span className="text-xs text-muted-foreground">+</span>
            <div className="size-10 rounded-md bg-muted" />
            <span className="ml-auto rounded-md bg-foreground px-2.5 py-1 text-[10px] text-background">
              Add both
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Thumb({ label }: { label: string }) {
  return (
    <div className="flex flex-1 flex-col gap-2 rounded-lg border border-border bg-background p-3">
      <p className="text-[10px] font-medium text-foreground">{label}</p>
      <div className="h-1.5 w-2/3 rounded bg-muted" />
      <div className="grid flex-1 grid-cols-2 gap-1.5">
        <div className="rounded bg-muted" />
        <div className="rounded bg-muted" />
      </div>
    </div>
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
          TS
        </span>
        </div>
      </header>

        <div className="mx-auto w-full max-w-7xl px-10 pb-16 pt-14">
          <div className="grid gap-16 lg:grid-cols-[360px_minmax(0,1fr)]">
            <aside className="flex flex-col gap-6">
              <div className="flex items-center gap-4">
                <AppMark className="size-16 rounded-xl" />
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Wingify Commerce
                </h1>
              </div>
              <Separator />
              <dl className="flex flex-col gap-6">
                <Fact label="Pricing">{L.pricing}</Fact>
                <Fact label="Popular with stores like yours">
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
              <Button onClick={install} className="h-14 w-full rounded-full text-base">
                Install
              </Button>
            </aside>

            <section className="flex flex-col gap-8">
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_220px]">
                <Hero />
                <div className="hidden flex-col gap-4 xl:flex">
                  {L.screenshots.map((s) => (
                    <Thumb key={s} label={s} />
                  ))}
                </div>
              </div>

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

        <section className="mx-auto grid w-full max-w-7xl gap-16 px-10 pb-40 pt-16 lg:grid-cols-[360px_minmax(0,1fr)]">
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
