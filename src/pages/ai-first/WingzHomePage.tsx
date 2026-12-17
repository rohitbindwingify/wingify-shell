// @summary Home: personalised for each person. Top: "Your numbers" (fixed, pinned tiles; a dot means Wingz has
// a story on it). Then decisions, then what Wingz is handling. Order, tiles, cards, Ask suggestions and detail
// level come from the person's view (persona template → team default → their own choices).

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pin, X } from "@/components/icons/protoLucide";
import { AskWingz } from "@/components/ai-first/AskWingz";
import { ItemCard } from "@/components/ai-first/ItemCard";
import { useFeedItems } from "@/components/ai-first/items";
import { Sparkline } from "@/components/ai-first/MiniChart";
import { AiPage, SectionTitle, WingzBadge } from "@/components/ai-first/parts";
import { PERSONAS, PERSONA_ORDER, TILES, type PersonaId, type Tile } from "@/data/personas";
import { shortcutLabel } from "@/lib/personalNav";
import { useAiFirstStore } from "@/store/aiFirst";
import { pinSuggestions, usePersonalStore, useResolvedView } from "@/store/personalization";
import { cn } from "@/lib/utils";

const NEEDS_LIMIT = 3;

export default function WingzHomePage() {
  const view = useResolvedView();
  const { persona } = view;
  const live = useFeedItems();
  const dayOne = useAiFirstStore((s) => s.dayOne);
  const setDayOne = useAiFirstStore((s) => s.setDayOne);
  const pinnedAnswers = useAiFirstStore((s) => s.pinned);
  const startPage = useAiFirstStore((s) => s.startPage);
  const setStartPage = useAiFirstStore((s) => s.setStartPage);
  const update = usePersonalStore((s) => s.update);
  const [showAllNeeds, setShowAllNeeds] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  // A different person means a different set of numbers: clear any tile focus.
  useEffect(() => setFocus(null), [persona.id]);

  const tiles = view.tiles.value.map((id) => TILES[id]).filter(Boolean);
  const focusTile = focus ? TILES[focus] : null;
  const inFocus = (id: string) => !focusTile || focusTile.itemId === id;
  const needs = live.filter((l) => l.step.state === "needs" && !l.undone && inFocus(l.item.id));
  const onit = live.filter((l) => (l.step.state === "onit" || (l.undone && l.step.state !== "done")) && inFocus(l.item.id));
  const done = live.filter((l) => l.step.state === "done" && inFocus(l.item.id));
  const visibleNeeds = showAllNeeds ? needs : needs.slice(0, NEEDS_LIMIT);
  const suggestion = pinSuggestions(view.visits, view.shortcuts.value, view.prefs.dismissedSuggestions)[0];

  const summary =
    needs.length === 0
      ? "Nothing needs you right now. I'll bring the next decision when it's ready."
      : `${persona.greeting} ${needs.length === 1 ? "One decision" : `${needs.length} decisions`}, about a minute in all.`;

  return (
    <AiPage
      title={`Good morning, ${persona.name}`}
      subtitle={summary}
      actions={
        <div className="flex items-center gap-2">
          <ViewAsSelect />
          <Button size="sm" variant="ghost" asChild>
            <Link to="/home/your-view">Customise</Link>
          </Button>
        </div>
      }
    >
      {dayOne && (
        <Card className="flex flex-wrap items-center gap-3 border-transparent bg-highlight-bg p-5 shadow-none">
          <WingzBadge>Day one</WingzBadge>
          <p className="flex-1 text-sm text-foreground">
            I set this up for a {persona.role.toLowerCase()}. Change your shortcuts and numbers any time in{" "}
            <Link to="/home/your-view" className="text-link underline-offset-4 hover:underline">
              Your view
            </Link>
            .
          </p>
          <Button size="sm" variant="ghost" onClick={() => setDayOne(false)}>
            Got it
          </Button>
        </Card>
      )}

      <section aria-label="Your numbers" className="space-y-3">
        <SectionTitle
          action={
            focusTile ? (
              <Button size="sm" variant="ghost" onClick={() => setFocus(null)}>
                <X /> Show everything
              </Button>
            ) : (
              <Button size="sm" variant="ghost" asChild>
                <Link to="/home/your-view#numbers">Edit numbers</Link>
              </Button>
            )
          }
        >
          Your numbers
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {tiles.map((t) => (
            <NumberTile key={t.id} tile={t} active={focus === t.id} onFocus={() => setFocus(focus === t.id ? null : t.id)} />
          ))}
          {pinnedAnswers.map((p) => (
            <Card key={p} className="flex flex-col justify-between gap-2 p-4 shadow-none">
              <span className="text-xs text-muted-foreground">Pinned from Ask Wingz</span>
              <span className="text-sm font-medium text-foreground">{p}</span>
            </Card>
          ))}
        </div>
      </section>

      {suggestion && (
        <Card className="flex flex-wrap items-center gap-3 p-4 shadow-none" data-testid="pin-suggestion">
          <Pin className="size-4 text-muted-foreground" />
          <p className="flex-1 text-sm text-foreground">
            You've opened <strong>{shortcutLabel(suggestion.path)}</strong> {suggestion.n} times lately. Add it to your shortcuts?
          </p>
          <Button size="sm" onClick={() => update({ shortcuts: [...view.shortcuts.value, suggestion.path] })}>
            Add to shortcuts
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => update({ dismissedSuggestions: [...(view.prefs.dismissedSuggestions ?? []), suggestion.path] })}
          >
            No thanks
          </Button>
        </Card>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-10">
          <section className="space-y-3" aria-label="Needs your decision">
            <SectionTitle>
              Needs your decision {needs.length > 0 && <span className="text-muted-foreground">· {needs.length}</span>}
            </SectionTitle>
            {focusTile && <p className="-mt-1 text-sm text-muted-foreground">Showing only what's behind "{focusTile.label}".</p>}
            {needs.length === 0 && <Card className="p-5 text-sm text-muted-foreground shadow-none">All clear. Wingz brings the next decision here.</Card>}
            {visibleNeeds.map((l) => (
              <ItemCard key={l.item.id} live={l} />
            ))}
            {needs.length > NEEDS_LIMIT && !showAllNeeds && (
              <Button variant="ghost" size="sm" onClick={() => setShowAllNeeds(true)}>
                Show {needs.length - NEEDS_LIMIT} more (smaller impact)
              </Button>
            )}
          </section>

          {onit.length > 0 && (
            <section className="space-y-3" aria-label="Wingz is on it">
              <SectionTitle>
                Wingz is on it <span className="text-muted-foreground">· {onit.length}</span>
              </SectionTitle>
              <p className="-mt-1 text-sm text-muted-foreground">No action needed. Wingz comes back when there's a result.</p>
              {onit.map((l) => (
                <ItemCard key={l.item.id} live={l} compact />
              ))}
            </section>
          )}

          {done.length > 0 && (
            <section className="space-y-3" aria-label="Done">
              <SectionTitle
                action={
                  <Button variant="ghost" size="sm" onClick={() => setShowDone(!showDone)}>
                    {showDone ? "Hide" : `Show ${done.length}`}
                  </Button>
                }
              >
                Done this week
              </SectionTitle>
              {showDone && done.map((l) => <ItemCard key={l.item.id} live={l} compact />)}
            </section>
          )}
        </div>

        <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <SectionTitle>Ask Wingz</SectionTitle>
          <Card className="p-4 shadow-none">
            <AskWingz key={persona.id} suggestions={persona.ask} />
          </Card>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <Link to="/wingz/chat" className="text-link underline-offset-4 hover:underline">
              Longer chat
            </Link>
            <button type="button" className="hover:text-foreground" onClick={() => setStartPage(startPage === "home" ? "dashboard" : "home")}>
              {startPage === "home" ? "Start on the classic Dashboard instead" : "Make this my start page"}
            </button>
          </div>
        </aside>
      </div>
    </AiPage>
  );
}

function NumberTile({ tile, active, onFocus }: { tile: Tile; active: boolean; onFocus: () => void }) {
  const hasStory = Boolean(tile.itemId);
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs text-muted-foreground">{tile.label}</span>
        {hasStory && <span className="mt-1 size-2 shrink-0 rounded-full bg-vitals-unhealthy" aria-label="Wingz has a story on this" />}
      </div>
      <span className="text-2xl font-semibold tabular-nums text-foreground">{tile.value}</span>
      <Sparkline values={tile.trend} tone={tile.tone === "bad" ? "bad" : tile.tone === "good" ? "good" : "neutral"} />
      <span className="text-xs text-muted-foreground">{tile.sub}</span>
    </>
  );
  const cls = cn(
    "flex flex-col gap-1.5 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-muted/40",
    active && "ring-2 ring-foreground"
  );
  return hasStory ? (
    <button type="button" className={cls} onClick={onFocus} data-tile={tile.id}>
      {body}
    </button>
  ) : (
    <Link to={tile.href ?? "#"} className={cls} data-tile={tile.id}>
      {body}
    </Link>
  );
}

/** Prototype control: see the shell as each persona would. */
export function ViewAsSelect() {
  const viewAs = usePersonalStore((s) => s.viewAs);
  const setViewAs = usePersonalStore((s) => s.setViewAs);
  return (
    <Select value={viewAs} onValueChange={(v) => setViewAs(v as PersonaId)}>
      <SelectTrigger className="h-8 w-auto gap-2 text-xs" aria-label="View as">
        <span className="text-muted-foreground">View as</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PERSONA_ORDER.map((id) => (
          <SelectItem key={id} value={id}>
            {PERSONAS[id].name} · {PERSONAS[id].role}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
