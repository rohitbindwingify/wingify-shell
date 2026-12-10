/*
 * New file: per-product chrome slots. The shell (rail, top bar) stays shared; the logo and the
 * first breadcrumb (account / site switcher) come from the product that owns the current path.
 */
import { useLocation } from "react-router-dom";
import { productForPath } from "@/config/navigation";
import CommerceLogoButton from "./CommerceLogoButton";
import CommerceSiteSwitcher from "./CommerceSiteSwitcher";
import WingifyLogoButton from "./WingifyLogoButton";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

export function ProductLogo({ showWordmark = false }: { showWordmark?: boolean }) {
  const { pathname } = useLocation();
  return productForPath(pathname) === "commerce" ? (
    <CommerceLogoButton showWordmark={showWordmark} />
  ) : (
    <WingifyLogoButton showWordmark={showWordmark} />
  );
}

export function ProductAccountSwitcher() {
  const { pathname } = useLocation();
  return productForPath(pathname) === "commerce" ? (
    <CommerceSiteSwitcher />
  ) : (
    <WorkspaceSwitcher />
  );
}
