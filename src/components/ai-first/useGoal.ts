// @summary The quarter's goal with any edits from the Playbook applied.

import { GOAL } from "@/data/aiFirst";
import { useAiFirstStore } from "@/store/aiFirst";

export function useGoal() {
  const edit = useAiFirstStore((s) => s.goal);
  return { ...GOAL, ...(edit ?? {}) };
}
