/** Workspace switcher — golden crown for main, building for subs, #id badge; selected = neutral-50 (no check). */
/* Change summary: `WorkspaceKindIcon` is now exported so the nav's bottom workspace row reuses it. */
/* Change summary: new `iconOnly` prop — crown/building icon + hover label for the compact
 * detail-header trail (reuses CrumbIconTooltip / crumbIconTriggerClass). Menu unchanged. */
/* Change summary: the header trigger shows the full workspace name (no 12rem cap) and gives way
 * first when the header is tight — the name shrinks/hides before the page or item name, while the
 * icon, #number and chevron stay (flex shrink priority, no measuring). */
/* Change summary: new "Wingify Internal" workspace — its menu lists customer accounts with a
 * search field and a sort menu (Recent / Most visited) on the Accounts label (visit history lives in the workspace store);
 * accounts and the user's own workspaces share one scroll (search filters both). */
/* Change summary: tight headers — the name shrinks first, then the #number; once both are squeezed
 * out the trigger folds to icon + chevron (full name stays in the hover title). Uses the shared
 * useShrinkFloor / useSqueezeCollapse helpers (src/lib/useShrinkFloor.ts); menu unchanged. */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Building2,
  Check,
  ChevronDown,
  Copy,
  Crown,
  Search,
  Shield,
} from "@/components/icons/protoLucide";
import { Input } from "@/components/ui/input";
import {
  INTERNAL_ACCOUNTS,
  formatVisitedAgo,
  type InternalAccount,
} from "@/data/internalAccounts";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { GET_STARTED_PATH } from "@/lib/getStartedGate";
import { useShrinkFloor, useSqueezeCollapse } from "@/lib/useShrinkFloor";
import {
  WORKSPACES,
  useActiveWorkspace,
  useWorkspaceStore,
  type Workspace,
  type WorkspaceId,
} from "@/store/workspace";
import { cn } from "@/lib/utils";
import {
  CrumbIconTooltip,
  crumbIconTriggerClass,
  crumbToneClass,
  crumbTriggerClass,
  type CrumbTone,
} from "./CrumbSwitchers";

/** Neutral #id badge with copy — copies the number only (no #). */
function WorkspaceIdBadge({
  accountId,
  className,
  shrinkable = false,
}: {
  accountId: string;
  className?: string;
  /** Header trigger only: the number gives way after the name (then folds with it). */
  shrinkable?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copyId = async (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(accountId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be blocked */
    }
  };

  return (
    <Badge
      tone="neutral"
      fill="light"
      size="sm"
      data-shrink-flex={shrinkable ? "" : undefined}
      className={cn(
        "shrink-0 gap-1 font-normal tabular-nums",
        shrinkable && "min-w-0 shrink overflow-hidden group-data-[squeezed]:hidden",
        className
      )}
    >
      <span>#{accountId}</span>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              role="button"
              tabIndex={0}
              data-copy-id=""
              aria-label={copied ? "Copied" : "Copy workspace number"}
              onClick={copyId}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  void copyId(e as unknown as MouseEvent);
                }
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="inline-flex size-3.5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {copied ? (
                <Check className="size-2.5" strokeWidth={2.25} aria-hidden />
              ) : (
                <Copy className="size-2.5" strokeWidth={1.75} aria-hidden />
              )}
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {copied ? "Copied" : "Copy number"}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </Badge>
  );
}

export function WorkspaceKindIcon({
  workspace,
  className,
}: {
  workspace: Workspace;
  className?: string;
}) {
  if (workspace.internal) {
    return (
      <Shield
        className={cn("h-4 w-4 shrink-0 text-muted-foreground", className)}
        strokeWidth={1.75}
        aria-hidden
      />
    );
  }
  if (workspace.isMainAccount) {
    return (
      <Crown
        className={cn(
          "h-4 w-4 shrink-0 text-[var(--amber-300)]",
          className
        )}
        strokeWidth={1.75}
        aria-hidden
      />
    );
  }
  return (
    <Building2
      className={cn("h-4 w-4 shrink-0 text-muted-foreground", className)}
      strokeWidth={1.75}
      aria-hidden
    />
  );
}

export default function WorkspaceSwitcher({
  onOpenChange,
  /** Match product/leaf crumb chrome (detail overflow trail). */
  compact = false,
  tone = "normal",
  iconOnly = false,
}: {
  /** Notify parents (e.g. overflow popover) when the menu opens/closes. */
  onOpenChange?: (open: boolean) => void;
  compact?: boolean;
  tone?: CrumbTone;
  /** Show only the workspace kind icon; the name moves to a hover label. */
  iconOnly?: boolean;
} = {}) {
  const navigate = useNavigate();
  const active = useActiveWorkspace();
  const setWorkspaceId = useWorkspaceStore((s) => s.setWorkspaceId);
  const { pathname } = useLocation();
  const viewingId = useWorkspaceStore((s) => s.internalViewingAccountId);
  const viewing = active.internal
    ? INTERNAL_ACCOUNTS.find((a) => a.accountId === viewingId)
    : undefined;
  const triggerLabel = viewing?.name ?? active.triggerLabel;
  const triggerAccountId = viewing?.accountId ?? active.accountId;
  const triggerRef = useRef<HTMLButtonElement>(null);
  useShrinkFloor(triggerRef);
  useSqueezeCollapse(triggerRef, pathname);

  const selectWorkspace = (ws: Workspace) => {
    setWorkspaceId(ws.id as WorkspaceId);
    if (ws.getStartedGate) navigate(GET_STARTED_PATH);
  };

  const iconTrigger = (
    <DropdownMenu.Trigger asChild>
      <button
        type="button"
        aria-label={`Switch workspace (${triggerLabel})`}
        className={crumbIconTriggerClass}
      >
        <WorkspaceKindIcon workspace={active} />
      </button>
    </DropdownMenu.Trigger>
  );

  return (
    <DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>
      {iconOnly ? (
        <CrumbIconTooltip label={triggerLabel}>{iconTrigger}</CrumbIconTooltip>
      ) : (
      <DropdownMenu.Trigger asChild>
        <button
          ref={triggerRef}
          type="button"
          title={triggerLabel}
          className={cn(
            compact
              ? cn(
                  crumbTriggerClass,
                  "max-w-[16rem] gap-1.5",
                  crumbToneClass(tone)
                )
              : // @undo — fixed: "flex items-center gap-2 …" (did not shrink; name capped at 12rem)
                "group flex min-w-0 shrink-[999] items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          )}
        >
          <WorkspaceKindIcon workspace={active} />
          <span
            data-shrink-flex
            className={cn(
              "min-w-0 shrink-[100000] truncate group-data-[squeezed]:hidden",
              compact && "max-w-[8rem]"
            )}
          >
            {triggerLabel}
          </span>
          {/* @undo <WorkspaceIdBadge accountId={active.accountId} /> */}
          <WorkspaceIdBadge accountId={triggerAccountId} shrinkable={!compact} />
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenu.Trigger>
      )}
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 min-w-[320px] rounded-md border border-border bg-popover p-1.5 text-sm text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
        >
          {active.internal ? (
            <InternalAccountsMenu
              activeId={active.id}
              viewingId={viewingId}
              onSelectWorkspace={selectWorkspace}
            />
          ) : (
            <>
              <DropdownMenu.Label className={menuLabelClass}>
                Workspace(s)
              </DropdownMenu.Label>
              <WorkspaceItems activeId={active.id} onSelect={selectWorkspace} />
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const menuLabelClass =
  "px-3 py-2 text-xs font-medium uppercase tracking-wider text-muted-foreground";

const menuItemClass =
  "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 outline-none data-[highlighted]:bg-[var(--neutral-50)]";

/** True when the click landed on a row's copy-number control (don't select the row). */
function isCopyClick(e: Event) {
  const target = e.target as HTMLElement | null;
  if (target?.closest("[data-copy-id]")) {
    e.preventDefault();
    return true;
  }
  return false;
}

function WorkspaceItems({
  activeId,
  onSelect,
  items = WORKSPACES,
}: {
  activeId: WorkspaceId;
  onSelect: (ws: Workspace) => void;
  items?: Workspace[];
}) {
  return (
    <>
      {items.map((ws) => (
        <DropdownMenu.Item
          key={ws.id}
          onSelect={(e) => {
            if (isCopyClick(e)) return;
            onSelect(ws);
          }}
          className={cn(
            menuItemClass,
            ws.id === activeId && "bg-[var(--neutral-50)] font-medium"
          )}
        >
          <WorkspaceKindIcon workspace={ws} />
          <span className="min-w-0 flex-1 truncate">{ws.label}</span>
          <WorkspaceIdBadge accountId={ws.accountId} />
        </DropdownMenu.Item>
      ))}
    </>
  );
}

type AccountSort = "recent" | "top";
/** Accounts list (and search results) shows only the top few under the chosen sort. */
const ACCOUNT_LIMIT = 5;

const SORT_LABEL: Record<AccountSort, string> = {
  recent: "Recent",
  top: "Most visited",
};

/** Internal workspace menu — search all customer accounts, or browse Recent / Top visited. */
function InternalAccountsMenu({
  activeId,
  viewingId,
  onSelectWorkspace,
}: {
  activeId: WorkspaceId;
  viewingId: string | null;
  onSelectWorkspace: (ws: Workspace) => void;
}) {
  const visits = useWorkspaceStore((s) => s.accountVisits);
  const openAccount = useWorkspaceStore((s) => s.openInternalAccount);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<AccountSort>("recent");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Radix focuses the menu content on open; hand focus to the search field.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, []);

  const q = query.trim().toLowerCase();
  // Top ACCOUNT_LIMIT accounts under the sort. Visited accounts lead for
  // Recent / Most visited, the never-visited ones follow A–Z.
  const rows = useMemo(() => {
    const idQ = q.replace(/^#/, "");
    const matches = q
      ? INTERNAL_ACCOUNTS.filter(
          (a) => a.name.toLowerCase().includes(q) || a.accountId.includes(idQ)
        )
      : INTERNAL_ACCOUNTS;
    const byName = (a: InternalAccount, b: InternalAccount) =>
      a.name.localeCompare(b.name);
    return [...matches].sort((a, b) => {
      const va = visits[a.accountId];
      const vb = visits[b.accountId];
      if (va && !vb) return -1;
      if (!va && vb) return 1;
      if (!va || !vb) return byName(a, b);
      return sort === "recent"
        ? vb.lastVisitedAt - va.lastVisitedAt
        : vb.count - va.count || byName(a, b);
    }).slice(0, ACCOUNT_LIMIT);
  }, [q, sort, visits]);

  const workspaces = useMemo(
    () =>
      q
        ? WORKSPACES.filter(
            (w) =>
              w.label.toLowerCase().includes(q) ||
              w.accountId.includes(q.replace(/^#/, ""))
          )
        : WORKSPACES,
    [q]
  );

  const meta = (a: InternalAccount) => {
    const v = visits[a.accountId];
    if (!v) return `Not visited · ${a.plan}`;
    if (sort === "top") return `${v.count} ${v.count === 1 ? "visit" : "visits"}`;
    return formatVisitedAgo(v.lastVisitedAt);
  };

  const focusFirstRow = () =>
    listRef.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus();

  // Keep typing in the field; only arrows/escape/tab reach the menu.
  const onInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusFirstRow();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (rows[0] || workspaces[0]) {
        if (rows[0]) openAccount(rows[0].accountId);
        else onSelectWorkspace(workspaces[0]);
        inputRef.current
          ?.closest<HTMLElement>("[role='menu']")
          ?.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      }
      return;
    }
    if (e.key !== "Escape" && e.key !== "Tab") e.stopPropagation();
  };

  // Typing while a row is focused goes back into the search field (instead of menu typeahead).
  const onListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      setQuery((prev) => prev + e.key);
      inputRef.current?.focus();
    }
  };

  return (
    <div onKeyDown={onListKeyDown}>
      <div className="relative px-1.5 pb-2 pt-1.5">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.75}
          aria-hidden
        />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onInputKeyDown}
          placeholder="Search accounts or workspaces"
          aria-label="Search accounts and workspaces"
          className="h-9 pl-8"
        />
      </div>

      {/* One scroll: all accounts (sorted via the label's menu), then my workspaces. */}
      <div ref={listRef} className="max-h-[440px] overflow-y-auto pb-1">
        <div className="flex items-center justify-between pr-1.5">
          <div className={menuLabelClass}>Accounts</div>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger
              aria-label={`Sort accounts: ${SORT_LABEL[sort]}`}
              className="flex cursor-pointer items-center gap-1 rounded-sm px-2 py-1 text-xs text-muted-foreground outline-none data-[highlighted]:bg-[var(--neutral-50)] data-[state=open]:bg-[var(--neutral-50)] data-[highlighted]:text-foreground"
            >
              {SORT_LABEL[sort]}
              <ChevronDown className="h-3 w-3" aria-hidden />
            </DropdownMenu.SubTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.SubContent
                sideOffset={6}
                className="z-50 min-w-[160px] rounded-md border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
              >
                <DropdownMenu.Label className={menuLabelClass}>Sort by</DropdownMenu.Label>
                <DropdownMenu.RadioGroup
                  value={sort}
                  onValueChange={(v) => setSort(v as AccountSort)}
                >
                  {(Object.keys(SORT_LABEL) as AccountSort[]).map((key) => (
                    <DropdownMenu.RadioItem
                      key={key}
                      value={key}
                      onSelect={(e) => e.preventDefault()}
                      className={cn(menuItemClass, "justify-between")}
                    >
                      {SORT_LABEL[key]}
                      <DropdownMenu.ItemIndicator>
                        <Check className="h-3.5 w-3.5" aria-hidden />
                      </DropdownMenu.ItemIndicator>
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
        </div>

        {rows.length === 0 ? (
          <p className="px-3 py-4 text-center text-sm text-muted-foreground">
            No accounts match your search
          </p>
        ) : (
          rows.map((a) => (
            <DropdownMenu.Item
              key={a.accountId}
              onSelect={(e) => {
                if (isCopyClick(e)) return;
                openAccount(a.accountId);
              }}
              className={cn(
                menuItemClass,
                "items-start",
                a.accountId === viewingId && "bg-[var(--neutral-50)]"
              )}
            >
              {/* Top-aligned so the icon sits on the name line, not between name and meta. */}
              <Building2
                className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                strokeWidth={1.75}
                aria-hidden
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={cn(
                    "truncate",
                    a.accountId === viewingId && "font-medium"
                  )}
                >
                  {a.name}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {meta(a)}
                </span>
              </span>
              <WorkspaceIdBadge accountId={a.accountId} className="self-center" />
            </DropdownMenu.Item>
          ))
        )}

        {(!q || workspaces.length > 0) && (
          <>
            <DropdownMenu.Separator className="mx-1.5 my-1.5 h-px bg-border" />
            <DropdownMenu.Label className={menuLabelClass}>
              My workspaces{q ? ` · ${workspaces.length}` : ""}
            </DropdownMenu.Label>
            <WorkspaceItems
              activeId={activeId}
              onSelect={onSelectWorkspace}
              items={workspaces}
            />
          </>
        )}
      </div>
    </div>
  );
}
