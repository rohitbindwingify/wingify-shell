/* Change summary: product and section crumbs show their nav icon before the name (`withIcon` on
 * the existing ProductCrumb / LeafCrumb), matching the workspace crown. @undo: drop `withIcon`.
 * Commerce Get started shows an "x/y completed" badge beside its crumb, kept in step with its checklist. */
import { useLocation } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { COMMERCE_BASE } from "@/config/navigation";
import { GET_STARTED_PROGRESS } from "@/data/getStarted";
import { resolveBreadcrumb } from "../../lib/nav";
import { useIsGetStartedLocked } from "@/store/getStartedOnboarding";
import { useCommerceSetupProgress } from "@/store/commerceSetupProgress";
import { LeafCrumb, ProductCrumb } from "./CrumbSwitchers";
import PageGuideCluster from "./PageGuideCluster";

/** Commerce onboarding page shows its step progress beside the crumb (dummy count). */
const COMMERCE_GET_STARTED_PATH = `${COMMERCE_BASE}/get-started`;

/**
 * Inner pages (a page that adds its own crumbs after this one, marked `data-subcrumbs`) don't
 * show the help "?" — it belongs to the top-level page only.
 */
const HIDE_ON_INNER_PAGES = "contents [body:has([data-subcrumbs])_&]:hidden";

export default function BreadcrumbNav() {
  const { pathname } = useLocation();
  const { item, leaf, siblings } = resolveBreadcrumb(pathname);
  const navLocked = useIsGetStartedLocked();
  const setupDone = useCommerceSetupProgress((st) => st.done);
  const setupTotal = useCommerceSetupProgress((st) => st.total);

  if (!item) return null;

  // Direct item: product switcher (or plain label for non-products).
  if (!item.sections || !leaf) {
    return (
      <div className="flex min-w-0 items-center gap-1 text-sm">
        <ProductCrumb item={item} locked={navLocked} tone="strong" withIcon />
        <span className={HIDE_ON_INNER_PAGES}>
          <PageGuideCluster guide={item.pageGuide} />
        </span>
        {item.path === COMMERCE_GET_STARTED_PATH && (
          <Badge tone="ocean" fill="light" size="sm">
            {setupDone}/{setupTotal} completed
          </Badge>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-1 text-sm">
      <ProductCrumb item={item} locked={navLocked} tone="normal" withIcon />
      <span className="text-muted-foreground" aria-hidden>
        /
      </span>
      <LeafCrumb
        leaf={leaf}
        siblings={siblings}
        locked={navLocked}
        tone="strong"
        withIcon
      />
      <span className={HIDE_ON_INNER_PAGES}>
        <PageGuideCluster guide={leaf.pageGuide} />
      </span>
      {leaf.path === "/home/get-started" && (
        <Badge tone="ocean" fill="light" size="sm">
          {GET_STARTED_PROGRESS}% Completed
        </Badge>
      )}
    </div>
  );
}
