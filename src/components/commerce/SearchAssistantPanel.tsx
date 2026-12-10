/**
 * Commerce → Search configuration: the AI assistant, docked on the right.
 *
 * Follows the "Search config · builder with live preview" page of the design
 * canvas (frames 0–4, 3b, 3c): describe what looks wrong, the assistant runs
 * the search, proposes one change to confirm, applies it to the preview with
 * Undo, checks the impact on top searches and asks about side effects.
 * Nothing goes live until Save and deploy. Scripted over the page's dummy data.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUp,
  Check,
  CircleDashed,
  Plus,
  RotateCcw,
  SearchX,
  X,
} from "@/components/icons/protoLucide";
import { NavWingzIcon } from "@/components/icons/sidebarNavIcons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------- contract */

export type AssistantSynonym = { type: "oneway" | "mutual"; a: string; b: string };

export type SearchRun = { count: number; names: string[]; hidden: string[] };

export type ImpactRow = {
  q: string;
  before: number;
  after: number;
  lost: string[];
  gained: string[];
};

/** What the page lets the assistant read and change. */
export type SearchAssistantApi = {
  level: number;
  levelLabel: (level: number) => string;
  levelThreshold: (level: number) => number;
  /** Runs a search with the current draft, or with another precision level. */
  run: (query: string, level?: number) => SearchRun;
  setLevel: (level: number) => void;
  addSynonym: (s: AssistantSynonym) => void;
  removeSynonym: (s: AssistantSynonym) => void;
  /** Points the preview at a search (and opens the below-threshold list). */
  preview: (query: string, showHidden?: boolean) => void;
  /** Draft vs live on the top searches. */
  impact: () => ImpactRow[];
  noResultSearches: { q: string; searches: string }[];
};

/* ---------------------------------------------------------- conversation */

type Change =
  | { kind: "level"; from: number; to: number }
  | { kind: "synonym"; syn: AssistantSynonym };

type Status = "pending" | "applied" | "dismissed" | "undone";

type Msg =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "ai"; text: ReactNode }
  | { id: number; role: "work"; label: string; done: boolean; detail?: string }
  | {
      id: number;
      role: "proposal";
      title: string;
      why: string;
      change: Change;
      effect: string;
      status: Status;
      followUp?: "dress-side-effect";
    }
  | { id: number; role: "question"; text: string; options: { label: string; value: string }[]; answer?: string; topic: string }
  | { id: number; role: "impact" }
  | { id: number; role: "diagnosis"; query: string; checks: Check[]; revealed: number; cause: ZeroCause }
  | { id: number; role: "picker" };

type Check = { label: string; verdict: string; cause: boolean };
type ZeroCause = { kind: "typo" | "language" | "catalog"; to: string; note: string };

const ZERO: Record<string, ZeroCause> = {
  sunglases: {
    kind: "typo",
    to: "sun glasses",
    note: "Your catalog says “sun glasses” in two words. One letter off plus a missing space is more than typo tolerance forgives.",
  },
  "robe noire": {
    kind: "language",
    to: "black gown",
    note: "Shoppers search in French, your catalog is indexed in English only. Meaning helps a little but stays under the threshold.",
  },
  tshirt: {
    kind: "catalog",
    to: "",
    note: "There is no t-shirt in the catalog, so no setting fixes this. A redirect or a merch rule would.",
  },
};

const ZERO_CHECKS = (q: string, c: ZeroCause, thr: number): Check[] => [
  { label: "Match threshold", verdict: `${thr.toFixed(2)}: not the cause, nothing scores close`, cause: false },
  { label: "Searchable fields", verdict: "Title, Name and Description are searched", cause: false },
  {
    label: "Synonyms",
    verdict: c.kind === "catalog" ? "No synonym would point to a product" : `No rule for “${q}”`,
    cause: c.kind !== "catalog",
  },
  {
    label: "Typo tolerance",
    verdict: c.kind === "typo" ? "On, but the gap is too big" : "On, not the issue",
    cause: c.kind === "typo",
  },
  {
    label: c.kind === "language" ? "Catalog language" : "Catalog",
    verdict:
      c.kind === "language"
        ? "English only, the search is French"
        : c.kind === "catalog"
          ? "No matching product"
          : "Has “Black Sun Glasses”",
    cause: c.kind !== "typo",
  },
];

const SUGGESTIONS = [
  "Earrings show up when I search “dress”",
  "Why does “sunglases” return nothing?",
  "Which no-result searches can I fix?",
];

const q = (t: string) => `“${t}”`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* ------------------------------------------------------------------ panel */

export default function SearchAssistantPanel({
  api,
  ask,
  onClose,
}: {
  api: SearchAssistantApi;
  /** Lets the page start a question (e.g. “Ask Wingz why” under an empty result). */
  ask: { text: string; n: number } | null;
  onClose: () => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const timers = useRef<number[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  useEffect(() => {
    if (ask) send(ask.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask?.n]);

  /* ---------- plumbing */

  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const push = (m: DistributiveOmit<Msg, "id">) => {
    const id = nextId.current++;
    setMsgs((ms) => [...ms, { ...m, id } as Msg]);
    return id;
  };
  const patch = (id: number, p: Partial<Msg>) =>
    setMsgs((ms) => ms.map((m) => (m.id === id ? ({ ...m, ...p } as Msg) : m)));

  /** A visible step of work: a spinner, then a tick with what was found. */
  const work = (label: string, ms: number, detail: () => string, then: () => void) => {
    const id = push({ role: "work", label, done: false });
    later(ms, () => {
      patch(id, { done: true, detail: detail() } as Partial<Msg>);
      then();
    });
  };

  const reset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setMsgs([]);
    setBusy(false);
  };

  /* ---------- flows */

  const flowDress = () => {
    const a = apiRef.current;
    a.preview("dress", true);
    const now = a.run("dress");
    work(
      `Searched ${q("dress")} with your draft`,
      900,
      () => `${plural(now.count, "result")}: ${now.names.join(", ")}`,
      () => {
        const target = Math.min(4, Math.max(a.level + 1, 3));
        if (target === a.level) {
          push({
            role: "ai",
            text: "You’re already on the most precise setting that keeps “dress” useful. Tell me which product shouldn’t be there and I’ll look at its fields.",
          });
          setBusy(false);
          return;
        }
        const after = a.run("dress", target);
        const dropped = now.names.filter((n) => !after.names.includes(n));
        later(500, () => {
          push({
            role: "ai",
            text: (
              <>
                <strong>Tropical Earring</strong> shows because its description mentions a dress, and a match
                threshold of {a.levelThreshold(a.level).toFixed(2)} lets that weak match through.
              </>
            ),
          });
          later(500, () => {
            push({
              role: "proposal",
              title: `Switch matching to “${a.levelLabel(target)}”`,
              why: "Shoppers see products that closely match their words, so loosely related ones drop out.",
              change: { kind: "level", from: a.level, to: target },
              effect: `${q("dress")} goes from ${now.count} to ${after.count} results${
                dropped.length ? `: ${dropped.join(", ")} no longer shows` : ""
              }.`,
              status: "pending",
              followUp: "dress-side-effect",
            });
            setBusy(false);
          });
        });
      },
    );
  };

  /** After a precision change: replay top searches, ask about what broke. */
  const sideEffect = () => {
    setBusy(true);
    work(
      "Replayed your top searches on the draft",
      1100,
      () => {
        const rows = apiRef.current.impact();
        const changed = rows.filter((r) => r.lost.length || r.gained.length).length;
        return `${plural(rows.length, "search")} checked · ${changed} changed`;
      },
      () => {
        push({ role: "impact" });
        const shades = apiRef.current.run("shades");
        later(600, () => {
          if (shades.count === 0) {
            push({
              role: "question",
              topic: "shades",
              text: `${q("shades")} now returns nothing. It used to find Black Sun Glasses through meaning alone. Add ${q(
                "shades",
              )} as a synonym of ${q("sun glasses")}?`,
              options: [
                { label: "Yes, add the synonym", value: "yes" },
                { label: "Show me first", value: "show" },
                { label: "Keep it as is", value: "no" },
              ],
            });
          } else {
            push({ role: "ai", text: "No other top search lost results. Save and deploy when you’re happy." });
          }
          setBusy(false);
        });
      },
    );
  };

  const flowZero = (query: string) => {
    const a = apiRef.current;
    const cause = ZERO[query];
    a.preview(query, true);
    if (!cause) {
      const run = a.run(query);
      work(`Searched ${q(query)} with your draft`, 800, () => plural(run.count, "result"), () => {
        push({
          role: "ai",
          text: run.count
            ? `${q(query)} returns ${plural(run.count, "result")} with your draft, so nothing to fix there.`
            : `I couldn’t find a setting behind ${q(query)}. Try one of your no-result searches instead.`,
        });
        if (!run.count) push({ role: "picker" });
        setBusy(false);
      });
      return;
    }
    const checks = ZERO_CHECKS(query, cause, a.levelThreshold(a.level));
    const id = push({ role: "diagnosis", query, checks, revealed: 0, cause });
    checks.forEach((_, i) =>
      later(450 * (i + 1), () => patch(id, { revealed: i + 1 } as Partial<Msg>)),
    );
    later(450 * checks.length + 500, () => {
      if (cause.kind === "catalog") {
        push({
          role: "ai",
          text: (
            <>
              {cause.note} You can add a redirect in <strong>Query rules</strong>.
            </>
          ),
        });
        setBusy(false);
        return;
      }
      const syn: AssistantSynonym = { type: "oneway", a: query, b: cause.to };
      push({
        role: "proposal",
        title: `Add ${q(query)} → ${q(cause.to)}`,
        why: cause.note,
        change: { kind: "synonym", syn },
        effect: `${q(query)} would find what ${q(cause.to)} finds.`,
        status: "pending",
      });
      setBusy(false);
    });
  };

  const flowPicker = () => {
    push({
      role: "ai",
      text: `Here are your no-result searches from the last 30 days. Pick one and I’ll check the five settings that can empty a search.`,
    });
    push({ role: "picker" });
    setBusy(false);
  };

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setDraft("");
    setBusy(true);
    push({ role: "user", text });
    const t = text.toLowerCase();
    const zq = Object.keys(ZERO).find((k) => t.includes(k));
    later(350, () => {
      if (zq) flowZero(zq);
      else if (/no.?result|fix|nothing|empty/.test(t)) flowPicker();
      else if (/earring|dress/.test(t)) flowDress();
      else {
        push({
          role: "ai",
          text: "I can look at a search that returns the wrong products, or one that returns nothing. Pick one below or describe it.",
        });
        push({ role: "picker" });
        setBusy(false);
      }
    });
  };

  /* ---------- actions on cards */

  const apply = (m: Extract<Msg, { role: "proposal" }>) => {
    const a = apiRef.current;
    if (m.change.kind === "level") a.setLevel(m.change.to);
    else {
      a.addSynonym(m.change.syn);
      a.preview(m.change.syn.a);
    }
    patch(m.id, { status: "applied" } as Partial<Msg>);
    if (m.followUp === "dress-side-effect") later(500, sideEffect);
    else
      later(400, () =>
        push({ role: "ai", text: "Applied to the preview. Nothing is live until you Save and deploy." }),
      );
  };

  const undo = (m: Extract<Msg, { role: "proposal" }>) => {
    const a = apiRef.current;
    if (m.change.kind === "level") a.setLevel(m.change.from);
    else a.removeSynonym(m.change.syn);
    patch(m.id, { status: "undone" } as Partial<Msg>);
  };

  const answer = (m: Extract<Msg, { role: "question" }>, value: string) => {
    const a = apiRef.current;
    if (value === "show") {
      a.preview("shades", true);
      return;
    }
    patch(m.id, { answer: value } as Partial<Msg>);
    if (m.topic === "shades" && value === "yes") {
      const syn: AssistantSynonym = { type: "oneway", a: "shades", b: "sun glasses" };
      a.addSynonym(syn);
      a.preview("shades");
      push({
        role: "proposal",
        title: `Added ${q("shades")} → ${q("sun glasses")}`,
        why: "One-way synonym: a search for shades also looks for sun glasses.",
        change: { kind: "synonym", syn },
        effect: `${q("shades")} finds Black Sun Glasses again.`,
        status: "applied",
      });
      later(400, () =>
        push({ role: "ai", text: "Both changes are in your draft. Nothing is live until you Save and deploy." }),
      );
    } else if (value === "no") {
      push({ role: "ai", text: `Kept as is. ${q("shades")} stays empty with this draft.` });
    }
  };

  /* ---------- render */

  const empty = msgs.length === 0;

  return (
    <aside
      aria-label="Wingz search assistant"
      className="flex w-[clamp(320px,24vw,384px)] shrink-0 translate-x-6 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-transform duration-500 ease-in-out group-data-[open=true]/ai:translate-x-0 motion-reduce:transition-none"
    >
      <div className="flex items-center gap-3 border-b border-border px-5 py-3.5">
        <WingzMark />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Wingz</p>
          <p className="text-xs text-muted-foreground">Fix a search by describing it</p>
        </div>
        {!empty && (
          <Button variant="ghost" size="icon" className="size-8" aria-label="New conversation" title="New conversation" onClick={reset}>
            <Plus aria-hidden />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="size-8" aria-label="Close Wingz" title="Close" onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
        {empty ? (
          <EmptyState onPick={send} />
        ) : (
          <ol className="space-y-4 px-5 py-5" aria-live="polite">
            {msgs.map((m) => (
              <li key={m.id} className="animate-fade-in-up">
                <MessageView m={m} api={api} onApply={apply} onUndo={undo} onAnswer={answer} onDismiss={(p) => patch(p.id, { status: "dismissed" } as Partial<Msg>)} onPick={(z) => send(`Why does ${q(z)} return nothing?`)} />
              </li>
            ))}
            {busy && msgs[msgs.length - 1]?.role !== "work" && (
              <li className="flex items-center gap-1 pl-10" aria-label="Wingz is thinking">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </li>
            )}
          </ol>
        )}
      </div>

      <form
        className="border-t border-border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <div className="rounded-xl border border-input bg-background transition-shadow focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(draft);
              }
            }}
            rows={2}
            placeholder="Describe a search that looks wrong…"
            aria-label="Message Wingz"
            className="min-h-0 resize-none border-0 bg-transparent px-3.5 pt-3 shadow-none focus-visible:ring-0"
          />
          <div className="flex items-center justify-between px-3 pb-2.5">
            <span className="text-xs text-muted-foreground">Changes stay in your draft</span>
            <Button type="submit" size="icon" className="size-8 rounded-full" disabled={!draft.trim() || busy} aria-label="Send">
              <ArrowUp aria-hidden />
            </Button>
          </div>
        </div>
      </form>
    </aside>
  );
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/* --------------------------------------------------------------- pieces */

function WingzMark({ small }: { small?: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-foreground text-background",
        small ? "size-7" : "size-9",
      )}
      aria-hidden
    >
      <NavWingzIcon className={small ? "size-3.5" : "size-4"} />
    </span>
  );
}

function EmptyState({ onPick }: { onPick: (t: string) => void }) {
  return (
    <div className="flex min-h-full flex-col justify-end gap-6 px-5 py-6">
      <div className="space-y-3 animate-fade-in-up [animation-delay:150ms] [animation-fill-mode:both]">
        <WingzMark />
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold leading-snug text-foreground">What looks wrong in your search?</h2>
          <p className="text-sm leading-5 text-muted-foreground">
            Describe it in your words. I run the search, propose one change at a time and show it in the results
            before anything goes live.
          </p>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground animate-fade-in [animation-delay:250ms] [animation-fill-mode:both]">Try</p>
        {SUGGESTIONS.map((s, i) => (
          <button
            key={s}
            style={{ animationDelay: `${300 + i * 70}ms` }}
            type="button"
            onClick={() => onPick(s)}
            className="group flex w-full animate-fade-in-up items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-3 text-left [animation-fill-mode:both] text-sm font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-muted"
          >
            {s}
            <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}

function CardShell({
  tag,
  tone,
  children,
  muted,
}: {
  tag: string;
  tone: "amber" | "green" | "neutral" | "ocean";
  children: ReactNode;
  muted?: boolean;
}) {
  return (
    <div className={cn("ml-10 space-y-3 rounded-xl border border-border bg-background p-4 shadow-sm", muted && "opacity-70")}>
      <Badge tone={tone} size="sm">
        {tag}
      </Badge>
      {children}
    </div>
  );
}

function MessageView({
  m,
  api,
  onApply,
  onUndo,
  onAnswer,
  onDismiss,
  onPick,
}: {
  m: Msg;
  api: SearchAssistantApi;
  onApply: (m: Extract<Msg, { role: "proposal" }>) => void;
  onUndo: (m: Extract<Msg, { role: "proposal" }>) => void;
  onAnswer: (m: Extract<Msg, { role: "question" }>, v: string) => void;
  onDismiss: (m: Extract<Msg, { role: "proposal" }>) => void;
  onPick: (q: string) => void;
}) {
  switch (m.role) {
    case "user":
      return (
        <div className="flex justify-end">
          <p className="max-w-[85%] rounded-2xl rounded-br-md bg-muted px-3.5 py-2.5 text-sm leading-5 text-foreground">{m.text}</p>
        </div>
      );

    case "ai":
      return (
        <div className="flex gap-3">
          <WingzMark small />
          <p className="pt-1 text-sm leading-5 text-foreground">{m.text}</p>
        </div>
      );

    case "work":
      return (
        <div className="ml-10 flex items-start gap-2.5 rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
          {m.done ? (
            <Check className="mt-0.5 size-4 shrink-0 text-success-fg" aria-hidden />
          ) : (
            <CircleDashed className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
          )}
          <div className="min-w-0">
            <p className="font-medium text-foreground">{m.label}</p>
            {m.detail && <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{m.detail}</p>}
          </div>
        </div>
      );

    case "proposal": {
      const applied = m.status === "applied";
      const tag =
        m.status === "pending" ? "To confirm" : applied ? "Applied" : m.status === "undone" ? "Undone" : "Not applied";
      const tone = m.status === "pending" ? "amber" : applied ? "green" : "neutral";
      const c = m.change;
      return (
        <CardShell tag={tag} tone={tone} muted={m.status === "undone" || m.status === "dismissed"}>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">{m.title}</p>
            <p className="text-sm leading-5 text-muted-foreground">{m.why}</p>
          </div>
          {c.kind === "level" ? (
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-xs">
              <div>
                <p className="text-muted-foreground">Now</p>
                <p className="font-semibold text-foreground">{api.levelLabel(c.from)}</p>
                <p className="tabular-nums text-muted-foreground">threshold {api.levelThreshold(c.from).toFixed(2)}</p>
              </div>
              <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
              <div>
                <p className="text-muted-foreground">Proposed</p>
                <p className="font-semibold text-foreground">{api.levelLabel(c.to)}</p>
                <p className="tabular-nums text-muted-foreground">threshold {api.levelThreshold(c.to).toFixed(2)}</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-sm">
              <span className="whitespace-nowrap font-semibold text-foreground">{c.syn.a}</span>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="whitespace-nowrap font-semibold text-foreground">{c.syn.b}</span>
              <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">One-way</span>
            </div>
          )}
          <p className="text-sm leading-5 text-foreground">{m.effect}</p>
          {m.status === "pending" && (
            <div className="flex gap-2 pt-1">
              <Button size="sm" onClick={() => onApply(m)}>
                Apply to preview
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onDismiss(m)}>
                Not now
              </Button>
            </div>
          )}
          {applied && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-muted-foreground">In your draft, not live</span>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onUndo(m)}>
                <RotateCcw aria-hidden />
                Undo
              </Button>
            </div>
          )}
        </CardShell>
      );
    }

    case "question":
      return (
        <CardShell tag="Question" tone="neutral">
          <p className="text-sm leading-5 text-foreground">{m.text}</p>
          <div className="space-y-2">
            {m.options.map((o) => {
              const chosen = m.answer === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  disabled={!!m.answer}
                  onClick={() => onAnswer(m, o.value)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors",
                    chosen
                      ? "border-foreground bg-muted text-foreground"
                      : "border-border bg-background text-foreground hover:border-foreground/40 hover:bg-muted disabled:opacity-50 disabled:hover:bg-background",
                  )}
                >
                  {o.label}
                  {chosen && <Check className="size-4" aria-hidden />}
                </button>
              );
            })}
          </div>
        </CardShell>
      );

    case "impact": {
      const rows = api.impact();
      return (
        <CardShell tag="Impact on your top searches" tone="ocean">
          <p className="text-sm leading-5 text-muted-foreground">Your draft compared with what shoppers get now. Updates as you edit.</p>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {rows.map((r) => {
              const lostAll = r.after === 0 && r.before > 0;
              return (
                <li key={r.q} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                  <button type="button" className="min-w-0 flex-1 truncate text-left font-medium text-foreground underline-offset-2 hover:underline" onClick={() => api.preview(r.q, true)}>
                    {r.q}
                  </button>
                  <span className="tabular-nums text-muted-foreground">
                    {r.before} → <span className={cn("font-semibold", lostAll ? "text-danger-fg" : "text-foreground")}>{r.after}</span>
                  </span>
                  {lostAll ? (
                    <Badge tone="cherry" size="sm">Empty</Badge>
                  ) : r.lost.length || r.gained.length ? (
                    <Badge tone="amber" size="sm">Changed</Badge>
                  ) : (
                    <Badge tone="neutral" size="sm">Same</Badge>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">Searches outside your top list aren’t checked.</p>
        </CardShell>
      );
    }

    case "diagnosis":
      return (
        <CardShell tag={`Why ${q(m.query)} returns nothing`} tone="neutral">
          <ul className="space-y-2.5">
            {m.checks.map((c, i) => {
              const shown = i < m.revealed;
              const checking = i === m.revealed;
              return (
                <li key={c.label} className={cn("flex items-start gap-2.5 text-sm transition-opacity", !shown && !checking && "opacity-40")}>
                  {shown ? (
                    c.cause ? (
                      <SearchX className="mt-0.5 size-4 shrink-0 text-danger-fg" aria-hidden />
                    ) : (
                      <Check className="mt-0.5 size-4 shrink-0 text-success-fg" aria-hidden />
                    )
                  ) : (
                    <CircleDashed className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground", checking && "animate-spin")} aria-hidden />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">{c.label}</p>
                    {shown && <p className="text-xs leading-4 text-muted-foreground">{c.verdict}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          {m.revealed >= m.checks.length && (
            <div className="rounded-lg bg-muted px-3 py-2.5 text-sm">
              <span className="font-semibold text-foreground">
                Cause: {m.cause.kind === "typo" ? "a typo" : m.cause.kind === "language" ? "language" : "not a setting, a catalog gap"}
              </span>
            </div>
          )}
        </CardShell>
      );

    case "picker":
      return (
        <CardShell tag="No-result searches · last 30 days" tone="neutral">
          <ul className="space-y-2">
            {api.noResultSearches.map((z) => (
              <li key={z.q}>
                <button
                  type="button"
                  onClick={() => onPick(z.q)}
                  className="group flex w-full items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 text-left text-sm transition-colors hover:border-foreground/40 hover:bg-muted"
                >
                  <SearchX className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="flex-1 font-medium text-foreground">{z.q}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{z.searches} searches</span>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </CardShell>
      );
  }
}
