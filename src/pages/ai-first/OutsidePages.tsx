// @summary Wingz outside Wingify, as mock screens: flow 7 (Slack alert), and flow 15 (Wingify inside ChatGPT). Actions here update the same prototype state as the app.

import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { itemById } from "@/data/aiFirst";
import { useItemActions, useLiveItem } from "@/components/ai-first/items";
import { useAiFirstStore } from "@/store/aiFirst";
import { EvidenceFooter, WingzBadge } from "@/components/ai-first/parts";

function MockFrame({ label, children, back = "/prototype" }: { label: string; children: ReactNode; back?: string }) {
  return (
    <div className="min-h-screen bg-muted/40 px-6 py-6">
      <div className="mx-auto mb-4 flex max-w-5xl items-center justify-between">
        <Badge tone="neutral">Mock · {label}</Badge>
        <Button size="sm" variant="ghost" asChild>
          <Link to={back}>Back to prototype guide</Link>
        </Button>
      </div>
      {children}
    </div>
  );
}

function Msg({ who, time, children, bot }: { who: string; time: string; children: ReactNode; bot?: boolean }) {
  return (
    <div className="flex gap-3 px-5 py-3">
      <span className={bot ? "flex size-9 shrink-0 items-center justify-center rounded-md bg-highlight-bg text-xs font-semibold" : "flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-semibold"}>{who.slice(0, 2)}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm">
          <span className="font-semibold text-foreground">{who}</span> {bot && <Badge tone="neutral" size="sm">App</Badge>} <span className="text-xs text-muted-foreground">{time}</span>
        </p>
        {children}
      </div>
    </div>
  );
}

/** Flow 7 — an alert in Slack: ask why in the thread, create the fix task, the case updates. */
export function SlackMockPage() {
  const [asked, setAsked] = useState(false);
  const replied = useAiFirstStore((s) => s.slackReplied);
  const setReplied = useAiFirstStore((s) => s.setSlackReplied);
  const addComment = useAiFirstStore((s) => s.addComment);
  const actions = useItemActions();
  const live = useLiveItem("safari");
  const c = itemById("safari")!;
  const fixSent = !live || live.index > 0;
  const slack = { asked, fixSent, replied };
  return (
    <MockFrame label="Slack">
      <Card className="mx-auto max-w-5xl overflow-hidden shadow-none">
        <div className="grid grid-cols-[220px_1fr]">
          <aside className="space-y-1 border-r border-border bg-muted/50 p-4 text-sm">
            <p className="mb-2 font-semibold text-foreground">Acme Fashion</p>
            {["# general", "# acme-checkout", "# product-pages", "# search"].map((ch) => (
              <p key={ch} className={ch === "# acme-checkout" ? "rounded bg-background px-2 py-1 font-medium text-foreground" : "px-2 py-1 text-muted-foreground"}>
                {ch}
              </p>
            ))}
          </aside>
          <main className="min-h-[640px]">
            <div className="border-b border-border px-5 py-3 text-sm font-semibold text-foreground"># acme-checkout</div>
            <Msg who="Wingz" time="9:12 AM" bot>
              <div className="space-y-2 rounded-md border-l-4 border-[var(--danger-fg)] bg-background p-3">
                <p className="text-sm font-semibold text-foreground">Payment page doesn't load on Safari 17 after release 4.13</p>
                <p className="text-sm text-foreground">Purchase conversion on Safari 17: 2.3% → 0.4% since 8:30 AM. 31% of checkouts use Safari 17. About ₹2.4L a week at risk.</p>
                <EvidenceFooter evidence={c.steps[0].evidence!} />
                <p className="text-xs text-muted-foreground">@Priya, you own checkout</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={slack.fixSent}
                    onClick={() => {
                      actions.decide("safari", c.steps[0].options![0]);
                    }}
                  >
                    {slack.fixSent ? "Fix task sent" : "Send fix task to Kabir"}
                  </Button>
                  <Button size="sm" variant="outline" disabled={slack.asked} onClick={() => setAsked(true)}>
                    Ask why
                  </Button>
                  <Button size="sm" variant="ghost">
                    Not urgent
                  </Button>
                  <Button size="sm" variant="ghost" asChild>
                    <Link to="/home/items/safari">Open in Wingify</Link>
                  </Button>
                </div>
              </div>
            </Msg>
            {(slack.asked || slack.fixSent) && (
              <div className="ml-14 border-l-2 border-border">
                <p className="px-5 pt-2 text-xs text-muted-foreground">Thread</p>
                {slack.asked && (
                  <>
                    <Msg who="Priya S." time="9:14 AM">
                      <p className="text-sm text-foreground">Why? Is it only Safari?</p>
                    </Msg>
                    <Msg who="Wingz" time="9:14 AM" bot>
                      <p className="text-sm text-foreground">{c.ask?.[0].a} The error is "Unexpected token" in checkout-pay.js, which shipped in 4.13.</p>
                    </Msg>
                  </>
                )}
                {slack.fixSent && (
                  <Msg who="Wingz" time="9:16 AM" bot>
                    <p className="text-sm text-foreground">Fix task sent to @Kabir N. with the error, affected browsers and 3 recordings. I'll check Safari 17 checkouts once a fix ships. Wingify Home is updated.</p>
                  </Msg>
                )}
                {slack.fixSent && !slack.replied && (
                  <div className="px-5 py-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground"
                      onClick={() => {
                        setReplied(true);
                        addComment("safari", "On it. Rolling a fix as 4.13.1, should be live by 1 PM. (via Slack)", "kabir");
                      }}
                    >
                      Demo: Kabir replies in the thread
                    </Button>
                  </div>
                )}
                {slack.replied && (
                  <Msg who="Kabir N." time="9:31 AM">
                    <p className="text-sm text-foreground">On it. Rolling a fix as 4.13.1, should be live by 1 PM.</p>
                    <p className="text-xs text-muted-foreground">Synced to the comments in Wingify</p>
                  </Msg>
                )}
              </div>
            )}
          </main>
        </div>
      </Card>
    </MockFrame>
  );
}

/** Flow 15 — Wingify inside ChatGPT: answer card, test draft, approval happens in Wingify. */
export function ChatgptMockPage() {
  const draft = useAiFirstStore((s) => s.chatgptDraft);
  const setDraft = useAiFirstStore((s) => s.setChatgptDraft);
  const log = useAiFirstStore((s) => s.record);
  const [step, setStep] = useState(0);
  const [plain, setPlain] = useState(false);
  const [text, setText] = useState("");
  const Q1 = "Which searches return nothing on acme.com?";
  const Q2 = "Draft a test to fix this";
  const send = () => {
    if (step === 0) setStep(1);
    else if (step === 1) setStep(2);
    setText("");
  };
  return (
    <MockFrame label="ChatGPT with Wingify (MCP)">
      <Card className="mx-auto max-w-3xl space-y-5 p-6 shadow-none">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-foreground">ChatGPT · Rahul M.</p>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Assistant without cards (plain text)
            <Switch checked={plain} onCheckedChange={setPlain} />
          </label>
        </div>
        {step >= 1 && (
          <>
            <p className="ml-auto w-fit rounded-2xl bg-muted px-4 py-2 text-sm text-foreground">{Q1}</p>
            {plain ? (
              <pre className="whitespace-pre-wrap rounded-md bg-muted/50 p-4 text-sm text-foreground">{`Wingify (via MCP)
9% of searches on acme.com return nothing (last 30 days). Top terms: "kurta set", "block heels", "co-ord".
Measured · Sources: Analytics · Confidence: high · As of 9 Dec
Open in Wingify → app.wingify.com/home/wingz`}</pre>
            ) : (
              <div className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center gap-2">
                  <WingzBadge>Wingify</WingzBadge>
                  <span className="text-xs text-muted-foreground">via MCP</span>
                </div>
                <p className="text-sm font-medium text-foreground">9% of searches return nothing (last 30 days)</p>
                <table className="w-full text-sm">
                  <tbody>
                    {[
                      ["kurta set", "1,240 searches"],
                      ["block heels", "860 searches"],
                      ["co-ord", "610 searches"],
                    ].map(([t, n]) => (
                      <tr key={t} className="border-t border-border">
                        <td className="py-2 text-foreground">"{t}"</td>
                        <td className="py-2 text-right text-muted-foreground">{n}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <EvidenceFooter evidence={{ kind: "Measured", sources: ["Analytics"], confidence: "high", asOf: "9 Dec" }} />
                <Button size="sm" variant="outline" asChild>
                  <Link to="/home/wingz">Open in Wingify</Link>
                </Button>
              </div>
            )}
          </>
        )}
        {step >= 2 && (
          <>
            <p className="ml-auto w-fit rounded-2xl bg-muted px-4 py-2 text-sm text-foreground">{Q2}</p>
            <div className="space-y-3 rounded-xl border border-border p-4">
              <div className="flex items-center gap-2">
                <WingzBadge>Wingify · test draft</WingzBadge>
              </div>
              <p className="text-sm font-medium text-foreground">Search: show close matches when there are no results</p>
              <p className="text-sm text-muted-foreground">Audience: all visitors who search · Metric: purchase conversion · Guardrail: average order value · About 9 days at 50/50.</p>
              <p className="text-xs text-muted-foreground">Assistants can draft. Launching is approved in Wingify by the goal owner.</p>
              {draft ? (
                <Badge tone="berry">Sent to Priya S. on Wingify Home</Badge>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    setDraft(true);
                    log("Drafted \"Search: show close matches\" and sent it for approval", "rahul");
                  }}
                >
                  Send for approval in Wingify
                </Button>
              )}
              {draft && (
                <Button size="sm" variant="ghost" asChild>
                  <Link to="/home/wingz">Open Wingify Home as Priya</Link>
                </Button>
              )}
            </div>
          </>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={step === 0 ? Q1 : step === 1 ? Q2 : "Message ChatGPT"} />
          <Button type="submit" disabled={step >= 2}>
            Send
          </Button>
        </form>
        {step < 2 && <p className="text-xs text-muted-foreground">Press Send to ask: "{step === 0 ? Q1 : Q2}"</p>}
      </Card>
    </MockFrame>
  );
}
