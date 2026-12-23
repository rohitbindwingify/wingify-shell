/** Commerce Get started: how many setup steps are done, so the top bar's "x/y completed" matches the checklist. */
import { create } from "zustand";

type SetupProgress = {
  done: number;
  total: number;
  setProgress: (done: number, total: number) => void;
};

export const useCommerceSetupProgress = create<SetupProgress>((set) => ({
  done: 3,
  total: 6,
  setProgress: (done, total) => set({ done, total }),
}));
