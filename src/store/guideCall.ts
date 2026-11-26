/** Wingz Guide call — session-only state for the floating call dock. */

import { create } from "zustand";

export type GuideCallStatus = "idle" | "connecting" | "live";

export type GuideLine = {
  id: number;
  who: "guide" | "user" | "event";
  text: string;
};

type GuideCallState = {
  status: GuideCallStatus;
  startedAt: number | null;
  micMuted: boolean;
  voiceOn: boolean;
  minimized: boolean;
  speaking: boolean;
  lines: GuideLine[];
  highlight: string | null;
  lastKey: string | null;

  start: () => void;
  goLive: () => void;
  end: () => void;
  toggleMic: () => void;
  toggleVoice: () => void;
  setMinimized: (minimized: boolean) => void;
  push: (who: GuideLine["who"], text: string) => void;
  setSpeaking: (speaking: boolean) => void;
  setHighlight: (target: string | null) => void;
  setLastKey: (key: string | null) => void;
};

let nextId = 1;

export const useGuideCallStore = create<GuideCallState>()((set) => ({
  status: "idle",
  startedAt: null,
  micMuted: false,
  voiceOn: true,
  minimized: false,
  speaking: false,
  lines: [],
  highlight: null,
  lastKey: null,

  start: () =>
    set({
      status: "connecting",
      startedAt: null,
      minimized: false,
      lines: [],
      highlight: null,
      lastKey: null,
    }),
  goLive: () => set({ status: "live", startedAt: Date.now() }),
  end: () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    set({ status: "idle", startedAt: null, speaking: false, highlight: null, lastKey: null });
  },
  toggleMic: () => set((s) => ({ micMuted: !s.micMuted })),
  toggleVoice: () =>
    set((s) => {
      if (s.voiceOn && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      return { voiceOn: !s.voiceOn };
    }),
  setMinimized: (minimized) => set({ minimized }),
  push: (who, text) => set((s) => ({ lines: [...s.lines, { id: nextId++, who, text }] })),
  setSpeaking: (speaking) => set({ speaking }),
  setHighlight: (highlight) => set({ highlight }),
  setLastKey: (lastKey) => set({ lastKey }),
}));

/** Spread on an element to let the guide spotlight it. */
export function useGuideTarget(target: string) {
  const active = useGuideCallStore(
    (s) => s.status === "live" && s.highlight === target
  );
  return { "data-guide-target": target, "data-guide-active": active || undefined };
}
