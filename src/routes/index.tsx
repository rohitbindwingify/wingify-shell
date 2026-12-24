import type { ComponentType } from "react";
import {
  createBrowserRouter,
  Navigate,
  useLocation,
  useParams,
  type RouteObject,
} from "react-router-dom";
import {
  COMMERCE_BASE,
  COMMERCE_NAV,
  NAV,
  PROFILE_MODES,
  firstModePath,
  flattenNavLeaves,
  modeLeaves,
} from "../config/navigation";
import { firstChildPath, isProfileModePath } from "../lib/nav";
import AppLayout from "../components/layout/AppLayout";
import DetailShell from "../components/layout/DetailShell";
import DrillInShell from "../components/layout/DrillInShell";
import RootChrome from "../components/layout/RootChrome";
import ShopifyAppPage from "../pages/shopify-app/ShopifyAppPage";
import ShopifyMarketplacePage from "../pages/shopify-app/MarketplacePage";
import ShopifyAdminHomePage from "../pages/shopify-app/AdminHomePage";
import ShopifyInstallPage from "../pages/shopify-app/InstallPage";
import PlaceholderPage from "../pages/PlaceholderPage";
import StartPageRedirect from "../pages/ai-first/StartPageRedirect";
import WingzHomePage from "../pages/ai-first/WingzHomePage";
import PlaybookPage from "../pages/ai-first/PlaybookPage";
import ItemPage from "../pages/ai-first/ItemPage";
import YourViewPage from "../pages/ai-first/YourViewPage";
import WelcomePage from "../pages/ai-first/WelcomePage";
import { ChatgptMockPage, SlackMockPage } from "../pages/ai-first/OutsidePages";
import { EdgeStatesPage, PrototypeGuidePage } from "../pages/ai-first/GuidePages";
import {
  AnalyticsStrip,
  FlagRolloutStrip,
  HeatmapsStrip,
  PlanStrip,
  RecordingsStrip,
  SegmentsStrip,
  SurveysStrip,
  WebExperimentationStrip,
  withWingz,
} from "../components/ai-first/ProductStrips";
import { AgentVisitorsPage, WebsiteOverlayPage } from "../pages/ai-first/InsightsPages";
import WebExperimentation from "../pages/WebExperimentation";
import ConfigPage from "../pages/config/ConfigPage";
import ReportsPage from "../pages/reports/ReportsPage";
import EditorPage from "../pages/editor/EditorPage";
import IntegrationsPage from "../pages/integrations/IntegrationsPage";
import IntegrationDetailPage from "../pages/integrations/IntegrationDetailPage";
import AccountGeneralPage from "../pages/settings/AccountGeneralPage";
import AccountUsersPage from "../pages/settings/AccountUsersPage";
import MySubscriptionPage from "../pages/settings/MySubscriptionPage";
import InvoiceHistoryPage from "../pages/settings/InvoiceHistoryPage";
import BillingProfilePage from "../pages/settings/BillingProfilePage";
import VisitorAllocationPage from "../pages/settings/VisitorAllocationPage";
import WebExperimentationSubscriptionPage from "../pages/settings/WebExperimentationSubscriptionPage";
import HistoricalMtuConsumption from "../pages/settings/HistoricalMtuConsumption";
import { WEB_EXP_SUBSCRIPTION_PATH } from "../data/webExperimentationSubscription";
import WebsitesAndAppsPage from "../pages/websites-and-apps/WebsitesAndAppsPage";
import WebsiteDetailPage from "../pages/websites-and-apps/WebsiteDetailPage";
import AssetImagesPage from "../pages/configuration/AssetImagesPage";
import AssetWidgetsPage from "../pages/configuration/AssetWidgetsPage";
import AssetThemesPage from "../pages/configuration/AssetThemesPage";
import PagesPage from "../pages/configuration/PagesPage";
import UpgradeTestingWebPage from "../pages/upgrade/UpgradeTestingWebPage";
import UpgradePersonalizeWebPage from "../pages/upgrade/UpgradePersonalizeWebPage";
import UpgradeFeatureManagementPage from "../pages/upgrade/UpgradeFeatureManagementPage";
import UpgradeBehaviorAnalyticsPage from "../pages/upgrade/UpgradeBehaviorAnalyticsPage";
import UpgradeUserFeedbackPage from "../pages/upgrade/UpgradeUserFeedbackPage";
import UpgradeSearchPage from "../pages/upgrade/UpgradeSearchPage";
import UpgradeRecommendationsPage from "../pages/upgrade/UpgradeRecommendationsPage";
import UpgradePushNotificationsPage from "../pages/upgrade/UpgradePushNotificationsPage";
import UpgradeWingzPage from "../pages/upgrade/UpgradeWingzPage";
import AnalyticsChartsPage from "../pages/design/AnalyticsChartsPage";
import FormGalleryPage from "../pages/design/FormGalleryPage";
import DesignSystemPage from "../pages/design/DesignSystemPage";
import WelcomeStartPreviewPage from "../pages/design/WelcomeStartPreviewPage";
import BreadcrumbWorkspaceOptionsPage from "../pages/design/BreadcrumbWorkspaceOptionsPage";
import AgentFirstDocsPage from "../pages/design/AgentFirstDocsPage";
import SessionRecordingsPage from "../pages/insights/SessionRecordingsPage";
import HeatmapsPage from "../pages/insights/HeatmapsPage";
import HeatmapViewerPage from "../pages/insights/HeatmapViewerPage";
import SessionRecordingPlayerPage from "../pages/insights/SessionRecordingPlayerPage";
import SurveysPage from "../pages/pulse/SurveysPage";
import SurveyDetailPage from "../pages/pulse/SurveyDetailPage";
import ConceptTestPage from "../pages/pulse/ConceptTestPage";
import ConceptTestDetailPage from "../pages/pulse/ConceptTestDetailPage";
import EnvironmentsPage from "../pages/feature-management/EnvironmentsPage";
import ExclusiveGroupsPage from "../pages/feature-management/ExclusiveGroupsPage";
import FeatureFlagsPage from "../pages/feature-management/FeatureFlagsPage";
import FlagDetailPage from "../pages/feature-management/FlagDetailPage";
import FlagRolloutPage from "../pages/feature-management/FlagRolloutPage";
import FlagTestingPage from "../pages/feature-management/FlagTestingPage";
import FlagMultivariatePage from "../pages/feature-management/FlagMultivariatePage";
import FlagPersonalizePage from "../pages/feature-management/FlagPersonalizePage";
import TechDebtPage from "../pages/feature-management/TechDebtPage";
import AttributesPage from "../pages/data-360/AttributesPage";
import EventsPage from "../pages/data-360/EventsPage";
import SegmentsPage from "../pages/data-360/SegmentsPage";
import MetricsPage from "../pages/data-360/MetricsPage";
import DashboardPage from "../pages/home/DashboardPage";
import GetStartedPage from "../pages/home/GetStartedPage";
import PersonalizePage from "../pages/personalize/PersonalizePage";
import PersonalizeComingSoonPage from "../pages/personalize/PersonalizeComingSoonPage";
import CatalogPage from "../pages/commerce/CatalogPage";
import SearchConfigurationPage from "../pages/commerce/SearchConfigurationPage";
import GetStartedLinkEventsPage from "../pages/commerce/GetStartedLinkEventsPage";
import CommerceSettingsPage from "../pages/commerce/CommerceSettingsPage";
import RecommendationPage from "../pages/commerce/RecommendationPage";
import RecommendationDetailPage from "../pages/commerce/RecommendationDetailPage";
import RecommendationReportPage from "../pages/commerce/RecommendationReportPage";
import RecommendationsReportingPage from "../pages/commerce/RecommendationsReportingPage";
import WingzChatShell from "../components/wingz/WingzChatShell";
import WingzChatPage from "../pages/wingz/WingzChatPage";
import WingzAgentsPage from "../pages/wingz/WingzAgentsPage";
import WingzWorkflowEditorPage from "../pages/wingz/WingzWorkflowEditorPage";
import WingzWorkflowsPage from "../pages/wingz/WingzWorkflowsPage";
import WingzSyntheticAbPage from "../pages/wingz/WingzSyntheticAbPage";
import AnalyticsOverviewPage from "../pages/analytics/AnalyticsOverviewPage";
import AnalyticsBrowsePage from "../pages/analytics/AnalyticsBrowsePage";
import AnalyticsItemDetailPage from "../pages/analytics/AnalyticsItemDetailPage";
import PlanObservationsPage from "../pages/plan/PlanObservationsPage";
import PlanHypothesesPage from "../pages/plan/PlanHypothesesPage";
import PlanIdeasPage from "../pages/plan/PlanIdeasPage";

function LegacyAnalyticsItemRedirect() {
  const { entityId = "" } = useParams();
  return <Navigate to={`/analytics/overview/c/${entityId}`} replace />;
}

/** Map legacy profile-mode URLs under an old prefix into Configuration. */
function LegacyPathPrefixRedirect({
  from,
  to,
}: {
  from: string;
  to: string;
}) {
  const { pathname } = useLocation();
  const rest = pathname.slice(from.length);
  return <Navigate to={`${to}${rest}`} replace />;
}

// Built pages, keyed by leaf path. Everything else falls back to PlaceholderPage.
const PAGES: Partial<Record<string, ComponentType>> = {
  "/home/wingz": WingzHomePage,
  "/home/playbook": PlaybookPage,
  "/home/your-view": YourViewPage,
  "/insights/website-overlay": WebsiteOverlayPage,
  "/insights/ai-agents": AgentVisitorsPage,
  "/home/dashboard": DashboardPage,
  "/home/get-started": GetStartedPage,
  "/web-experiment": withWingz(WebExperimentation, WebExperimentationStrip),
  "/personalize": PersonalizePage,
  "/insights/session-recordings": withWingz(SessionRecordingsPage, RecordingsStrip),
  "/insights/heatmaps": withWingz(HeatmapsPage, HeatmapsStrip),
  "/pulse/surveys": withWingz(SurveysPage, SurveysStrip),
  "/pulse/concept-test": ConceptTestPage,
  "/feature-management/feature-flags": FeatureFlagsPage,
  "/feature-management/environments": EnvironmentsPage,
  "/feature-management/mutually-exclusive-groups": ExclusiveGroupsPage,
  "/feature-management/flag-rollout": withWingz(FlagRolloutPage, FlagRolloutStrip),
  "/feature-management/flag-testing": FlagTestingPage,
  "/feature-management/flag-multivariate": FlagMultivariatePage,
  "/feature-management/flag-personalize": FlagPersonalizePage,
  "/feature-management/tech-debt": TechDebtPage,
  "/data-360/attributes": AttributesPage,
  "/data-360/events": EventsPage,
  "/data-360/segments": withWingz(SegmentsPage, SegmentsStrip),
  "/data-360/metrics": MetricsPage,
  "/commerce/catalog": CatalogPage,
  [`${COMMERCE_BASE}/search/configuration`]: SearchConfigurationPage,
  [`${COMMERCE_BASE}/get-started`]: GetStartedLinkEventsPage,
  [`${COMMERCE_BASE}/settings`]: CommerceSettingsPage,
  [`${COMMERCE_BASE}/recommendations/reporting`]: RecommendationsReportingPage,
  "/commerce/recommendation": RecommendationPage,
  "/analytics/overview": withWingz(AnalyticsOverviewPage, AnalyticsStrip),
  "/analytics/browse": AnalyticsBrowsePage,
  "/plan/observations": withWingz(PlanObservationsPage, PlanStrip),
  "/plan/hypotheses": PlanHypothesesPage,
  "/plan/ideas": PlanIdeasPage,
};

const UPGRADE_PAGES: Record<string, ComponentType> = {
  "/upgrade/testing-web": UpgradeTestingWebPage,
  "/upgrade/personalize-web": UpgradePersonalizeWebPage,
  "/upgrade/feature-experimentation": UpgradeFeatureManagementPage,
  "/upgrade/insights": UpgradeBehaviorAnalyticsPage,
  "/upgrade/pulse": UpgradeUserFeedbackPage,
  "/upgrade/search-ranking": UpgradeSearchPage,
  "/upgrade/recommendations": UpgradeRecommendationsPage,
  "/upgrade/engage": UpgradePushNotificationsPage,
  "/upgrade/wingz": UpgradeWingzPage,
};

// Level-1 page routes (inside AppLayout) and level-2 detail routes (outside —
// DetailShell brings its own chrome) are generated together: every leaf page
// gets a sibling detail route at `${leafPath}/c/:entityId`.
const pageRoutes: RouteObject[] = [];
const detailRoutes: RouteObject[] = [];

const addDetailRoute = (leafPath: string) => {
  if (["/feature-management/environments", "/feature-management/mutually-exclusive-groups", "/feature-management/settings"].includes(leafPath)) return;
  // Recommendation editor has its own chrome (screenshot layout) — not DetailShell.
  if (leafPath === "/commerce/recommendation") {
    detailRoutes.push({
      path: `${leafPath}/c/:entityId`,
      element: <RecommendationDetailPage />,
    });
    return;
  }
  // Journey Analytics boards/reports — DetailShell with analytics tabs + body.
  if (leafPath === "/analytics/overview" || leafPath === "/analytics/browse") {
    detailRoutes.push({
      path: `${leafPath}/c/:entityId`,
      element: (
        <DetailShell basePath={leafPath}>
          <AnalyticsItemDetailPage />
        </DetailShell>
      ),
    });
    return;
  }
  // Plan leaves use list-page modals — no /c/:entityId detail routes.
  if (
    leafPath === "/plan/observations" ||
    leafPath === "/plan/hypotheses" ||
    leafPath === "/plan/ideas"
  ) {
    return;
  }
  // Pulse Surveys — Settings Summary; DetailShell breadcrumb + CTAs (no header tabs).
  if (leafPath === "/pulse/surveys") {
    detailRoutes.push({
      path: `${leafPath}/c/:entityId`,
      element: (
        <DetailShell basePath={leafPath}>
          <SurveyDetailPage />
        </DetailShell>
      ),
    });
    return;
  }
  // Pulse Concept Test — same chrome as Surveys (no Configure/Reports).
  if (leafPath === "/pulse/concept-test") {
    detailRoutes.push({
      path: `${leafPath}/c/:entityId`,
      element: (
        <DetailShell basePath={leafPath}>
          <ConceptTestDetailPage />
        </DetailShell>
      ),
    });
    return;
  }
  // Feature Management leaves — Coming soon body; DetailShell breadcrumbs + switcher.
  // Tech Debt is list-only (no detail route).
  const fmComingSoonDetails = [
    "/feature-management/feature-flags",
    "/feature-management/flag-rollout",
    "/feature-management/flag-testing",
    "/feature-management/flag-personalize",
    "/feature-management/flag-multivariate",
  ];
  if (fmComingSoonDetails.includes(leafPath)) {
    detailRoutes.push({
      path: `${leafPath}/c/:entityId`,
      element: (
        <DetailShell basePath={leafPath}>
          <FlagDetailPage listPath={leafPath} />
        </DetailShell>
      ),
    });
    // Feature Flags Rules + Flag report kinds Reports (same Coming soon body).
    if (leafPath === "/feature-management/feature-flags") {
      for (const suffix of ["configuration", "rules", "reports"]) detailRoutes.push({
        path: `${leafPath}/c/:entityId/${suffix}`,
        element: (
          <DetailShell basePath={leafPath}>
            <FlagDetailPage listPath={leafPath} />
          </DetailShell>
        ),
      });
    }
    if (
      leafPath === "/feature-management/flag-rollout" ||
      leafPath === "/feature-management/flag-testing" ||
      leafPath === "/feature-management/flag-personalize" ||
      leafPath === "/feature-management/flag-multivariate"
    ) {
      detailRoutes.push({
        path: `${leafPath}/c/:entityId/reports`,
        element: (
          <DetailShell basePath={leafPath}>
            <FlagDetailPage listPath={leafPath} />
          </DetailShell>
        ),
      });
    }
    return;
  }
  // Web Exp → ConfigPage; Personalize → Coming soon.
  const body =
    leafPath === "/web-experiment" ? (
      <ConfigPage />
    ) : leafPath === "/personalize" ? (
      <PersonalizeComingSoonPage />
    ) : undefined;
  detailRoutes.push({
    path: `${leafPath}/c/:entityId`,
    element: <DetailShell basePath={leafPath}>{body}</DetailShell>,
  });
};

const leafElement = (leafPath: string) => {
  const Page = PAGES[leafPath] ?? PlaceholderPage;
  return <Page />;
};

// Standalone Commerce shell: same AppLayout chrome, its own nav (pages are placeholders for now).
pageRoutes.push({
  path: COMMERCE_BASE,
  element: <Navigate to={firstChildPath(COMMERCE_NAV[0])} replace />,
});

for (const item of [...NAV, ...COMMERCE_NAV]) {
  // Profile flyout destinations live in DrillInShell via PROFILE_MODES — not AppLayout.
  if (item.path === "/profile") continue;
  // Wingz full-page chat uses WingzChatShell (edge-reveal nav) — not AppLayout.
  if (item.path === "/wingz") continue;

  if (item.sections) {
    const leaves = flattenNavLeaves(item.sections);
    const appLeaves = leaves.filter((leaf) => !isProfileModePath(leaf.path));
    // RR requires absolute child paths to start with the parent path. Experimentation
    // keeps legacy leaf URLs (/web-experiment, …) outside `/experimentation/*`, so
    // those register as top-level routes; only true nested leaves stay as children.
    const underParent = (path: string) =>
      path === item.path || path.startsWith(`${item.path}/`);
    const nestedLeaves = appLeaves.filter((leaf) => underParent(leaf.path));
    const looseLeaves = appLeaves.filter((leaf) => !underParent(leaf.path));

    pageRoutes.push({
      path: item.path,
      children: [
        {
          index: true,
          element: (
            <Navigate
              to={appLeaves[0]?.path ?? firstChildPath(item)}
              replace
            />
          ),
        },
        ...nestedLeaves.map((leaf) => ({
          path: leaf.path,
          element: leafElement(leaf.path),
        })),
      ],
    });
    nestedLeaves.forEach((leaf) => addDetailRoute(leaf.path));

    for (const leaf of looseLeaves) {
      pageRoutes.push({ path: leaf.path, element: leafElement(leaf.path) });
      addDetailRoute(leaf.path);
    }
  } else {
    pageRoutes.push({ path: item.path, element: leafElement(item.path) });
    addDetailRoute(item.path);
  }
}

// AI-first: one case page per case (inside AppLayout, so the Home sub-nav stays).
pageRoutes.push({ path: "/home/items/:id", element: <ItemPage /> });
// Earlier AI-first URLs, merged into Home › Wingz and Playbook.
for (const old of ["/home/today", "/home/cases", "/home/cases/:id", "/home/approvals", "/home/watchlist", "/home/weekly-review", "/home/team-activity"]) {
  pageRoutes.push({ path: old, element: <Navigate to="/home/wingz" replace /> });
}
for (const old of ["/home/goals", "/home/business-profile"]) {
  pageRoutes.push({ path: old, element: <Navigate to="/home/playbook" replace /> });
}

// Reports view of the web-experiment detail surface — same shell, own URL.
detailRoutes.push({
  path: "/web-experiment/c/:entityId/reports",
  element: (
    <DetailShell basePath="/web-experiment">
      <ReportsPage />
    </DetailShell>
  ),
});

// Personalize reports tab — Coming soon until reports are built for this product.
detailRoutes.push({
  path: "/personalize/c/:entityId/reports",
  element: (
    <DetailShell basePath="/personalize">
      <PersonalizeComingSoonPage />
    </DetailShell>
  ),
});

// Commerce Recommendation reporting surface.
detailRoutes.push({
  path: "/commerce/recommendation/c/:entityId/reports",
  element: (
    <DetailShell basePath="/commerce/recommendation">
      <RecommendationReportPage />
    </DetailShell>
  ),
});

const WNA_SITES_LEAF = "/configuration/websites-and-apps/sites";
const INTEGRATIONS_LEAF = "/configuration/integrations";

const profileModeRoutes: RouteObject[] = PROFILE_MODES.map((mode) => {
  const leaves = modeLeaves(mode).filter(
    (leaf) =>
      leaf.path !== WEB_EXP_SUBSCRIPTION_PATH &&
      !(
        mode.id === "configuration" &&
        (leaf.path === WNA_SITES_LEAF || leaf.path === INTEGRATIONS_LEAF)
      )
  );
  return {
    path: mode.path,
    element: <DrillInShell />,
    children: [
      { index: true, element: <Navigate to={firstModePath(mode)} replace /> },
      ...(mode.id === "settings"
        ? [
            {
              path: "invoice-history",
              element: (
                <Navigate to="/settings/subscription/invoice-history" replace />
              ),
            },
            {
              path: "billing-profile",
              element: (
                <Navigate to="/settings/subscription/billing-profile" replace />
              ),
            },
            {
              path: "visitor-allocation",
              element: (
                <Navigate to="/settings/subscription/visitor-allocation" replace />
              ),
            },
            {
              path: "inactive",
              element: (
                <Navigate
                  to="/settings/subscription/inactive/wingify-testing-mobile-app"
                  replace
                />
              ),
            },
            {
              path: "inactive/wingify-testing-mobile-app",
              element: (
                <Navigate
                  to="/settings/subscription/inactive/wingify-testing-mobile-app"
                  replace
                />
              ),
            },
            {
              path: "inactive/wingify-testing-server-side",
              element: (
                <Navigate
                  to="/settings/subscription/inactive/wingify-testing-server-side"
                  replace
                />
              ),
            },
            {
              path: "subscription/web-experimentation-rollout",
              children: [
                { index: true, element: <WebExperimentationSubscriptionPage /> },
                { path: "history", element: <HistoricalMtuConsumption /> },
              ],
            },
          ]
        : []),
      ...(mode.id === "configuration"
        ? [
            {
              path: "websites-and-apps/sites",
              children: [
                { index: true, element: <WebsitesAndAppsPage /> },
                { path: ":siteId", element: <WebsiteDetailPage /> },
              ],
            },
            {
              path: "integrations",
              children: [
                { index: true, element: <IntegrationsPage /> },
                { path: ":integrationId", element: <IntegrationDetailPage /> },
              ],
            },
          ]
        : []),
      ...leaves.map((leaf) => ({
        path: leaf.path.slice(mode.path.length + 1),
        element:
          leaf.path === "/settings/accounts/general" ? (
            <AccountGeneralPage />
          ) : leaf.path === "/settings/accounts/users" ? (
            <AccountUsersPage />
          ) : leaf.path === "/settings/subscription/my-subscription" ? (
            <MySubscriptionPage />
          ) : leaf.path === "/settings/subscription/invoice-history" ? (
            <InvoiceHistoryPage />
          ) : leaf.path === "/settings/subscription/billing-profile" ? (
            <BillingProfilePage />
          ) : leaf.path === "/settings/subscription/visitor-allocation" ? (
            <VisitorAllocationPage />
          ) : leaf.path === "/configuration/assets-hub/images" ? (
            <AssetImagesPage />
          ) : leaf.path === "/configuration/assets-hub/widgets" ? (
            <AssetWidgetsPage />
          ) : leaf.path === "/configuration/assets-hub/themes" ? (
            <AssetThemesPage />
          ) : leaf.path === "/configuration/pages" ? (
            <PagesPage />
          ) : UPGRADE_PAGES[leaf.path] ? (
            (() => {
              const UpgradePage = UPGRADE_PAGES[leaf.path]!;
              return <UpgradePage />;
            })()
          ) : (
            <PlaceholderPage />
          ),
      })),
    ],
  };
});

/** Absolute site-detail route so `/sites/:id` never falls through to AppLayout `*`. */
const websiteDetailRoute: RouteObject = {
  path: `${WNA_SITES_LEAF}/:siteId`,
  element: <DrillInShell />,
  children: [{ index: true, element: <WebsiteDetailPage /> }],
};

/** Absolute integration-detail route (same pattern as website detail). */
const integrationDetailRoute: RouteObject = {
  path: `${INTEGRATIONS_LEAF}/:integrationId`,
  element: <DrillInShell />,
  children: [{ index: true, element: <IntegrationDetailPage /> }],
};

export const router = createBrowserRouter([
  // Standalone prototype: Wingify Commerce onboarding as it appears inside a
  // Shopify store admin. Outside RootChrome so no Wingify chrome, banners or
  // intro modals render.
  // AI-first onboarding: welcome screen after sign-up, without the app chrome (as in app-v3).
  { path: "/welcome", element: <WelcomePage /> },
  { path: "/prototype", element: <PrototypeGuidePage /> },
  { path: "/prototype/edge-states", element: <EdgeStatesPage /> },
  { path: "/prototype/slack", element: <SlackMockPage /> },
  { path: "/prototype/chatgpt", element: <ChatgptMockPage /> },
  { path: "/shopify-app", element: <Navigate to="/shopify-app/admin" replace /> },
  { path: "/shopify-app/admin", element: <ShopifyAdminHomePage /> },
  { path: "/shopify-app/marketplace", element: <ShopifyMarketplacePage /> },
  { path: "/shopify-app/install", element: <ShopifyInstallPage /> },
  { path: "/shopify-app/wingify-commerce", element: <ShopifyAppPage /> },
  {
    element: <RootChrome />,
    children: [
      // Full-tab editor — outside AppLayout / DetailShell so it opens blank.
      {
        path: "/web-experiment/c/:entityId/editor/:variationId",
        element: <EditorPage />,
      },
      // Full-tab heatmap viewer — same reasoning: opens in its own tab with
      // no app chrome, so it lives outside AppLayout.
      {
        path: "/insights/heatmaps/viewer",
        element: <HeatmapViewerPage />,
      },
      {
        path: "/insights/session-recordings/player",
        element: <SessionRecordingPlayerPage />,
      },
      ...detailRoutes,
      // Legacy analytics detail URLs → DetailShell `/c/:entityId`.
      {
        path: "/analytics/overview/i/:entityId",
        element: <LegacyAnalyticsItemRedirect />,
      },
      websiteDetailRoute,
      integrationDetailRoute,
      ...profileModeRoutes,
      // Legacy profile-mode URLs → Configuration shell.
      {
        path: "/websites-and-apps",
        element: (
          <Navigate to="/configuration/websites-and-apps/introduction" replace />
        ),
      },
      {
        path: "/websites-and-apps/*",
        element: <LegacyPathPrefixRedirect from="/websites-and-apps" to="/configuration/websites-and-apps" />,
      },
      {
        path: "/integrations",
        element: <Navigate to="/configuration/integrations" replace />,
      },
      {
        path: "/integrations/*",
        element: <Navigate to="/configuration/integrations" replace />,
      },
      {
        path: "/pages-library",
        element: <Navigate to="/configuration/pages" replace />,
      },
      {
        path: "/pages-library/*",
        element: <Navigate to="/configuration/pages" replace />,
      },
      {
        path: "/assets-hub",
        element: <Navigate to="/configuration/assets-hub/images" replace />,
      },
      {
        path: "/assets-hub/*",
        element: (
          <LegacyPathPrefixRedirect
            from="/assets-hub"
            to="/configuration/assets-hub"
          />
        ),
      },
      {
        path: "/configuration/assets-hub",
        element: <Navigate to="/configuration/assets-hub/images" replace />,
      },
      // Legacy Settings-prefixed Configuration leaves → Configuration shell.
      {
        path: "/settings/campaigns",
        element: <Navigate to="/configuration/campaigns" replace />,
      },
      {
        path: "/settings/accounts/insights-settings",
        element: <Navigate to="/configuration/behavioural-analytics" replace />,
      },
      {
        path: "/settings/accounts/attributes-list",
        element: <Navigate to="/configuration/attributes-list" replace />,
      },
      // Wingz — full-page chat with the same persistent main rail as AppLayout.
      {
        path: "/wingz",
        element: <WingzChatShell />,
        children: [
          { index: true, element: <Navigate to="/wingz/chat" replace /> },
          { path: "chat", element: <WingzChatPage /> },
          { path: "ai-access", element: <Navigate to="/home/playbook#assistants" replace /> },
          { path: "ask", element: <Navigate to="/home/wingz" replace /> },
          { path: "learned", element: <Navigate to="/home/playbook#rules" replace /> },
          { path: "autonomy", element: <Navigate to="/home/playbook#autonomy" replace /> },
          { path: "activity", element: <Navigate to="/home/playbook#log" replace /> },
          { path: "notifications", element: <Navigate to="/home/playbook#reach" replace /> },
          { path: "agents", element: <WingzAgentsPage /> },
          { path: "workflows", element: <WingzWorkflowsPage /> },
          { path: "workflows/:id", element: <WingzWorkflowEditorPage /> },
          { path: "synthetic-ab", element: <WingzSyntheticAbPage /> },
          // @undo — What's New leaf removed from Wingz
          // { path: "whats-new", element: <PlaceholderPage /> },
          { path: "whats-new", element: <Navigate to="/wingz/chat" replace /> },
        ],
      },
      // Legacy Wandz URLs → Wingz.
      { path: "/wandz", element: <Navigate to="/wingz/chat" replace /> },
      { path: "/wandz/*", element: <Navigate to="/wingz/chat" replace /> },
      // Agent-first docs prototype — own nav, no product header or sidebar.
      {
        path: "/design/agent-first",
        element: <AgentFirstDocsPage />,
      },
      {
        element: <AppLayout />,
        children: [
          { path: "/", element: <StartPageRedirect /> },
          { path: "/design/charts", element: <AnalyticsChartsPage /> },
          { path: "/design/forms", element: <FormGalleryPage /> },
          // Design preview — not listed in nav; rail shows Help + Profile only.
          {
            path: "/design/welcome-start",
            element: <WelcomeStartPreviewPage />,
          },
          {
            path: "/design/breadcrumb-workspace",
            element: <BreadcrumbWorkspaceOptionsPage />,
          },
          {
            path: "/design-system",
            element: <Navigate to="/design-system/overview" replace />,
          },
          {
            path: "/design-system/charts/:category",
            element: <DesignSystemPage />,
          },
          {
            path: "/design-system/charts",
            element: <Navigate to="/design-system/charts/all" replace />,
          },
          {
            path: "/design-system/themes/:themeId",
            element: <DesignSystemPage />,
          },
          {
            path: "/design-system/themes",
            element: <Navigate to="/design-system/themes/wingify" replace />,
          },
          {
            path: "/design-system/:section",
            element: <DesignSystemPage />,
          },
          // Keep Tech Debt directly accessible while its navigation placement is deferred.
          { path: "/feature-management/tech-debt", element: <TechDebtPage /> },
          ...pageRoutes,
          { path: "*", element: <PlaceholderPage /> },
        ],
      },
    ],
  },
]);
