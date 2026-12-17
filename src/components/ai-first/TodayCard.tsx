// @summary Wingz card on the classic Dashboard: how many decisions wait, one click to Home › Wingz, and the start-page choice.

import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAiFirstStore } from "@/store/aiFirst";
import { useLiveItems } from "./items";
import { WingzBadge, WingzCard } from "./parts";

export default function TodayCard() {
  const startPage = useAiFirstStore((s) => s.startPage);
  const setStartPage = useAiFirstStore((s) => s.setStartPage);
  const needs = useLiveItems().filter((l) => l.step.state === "needs" && !l.undone);
  return (
    <WingzCard>
      <div className="flex flex-wrap items-center gap-3">
        <WingzBadge>Wingz</WingzBadge>
        <span className="text-sm font-medium text-foreground">
          {needs.length === 0 ? "Nothing needs you right now" : `${needs.length} ${needs.length === 1 ? "decision needs" : "decisions need"} you`}
        </span>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
        {needs.slice(0, 3).map((l) => (
          <li key={l.item.id}>{l.step.headline}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <Link to="/home/wingz">Open Wingz home</Link>
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setStartPage(startPage === "dashboard" ? "home" : "dashboard")}>
          {startPage === "dashboard" ? "Make Wingz home my start page" : "Start on Dashboard instead"}
        </Button>
      </div>
    </WingzCard>
  );
}
