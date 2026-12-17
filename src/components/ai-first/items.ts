// @summary Resolves each item's current step from the store, and the decide / demo / undo actions.

import { useMemo } from "react";
import { ITEMS, itemById, type Item, type Option, type Step } from "@/data/aiFirst";
import { useAiFirstStore } from "@/store/aiFirst";
import { useResolvedView } from "@/store/personalization";

export type LiveItem = { item: Item; step: Step; index: number; undone: boolean };

export function useLiveItems(): LiveItem[] {
  const stepMap = useAiFirstStore((s) => s.step);
  const undone = useAiFirstStore((s) => s.undone);
  const chatgptDraft = useAiFirstStore((s) => s.chatgptDraft);
  return useMemo(
    () =>
      ITEMS.flatMap((item) => {
        if (item.requires === "chatgptDraft" && !chatgptDraft) return [];
        const at = stepMap[item.id] ?? 0;
        if (at === "dismiss") return [];
        return [{ item, step: item.steps[at], index: at, undone: undone.includes(item.id) }];
      }),
    [stepMap, undone, chatgptDraft]
  );
}

/** Items on this person's Home, in their persona's priority order. */
export function useFeedItems(): LiveItem[] {
  const all = useLiveItems();
  const feed = useResolvedView().persona.feed;
  return useMemo(() => feed.flatMap((id) => all.filter((l) => l.item.id === id)), [all, feed]);
}

export function useLiveItem(id: string): LiveItem | null {
  const all = useLiveItems();
  return all.find((l) => l.item.id === id) ?? null;
}

export function useItemActions() {
  const goTo = useAiFirstStore((s) => s.goTo);
  const record = useAiFirstStore((s) => s.record);
  const undo = useAiFirstStore((s) => s.undo);
  const addRule = useAiFirstStore((s) => s.addRule);
  return {
    decide(id: string, option: Option) {
      goTo(id, option.next);
      if (option.log) record(option.log, "priya");
      if (option.next === "dismiss") record(`Set aside: ${itemById(id)?.steps[0].headline ?? id}`, "priya");
      if (option.effect === "answerUae") {
        addRule({ id: "r-uae", text: `For UAE shoppers, ${option.label.toLowerCase()} matter most`, from: "Your answer to Wingz, today" });
      }
    },
    runDemo(id: string, step: Step) {
      if (!step.demo) return;
      goTo(id, step.demo.next);
      if (step.demo.log) record(step.demo.log, "wingz");
      if (id === "sizes" && step.demo.next === 4) {
        addRule({ id: "r-sizes", text: "Size names on size buttons lift mobile product pages", from: "Test won, 4 Jan", early: true });
      }
    },
    undo(id: string, headline: string) {
      undo(id);
      record(`Undid: ${headline}`, "priya");
    },
  };
}
