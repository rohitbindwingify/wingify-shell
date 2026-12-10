/** Get Started workspace — email verification + product selection gate. */

import { useLocation } from "react-router-dom";
import { productForPath } from "@/config/navigation";
import { getGetStartedLockTooltip } from "@/lib/getStartedGate";
import {
  useActiveWorkspace,
  useGetStartedGateReady,
  useWorkspaceStore,
} from "./workspace";

export function useIsGetStartedUnlocked(): boolean {
  const progress = useWorkspaceStore((s) => s.getStartedProgress);
  return progress.emailVerified && progress.selectedProductPath != null;
}

/**
 * True on Get Started workspace until email is verified and a product is chosen.
 * Never inside the standalone Commerce shell, which has its own Get started page.
 */
export function useIsGetStartedLocked(): boolean {
  const { pathname } = useLocation();
  const hydrated = useGetStartedGateReady();
  const gated = useActiveWorkspace().getStartedGate === true;
  const progress = useWorkspaceStore((s) => s.getStartedProgress);
  const unlocked =
    progress.emailVerified && progress.selectedProductPath != null;

  if (!gated || productForPath(pathname) === "commerce") return false;
  if (!hydrated) return true;
  return !unlocked;
}

/** Tooltip for disabled main nav while the Get Started gate is active. */
export function useGetStartedNavLockTooltip(): string | null {
  const navLocked = useIsGetStartedLocked();
  const progress = useWorkspaceStore((s) => s.getStartedProgress);
  if (!navLocked) return null;
  return getGetStartedLockTooltip(progress);
}

export { useGetStartedGateReady, useWorkspaceStore } from "./workspace";
export { useIsGetStartedWorkspace } from "./workspace";
