// @summary Wingz Guide call — floating dock that follows the user across pages.
// Sees the route + first-test progress, speaks up when context changes, and can act.

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Eye,
  Headphones,
  Mic,
  Minimize2,
  Phone,
  SendHorizontal,
  Sparkles,
  X,
} from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CURRENT_USER } from "@/config/navigation";
import { SMARTCODE_SNIPPET, SUGGESTED_DOMAIN } from "@/data/firstTestOnboarding";
import {
  AI_NOTE,
  DEV_NOTE,
  SUGGESTED_QUESTIONS,
  answer,
  contextSummary,
  greeting,
  guideTurn,
  type GuideAction,
} from "@/lib/guideBrain";
import { useFirstTestStore } from "@/store/firstTestOnboarding";
import { useGuideCallStore } from "@/store/guideCall";
import { cn } from "@/lib/utils";
import { useGuideContext } from "./useGuideContext";

const CONNECT_MS = 1200;
const THINK_MS = 650;
const FIRST_NAME = CURRENT_USER.name.split(" ")[0];

function speak(text: string, onEnd: () => void): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 1.05;
  utter.onend = onEnd;
  utter.onerror = onEnd;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
  return true;
}

function Waveform({ active, className }: { active: boolean; className?: string }) {
  return (
    <span className={cn("flex h-3.5 items-center gap-[2px]", className)} aria-hidden>
      {[0, 1, 2, 3].map((bar) => (
        <span
          key={bar}
          className="h-full w-[3px] origin-center rounded-full bg-current"
          style={{
            transform: active ? undefined : "scaleY(0.35)",
            animation: active ? `guide-wave 0.9s ease-in-out ${bar * 0.12}s infinite` : undefined,
          }}
        />
      ))}
    </span>
  );
}

function GuideAvatar({ speaking, size = "md" }: { speaking: boolean; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full bg-foreground text-background",
        size === "md" ? "size-10" : "size-7",
        speaking && "ring-2 ring-foreground/25 ring-offset-2 ring-offset-popover"
      )}
    >
      <Sparkles className={size === "md" ? "size-4" : "size-3.5"} strokeWidth={1.75} aria-hidden />
    </span>
  );
}

function useElapsed(startedAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);
  if (!startedAt) return "00:00";
  const secs = Math.max(0, Math.floor((now - startedAt) / 1000));
  return `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
}

function IconToggle({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={pressed ? "secondary" : "ghost"}
          size="icon"
          className="relative size-9"
          aria-label={label}
          aria-pressed={pressed}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className="z-[70]">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export default function GuideCallDock() {
  const navigate = useNavigate();
  const ctx = useGuideContext();
  const turn = guideTurn(ctx);
  const call = useGuideCallStore();
  const firstTest = useFirstTestStore();
  const elapsed = useElapsed(call.startedAt);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  /** Guide says something — transcript + optional voice. */
  const say = (text: string) => {
    const store = useGuideCallStore.getState();
    store.push("guide", text);
    store.setSpeaking(true);
    const spoken = store.voiceOn && speak(text, () => useGuideCallStore.getState().setSpeaking(false));
    if (!spoken) later(() => useGuideCallStore.getState().setSpeaking(false), Math.min(4000, text.length * 35));
  };

  // Connect → greet with context already loaded.
  useEffect(() => {
    if (call.status !== "connecting") return;
    const id = window.setTimeout(() => {
      useGuideCallStore.getState().goLive();
      say(greeting(ctxRef.current, FIRST_NAME));
    }, CONNECT_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.status]);

  // Speak up whenever the context moves (route change, step done, field picked).
  useEffect(() => {
    if (call.status !== "live" || call.lastKey === turn.key) return;
    const isFirst = call.lastKey === null;
    call.setLastKey(turn.key);
    const nextTurn = turn;
    later(() => {
      if (useGuideCallStore.getState().status !== "live") return;
      say(nextTurn.text);
      useGuideCallStore.getState().setHighlight(nextTurn.highlight ?? null);
    }, isFirst ? THINK_MS * 2.2 : THINK_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call.status, turn.key]);

  // Bring the spotlighted element into view.
  useEffect(() => {
    if (!call.highlight || call.status !== "live") return;
    const id = window.setTimeout(() => {
      document
        .querySelector(`[data-guide-target="${call.highlight}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => window.clearTimeout(id);
  }, [call.highlight, call.status]);

  // Autoscroll transcript.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [call.lines.length, call.minimized]);

  if (call.status === "idle") return null;

  const copy = (text: string) => void navigator.clipboard.writeText(text).catch(() => undefined);

  const run = (action: GuideAction) => {
    const store = useGuideCallStore.getState();
    if (action.kind === "navigate") {
      store.push("event", `Wingz opened ${action.label.toLowerCase()}`);
      navigate(action.to);
      return;
    }
    if (action.kind === "highlight") {
      store.push("user", action.label);
      store.setHighlight(action.target);
      later(() => say("Right there — I've outlined it on your screen."), THINK_MS);
      return;
    }
    store.push("user", action.label);
    switch (action.op) {
      case "fill-domain":
        firstTest.setDomain(SUGGESTED_DOMAIN);
        store.push("event", `Filled in ${SUGGESTED_DOMAIN}`);
        break;
      case "add-site":
        firstTest.addSite();
        store.push("event", `Added ${firstTest.domain.trim()}`);
        break;
      case "copy-code":
        copy(SMARTCODE_SNIPPET);
        firstTest.copyCode();
        store.push("event", "SmartCode copied to your clipboard");
        break;
      case "copy-dev-note":
        copy(DEV_NOTE(firstTest.domain, SMARTCODE_SNIPPET));
        firstTest.copyCode();
        store.push("event", "Developer note copied to your clipboard");
        later(
          () => say("It's on your clipboard — the snippet plus where it goes. Paste it into Slack or email, and come back once it's in."),
          THINK_MS
        );
        break;
      case "copy-ai-note":
        copy(AI_NOTE(firstTest.domain, SMARTCODE_SNIPPET));
        firstTest.copyCode();
        store.push("event", "AI prompt copied to your clipboard");
        later(
          () => say("Copied. Paste it into Cursor, Claude Code or Copilot in your site's repo — it'll find your shared <head> layout and add SmartCode once. Come back and tell me when it's deployed."),
          THINK_MS
        );
        break;
      case "confirm-installed":
        firstTest.confirmInstalled();
        break;
      case "verify":
        firstTest.runVerify();
        break;
      case "pick-ab":
        firstTest.setTestType("ab");
        store.push("event", "Selected A/B test");
        break;
      case "pick-goal":
        firstTest.setGoal("clicks-cta");
        store.push("event", "Goal set to clicks on the main CTA");
        break;
      case "save-config":
        firstTest.saveConfig();
        break;
      case "launch":
        firstTest.launch();
        store.push("event", "Test launched");
        break;
    }
  };

  const ask = (text: string) => {
    const question = text.trim();
    if (!question) return;
    useGuideCallStore.getState().push("user", question);
    setDraft("");
    later(() => say(answer(question, ctxRef.current)), THINK_MS);
  };

  const live = call.status === "live";
  const userLines = call.lines.filter((line) => line.who === "user").length;

  if (call.minimized) {
    return (
      <button
        type="button"
        onClick={() => call.setMinimized(false)}
        className="fixed bottom-5 right-5 z-[60] flex items-center gap-3 rounded-full border border-border bg-popover py-2 pl-2 pr-4 text-popover-foreground"
        style={{ boxShadow: "var(--shadow-float)" }}
        aria-label="Open Wingz Guide call"
      >
        <GuideAvatar speaking={call.speaking} size="sm" />
        <Waveform active={call.speaking} className="text-foreground" />
        <span className="text-sm font-medium tabular-nums">{elapsed}</span>
      </button>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <section
        aria-label="Wingz Guide call"
        className="fixed bottom-5 right-5 z-[60] flex max-h-[min(40rem,calc(100vh-2.5rem))] w-[min(24rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        <header className="flex items-center gap-3 px-4 pb-3 pt-4">
          <GuideAvatar speaking={call.speaking} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tracking-tight text-foreground">Wingz Guide</p>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              {live ? (
                <>
                  <span className="size-1.5 rounded-full bg-success-solid" aria-hidden />
                  <span className="tabular-nums">On call · {elapsed}</span>
                  {call.speaking ? <Waveform active className="h-2.5 text-muted-foreground" /> : null}
                </>
              ) : (
                <span>Connecting…</span>
              )}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Minimize call" onClick={() => call.setMinimized(true)}>
            <Minimize2 className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Close call" onClick={call.end}>
            <X className="size-4" strokeWidth={1.75} aria-hidden />
          </Button>
        </header>

        <div className="mx-4 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          <Eye className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
          <span className="shrink-0">Seeing</span>
          <span className="min-w-0 truncate font-medium text-foreground">{contextSummary(ctx)}</span>
        </div>

        <div ref={scrollRef} className="min-h-40 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
          {!live ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-8 text-center">
              <Waveform active className="h-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Sharing this page with Wingz…</p>
            </div>
          ) : null}
          {call.lines.map((line) =>
            line.who === "event" ? (
              <p key={line.id} className="text-center text-[11px] text-muted-foreground">
                {line.text}
              </p>
            ) : line.who === "user" ? (
              <p key={line.id} className="ml-10 rounded-2xl rounded-br-md bg-secondary px-3.5 py-2.5 text-sm text-secondary-foreground">
                {line.text}
              </p>
            ) : (
              <p key={line.id} className="mr-6 text-sm leading-relaxed text-foreground">
                {line.text}
              </p>
            )
          )}
        </div>

        {live ? (
          <div className="space-y-3 border-t border-border px-4 py-3">
            {turn.actions.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {turn.actions.map((action, index) => (
                  <Button
                    key={action.label}
                    type="button"
                    size="sm"
                    variant={index === 0 ? "default" : "outline"}
                    onClick={() => run(action)}
                  >
                    {action.label}
                  </Button>
                ))}
              </div>
            ) : null}
            {userLines === 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_QUESTIONS.map((question) => (
                  <Button
                    key={question}
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-full border border-border px-2.5 text-xs font-normal text-muted-foreground"
                    onClick={() => ask(question)}
                  >
                    {question}
                  </Button>
                ))}
              </div>
            ) : null}
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                ask(draft);
              }}
            >
              <Input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Ask Wingz anything about this step"
                aria-label="Message Wingz"
              />
              <Button type="submit" variant="secondary" size="icon" className="shrink-0" aria-label="Send" disabled={!draft.trim()}>
                <SendHorizontal className="size-4" strokeWidth={1.75} aria-hidden />
              </Button>
            </form>
          </div>
        ) : null}

        <footer className="flex items-center gap-1 border-t border-border bg-muted/40 px-3 py-2.5">
          <IconToggle label={call.micMuted ? "Unmute mic" : "Mute mic"} pressed={call.micMuted} onClick={call.toggleMic}>
            <Mic className="size-4" strokeWidth={1.75} aria-hidden />
            {call.micMuted ? (
              <span className="absolute h-[1.5px] w-5 rotate-45 rounded bg-current" aria-hidden />
            ) : null}
          </IconToggle>
          <IconToggle label={call.voiceOn ? "Turn voice off" : "Turn voice on"} pressed={!call.voiceOn} onClick={call.toggleVoice}>
            <Headphones className="size-4" strokeWidth={1.75} aria-hidden />
            {!call.voiceOn ? (
              <span className="absolute h-[1.5px] w-5 rotate-45 rounded bg-current" aria-hidden />
            ) : null}
          </IconToggle>
          <span className="flex-1" />
          <Button type="button" variant="destructive" size="sm" className="gap-1.5" onClick={call.end}>
            <Phone className="size-3.5 rotate-[135deg]" strokeWidth={1.75} aria-hidden />
            End call
          </Button>
        </footer>
      </section>
    </TooltipProvider>
  );
}
