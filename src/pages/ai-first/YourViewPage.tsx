// @summary Your view: why the shell looks the way it does for you, and every part of it you can change.
// Layers (each overrides the one before): product default → role template → team default → you.
// Wingz suggests changes from what you use; it never rearranges your menu by itself.

import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronUp, X } from "@/components/icons/protoLucide";
import { AiPage, SectionTitle } from "@/components/ai-first/parts";
import { Sparkline } from "@/components/ai-first/MiniChart";
import { TILES } from "@/data/personas";
import { allPages, shortcutLabel } from "@/lib/personalNav";
import { pinSuggestions, usePersonalStore, useResolvedView, type Source } from "@/store/personalization";
import { ViewAsSelect } from "./WingzHomePage";

const SOURCE_LABEL: Record<Source, string> = { you: "Set by you", team: "Team default", role: "From your role" };

function SourceBadge({ source, by }: { source: Source; by?: string }) {
  return (
    <Badge tone={source === "you" ? "berry" : "neutral"} size="sm">
      {source === "team" && by ? `Team default · ${by}` : SOURCE_LABEL[source]}
    </Badge>
  );
}

function Section({ id, title, source, by, hint, children }: { id: string; title: string; source?: Source; by?: string; hint?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 space-y-3">
      <SectionTitle action={source && <SourceBadge source={source} by={by} />}>{title}</SectionTitle>
      {hint && <p className="-mt-1 text-sm text-muted-foreground">{hint}</p>}
      {children}
    </section>
  );
}

function move<T>(list: T[], i: number, d: number) {
  const out = [...list];
  const j = i + d;
  if (j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export default function YourViewPage() {
  const view = useResolvedView();
  const { persona, team } = view;
  const update = usePersonalStore((s) => s.update);
  const resetUser = usePersonalStore((s) => s.resetUser);
  const navMode = usePersonalStore((s) => s.navMode);
  const setNavMode = usePersonalStore((s) => s.setNavMode);
  const [addPage, setAddPage] = useState("");
  const [addTile, setAddTile] = useState("");
  const shortcuts = view.shortcuts.value;
  const tiles = view.tiles.value;
  const pages = allPages().filter((p) => !shortcuts.includes(p.path));
  const suggestions = pinSuggestions(view.visits, shortcuts, view.prefs.dismissedSuggestions);
  const topVisits = Object.entries(view.visits).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const myChanges = Object.keys(view.prefs).filter((k) => k !== "confirmed" && k !== "dismissedSuggestions").length;

  return (
    <AiPage
      title="Your view"
      subtitle="What you see is set up for your role, your team and you. Change anything here."
      actions={<ViewAsSelect />}
    >
      <Card className="space-y-4 p-5 shadow-none">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">{persona.initials}</span>
          <div className="flex-1">
            <p className="text-base font-semibold text-foreground">
              {persona.name} · {persona.role}
            </p>
            <p className="text-sm text-muted-foreground">Wingz guessed your role from: {persona.inferredFrom}.</p>
          </div>
          {!view.prefs.confirmed ? (
            <Button size="sm" variant="outline" onClick={() => update({ confirmed: true })}>
              That's right
            </Button>
          ) : (
            <Badge tone="green" size="md">
              Confirmed
            </Badge>
          )}
        </div>
        <ol className="grid gap-2 text-sm sm:grid-cols-4" aria-label="How your view is built">
          {[
            ["1. Product default", "Same for everyone"],
            [`2. ${persona.role}`, `Built for "${persona.northStar.toLowerCase()}"`],
            ["3. Your team", team ? `Set by ${team.by}` : "Nothing set by your admin"],
            ["4. You", myChanges ? `${myChanges} change${myChanges === 1 ? "" : "s"}` : "No changes yet"],
          ].map(([t, d]) => (
            <li key={t} className="rounded-lg bg-muted/50 p-3">
              <p className="font-medium text-foreground">{t}</p>
              <p className="text-xs text-muted-foreground">{d}</p>
            </li>
          ))}
        </ol>
      </Card>

      <div className="max-w-4xl space-y-12">
        <Section id="shortcuts" title="Shortcuts on your menu" source={view.shortcuts.source} by={team?.by} hint="Pages you use most, right under Home and Ask Wingz. Everything else is under All products and ⌘K.">
          <Card className="divide-y divide-border shadow-none">
            {shortcuts.map((p, i) => (
              <div key={p} className="flex items-center gap-3 px-5 py-2.5 text-sm" data-shortcut={p}>
                <span className="flex-1 text-foreground">{shortcutLabel(p)}</span>
                <Button size="icon" variant="ghost" aria-label="Move up" onClick={() => update({ shortcuts: move(shortcuts, i, -1) })}>
                  <ChevronUp />
                </Button>
                <Button size="icon" variant="ghost" aria-label="Move down" onClick={() => update({ shortcuts: move(shortcuts, i, 1) })}>
                  <ChevronDown />
                </Button>
                <Button size="icon" variant="ghost" aria-label={`Remove ${shortcutLabel(p)}`} onClick={() => update({ shortcuts: shortcuts.filter((x) => x !== p) })}>
                  <X />
                </Button>
              </div>
            ))}
            <div className="flex gap-2 px-5 py-3">
              <Select value={addPage} onValueChange={setAddPage}>
                <SelectTrigger aria-label="Add a page">
                  <SelectValue placeholder="Add a page…" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {pages.map((p) => (
                    <SelectItem key={p.path} value={p.path}>
                      {p.label} · {p.product}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="secondary"
                onClick={() => {
                  if (!addPage) return;
                  update({ shortcuts: [...shortcuts, addPage] });
                  setAddPage("");
                }}
              >
                Add
              </Button>
            </div>
          </Card>
          {suggestions.length > 0 && (
            <Card className="space-y-2 border-transparent bg-highlight-bg p-4 shadow-none">
              <p className="text-sm font-medium text-foreground">Wingz noticed</p>
              {suggestions.slice(0, 3).map((s) => (
                <div key={s.path} className="flex items-center gap-3 text-sm">
                  <span className="flex-1 text-foreground">
                    You opened {shortcutLabel(s.path)} {s.n} times
                  </span>
                  <Button size="sm" variant="outline" onClick={() => update({ shortcuts: [...shortcuts, s.path] })}>
                    Add
                  </Button>
                </div>
              ))}
            </Card>
          )}
        </Section>

        <Section id="numbers" title="Your numbers on Home" source={view.tiles.source} by={team?.by} hint="Pinned in this order. A dot means Wingz has a story on that number.">
          <div className="grid gap-3 sm:grid-cols-2">
            {tiles.map((id, i) => {
              const t = TILES[id];
              if (!t) return null;
              return (
                <Card key={id} className="flex items-center gap-3 p-4 shadow-none" data-tile-edit={id}>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-medium text-foreground">{t.label}</p>
                    <Sparkline values={t.trend} tone={t.tone === "bad" ? "bad" : t.tone === "good" ? "good" : "neutral"} className="h-6" />
                  </div>
                  <Button size="icon" variant="ghost" aria-label="Move earlier" onClick={() => update({ tiles: move(tiles, i, -1) })}>
                    <ChevronUp />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label={`Remove ${t.label}`} onClick={() => update({ tiles: tiles.filter((x) => x !== id) })}>
                    <X />
                  </Button>
                </Card>
              );
            })}
          </div>
          <div className="flex max-w-md gap-2">
            <Select value={addTile} onValueChange={setAddTile}>
              <SelectTrigger aria-label="Add a number">
                <SelectValue placeholder="Add a number…" />
              </SelectTrigger>
              <SelectContent>
                {Object.values(TILES)
                  .filter((t) => !tiles.includes(t.id))
                  .map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Button
              variant="secondary"
              onClick={() => {
                if (!addTile) return;
                update({ tiles: [...tiles, addTile] });
                setAddTile("");
              }}
            >
              Add
            </Button>
          </div>
        </Section>

        <Section id="detail" title="How much detail" source={view.detail.source} hint="Summary shows the chart and the decision; open a card for the rest.">
          <div className="flex gap-2" role="radiogroup" aria-label="Detail level">
            {(["summary", "full"] as const).map((d) => (
              <Button key={d} size="sm" role="radio" aria-checked={view.detail.value === d} variant={view.detail.value === d ? "default" : "outline"} onClick={() => update({ detail: d })}>
                {d === "summary" ? "Summary" : "Full detail"}
              </Button>
            ))}
          </div>
        </Section>

        <Section id="menu" title="Menu" hint="The classic menu is today's full product menu, kept for comparison and for anyone who prefers it.">
          <div className="flex gap-2" role="radiogroup" aria-label="Menu style">
            {(["personal", "classic"] as const).map((m) => (
              <Button key={m} size="sm" role="radio" aria-checked={navMode === m} variant={navMode === m ? "default" : "outline"} onClick={() => setNavMode(m)}>
                {m === "personal" ? "Personal menu" : "Classic menu"}
              </Button>
            ))}
          </div>
        </Section>

        <Section id="usage" title="What Wingz learns from" hint="Only pages you open in Wingify, kept for 30 days. Used for suggestions, never to move things on its own.">
          {topVisits.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing yet.</p>
          ) : (
            <Card className="divide-y divide-border shadow-none">
              {topVisits.map(([p, n]) => (
                <div key={p} className="flex justify-between px-5 py-2.5 text-sm">
                  <span className="text-foreground">{shortcutLabel(p)}</span>
                  <span className="tabular-nums text-muted-foreground">{n} visits</span>
                </div>
              ))}
            </Card>
          )}
          <p className="text-sm text-muted-foreground">
            What Wingz may do on its own, and how it reaches you, is in{" "}
            <Link to="/home/playbook" className="text-link underline-offset-4 hover:underline">
              Wingz settings
            </Link>
            .
          </p>
        </Section>

        <div className="flex gap-2">
          <Button variant="outline" onClick={resetUser}>
            Reset to {team ? "team default" : "role default"}
          </Button>
        </div>
      </div>
    </AiPage>
  );
}
