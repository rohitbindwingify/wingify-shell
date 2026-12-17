// @summary ⌘K: jump to any page, your shortcuts first. Each page can be added to your shortcuts from here.
// Replaces a "Search" rail label, which the tree test showed people confused with Commerce search.

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Pin, Search, Sparkles } from "@/components/icons/protoLucide";
import { allPages, shortcutLabel } from "@/lib/personalNav";
import { usePersonalStore, useResolvedView } from "@/store/personalization";

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const view = useResolvedView();
  const update = usePersonalStore((s) => s.update);
  const shortcuts = view.shortcuts.value;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pages = useMemo(() => allPages(), []);

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <>
      <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground" onClick={() => setOpen(true)} aria-label="Find a page">
        <Search className="h-4 w-4" />
        <span className="hidden lg:inline">Find</span>
        <kbd className="hidden rounded border border-border px-1.5 text-[11px] lg:inline">⌘K</kbd>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Find a page</DialogTitle>
          <Command>
            <CommandInput placeholder="Find a page, e.g. heatmaps" />
            <CommandList className="max-h-[420px]">
              <CommandEmpty>No page matches. Try Ask Wingz instead.</CommandEmpty>
              <CommandGroup heading="Your shortcuts">
                {shortcuts.map((p) => (
                  <CommandItem key={p} value={`shortcut ${shortcutLabel(p)}`} onSelect={() => go(p)}>
                    {shortcutLabel(p)}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Wingz">
                <CommandItem value="ask wingz chat" onSelect={() => go("/wingz/chat")}>
                  <Sparkles className="mr-2 h-4 w-4" /> Ask Wingz
                </CommandItem>
                <CommandItem value="your view personalize customize" onSelect={() => go("/home/your-view")}>
                  Your view: shortcuts, numbers, detail
                </CommandItem>
              </CommandGroup>
              <CommandGroup heading="All pages">
                {pages.map((p) => (
                  <CommandItem key={`${p.product}-${p.path}`} value={`${p.product} ${p.label} ${p.path}`} onSelect={() => go(p.path)} className="group">
                    <span className="flex-1">
                      {p.label} <span className="text-xs text-muted-foreground">· {p.product}</span>
                    </span>
                    {!shortcuts.includes(p.path) && (
                      <button
                        type="button"
                        className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground opacity-0 hover:bg-muted group-data-[selected=true]:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation();
                          update({ shortcuts: [...shortcuts, p.path] });
                        }}
                      >
                        <Pin className="h-3 w-3" /> Add to shortcuts
                      </button>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
