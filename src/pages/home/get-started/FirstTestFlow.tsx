/** Get Started → Launch your first test — 5-step guided track the Wingz Guide can drive. */

import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  Copy,
  Lock,
  RefreshCw,
  Rocket,
  Sparkles,
} from "@/components/icons/protoLucide";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FIRST_TEST_GOALS,
  FIRST_TEST_STEPS,
  FIRST_TEST_TYPES,
  SMARTCODE_SNIPPET,
  type FirstTestStep,
  type FirstTestType,
} from "@/data/firstTestOnboarding";
import { AI_NOTE, DEV_NOTE } from "@/lib/guideBrain";
import {
  completedCount,
  isStepDone,
  isStepReachable,
  useFirstTestStore,
} from "@/store/firstTestOnboarding";
import { useGuideCallStore, useGuideTarget } from "@/store/guideCall";
import { cn } from "@/lib/utils";

function useCopied() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);
  const copy = (text: string) =>
    void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(true));
  return { copied, copy };
}

function StepMarker({ index, done, locked }: { index: number; done: boolean; locked: boolean }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
        done
          ? "border-transparent bg-foreground text-background"
          : locked
            ? "border-border text-muted-foreground"
            : "border-foreground text-foreground"
      )}
    >
      {done ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : index + 1}
    </span>
  );
}

function StepSummary({ step }: { step: FirstTestStep }) {
  const s = useFirstTestStore();
  switch (step.id) {
    case "add-site":
      return <>{s.domain}</>;
    case "install-code":
      return <>SmartCode added to {s.domain}</>;
    case "verify":
      return <>SmartCode detected</>;
    case "configure":
      return (
        <>
          {FIRST_TEST_TYPES.find((t) => t.id === s.testType)?.label} ·{" "}
          {FIRST_TEST_GOALS.find((g) => g.id === s.goalId)?.label}
        </>
      );
    case "launch":
      return <>Live</>;
  }
}

function AddSiteBody() {
  const domain = useFirstTestStore((s) => s.domain);
  const setDomain = useFirstTestStore((s) => s.setDomain);
  const addSite = useFirstTestStore((s) => s.addSite);
  const domainTarget = useGuideTarget("domain");
  const addTarget = useGuideTarget("add-site");
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        addSite();
      }}
    >
      <div className="min-w-64 flex-1 space-y-2" {...domainTarget}>
        <Label htmlFor="first-test-domain">Website URL</Label>
        <Input
          id="first-test-domain"
          placeholder="www.example.com"
          value={domain}
          onChange={(event) => setDomain(event.target.value)}
        />
      </div>
      <Button type="submit" disabled={!domain.trim()} {...addTarget}>
        Add site
      </Button>
    </form>
  );
}

function InstallBody() {
  const domain = useFirstTestStore((s) => s.domain);
  const copyCode = useFirstTestStore((s) => s.copyCode);
  const confirmInstalled = useFirstTestStore((s) => s.confirmInstalled);
  const code = useCopied();
  const note = useCopied();
  const aiNote = useCopied();
  const codeTarget = useGuideTarget("smartcode");
  const confirmTarget = useGuideTarget("confirm-installed");
  return (
    <div className="space-y-4">
      <div className="relative" {...codeTarget}>
        <pre className="overflow-x-auto rounded-lg border border-border bg-muted px-4 py-3.5 font-mono text-xs leading-relaxed text-foreground">
          {SMARTCODE_SNIPPET}
        </pre>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="absolute right-2.5 top-2.5 gap-1.5"
          onClick={() => {
            copyCode();
            code.copy(SMARTCODE_SNIPPET);
          }}
        >
          {code.copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {code.copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Paste it just before the closing <code className="font-mono">&lt;/head&gt;</code> tag on every page of {domain}.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={confirmInstalled} {...confirmTarget}>
          I've installed it
        </Button>
        <Button type="button" variant="outline" onClick={() => note.copy(DEV_NOTE(domain, SMARTCODE_SNIPPET))}>
          {note.copied ? "Note copied" : "Copy note for my developer"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="gap-1.5"
          onClick={() => {
            copyCode();
            aiNote.copy(AI_NOTE(domain, SMARTCODE_SNIPPET));
          }}
        >
          <Sparkles className="size-3.5" aria-hidden />
          {aiNote.copied ? "Prompt copied" : "Copy prompt for AI"}
        </Button>
      </div>
    </div>
  );
}

function VerifyBody() {
  const domain = useFirstTestStore((s) => s.domain);
  const verify = useFirstTestStore((s) => s.verify);
  const runVerify = useFirstTestStore((s) => s.runVerify);
  const target = useGuideTarget("verify");
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button type="button" onClick={runVerify} disabled={verify === "checking"} className="gap-1.5" {...target}>
        <RefreshCw className={cn("size-3.5", verify === "checking" && "animate-spin")} aria-hidden />
        {verify === "checking" ? "Checking…" : "Verify installation"}
      </Button>
      <p className="text-sm text-muted-foreground">
        {verify === "checking"
          ? `Looking for SmartCode on ${domain}`
          : `We'll load ${domain} and look for SmartCode.`}
      </p>
    </div>
  );
}

function ConfigureBody() {
  const testType = useFirstTestStore((s) => s.testType);
  const testUrl = useFirstTestStore((s) => s.testUrl);
  const goalId = useFirstTestStore((s) => s.goalId);
  const setTestType = useFirstTestStore((s) => s.setTestType);
  const setTestUrl = useFirstTestStore((s) => s.setTestUrl);
  const setGoal = useFirstTestStore((s) => s.setGoal);
  const saveConfig = useFirstTestStore((s) => s.saveConfig);
  const typeTarget = useGuideTarget("test-type");
  const goalTarget = useGuideTarget("goal");
  const saveTarget = useGuideTarget("save-config");
  const ready = Boolean(testType && testUrl.trim() && goalId);
  return (
    <div className="space-y-6">
      <div className="space-y-2.5" {...typeTarget}>
        <Label>Test type</Label>
        <RadioGroup
          value={testType ?? ""}
          onValueChange={(value) => setTestType(value as FirstTestType)}
          className="grid gap-2.5 sm:grid-cols-3"
        >
          {FIRST_TEST_TYPES.map((type) => (
            <Label
              key={type.id}
              htmlFor={`test-type-${type.id}`}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3.5 font-normal transition-colors hover:bg-muted/50",
                testType === type.id && "border-foreground bg-muted/40"
              )}
            >
              <RadioGroupItem id={`test-type-${type.id}`} value={type.id} className="mt-0.5" />
              <span className="space-y-1">
                <span className="block text-sm font-medium text-foreground">{type.label}</span>
                <span className="block text-xs leading-snug text-muted-foreground">{type.hint}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="first-test-url">Page to test</Label>
          <Input id="first-test-url" value={testUrl} onChange={(event) => setTestUrl(event.target.value)} />
        </div>
        <div className="space-y-2" {...goalTarget}>
          <Label>Goal</Label>
          <Select value={goalId ?? ""} onValueChange={setGoal}>
            <SelectTrigger>
              <SelectValue placeholder="What counts as a win?" />
            </SelectTrigger>
            <SelectContent>
              {FIRST_TEST_GOALS.map((goal) => (
                <SelectItem key={goal.id} value={goal.id}>
                  {goal.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="button" disabled={!ready} onClick={saveConfig} {...saveTarget}>
        Save and continue
      </Button>
    </div>
  );
}

function LaunchBody() {
  const s = useFirstTestStore();
  const target = useGuideTarget("launch");
  const rows: [string, string][] = [
    ["Website", s.domain],
    ["Test type", FIRST_TEST_TYPES.find((t) => t.id === s.testType)?.label ?? ""],
    ["Page", s.testUrl],
    ["Goal", FIRST_TEST_GOALS.find((g) => g.id === s.goalId)?.label ?? ""],
    ["Traffic", "50% control · 50% variation"],
  ];
  return (
    <div className="space-y-5">
      <dl className="divide-y divide-border rounded-lg border border-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-4 px-4 py-3 text-sm">
            <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 truncate text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <Button type="button" onClick={s.launch} className="gap-1.5" {...target}>
        <Rocket className="size-3.5" aria-hidden />
        Launch test
      </Button>
    </div>
  );
}

const BODIES: Record<FirstTestStep["id"], () => ReactNode> = {
  "add-site": AddSiteBody,
  "install-code": InstallBody,
  verify: VerifyBody,
  configure: ConfigureBody,
  launch: LaunchBody,
};

function GuideCta() {
  const status = useGuideCallStore((s) => s.status);
  const start = useGuideCallStore((s) => s.start);
  const setMinimized = useGuideCallStore((s) => s.setMinimized);
  if (status !== "idle") {
    return (
      <Button type="button" variant="secondary" className="gap-1.5" onClick={() => setMinimized(false)}>
        <Sparkles className="size-3.5" aria-hidden />
        Wingz is with you
      </Button>
    );
  }
  return (
    <Button type="button" variant="outline" className="gap-1.5" onClick={start}>
      <Sparkles className="size-3.5" aria-hidden />
      Do it with Wingz
    </Button>
  );
}

export default function FirstTestFlow() {
  const s = useFirstTestStore();
  const done = completedCount(s);
  const total = FIRST_TEST_STEPS.length;

  // Keep the open step visible when the guide moves things forward.
  useEffect(() => {
    document
      .querySelector(`[data-step="${s.openStep}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [s.openStep]);

  return (
    <div className="min-w-0 max-w-3xl flex-1 space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Launch your first test</h2>
          <p className="text-sm text-muted-foreground">
            About 10 minutes. Stuck at any point? Wingz can join and pick up from right here.
          </p>
        </div>
        <GuideCta />
      </header>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {done} of {total} done
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-foreground transition-[width] duration-500"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      </div>

      {s.launched ? (
        <Card className="space-y-4 p-6 shadow-none">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-5 text-success-fg" aria-hidden />
            <h3 className="text-base font-semibold text-foreground">Your first test is live</h3>
            <Badge tone="green" size="sm">
              Running
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Visitors to {s.testUrl} are now split 50/50. Results need a few days of traffic.
          </p>
          <div className="flex gap-2">
            <Button asChild>
              <Link to="/web-experiment">View in Web Experimentation</Link>
            </Button>
            <Button type="button" variant="ghost" onClick={s.reset}>
              Start over
            </Button>
          </div>
        </Card>
      ) : (
        <ol className="space-y-3">
          {FIRST_TEST_STEPS.map((step, index) => {
            const stepDone = isStepDone(s, step.id);
            const reachable = isStepReachable(s, step.id);
            const open = s.openStep === step.id && reachable;
            const Body = BODIES[step.id];
            return (
              <li key={step.id} data-step={step.id}>
                <Card className={cn("overflow-hidden shadow-none", !reachable && "opacity-60")}>
                  <button
                    type="button"
                    disabled={!reachable}
                    onClick={() => s.openStepAt(step.id)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left disabled:cursor-not-allowed"
                  >
                    <StepMarker index={index} done={stepDone} locked={!reachable} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">{step.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {stepDone ? <StepSummary step={step} /> : step.hint}
                      </span>
                    </span>
                    {!reachable ? (
                      <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    ) : stepDone && !open ? (
                      <span className="text-xs text-muted-foreground">Edit</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">{step.duration}</span>
                    )}
                  </button>
                  {open ? (
                    <div className="border-t border-border px-5 pb-5 pl-16 pt-5">
                      <Body />
                    </div>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
