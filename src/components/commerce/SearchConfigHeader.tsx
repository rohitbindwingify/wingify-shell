/**
 * Header controls for Commerce → Search → Configuration, rendered into the main
 * TopBar through <TopBarActions>:
 *   tools (Ask AI · Version history) · | · configuration switcher (name + status) ·
 *   [Save] · Deploy / Promote (primary, rightmost)
 * Dummy data only.
 */

import { useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  History,
  Plus,
  Rocket,
  Save,
  Trash2,
  Undo2,
} from "@/components/icons/protoLucide";
import { NavWingzIcon } from "@/components/icons/sidebarNavIcons";
import TopBarActions from "@/components/layout/TopBarActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Version = {
  n: number;
  title: string;
  kind: "saved" | "restored" | "auto" | "promoted";
  at: string;
  by: string;
};

type Config = { id: string; name: string; live: boolean; savedAt: string; versions: Version[] };

const INITIAL_CONFIGS: Config[] = [
  {
    id: "prod",
    name: "Production (live)",
    live: true,
    savedAt: "11/26/2026, 5:29 PM",
    versions: [
      { n: 40, title: "Promoted from Black Friday", kind: "promoted", at: "11/26/2026, 5:29 PM", by: "camille@demo-store.com" },
      { n: 39, title: "Saved version", kind: "saved", at: "11/26/2026, 5:21 PM", by: "camille@demo-store.com" },
      { n: 38, title: "Black Friday synonyms", kind: "restored", at: "11/26/2026, 3:16 PM", by: "alex@demo-store.com" },
      { n: 37, title: "Saved version", kind: "saved", at: "11/26/2026, 3:14 PM", by: "alex@demo-store.com" },
      { n: 36, title: "OK 12 Nov", kind: "saved", at: "11/12/2026, 3:05 PM", by: "camille@demo-store.com" },
      { n: 35, title: "Automatic update", kind: "auto", at: "11/07/2026, 9:35 AM", by: "" },
    ],
  },
  {
    id: "c1",
    name: "Black Friday",
    live: false,
    savedAt: "11/26/2026, 5:40 PM",
    versions: [
      { n: 4, title: "Saved version", kind: "saved", at: "11/26/2026, 5:40 PM", by: "camille@demo-store.com" },
      { n: 3, title: "Promoted to production", kind: "promoted", at: "11/26/2026, 5:29 PM", by: "camille@demo-store.com" },
      { n: 2, title: "Saved version", kind: "saved", at: "11/25/2026, 11:02 AM", by: "camille@demo-store.com" },
      { n: 1, title: "Created from Production", kind: "auto", at: "11/24/2026, 4:15 PM", by: "camille@demo-store.com" },
    ],
  },
  {
    id: "c2",
    name: "Keyword first",
    live: false,
    savedAt: "11/25/2026, 2:30 PM",
    versions: [
      { n: 2, title: "Saved version", kind: "saved", at: "11/25/2026, 2:30 PM", by: "alex@demo-store.com" },
      { n: 1, title: "Created from Production", kind: "auto", at: "11/25/2026, 2:10 PM", by: "alex@demo-store.com" },
    ],
  },
  {
    id: "c3",
    name: "Title only",
    live: false,
    savedAt: "11/26/2026, 9:48 AM",
    versions: [
      { n: 1, title: "Created from Production", kind: "auto", at: "11/26/2026, 9:48 AM", by: "alex@demo-store.com" },
    ],
  },
];

const MAX_DRAFTS = 3;
const NOW = "Today, 6:02 PM";
const ME = "you";

export default function SearchConfigHeader({
  dirty,
  onSave,
  aiOpen,
  onToggleAI,
}: {
  dirty: boolean;
  /** Commit the current settings as the saved state. */
  onSave: () => void;
  /** The page's own assistant panel, docked on the right. */
  aiOpen: boolean;
  onToggleAI: () => void;
}) {
  const [configs, setConfigs] = useState<Config[]>(INITIAL_CONFIGS);
  const [selId, setSelId] = useState("prod");
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirm, setConfirm] = useState<"deploy" | "promote" | null>(null);
  /** Saved on production but not deployed to shoppers yet. */
  const [undeployed, setUndeployed] = useState(false);

  const sel = configs.find((c) => c.id === selId) ?? configs[0];
  const drafts = configs.filter((c) => !c.live);

  const addVersion = (id: string, v: Omit<Version, "n">, patch?: Partial<Config>) =>
    setConfigs((cs) =>
      cs.map((c) =>
        c.id === id ? { ...c, ...patch, versions: [{ ...v, n: (c.versions[0]?.n ?? 0) + 1 }, ...c.versions] } : c,
      ),
    );

  const save = () => {
    onSave();
    addVersion(sel.id, { title: "Saved version", kind: "saved", at: NOW, by: ME }, { savedAt: NOW });
    if (sel.live) setUndeployed(true);
  };
  const canDeploy = dirty || undeployed;
  const deploy = () => {
    onSave();
    addVersion("prod", { title: dirty ? "Saved and deployed" : "Deployed", kind: "saved", at: NOW, by: ME }, { savedAt: NOW });
    setUndeployed(false);
    setConfirm(null);
  };
  const promote = () => {
    onSave();
    addVersion("prod", { title: `Promoted from ${sel.name}`, kind: "promoted", at: NOW, by: ME }, { savedAt: NOW });
    addVersion(sel.id, { title: "Promoted to production", kind: "promoted", at: NOW, by: ME }, { savedAt: NOW });
    setConfirm(null);
  };
  const duplicate = (c: Config) => {
    if (drafts.length >= MAX_DRAFTS) return;
    const id = `c${Date.now()}`;
    setConfigs((cs) => [
      ...cs,
      {
        id,
        name: `${c.live ? "Production" : c.name} copy`,
        live: false,
        savedAt: NOW,
        versions: [{ n: 1, title: `Created from ${c.live ? "Production" : c.name}`, kind: "auto", at: NOW, by: ME }],
      },
    ]);
    setSelId(id);
    setSwitcherOpen(false);
  };
  const remove = (id: string) => {
    setConfigs((cs) => cs.filter((c) => c.id !== id));
    if (selId === id) setSelId("prod");
  };

  // status badge + note
  const status = dirty
    ? { label: "Unsaved changes", tone: "amber" as const, note: sel.live ? "Shoppers still get the live version" : `Last saved ${sel.savedAt}` }
    : sel.live && undeployed
      ? { label: "Saved, not deployed", tone: "amber" as const, note: "Deploy to show shoppers your changes" }
      : sel.live
      ? { label: "Live", tone: "green" as const, note: `Deployed ${sel.savedAt}` }
      : { label: "Draft", tone: "neutral" as const, note: `Saved ${sel.savedAt} · not live` };

  return (
    <>
      {/* ---------------------------------------------- header actions */}
      <TopBarActions>
        {/* Tools */}
        <Button
          variant="outline"
          size="icon"
          className={cn("size-8 text-foreground", aiOpen && "bg-muted")}
          aria-label="Ask AI"
          aria-pressed={aiOpen}
          title={aiOpen ? "Hide Wingz" : "Ask AI"}
          onClick={onToggleAI}
        >
          <NavWingzIcon className="size-4" aria-hidden />
        </Button>
        <Button variant="outline" size="icon" className="size-8" aria-label="Version history" title="Version history" onClick={() => setHistoryOpen(true)}>
          <History aria-hidden />
        </Button>
        <span className="mx-1.5 h-5 w-px bg-border" aria-hidden />
        {/* Which configuration, then the main action on it */}
        <Popover open={switcherOpen} onOpenChange={setSwitcherOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-2 pl-2.5 pr-1.5 font-medium"
              aria-label={`Search configuration: ${sel.name}, ${status.label}`}
            >
              <span className="relative flex size-2 shrink-0" aria-hidden>
                {sel.live && !dirty && (
                  <span className="absolute inset-0 animate-ping rounded-full bg-success-solid opacity-50" />
                )}
                <span className={cn("relative size-2 rounded-full", sel.live ? "bg-success-solid" : "bg-muted-foreground")} />
              </span>
              <span className="max-w-[160px] truncate">{sel.live ? "Production" : sel.name}</span>
              <Badge tone={status.tone} size="sm" role="status">
                {status.label}
              </Badge>
              <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={6} className="w-[380px] p-2">
            <div className="mb-1 flex items-center gap-2 rounded-md bg-muted px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{sel.name}</p>
                <p className="truncate text-xs text-muted-foreground">{status.note}</p>
              </div>
              <Badge tone={status.tone} size="sm">
                {status.label}
              </Badge>
            </div>
            <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              What shoppers get
            </p>
            {configs
              .filter((c) => c.live)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelId(c.id);
                    setSwitcherOpen(false);
                  }}
                  className={cn(
                    "flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-muted",
                    selId === c.id && "bg-muted",
                  )}
                >
                  <span className="size-2 shrink-0 rounded-full bg-success-solid" aria-hidden />
                  <span className="flex-1 font-medium text-foreground">{c.name}</span>
                  <span className="text-xs text-muted-foreground">{c.savedAt}</span>
                  <Badge tone="green" size="sm">Live</Badge>
                </button>
              ))}
            <div className="mt-1 flex items-center justify-between border-t border-border px-2 pb-1 pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Search configurations
              </span>
              <span className="text-xs text-muted-foreground">
                {drafts.length} of {MAX_DRAFTS}
              </span>
            </div>
            {drafts.map((c) => (
              <div key={c.id} className={cn("flex items-center gap-1 rounded-md pr-1 hover:bg-muted", selId === c.id && "bg-muted")}>
                <button
                  type="button"
                  onClick={() => {
                    setSelId(c.id);
                    setSwitcherOpen(false);
                  }}
                  className="flex h-9 min-w-0 flex-1 items-center gap-2 px-2 text-left text-sm"
                >
                  <span className="size-2 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">{c.name}</span>
                  <span className="text-xs text-muted-foreground">Saved {c.savedAt.split(",")[0]}</span>
                  {selId === c.id && <Check className="size-3.5 text-foreground" aria-hidden />}
                </button>
                <Button variant="ghost" size="icon" className="size-7" aria-label={`Duplicate ${c.name}`} disabled={drafts.length >= MAX_DRAFTS} onClick={() => duplicate(c)}>
                  <Copy aria-hidden />
                </Button>
                <Button variant="ghost" size="icon" className="size-7 text-danger-fg hover:text-danger-fg" aria-label={`Delete ${c.name}`} onClick={() => remove(c.id)}>
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
            <button
              type="button"
              disabled={drafts.length >= MAX_DRAFTS}
              onClick={() => duplicate(configs[0])}
              className="mt-1 flex h-9 w-full items-center gap-2 rounded-md px-2 text-sm font-medium text-foreground hover:bg-muted disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent"
            >
              <Plus className="size-4" aria-hidden />
              New search configuration
            </button>
            <p className="px-2 pb-1.5 pt-1 text-xs text-muted-foreground">
              {drafts.length >= MAX_DRAFTS
                ? `Up to ${MAX_DRAFTS} configurations besides production. Delete one to add another.`
                : "Try changes here, compare with production, then promote the one that works."}
            </p>
          </PopoverContent>
        </Popover>
        {sel.live ? (
          <>
            <Button variant="outline" size="sm" className="gap-1.5" disabled={!dirty} onClick={save}>
              <Save aria-hidden />
              Save
            </Button>
            <Button size="sm" className="gap-1.5" disabled={!canDeploy} onClick={() => setConfirm("deploy")}>
              <Rocket aria-hidden />
              Deploy
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" size="sm" className="gap-1.5" disabled={!dirty} onClick={save}>
              <Save aria-hidden />
              Save
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => setConfirm("promote")}>
              <Rocket aria-hidden />
              Promote to production
            </Button>
          </>
        )}
      </TopBarActions>

      {/* ---------------------------------------------- deploy / promote */}
      <Dialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirm === "promote" ? "Promote to production" : "Deploy to production"}</DialogTitle>
            <DialogDescription>
              {confirm === "promote"
                ? `“${sel.name}” replaces what shoppers get now.`
                : canDeploy
                  ? "Your changes go live for every search."
                  : "No changes since the last deploy. Edit the settings first, then deploy."}{" "}
              {(confirm === "promote" || canDeploy) && "The current version stays in the version history."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {[
              ["From", confirm === "promote" ? sel.name : dirty ? "Unsaved changes" : "Saved version"],
              ["Replaces", `Production · V${configs[0].versions[0]?.n ?? 0}`],
              ["Shoppers get it", "Right away"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                <span className="text-muted-foreground">{k}</span>
                <span className="font-medium text-foreground">{v}</span>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button className="gap-1.5" disabled={confirm === "deploy" && !canDeploy} onClick={confirm === "promote" ? promote : deploy}>
              <Rocket aria-hidden />
              {confirm === "promote" ? "Promote to production" : "Deploy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------------------------------------- version history */}
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent className="w-[480px] sm:max-w-[480px]">
          <SheetHeader>
            <SheetTitle>Version history</SheetTitle>
            <SheetDescription>
              {sel.name} · {sel.versions.length} versions
            </SheetDescription>
          </SheetHeader>
          <ol className="mt-6 flex flex-col">
            {sel.versions.map((v, i) => (
              <li key={v.n} className="flex gap-4">
                <div className="flex w-8 flex-col items-center">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-xs font-semibold text-foreground">
                    V{v.n}
                  </span>
                  {i < sel.versions.length - 1 && <span className="w-px flex-1 bg-border" aria-hidden />}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 pb-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{v.title}</span>
                    {i === 0 && (
                      <Badge tone="green" size="sm">
                        Current version
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {v.at}
                    {v.by ? ` · ${v.by}` : " · automatic"}
                  </p>
                  {i > 0 && (
                    <div className="flex gap-2 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1.5 text-xs"
                        onClick={() => {
                          addVersion(sel.id, { title: `Restored V${v.n}`, kind: "restored", at: NOW, by: ME }, { savedAt: NOW });
                          setHistoryOpen(false);
                        }}
                      >
                        <Undo2 aria-hidden />
                        Restore version
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 text-xs">
                        Compare with
                      </Button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </SheetContent>
      </Sheet>
    </>
  );
}
