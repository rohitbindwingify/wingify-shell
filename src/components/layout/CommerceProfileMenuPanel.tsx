/*
 * New file: Commerce avatar menu (standalone Commerce shell), matching the live Commerce account
 * dropdown: signed-in email, Profile preferences, Administration (opens externally), Sign out.
 * Stands in for the suite's ProfileMenuPanel when the rail is showing Commerce.
 */
import { NavLink } from "react-router-dom";
import { ExternalLink, LogOut, UserCircle } from "@/components/icons/protoLucide";
import { COMMERCE_BASE, CURRENT_USER, LOGOUT_PATH } from "@/config/navigation";

const PANEL_WIDTH = 280;

const rowClass =
  "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-muted";

export default function CommerceProfileMenuPanel({
  onRequestClose,
}: {
  onRequestClose?: () => void;
}) {
  return (
    <nav
      className="rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
      style={{ width: PANEL_WIDTH }}
    >
      <div className="truncate px-3 py-2.5 text-sm text-foreground" title={CURRENT_USER.email}>
        {CURRENT_USER.email}
      </div>
      <div className="my-1.5 h-px bg-border" role="separator" />
      {/* Profile preferences is a tab of Commerce Settings; lands on Settings until tabs exist. */}
      <NavLink to={`${COMMERCE_BASE}/settings`} onClick={() => onRequestClose?.()} className={rowClass}>
        <UserCircle className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        <span className="min-w-0 flex-1 truncate">Profile preferences</span>
      </NavLink>
      <button
        type="button"
        title="Opens in a new tab"
        onClick={() => onRequestClose?.()}
        className={rowClass}
      >
        <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        <span className="min-w-0 flex-1 truncate">Administration</span>
      </button>
      <div className="my-1.5 h-px bg-border" role="separator" />
      <NavLink to={LOGOUT_PATH} onClick={() => onRequestClose?.()} className={rowClass}>
        <LogOut className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
        <span className="min-w-0 flex-1 truncate">Sign out</span>
      </NavLink>
    </nav>
  );
}
