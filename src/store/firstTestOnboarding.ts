/** Guided first-test onboarding — persisted progress the guide reads and writes. */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  FIRST_TEST_STEPS,
  type FirstTestStepId,
  type FirstTestType,
} from "@/data/firstTestOnboarding";

export type VerifyState = "idle" | "checking" | "ok";

type FirstTestState = {
  domain: string;
  siteAdded: boolean;
  codeCopied: boolean;
  codeInstalled: boolean;
  verify: VerifyState;
  testType: FirstTestType | null;
  testUrl: string;
  goalId: string | null;
  configured: boolean;
  launched: boolean;
  /** Step the user has open (can lag behind or revisit). */
  openStep: FirstTestStepId;

  setDomain: (domain: string) => void;
  addSite: () => void;
  copyCode: () => void;
  confirmInstalled: () => void;
  runVerify: () => void;
  setTestType: (type: FirstTestType) => void;
  setTestUrl: (url: string) => void;
  setGoal: (goalId: string) => void;
  saveConfig: () => void;
  launch: () => void;
  openStepAt: (id: FirstTestStepId) => void;
  reset: () => void;
};

const INITIAL = {
  domain: "",
  siteAdded: false,
  codeCopied: false,
  codeInstalled: false,
  verify: "idle" as VerifyState,
  testType: null,
  testUrl: "",
  goalId: null,
  configured: false,
  launched: false,
  openStep: "add-site" as FirstTestStepId,
};

const VERIFY_MS = 1600;

export const useFirstTestStore = create<FirstTestState>()(
  persist(
    (set, get) => ({
      ...INITIAL,
      setDomain: (domain) => set({ domain }),
      addSite: () => {
        const domain = get().domain.trim();
        if (!domain) return;
        set({
          domain,
          siteAdded: true,
          testUrl: get().testUrl || `https://${domain.replace(/^https?:\/\//, "")}/`,
          openStep: "install-code",
        });
      },
      copyCode: () => set({ codeCopied: true }),
      confirmInstalled: () => set({ codeInstalled: true, openStep: "verify" }),
      runVerify: () => {
        if (get().verify === "checking") return;
        set({ verify: "checking" });
        window.setTimeout(() => {
          set({ verify: "ok", openStep: "configure" });
        }, VERIFY_MS);
      },
      setTestType: (testType) => set({ testType }),
      setTestUrl: (testUrl) => set({ testUrl }),
      setGoal: (goalId) => set({ goalId }),
      saveConfig: () => {
        const { testType, testUrl, goalId } = get();
        if (!testType || !testUrl.trim() || !goalId) return;
        set({ configured: true, openStep: "launch" });
      },
      launch: () => set({ launched: true }),
      openStepAt: (openStep) => set({ openStep }),
      reset: () => set(INITIAL),
    }),
    {
      name: "wingify-first-test-onboarding",
      partialize: (s) => ({
        ...s,
        // Never resume mid-check after reload.
        verify: s.verify === "checking" ? "idle" : s.verify,
      }),
    }
  )
);

export type FirstTestSnapshot = Pick<
  FirstTestState,
  | "domain"
  | "siteAdded"
  | "codeCopied"
  | "codeInstalled"
  | "verify"
  | "testType"
  | "testUrl"
  | "goalId"
  | "configured"
  | "launched"
  | "openStep"
>;

export function isStepDone(s: FirstTestSnapshot, id: FirstTestStepId): boolean {
  switch (id) {
    case "add-site":
      return s.siteAdded;
    case "install-code":
      return s.codeInstalled;
    case "verify":
      return s.verify === "ok";
    case "configure":
      return s.configured;
    case "launch":
      return s.launched;
  }
}

/** First step not yet done — where the user actually is in the flow. */
export function currentStep(s: FirstTestSnapshot): FirstTestStepId {
  return FIRST_TEST_STEPS.find((step) => !isStepDone(s, step.id))?.id ?? "launch";
}

export function completedCount(s: FirstTestSnapshot): number {
  return FIRST_TEST_STEPS.filter((step) => isStepDone(s, step.id)).length;
}

/** True when step `id` can be opened (all earlier steps done). */
export function isStepReachable(s: FirstTestSnapshot, id: FirstTestStepId): boolean {
  for (const step of FIRST_TEST_STEPS) {
    if (step.id === id) return true;
    if (!isStepDone(s, step.id)) return false;
  }
  return false;
}
