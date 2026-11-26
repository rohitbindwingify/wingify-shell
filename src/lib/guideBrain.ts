// @summary Wingz Guide "brain" — scripted, context-aware turns over dummy state.
// Reads where the user is (route + first-test progress) and decides what the guide says
// next and which actions it offers. No network: every reply is derived locally.

import {
  FIRST_TEST_GOALS,
  FIRST_TEST_STEPS,
  FIRST_TEST_TYPES,
  stepIndex,
  type FirstTestStepId,
} from "@/data/firstTestOnboarding";
import {
  completedCount,
  currentStep,
  type FirstTestSnapshot,
} from "@/store/firstTestOnboarding";

export const FIRST_TEST_PATH = "/home/get-started";
export const FIRST_TEST_QUERY = "track=first-test";
export const FIRST_TEST_HREF = `${FIRST_TEST_PATH}?${FIRST_TEST_QUERY}`;

export type GuideOp =
  | "fill-domain"
  | "add-site"
  | "copy-code"
  | "copy-dev-note"
  | "copy-ai-note"
  | "confirm-installed"
  | "verify"
  | "pick-ab"
  | "pick-goal"
  | "save-config"
  | "launch";

export type GuideAction =
  | { kind: "op"; op: GuideOp; label: string }
  | { kind: "navigate"; to: string; label: string }
  | { kind: "highlight"; target: string; label: string };

export type GuideContext = {
  pathname: string;
  search: string;
  pageLabel: string;
  firstTest: FirstTestSnapshot;
};

export type GuideTurn = {
  /** Changes whenever the guide should speak up again. */
  key: string;
  text: string;
  actions: GuideAction[];
  /** data-guide-target to spotlight on screen, if any. */
  highlight?: string;
};

export function isOnFirstTest(ctx: Pick<GuideContext, "pathname" | "search">) {
  return ctx.pathname === FIRST_TEST_PATH && ctx.search.includes(FIRST_TEST_QUERY);
}

/** One-line "what I can see" summary — shown in the call header and Help card. */
export function contextSummary(ctx: GuideContext): string {
  const s = ctx.firstTest;
  if (s.launched) return `${ctx.pageLabel} · first test is live`;
  const step = currentStep(s);
  const n = stepIndex(step) + 1;
  const title = FIRST_TEST_STEPS[n - 1]?.title ?? "";
  if (isOnFirstTest(ctx)) return `First test · step ${n} of ${FIRST_TEST_STEPS.length}: ${title}`;
  return `${ctx.pageLabel} · first test at step ${n} of ${FIRST_TEST_STEPS.length}`;
}

const goalLabel = (id: string | null) => {
  const label = FIRST_TEST_GOALS.find((goal) => goal.id === id)?.label ?? "";
  return label.charAt(0).toLowerCase() + label.slice(1);
};
const typeLabel = (id: string | null) =>
  FIRST_TEST_TYPES.find((type) => type.id === id)?.label ?? "";

function stepTurn(step: FirstTestStepId, s: FirstTestSnapshot): Omit<GuideTurn, "key"> {
  switch (step) {
    case "add-site":
      return s.domain.trim()
        ? {
            text: `${s.domain.trim()} looks right. Add it and we'll move on to the snippet.`,
            highlight: "add-site",
            actions: [{ kind: "op", op: "add-site", label: "Add this site" }],
          }
        : {
            text: "First, tell me which website you want to test. I found www.acme-store.com on your account — want me to use that?",
            highlight: "domain",
            actions: [
              { kind: "op", op: "fill-domain", label: "Use acme-store.com" },
              { kind: "highlight", target: "domain", label: "Show me where" },
            ],
          };
    case "install-code":
      return s.codeCopied
        ? {
            text: "Once it's just before </head> on every page — whether you, your developer or your AI assistant adds it — tell me and I'll check it.",
            highlight: "confirm-installed",
            actions: [
              { kind: "op", op: "confirm-installed", label: "It's installed" },
              { kind: "op", op: "copy-dev-note", label: "Copy note for my developer" },
              { kind: "op", op: "copy-ai-note", label: "Copy prompt for AI" },
            ],
          }
        : {
            text: `Nice — ${s.domain} is added. Next is SmartCode: one small script that lets Wingify change your page and count visitors. I can copy it for you.`,
            highlight: "smartcode",
            actions: [
              { kind: "op", op: "copy-code", label: "Copy SmartCode" },
              { kind: "op", op: "copy-dev-note", label: "Send to my developer" },
              { kind: "op", op: "copy-ai-note", label: "Copy prompt for AI" },
            ],
          };
    case "verify":
      return s.verify === "checking"
        ? {
            text: `Checking ${s.domain} now… this takes a second.`,
            highlight: "verify",
            actions: [],
          }
        : {
            text: "Let's make sure the snippet is live. I'll ping your site and look for SmartCode.",
            highlight: "verify",
            actions: [{ kind: "op", op: "verify", label: "Verify for me" }],
          };
    case "configure": {
      if (!s.testType)
        return {
          text: "Found it — SmartCode is working. For a first test I'd pick an A/B test: change one thing on one page and compare. Want that?",
          highlight: "test-type",
          actions: [
            { kind: "op", op: "pick-ab", label: "Yes, A/B test" },
            { kind: "highlight", target: "test-type", label: "Show me the options" },
          ],
        };
      if (!s.goalId)
        return {
          text: `${typeLabel(s.testType)} on ${s.testUrl || "your homepage"}. Now the goal — what counts as a win. Clicks on your main CTA give the fastest signal.`,
          highlight: "goal",
          actions: [{ kind: "op", op: "pick-goal", label: "Use CTA clicks" }],
        };
      return {
        text: `Good: we'll measure ${goalLabel(s.goalId)}. Save this and I'll show you the summary.`,
        highlight: "save-config",
        actions: [{ kind: "op", op: "save-config", label: "Save and continue" }],
      };
    }
    case "launch":
      return {
        text: `All set. ${typeLabel(s.testType)} on ${s.testUrl}, measuring ${goalLabel(s.goalId)}, 50/50 traffic. Ready to launch?`,
        highlight: "launch",
        actions: [{ kind: "op", op: "launch", label: "Launch test" }],
      };
  }
}

/** What the guide says for the current context. */
export function guideTurn(ctx: GuideContext): GuideTurn {
  const s = ctx.firstTest;
  const step = currentStep(s);

  if (s.launched) {
    return {
      key: `launched|${ctx.pathname}`,
      text: "Your first test is live. Results usually need a few days of traffic — I'll be here when you want to read them. Anything else?",
      actions: [{ kind: "navigate", to: "/web-experiment", label: "Open Web Experimentation" }],
    };
  }

  if (!isOnFirstTest(ctx)) {
    const done = completedCount(s);
    return {
      key: `away|${ctx.pathname}`,
      text:
        done === 0
          ? `You're on ${ctx.pageLabel}. Most people start by launching a first test — about 10 minutes, and I can do it with you.`
          : `You're on ${ctx.pageLabel}. Your first test is ${done} of ${FIRST_TEST_STEPS.length} steps in — next is “${FIRST_TEST_STEPS[stepIndex(step)].title}”. Want to pick up there?`,
      actions: [{ kind: "navigate", to: FIRST_TEST_HREF, label: done === 0 ? "Start first test" : "Pick up where I left off" }],
    };
  }

  const turn = stepTurn(step, s);
  return {
    ...turn,
    key: [
      "flow",
      step,
      s.domain.trim() ? "d" : "",
      s.codeCopied ? "c" : "",
      s.verify,
      s.testType ?? "",
      s.goalId ?? "",
    ].join("|"),
  };
}

/** Opening line — proves the guide already has context. */
export function greeting(ctx: GuideContext, firstName: string): string {
  const s = ctx.firstTest;
  if (s.launched) return `Hi ${firstName}, Wingz here. Congrats on launching your first test!`;
  if (isOnFirstTest(ctx)) {
    const n = stepIndex(currentStep(s)) + 1;
    return `Hi ${firstName}, Wingz here. I can see you're setting up your first test — step ${n} of ${FIRST_TEST_STEPS.length}${s.domain ? ` for ${s.domain}` : ""}. Let's finish it together.`;
  }
  return `Hi ${firstName}, Wingz here. I can see where you are, so no need to explain.`;
}

/** Free-text answers — tiny keyword router so typed questions still get useful replies. */
export function answer(question: string, ctx: GuideContext): string {
  const q = question.toLowerCase();
  if (/smart ?code|snippet|script/.test(q))
    return "SmartCode is a small async script. It loads in under 50ms and won't block your page. It's what lets Wingify show variations and count conversions.";
  if (/where|head|paste/.test(q))
    return "Paste it as high as possible inside <head>, on every page you want to test. On Shopify that's theme.liquid; on WordPress, use a header-scripts plugin.";
  if (/develop|engineer|someone else|it team/.test(q))
    return "No problem — use “Copy note for my developer”. It includes the snippet and where it goes, so they don't need context from you.";
  if (/\bai\b|cursor|claude|copilot|chatgpt|prompt|agent/.test(q))
    return "Use “Copy prompt for AI”. It tells your coding assistant to add SmartCode once in your shared <head> layout, untouched, and report which file changed.";
  if (/goal|metric|measure|conversion/.test(q))
    return "A goal is what counts as a win. Pick the action closest to your page's job — for most first tests that's clicks on the main call to action.";
  if (/how long|duration|days|traffic|result/.test(q))
    return "With typical traffic, plan on 2–3 weeks. Wingify tells you once there's enough data to call a winner — don't stop early.";
  if (/a\/?b|split|multivariate|mvt|type/.test(q))
    return "A/B changes one page with the visual editor. Split URL sends visitors to two different URLs. Multivariate tests combinations — it needs much more traffic, so it's rarely the right first test.";
  if (/human|person|agent|call|csm|priya/.test(q))
    return "Of course. Your CSM Priya can join — open Get help and tap Meet. I'll share this call's notes with her so you don't repeat yourself.";
  if (/thank|great|cool|ok/.test(q)) return "Anytime. I'm right here.";
  return isOnFirstTest(ctx)
    ? "Good question. Short answer: let's get this step done first and I'll explain as we go. Tap an option below, or ask me anything about this step."
    : `I can help with anything on ${ctx.pageLabel}, but the most useful thing right now is finishing your first test.`;
}

export const DEV_NOTE = (domain: string, snippet: string) =>
  `Hi — could you add the Wingify SmartCode below to ${domain || "our site"}? It goes just before </head> on every page.\n\n${snippet}\n\nThanks!`;

/** Prompt for an AI coding assistant (Cursor, Claude Code, Copilot…) to install SmartCode. */
export const AI_NOTE = (domain: string, snippet: string) =>
  `Install the Wingify SmartCode on ${domain || "this website"}.

Task:
1. Find the shared layout/template that renders <head> for every page (e.g. app/layout.tsx, _document.tsx, index.html, theme.liquid, header.php).
2. Paste the snippet below as high as possible inside <head>, before other scripts. Add it once, in the shared layout only — not per page.
3. Keep it exactly as-is: don't defer, async-wrap, minify or move it into a bundle.
4. If there's a Content-Security-Policy, allow the Wingify script and its endpoints.
5. Tell me which file you changed and how to confirm it loads (view source → search "wingify-smartcode").

Snippet:
${snippet}`;

export const SUGGESTED_QUESTIONS = [
  "What is SmartCode?",
  "Where do I paste it?",
  "How long should a test run?",
];
