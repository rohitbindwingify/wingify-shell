// @summary Home › Playbook: everything Wingz works from, on one page, all editable in place.
// Replaces Goals, Business profile, What Wingz has learned, Autonomy, Activity, Notifications and AI assistant access.

import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Undo2 } from "@/components/icons/protoLucide";
import { AiPage, PersonChip, SectionTitle } from "@/components/ai-first/parts";
import { useGoal } from "@/components/ai-first/useGoal";
import { AUTONOMY, BUSINESS_PROFILE, PEOPLE, RULES, personName, type AutonomyLevel } from "@/data/aiFirst";
import { useAiFirstStore, type Reach } from "@/store/aiFirst";

const SECTIONS: [string, string][] = [
  ["goal", "Goal"],
  ["business", "Your business"],
  ["rules", "What Wingz has learned"],
  ["autonomy", "What Wingz may do"],
  ["reach", "How Wingz reaches you"],
  ["assistants", "Other AI assistants"],
  ["log", "Everything Wingz did"],
];

export default function PlaybookPage() {
  return (
    <AiPage title="Wingz settings" subtitle="What Wingz works from: your goal, your business, what it has learned and what it may do on its own.">
      <nav className="flex flex-wrap gap-2" aria-label="Playbook sections">
        {SECTIONS.map(([id, label]) => (
          <Button key={id} size="sm" variant="ghost" asChild>
            <a href={`#${id}`}>{label}</a>
          </Button>
        ))}
      </nav>
      <div className="max-w-4xl space-y-12">
        <GoalSection />
        <BusinessSection />
        <RulesSection />
        <AutonomySection />
        <ReachSection />
        <AssistantsSection />
        <LogSection />
      </div>
    </AiPage>
  );
}

function Section({ id, title, hint, action, children }: { id: string; title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 space-y-3">
      <SectionTitle action={action}>{title}</SectionTitle>
      {hint && <p className="-mt-1 text-sm text-muted-foreground">{hint}</p>}
      {children}
    </section>
  );
}

function GoalSection() {
  const goal = useGoal();
  const saveGoal = useAiFirstStore((s) => s.saveGoal);
  const record = useAiFirstStore((s) => s.record);
  const [editing, setEditing] = useState(false);
  const [target, setTarget] = useState(String(goal.target));
  const [by, setBy] = useState(goal.by);
  const [approver, setApprover] = useState(goal.secondApprover);
  const save = () => {
    saveGoal({ title: goal.title, from: goal.from, target: Number(target) || goal.target, by, guardrail: goal.guardrail, owner: goal.owner, secondApprover: approver });
    record(`Changed the goal to ${target}% by ${by}`, "priya");
    setEditing(false);
  };
  return (
    <Section id="goal" title="Goal" hint={GOAL_HINT} action={!editing && <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>}>
      <Card className="space-y-4 p-5 shadow-none">
        {!editing ? (
          <p className="text-lg text-foreground">
            Raise <strong>{goal.title.toLowerCase()}</strong> from {goal.from}% to <strong>{goal.target}%</strong> by {goal.by}, without letting {goal.guardrail.toLowerCase().replace("must not fall", "fall")}.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Target (%)</span>
              <Input value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Target" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">By</span>
              <Input value={by} onChange={(e) => setBy(e.target.value)} aria-label="By" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Second approver</span>
              <Select value={approver} onValueChange={setApprover}>
                <SelectTrigger aria-label="Second approver">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(PEOPLE).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <div className="flex gap-2 sm:col-span-3">
              <Button size="sm" onClick={save}>
                Save goal
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">
            Owner <PersonChip id={goal.owner} />
          </span>
          <span className="flex items-center gap-2 text-muted-foreground">
            Second approver for site-wide changes <PersonChip id={goal.secondApprover} />
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{goal.suggestedBy}</p>
      </Card>
    </Section>
  );
}
const GOAL_HINT = "Wingz ranks everything by how much it moves this number.";

function BusinessSection() {
  const facts = useAiFirstStore((s) => s.facts);
  const setFact = useAiFirstStore((s) => s.setFact);
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  return (
    <Section id="business" title="Your business" hint="Wingz read this from your website and data. Fix anything that's wrong.">
      <Card className="divide-y divide-border shadow-none">
        {BUSINESS_PROFILE.map((f) => (
          <div key={f.label} className="grid grid-cols-[10rem_1fr_auto] items-center gap-4 px-5 py-3 text-sm">
            <span className="text-muted-foreground">{f.label}</span>
            {editing === f.label ? (
              <Input value={value} onChange={(e) => setValue(e.target.value)} aria-label={f.label} autoFocus />
            ) : (
              <span className="text-foreground">
                {facts[f.label] ?? f.value} <span className="text-xs text-muted-foreground">· {facts[f.label] ? "you" : f.source}</span>
              </span>
            )}
            {editing === f.label ? (
              <Button
                size="sm"
                onClick={() => {
                  setFact(f.label, value);
                  setEditing(null);
                }}
              >
                Save
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditing(f.label);
                  setValue(facts[f.label] ?? f.value);
                }}
              >
                Edit
              </Button>
            )}
          </div>
        ))}
      </Card>
    </Section>
  );
}

function RulesSection() {
  const added = useAiFirstStore((s) => s.rulesAdded);
  const removed = useAiFirstStore((s) => s.rulesRemoved);
  const removeRule = useAiFirstStore((s) => s.removeRule);
  const addRule = useAiFirstStore((s) => s.addRule);
  const [draft, setDraft] = useState("");
  const rules = [...RULES, ...added].filter((r) => !removed.includes(r.id));
  return (
    <Section id="rules" title="What Wingz has learned" hint="From your corrections, answers and test results. Remove anything Wingz shouldn't use.">
      <Card className="divide-y divide-border shadow-none">
        {rules.map((r) => (
          <div key={r.id} className="flex items-center gap-4 px-5 py-3 text-sm">
            <div className="flex-1 space-y-0.5">
              <p className="text-foreground">
                {r.text}{" "}
                {r.early && (
                  <Badge tone="amber" size="sm">
                    Early · one test
                  </Badge>
                )}
              </p>
              <p className="text-xs text-muted-foreground">{r.from}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => removeRule(r.id)}>
              Remove
            </Button>
          </div>
        ))}
        <div className="flex gap-2 px-5 py-3">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Tell Wingz something, e.g. We never discount new arrivals" aria-label="New rule" />
          <Button
            variant="secondary"
            onClick={() => {
              if (!draft.trim()) return;
              addRule({ id: `r-own-${Date.now()}`, text: draft.trim(), from: "You, today" });
              setDraft("");
            }}
          >
            Add
          </Button>
        </div>
      </Card>
    </Section>
  );
}

const LEVELS: AutonomyLevel[] = ["On its own", "Ask me", "Never"];

function AutonomySection() {
  const levels = useAiFirstStore((s) => s.autonomy);
  const setAutonomy = useAiFirstStore((s) => s.setAutonomy);
  const record = useAiFirstStore((s) => s.record);
  return (
    <Section id="autonomy" title="What Wingz may do" hint="On its own: Wingz acts, tells you, and you can undo. Ask me: Wingz prepares it and asks for one tap.">
      <Card className="divide-y divide-border shadow-none">
        {AUTONOMY.map((a) => {
          const level = levels[a.id] ?? a.level;
          return (
            <div key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-sm">
              <div className="min-w-56 flex-1 space-y-0.5">
                <p className="text-foreground">{a.action}</p>
                {a.limit && <p className="text-xs text-muted-foreground">{a.limit}</p>}
              </div>
              <div className="flex gap-1" role="radiogroup" aria-label={a.action}>
                {LEVELS.map((l) => (
                  <Button
                    key={l}
                    size="sm"
                    role="radio"
                    aria-checked={level === l}
                    variant={level === l ? "default" : "ghost"}
                    disabled={a.id === "a-legal" && l !== "Never"}
                    onClick={() => {
                      setAutonomy(a.id, l);
                      record(`Changed "${a.action}" to ${l}`, "priya");
                    }}
                  >
                    {l}
                  </Button>
                ))}
              </div>
            </div>
          );
        })}
      </Card>
    </Section>
  );
}

const REACH_FIELDS: { key: keyof Reach; label: string; options: string[] }[] = [
  { key: "limit", label: "Interrupt me only above", options: ["₹25,000 a week", "₹50,000 a week", "₹1,00,000 a week"] },
  { key: "brief", label: "Daily brief", options: ["8:00 AM", "9:00 AM", "10:00 AM", "Off"] },
  { key: "channel", label: "Urgent things go to", options: ["Slack", "Email", "Microsoft Teams", "Only in Wingify"] },
  { key: "quiet", label: "Quiet hours", options: ["8 PM – 8 AM", "10 PM – 7 AM", "None"] },
];

function ReachSection() {
  const reach = useAiFirstStore((s) => s.reach);
  const setReach = useAiFirstStore((s) => s.setReach);
  return (
    <Section id="reach" title="How Wingz reaches you" hint="Smaller things wait for the daily brief. At most one question a day.">
      <Card className="grid gap-4 p-5 shadow-none sm:grid-cols-2">
        {REACH_FIELDS.map((f) => (
          <label key={f.key} className="space-y-1 text-sm">
            <span className="text-muted-foreground">{f.label}</span>
            <Select value={reach[f.key]} onValueChange={(v) => setReach({ [f.key]: v })}>
              <SelectTrigger aria-label={f.label}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {f.options.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ))}
      </Card>
    </Section>
  );
}

function AssistantsSection() {
  const assistants = useAiFirstStore((s) => s.assistants);
  const connect = useAiFirstStore((s) => s.connectAssistant);
  const record = useAiFirstStore((s) => s.record);
  const [consent, setConsent] = useState(false);
  return (
    <Section
      id="assistants"
      title="Other AI assistants"
      hint="Let ChatGPT, Claude or Cursor read Wingify and draft tests. Anything they draft still comes to Home for approval."
      action={!assistants.includes("ChatGPT · Rahul M.") && !consent && <Button size="sm" variant="outline" onClick={() => setConsent(true)}>Connect ChatGPT</Button>}
    >
      {consent && (
        <Card className="space-y-3 border-transparent bg-highlight-bg p-5 shadow-none">
          <p className="text-sm text-foreground">
            ChatGPT (Rahul M.) will be able to <strong>read</strong> results, recordings summaries and your playbook, and <strong>draft</strong> tests. It can't launch, roll out or change settings.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                connect("ChatGPT · Rahul M.");
                record("Connected ChatGPT for Rahul M. (read and draft only)", "priya");
                setConsent(false);
              }}
            >
              Allow read and draft
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConsent(false)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
      <Card className="divide-y divide-border shadow-none">
        {assistants.map((a) => (
          <div key={a} className="flex items-center justify-between px-5 py-3 text-sm">
            <span className="text-foreground">{a}</span>
            <span className="text-xs text-muted-foreground">Read and draft only</span>
          </div>
        ))}
      </Card>
    </Section>
  );
}

const SEED_LOG = [
  { id: "s1", when: "Today, 7:10 AM", who: "wingz", text: "Launched a survey to UAE shoppers (1,200 visitors, within your limit)" },
  { id: "s2", when: "Yesterday", who: "wingz", text: "Paused the exit survey on /checkout after completion dipped 0.3 pts" },
  { id: "s3", when: "Yesterday", who: "wingz", text: "Held back 4 small alerts for the daily brief" },
  { id: "s4", when: "5 Dec", who: "wingz", text: "Closed the coupons work after a 14-day watch" },
];

function LogSection() {
  const log = useAiFirstStore((s) => s.log);
  const undone = useAiFirstStore((s) => s.undone);
  const undo = useAiFirstStore((s) => s.undo);
  const record = useAiFirstStore((s) => s.record);
  const reset = useAiFirstStore((s) => s.reset);
  const undoable: Record<string, string> = { s1: "uae", s2: "survey-paused" };
  return (
    <Section
      id="log"
      title="Everything Wingz did"
      hint="Every action, by Wingz or by people, newest first."
      action={
        <Button size="sm" variant="ghost" onClick={reset}>
          Reset prototype
        </Button>
      }
    >
      <Card className="divide-y divide-border shadow-none">
        {[...log, ...SEED_LOG].map((e) => {
          const itemId = undoable[e.id];
          return (
            <div key={e.id} className="flex items-center gap-4 px-5 py-3 text-sm">
              <span className="w-28 shrink-0 text-xs text-muted-foreground">{e.when}</span>
              <span className="w-20 shrink-0 text-xs text-muted-foreground">{personName(e.who)}</span>
              <span className="flex-1 text-foreground">{e.text}</span>
              {itemId &&
                (undone.includes(itemId) ? (
                  <span className="text-xs text-muted-foreground">Undone</span>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      undo(itemId);
                      record(`Undid: ${e.text}`, "priya");
                    }}
                  >
                    <Undo2 /> Undo
                  </Button>
                ))}
            </div>
          );
        })}
      </Card>
    </Section>
  );
}
