// @summary Floating prototype controls: jump between journey stages, pick a scenario.
import { Link, useLocation } from "react-router-dom";
import { RefreshCw } from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  SCENARIOS,
  SHOPIFY_PROTO_STAGES,
  type ConnectScenario,
} from "@/data/shopifyConnect";

export default function PrototypeBar({
  scenario,
  onScenario,
  onRestart,
  hint,
}: {
  scenario?: ConnectScenario;
  onScenario?: (s: ConnectScenario) => void;
  onRestart?: () => void;
  /** One-line instruction for whoever is clicking through the prototype. */
  hint?: string;
}) {
  const { pathname } = useLocation();
  return (
    <div className="fixed bottom-5 right-5 z-40 flex max-w-[calc(100vw-2.5rem)] flex-wrap items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 shadow-lg">
      {hint ? (
        <p className="w-full text-xs text-muted-foreground">{hint}</p>
      ) : null}
      <span className="text-xs font-medium text-muted-foreground">Prototype</span>
      <nav className="flex items-center gap-1" aria-label="Prototype stages">
        {SHOPIFY_PROTO_STAGES.map((s, i) => (
          <Button
            key={s.path}
            asChild
            size="sm"
            variant={pathname === s.path ? "secondary" : "ghost"}
            className={cn("h-8 text-xs", pathname !== s.path && "text-muted-foreground")}
          >
            <Link to={s.path}>
              {i + 1}. {s.label}
            </Link>
          </Button>
        ))}
      </nav>
      {scenario && onScenario ? (
        <Select value={scenario} onValueChange={(v) => onScenario(v as ConnectScenario)}>
          <SelectTrigger aria-label="Scenario" className="h-8 w-[190px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SCENARIOS.map((s) => (
              <SelectItem key={s.value} value={s.value} className="text-xs">
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      {onRestart ? (
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={onRestart}>
          <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden />
          Restart
        </Button>
      ) : null}
    </div>
  );
}
