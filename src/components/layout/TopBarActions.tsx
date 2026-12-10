// Lets a page render its own controls in the TopBar: `slot="actions"` (right side,
// beside Create) or `slot="context"` (left side, right after the breadcrumb).

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const TOPBAR_ACTIONS_ID = "topbar-page-actions";
export const TOPBAR_CONTEXT_ID = "topbar-page-context";

export default function TopBarActions({
  children,
  slot = "actions",
}: {
  children: ReactNode;
  slot?: "actions" | "context";
}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setTarget(document.getElementById(slot === "context" ? TOPBAR_CONTEXT_ID : TOPBAR_ACTIONS_ID));
  }, [slot]);
  return target ? createPortal(children, target) : null;
}
