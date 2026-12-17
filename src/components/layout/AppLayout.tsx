/* Change summary: PageTabs (page tab strip) is commented out — Analytics pages each have their own nav row again. */
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { usePersonalStore } from "@/store/personalization";
import ExpandedNav from "./ExpandedNav";
import GlobalWingzDock from "./GlobalWingzDock";
// import PageTabs from "./PageTabs"; // @undo — re-enable with <PageTabs /> below
import TopBar from "./TopBar";

export default function AppLayout() {
  const { pathname } = useLocation();
  const welcomeChrome = pathname === "/design/welcome-start";
  // Count page visits per user, so Wingz can suggest shortcuts (never reorders the menu itself).
  const visit = usePersonalStore((s) => s.visit);
  useEffect(() => {
    visit(pathname);
  }, [pathname, visit]);

  // Docked = expanded labeled sidebar (accordion sub-nav); undocked = icon rail
  // with hover flyouts. One ExpandedNav morphs between both — icons stay put.
  // Flex (not grid) so the content column follows the sidebar's animated width
  // instead of relying on grid-template-columns interpolation.
  return (
    <div className="flex h-full bg-background text-foreground">
      <ExpandedNav />
      {/* bg-panel matches --background by default; under a surface preset it
          fills the notch behind the body's rounded corners with nav chrome. */}
      <div className="flex min-w-0 flex-1 flex-col bg-panel">
        {!welcomeChrome && <TopBar />}
        <main
          data-slot="app-body"
          data-welcome-chrome={welcomeChrome ? "" : undefined}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-canvas"
        >
          {/* @undo — page tab strip, off while every suite page has its own nav row: <PageTabs /> */}
          <Outlet />
        </main>
        <GlobalWingzDock />
      </div>
    </div>
  );
}
