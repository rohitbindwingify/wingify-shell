// @summary Ask Wingz: one conversation used on Home and in the side panel on any product page.
// Answers assume rather than ask clarifying questions, say what they assumed, and can be pinned or corrected.

import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Pin, Sparkles } from "@/components/icons/protoLucide";
import { CHAT } from "@/data/aiFirst";
import { useAiFirstStore } from "@/store/aiFirst";
import { EvidenceFooter } from "./parts";

type Turn = { q: string; a: string; i: number | null; corrected?: string };

export function AskWingz({ context, suggestions }: { context?: string; suggestions?: string[] }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const pin = useAiFirstStore((s) => s.pin);
  const pinned = useAiFirstStore((s) => s.pinned);
  const addRule = useAiFirstStore((s) => s.addRule);
  const record = useAiFirstStore((s) => s.record);
  const [fixing, setFixing] = useState<number | null>(null);
  const [fix, setFix] = useState("");

  const ask = (q: string) => {
    const i = CHAT.findIndex((c) => c.q === q);
    const a =
      i >= 0
        ? CHAT[i].a
        : `I looked at ${context ?? "all of your products"} for "${q}". Nothing unusual in the last 7 days beyond what's already on Home. I'll flag it if that changes.`;
    setTurns((t) => [...t, { q, a, i: i >= 0 ? i : null }]);
    setDraft("");
  };

  const correct = (n: number, scope: "always" | "once") => {
    const text = fix.trim();
    if (!text) return;
    setTurns((t) => t.map((x, k) => (k === n ? { ...x, corrected: text } : x)));
    if (scope === "always") {
      addRule({ id: `r-fix-${n}-${Date.now()}`, text, from: "Your correction in Ask Wingz, today" });
      record(`Learned from your correction: ${text}`, "wingz");
    }
    setFixing(null);
    setFix("");
  };

  const chips = suggestions ?? CHAT.map((c) => c.q);

  return (
    <div className="space-y-4">
      {turns.map((t, n) => {
        const c = t.i !== null ? CHAT[t.i] : null;
        return (
          <div key={n} className="space-y-2">
            <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm text-foreground">{t.q}</p>
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="text-sm text-foreground">{t.a}</p>
              {t.corrected && <p className="text-sm text-muted-foreground">Updated with your correction: {t.corrected}</p>}
              {c?.evidence && <EvidenceFooter evidence={c.evidence} />}
              <div className="flex flex-wrap gap-2">
                {c?.pin && (
                  <Button size="sm" variant="outline" disabled={pinned.includes(c.pin)} onClick={() => pin(c.pin!)}>
                    <Pin /> {pinned.includes(c.pin) ? "Pinned to Home" : "Pin to Home"}
                  </Button>
                )}
                {c?.link && (
                  <Button size="sm" variant="outline" asChild>
                    <Link to={c.link[1]}>{c.link[0]}</Link>
                  </Button>
                )}
                {!t.corrected && (
                  <Button size="sm" variant="ghost" onClick={() => setFixing(n)}>
                    Not quite
                  </Button>
                )}
              </div>
              {fixing === n && (
                <div className="space-y-2 rounded-md bg-muted p-3">
                  <Input value={fix} onChange={(e) => setFix(e.target.value)} placeholder="What should Wingz know? e.g. Tuesday was a planned sale" aria-label="Correction" />
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => correct(n, "always")}>
                      Remember for all answers
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => correct(n, "once")}>
                      Only this answer
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        {chips
          .filter((q) => !turns.some((t) => t.q === q))
          .map((q) => (
            <Button key={q} size="sm" variant="outline" onClick={() => ask(q)}>
              {q}
            </Button>
          ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && draft.trim() && ask(draft.trim())}
          placeholder="Ask anything about your store…"
          aria-label="Ask Wingz"
        />
        <Button onClick={() => draft.trim() && ask(draft.trim())}>Ask</Button>
      </div>
    </div>
  );
}

/** Ask Wingz as a side panel, opened from any product page with that page as context. */
export function WingzPanelButton({ context, suggestions, children = "Ask Wingz" }: { context: string; suggestions?: string[]; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Sparkles /> {children}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full space-y-4 overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Ask Wingz</SheetTitle>
            <SheetDescription>Looking at {context}</SheetDescription>
          </SheetHeader>
          <AskWingz context={context} suggestions={suggestions} />
        </SheetContent>
      </Sheet>
    </>
  );
}
