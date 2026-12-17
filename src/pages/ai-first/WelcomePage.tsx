// @summary Welcome screen after sign-up (as in app-v3 welcome-choice): Playground or Continue setup, plus Talk to an expert.

import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAiFirstStore } from "@/store/aiFirst";

export default function WelcomePage() {
  const navigate = useNavigate();
  const setWelcomed = useAiFirstStore((s) => s.setWelcomed);
  const go = (to: string) => {
    setWelcomed();
    navigate(to);
  };
  const choice = (title: string, tag: string, features: string[], cta: string, onClick: () => void, primary: boolean, extra?: string) => (
    <Card className="flex w-full max-w-md flex-col gap-4 p-6 shadow-none">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <Badge tone="ocean" size="sm">
          {tag}
        </Badge>
      </div>
      <Separator />
      <ul className="space-y-2 text-sm text-foreground">
        {features.map((f) => (
          <li key={f}>• {f}</li>
        ))}
      </ul>
      {extra && <p className="rounded-md bg-highlight-bg p-3 text-sm text-foreground">{extra}</p>}
      <div className="flex-1" />
      <Button variant={primary ? "default" : "outline"} className="w-full" onClick={onClick}>
        {cta}
      </Button>
    </Card>
  );
  return (
    <div className="flex min-h-screen flex-col items-center bg-background px-6 py-16">
      <h1 className="font-title text-3xl font-semibold tracking-tight text-foreground">Welcome, Priya!</h1>
      <p className="mt-2 text-sm text-muted-foreground">Your account is ready. How would you like to start?</p>
      <div className="mt-10 flex w-full flex-wrap justify-center gap-8">
        {choice("Explore Wingify Playground", "No setup required", ["Try Wingify in a live demo environment", "Experiment without connecting your site"], "Explore", () => go("/home/dashboard"), true)}
        {choice(
          "Continue account Setup",
          "10% completed",
          ["Connect your site to run live experiments", "Collaborate with your team to improve conversions"],
          "Continue Setup",
          () => go("/home/get-started?item=set-up-wingz"),
          false,
          "New: Wingz reads your website while you set up, and shows what to fix first on day one."
        )}
      </div>
      <div className="mt-12 text-center">
        <p className="text-sm font-medium text-foreground">Need help?</p>
        <p className="text-sm text-muted-foreground">
          Our optimization experts are here for you.{" "}
          <Button variant="link" size="sm" className="h-auto p-0">
            Talk to an expert
          </Button>
        </p>
      </div>
    </div>
  );
}
