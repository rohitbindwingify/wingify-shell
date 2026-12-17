// @summary Prototype guide (/prototype): every flow with where to start and what to click; edge states and mobile gallery.

import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAiFirstStore } from "@/store/aiFirst";
import { EvidenceFooter, WingzBadge } from "@/components/ai-first/parts";

// [number, name, start, what to click, taps for the person]
const FLOWS: [string, string, string, string, string][] = [
  ["1", "Onboarding", "/welcome", "Continue Setup → Let Wingz read my store → Looks right, start Wingz → Home in day-one mode.", "3 taps"],
  ["2", "Fix a bug", "/home/wingz", "On the Safari card: Send to Kabir → Demo: fix ships. Wingz verifies and closes it.", "1 tap"],
  ["3", "Launch a test, roll out the winner", "/home/wingz", "Size labels: Launch test → Demo: 11 days later → Roll out to everyone → Demo: 14 days later. Learning saved to the Playbook.", "2 taps"],
  ["4", "Wingz acts on its own", "/home/wingz", "UAE survey is already running under autonomy → Undo, or Demo: 2 days later → Launch the UAE test.", "0–1 tap"],
  ["5", "Answer one question", "/home/wingz", "Pick an answer on the UAE question. It becomes a rule in the Playbook.", "1 tap"],
  ["6", "Ask Wingz", "/home/wingz", "Ask \"Why did revenue dip on Tuesday?\" → Pin to Home → Not quite → Remember for all answers.", "—"],
  ["7", "Discuss with the team", "/home/items/sizes", "Expand any card → comment with @Meera or @Wingz.", "—"],
  ["8", "Change what Wingz works from", "/home/playbook", "Edit the goal, a business fact, a rule, what Wingz may do on its own, how it reaches you. Everything Wingz did, with Undo.", "—"],
  ["9", "Decide from Slack", "/prototype/slack", "Ask why → Send fix task to Kabir → Demo: Kabir replies. Home shows the same item moved on.", "1 tap"],
  ["10", "Draft in ChatGPT, approve in Wingify", "/prototype/chatgpt", "Send twice → Send for approval → Home shows \"Launch Rahul's test?\".", "1 tap"],
  ["11", "Wingz on a product page", "/web-experiment", "The strip shows decisions waiting for this product inline, plus Ask Wingz with the page as context.", "1 tap"],
  ["12", "Website overlay", "/insights/website-overlay", "Click an element for its story and ask about it in place.", "—"],
  ["13", "AI agent visitors", "/insights/ai-agents", "Create fix task → Demo: the fix ships → readiness 4 of 5.", "1 tap"],
  ["14", "Personal menu", "/home/wingz", "Rail: Home, Ask Wingz, your shortcuts, then All products by product name. Settings at the bottom. ⌘K finds any page.", "—"],
  ["15", "View as each persona", "/home/wingz", "Use View as on Home: menu shortcuts, numbers, feed cards, Ask suggestions and detail level all change.", "1 tap"],
  ["16", "Change your view", "/home/your-view", "Reorder or remove shortcuts and numbers, pick summary or full detail, switch to the classic menu to compare.", "—"],
  ["17", "Wingz suggests a shortcut", "/insights/funnel-reports", "Open a page 3 times; Home offers to add it to your shortcuts. Wingz never moves menu items by itself.", "1 tap"],
];

const CHANGES: [string, string][] = [
  ["Today, Cases, Approvals, Watchlist, Weekly review, Team activity, Notifications", "Home › Wingz: one list of decisions (Needs you), what Wingz is handling (Wingz is on it) and Done"],
  ["Goals, Business profile, What Wingz has learned, Autonomy, Activity, AI assistant access, notification settings", "Home › Playbook: one page, all editable in place"],
  ["Ask (separate from Chat)", "Ask Wingz on Home and in a side panel on every product page; Wingz chat stays for long conversations"],
  ["Review test → Send for approval → Approvals → Approve", "One tap on the card: Launch test (the second approver is asked only for site-wide changes)"],
  ["Close case after a fix", "Wingz verifies the fix and closes it itself"],
];

export function PrototypeGuidePage() {
  const reset = useAiFirstStore((s) => s.reset);
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background px-6 py-12">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-title text-3xl font-semibold tracking-tight text-foreground">Wingify AI-first · prototype guide</h1>
            <p className="text-sm text-muted-foreground">Wingz does the work; you make one decision per piece of work. Dummy data for Acme Fashion. "Demo:" buttons stand in for time passing. Progress is saved in this browser.</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                reset();
                navigate("/welcome");
              }}
            >
              Reset and start at sign-up
            </Button>
            <Button size="sm" asChild>
              <Link to="/home/wingz">Open the app</Link>
            </Button>
          </div>
        </div>
        <Card className="divide-y divide-border shadow-none">
          {FLOWS.map(([n, name, to, how, taps]) => (
            <div key={n} className="grid gap-3 px-5 py-4 sm:grid-cols-[40px_220px_1fr_72px_auto] sm:items-center">
              <span className="text-sm text-muted-foreground">{n}</span>
              <span className="text-sm font-medium text-foreground">{name}</span>
              <span className="text-sm text-muted-foreground">{how}</span>
              <span className="text-xs text-muted-foreground">{taps}</span>
              <Button size="sm" variant="outline" asChild>
                <Link to={to}>Start</Link>
              </Button>
            </div>
          ))}
        </Card>
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">What changed from the first version</h2>
          <Card className="divide-y divide-border shadow-none">
            {CHANGES.map(([from, to]) => (
              <div key={from} className="grid gap-2 px-5 py-3 text-sm sm:grid-cols-2">
                <span className="text-muted-foreground line-through decoration-border">{from}</span>
                <span className="text-foreground">{to}</span>
              </div>
            ))}
          </Card>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="sm" asChild>
            <Link to="/prototype/edge-states">Edge states and mobile</Link>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/home/dashboard">Classic Dashboard with the Wingz card</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function State({ id, title, when, children }: { id: string; title: string; when: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">
        {id} · {title}
      </p>
      <p className="text-xs text-muted-foreground">When: {when}</p>
      <Card className="space-y-3 p-5 shadow-none">{children}</Card>
    </div>
  );
}
const ai = "space-y-2 rounded-md bg-highlight-bg p-4";

export function EdgeStatesPage() {
  return (
    <div className="min-h-screen bg-background px-6 py-12">
      <div className="mx-auto max-w-6xl space-y-10">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="font-title text-3xl font-semibold tracking-tight text-foreground">Edge states and mobile</h1>
            <p className="text-sm text-muted-foreground">What every flow shows when something is missing, uncertain, wrong or small-screen.</p>
          </div>
          <Button size="sm" variant="ghost" asChild>
            <Link to="/prototype">Back to prototype guide</Link>
          </Button>
        </div>
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
          <State id="E1" title="No site-scan permission" when="the owner unticks the site scan">
            <p className="text-sm font-medium text-foreground">Tell Wingz about your business</p>
            <p className="text-sm text-muted-foreground">First findings use GA4 and industry benchmarks. You can allow the scan later.</p>
            <EvidenceFooter evidence={{ kind: "Estimated", sources: ["GA4", "Benchmarks"], confidence: "medium", asOf: "today" }} />
          </State>
          <State id="E2" title="Not enough data yet" when="a new site or low traffic">
            <Badge tone="ocean">Wingz is still learning</Badge>
            <p className="text-sm text-foreground">1,240 of 5,000 sessions (or 210 of 500 recordings). Around Saturday, 12 Dec.</p>
          </State>
          <State id="E3" title="Low-confidence finding" when="small sample or one source">
            <div className={ai}>
              <Badge tone="amber">Low confidence</Badge>
              <p className="text-sm text-foreground">Wishlist button may reduce add-to-cart on mobile. Based on 312 sessions; Wingz keeps watching until 2,000.</p>
              <Button size="sm" variant="outline">
                Keep watching
              </Button>
            </div>
          </State>
          <State id="E4" title="This finding was wrong" when="⋯ menu or thumbs-down">
            <p className="text-sm text-foreground">What was wrong? · Apply to all findings like this, or only this one.</p>
            <p className="text-xs text-muted-foreground">Saved in What Wingz has learned; removable.</p>
          </State>
          <State id="E5" title="Wingz can't answer" when="the data isn't connected">
            <div className={ai}>
              <WingzBadge />
              <p className="text-sm text-foreground">I can't answer this yet: refunds are in Shopify and Wingify receives orders only.</p>
              <Button size="sm" variant="outline">
                Ask an admin to turn it on
              </Button>
            </div>
          </State>
          <State id="E6" title="Slack not connected" when="no Slack in the workspace">
            <p className="text-sm text-foreground">The same alert by email, with "Review in Wingify". Nothing is approved from email without signing in.</p>
          </State>
          <State id="E7" title="Assistant without cards" when="a text-only assistant">
            <p className="text-sm text-foreground">Same answer and evidence as plain text, actions as links. See the plain-text switch in the ChatGPT mock.</p>
          </State>
          <State id="E8" title="Data source stopped syncing" when="GA4, Shopify or Segment fails">
            <Badge tone="cherry">GA4 stopped syncing</Badge>
            <p className="text-sm text-foreground">3 findings since 6:12 AM may be incomplete and are marked on Home.</p>
            <Button size="sm">Reconnect GA4</Button>
          </State>
          <State id="E9" title="Nothing needs you" when="no open decisions">
            <Badge tone="green">All clear</Badge>
            <p className="text-sm text-foreground">Wingz checked 14 pages, 3 funnels and 2 tests at 9:00 AM. Next check at 1:00 PM.</p>
          </State>
          <State id="E10" title="Can't be undone" when="sending a survey, emailing customers, deleting">
            <Badge tone="amber">Can't undo</Badge>
            <p className="text-sm text-foreground">Send the size survey to 2,000 mobile visitors?</p>
            <Button size="sm">Send survey</Button>
          </State>
          <State id="E11" title="Not allowed to approve" when="a member opens a decision">
            <Badge tone="ocean">Needs Priya S. or Arjun M.</Badge>
            <Button size="sm">Ask Priya to approve</Button>
          </State>
          <State id="E12" title="Wingz acted and it went wrong" when="an autonomous action hurts a metric">
            <div className={ai}>
              <Badge tone="cherry">Wingz stopped its own action</Badge>
              <p className="text-sm text-foreground">Paused the exit survey on /checkout: completion fell 0.3 points. Survey autonomy is paused until you turn it back on.</p>
            </div>
          </State>
        </div>
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Mobile</h2>
          <div className="flex flex-wrap gap-8">
            {[
              ["Alert with actions", ["Bug · checkout", "Payment page broken on Safari 17", "−₹2.4L / week · measured"], ["Send to Kabir", "Not now"]],
              ["Needs you", ["Needs you (2)", "Launch the size-label test?", "Which pages matter for UAE?"], ["Launch test", "Answer"]],
              ["Daily brief", ["Good morning, Priya", "Payment page broken on Safari 17", "Bounce on /sale up 4% (below limit)", "Wingz held back 1 alert"], ["Open Wingz home"]],
            ].map(([title, lines, btns]) => (
              <div key={String(title)} className="space-y-2">
                <p className="text-sm font-medium text-foreground">{String(title)}</p>
                <div className="h-[560px] w-[300px] space-y-3 overflow-hidden rounded-[28px] border-8 border-foreground/80 bg-background p-4">
                  {(lines as string[]).map((l, i) => (
                    <p key={l} className={i === 0 ? "text-xs text-muted-foreground" : i === 1 ? "text-sm font-semibold text-foreground" : "rounded-md bg-highlight-bg p-3 text-sm text-foreground"}>
                      {l}
                    </p>
                  ))}
                  {(btns as string[]).map((b, i) => (
                    <Button key={b} size="sm" className="w-full" variant={i === 0 ? "default" : "outline"}>
                      {b}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
