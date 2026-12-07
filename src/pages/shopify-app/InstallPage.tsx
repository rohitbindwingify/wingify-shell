// @summary Stage 2 — install screen inside the store admin: what the app can access,
// in plain words, then Install. Lands on the app's first-open screen.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, RefreshCw } from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  INSTALL_PERMISSIONS,
  SHOPIFY_APP_PATH,
  SHOPIFY_STORE,
} from "@/data/shopifyConnect";
import PrototypeBar from "./PrototypeBar";
import StoreAdminFrame, { AppMark } from "./StoreAdminFrame";

export default function InstallPage() {
  const navigate = useNavigate();
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (!installing) return;
    const t = window.setTimeout(() => navigate(SHOPIFY_APP_PATH), 1400);
    return () => window.clearTimeout(t);
  }, [installing, navigate]);

  return (
    <>
      <StoreAdminFrame appInstalled={false}>
        <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-8 py-12">
          <Card className="shadow-none">
            <CardContent className="flex flex-col gap-7 p-8">
              <div className="flex items-center gap-4">
                <AppMark className="size-14 rounded-xl" />
                <div className="space-y-0.5">
                  <h1 className="text-xl font-semibold tracking-tight text-foreground">
                    Install Wingify Commerce
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    on {SHOPIFY_STORE.domain}
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <p className="text-sm font-medium text-foreground">
                  Wingify Commerce will be able to:
                </p>
                <ul className="flex flex-col gap-4">
                  {INSTALL_PERMISSIONS.map((p) => (
                    <li key={p.title} className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted">
                        <Check className="size-3" strokeWidth={2.5} aria-hidden />
                      </span>
                      <div className="space-y-0.5">
                        <p className="text-sm text-foreground">{p.title}</p>
                        <p className="text-xs text-muted-foreground">{p.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="rounded-lg bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
                Nothing changes on your storefront until you turn the app block on
                yourself. You can uninstall at any time.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={() => setInstalling(true)}
                  disabled={installing}
                  className="gap-1.5"
                >
                  {installing ? (
                    <RefreshCw className="size-4 animate-spin" strokeWidth={1.75} aria-hidden />
                  ) : null}
                  {installing ? "Installing…" : "Install"}
                </Button>
                <Button
                  variant="ghost"
                  disabled={installing}
                  onClick={() => navigate("/shopify-app/marketplace")}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </StoreAdminFrame>
      <PrototypeBar />
    </>
  );
}
