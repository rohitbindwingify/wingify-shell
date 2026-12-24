# Wingify Shell — invariants

## Stack
Vite + React 19 + TS, Tailwind 3.4, Zustand (persist), Radix, React Router 6, Lucide.

## Rules
- ALL nav derives from src/config/navigation.ts. Never hardcode nav items elsewhere.
- Grayscale via CSS-var tokens everywhere. No hex, no gray-XXX in components.
  EXCEPTION: status badges and vitals use the semantic status tokens in index.css.
  Buttons, CTAs, chrome, and all other surfaces stay neutral — no color.
- Pages not yet built render via PlaceholderPage (H1 only). Real pages live in src/pages/
  and are wired through the page registry in src/routes/index.tsx.
- Only the 9 product items are pinnable (see PINNABLE_PATHS).
- Spacing: modern, generous, low-density.
- Everything is client-side over dummy data. No server, no API calls.
- Use shadcn/ui components from @/components/ui for ALL new UI (Button, Input, Select, Card, etc). Do not hand-write Tailwind for anything a shadcn component covers.
- Never run `npx shadcn init` — components.json exists. Add components with `npx shadcn@latest add <name> -y`.
- shadcn's Button variants map to our design language: default = primary filled black, secondary = grey filled, outline / ghost / destructive as named.
- Custom tokens (rail, panel, status-*, vitals-*, decision-*, success-fg, danger-fg) live in index.css and must never be overwritten by tooling.

## STRICT: Wingify design system is locked
The Wingify design rules live in `.claude/skills/wingify-design-system/`. This project is for
prototyping, so they are OFF by default. They are only for converting a final concept.
- NEVER open, read, search, apply, suggest or offer them unless Rohit explicitly asks for the
  Wingify design system / design rules in the current message (or types `/wingify-design-system`).
- "Improve the design", "fix the visual design", "polish this", "make it final" and similar are
  NOT a request for them. If unsure, they stay off.
- One request covers one job: only the screen or flow named. Corrections to that same job, while
  it is still being converted, are part of it. Everything after that is OFF again until he asks again.
- Having read them earlier in the chat, or seeing them in a summary, is NOT permission. Do not carry
  their colors, components, spacing or patterns into other work.
- When he does ask, start with `SKILL.md` in that folder.
- The same lock applies to the `design-agent:variant-ds` skill, which holds Wingify design rules too.

## Terminology
- main-nav item / section / sub-nav item / direct item (= main-nav item with no sections)
- "Docked" = persistent sub-nav panel. "Pinned" = shown in rail vs. hidden in More overflow.

## Working style
- Only read the files named in the prompt. Do not explore.
- Do not run builds or installs unless asked. Typecheck ONCE at the end.
- Report changed files only. No summaries of the code you wrote.
