// @summary Client-side state for the AI-first prototype: where each item is, what Wingz did (log),
// the playbook (goal, facts, rules, autonomy, how to reach you) and onboarding. Persisted per browser.

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AutonomyLevel } from "@/data/aiFirst";

export type StartPage = "home" | "dashboard";
export type LogEntry = { id: string; when: string; who: string; text: string };
export type GoalEdit = { title: string; from: number; target: number; by: string; guardrail: string; owner: string; secondApprover: string };
export type Rule = { id: string; text: string; from: string; early?: boolean };
export type Reach = { limit: string; brief: string; channel: string; quiet: string };

type State = {
  startPage: StartPage;
  welcomed: boolean;
  onboarded: boolean;
  dayOne: boolean;
  /** Step index per item; "dismiss" when set aside. */
  step: Record<string, number | "dismiss">;
  undone: string[];
  comments: Record<string, { who: string; when: string; text: string }[]>;
  log: LogEntry[];
  pinned: string[];
  goal: GoalEdit | null;
  facts: Record<string, string>;
  rulesAdded: Rule[];
  rulesRemoved: string[];
  autonomy: Record<string, AutonomyLevel>;
  reach: Reach;
  assistants: string[];
  chatgptDraft: boolean;
  slackReplied: boolean;
  agentFix: "none" | "sent" | "shipped";

  setStartPage: (p: StartPage) => void;
  setWelcomed: () => void;
  finishOnboarding: () => void;
  setDayOne: (v: boolean) => void;
  goTo: (id: string, step: number | "dismiss") => void;
  undo: (id: string) => void;
  addComment: (itemId: string, text: string, who?: string) => void;
  record: (text: string, who?: string) => void;
  pin: (label: string) => void;
  saveGoal: (g: GoalEdit) => void;
  setFact: (label: string, value: string) => void;
  addRule: (r: Rule) => void;
  removeRule: (id: string) => void;
  setAutonomy: (id: string, level: AutonomyLevel) => void;
  setReach: (p: Partial<Reach>) => void;
  connectAssistant: (name: string) => void;
  setChatgptDraft: (v: boolean) => void;
  setSlackReplied: (v: boolean) => void;
  setAgentFix: (v: "none" | "sent" | "shipped") => void;
  reset: () => void;
};

const initial = {
  startPage: "home" as StartPage,
  welcomed: false,
  onboarded: false,
  dayOne: false,
  step: {} as Record<string, number | "dismiss">,
  undone: [] as string[],
  comments: {} as Record<string, { who: string; when: string; text: string }[]>,
  log: [] as LogEntry[],
  pinned: [] as string[],
  goal: null as GoalEdit | null,
  facts: {} as Record<string, string>,
  rulesAdded: [] as Rule[],
  rulesRemoved: [] as string[],
  autonomy: {} as Record<string, AutonomyLevel>,
  reach: { limit: "₹50,000 a week", brief: "9:00 AM", channel: "Slack", quiet: "8 PM – 8 AM" } as Reach,
  assistants: ["Claude · Meera K.", "Cursor · Kabir N."],
  chatgptDraft: false,
  slackReplied: false,
  agentFix: "none" as "none" | "sent" | "shipped",
};

export const useAiFirstStore = create<State>()(
  persist(
    (set) => ({
      ...initial,
      setStartPage: (startPage) => set({ startPage }),
      setWelcomed: () => set({ welcomed: true }),
      finishOnboarding: () => set({ onboarded: true, dayOne: true }),
      setDayOne: (dayOne) => set({ dayOne }),
      goTo: (id, step) => set((s) => ({ step: { ...s.step, [id]: step } })),
      undo: (id) => set((s) => ({ undone: s.undone.includes(id) ? s.undone : [...s.undone, id] })),
      addComment: (itemId, text, who = "priya") =>
        set((s) => ({ comments: { ...s.comments, [itemId]: [...(s.comments[itemId] ?? []), { who, when: "Just now", text }] } })),
      record: (text, who = "priya") => set((s) => ({ log: [{ id: `log-${Date.now()}-${s.log.length}`, when: "Just now", who, text }, ...s.log] })),
      pin: (label) => set((s) => ({ pinned: s.pinned.includes(label) ? s.pinned : [...s.pinned, label] })),
      saveGoal: (goal) => set({ goal }),
      setFact: (label, value) => set((s) => ({ facts: { ...s.facts, [label]: value } })),
      addRule: (r) => set((s) => ({ rulesAdded: [...s.rulesAdded.filter((x) => x.id !== r.id), r] })),
      removeRule: (id) => set((s) => ({ rulesRemoved: [...s.rulesRemoved, id] })),
      setAutonomy: (id, level) => set((s) => ({ autonomy: { ...s.autonomy, [id]: level } })),
      setReach: (p) => set((s) => ({ reach: { ...s.reach, ...p } })),
      connectAssistant: (name) => set((s) => ({ assistants: s.assistants.includes(name) ? s.assistants : [...s.assistants, name] })),
      setChatgptDraft: (chatgptDraft) => set({ chatgptDraft }),
      setSlackReplied: (slackReplied) => set({ slackReplied }),
      setAgentFix: (agentFix) => set({ agentFix }),
      reset: () => set(initial),
    }),
    { name: "wingify-ai-first-v5" }
  )
);
