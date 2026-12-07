// @summary Compact "Use case" switcher for the prototype: one small button that opens
// a menu of journey stages; the App stage nests its scenarios in a submenu.
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronDown, FlaskConical, LayoutGrid, RefreshCw } from "@/components/icons/protoLucide";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CONNECT_DESIGNS,
  SCENARIOS,
  SHOPIFY_APP_PATH,
  SHOPIFY_PROTO_STAGES,
  type ConnectDesign,
  type ConnectScenario,
} from "@/data/shopifyConnect";

function Tick({ on }: { on: boolean }) {
  return (
    <Check
      className={on ? "size-3.5 text-foreground" : "size-3.5 opacity-0"}
      strokeWidth={2}
      aria-hidden
    />
  );
}

export default function PrototypeBar({
  scenario,
  onScenario,
  onRestart,
  hint,
  design,
  onDesign,
  raised,
}: {
  scenario?: ConnectScenario;
  onScenario?: (s: ConnectScenario) => void;
  onRestart?: () => void;
  /** What to do next on this screen — shown at the top of the menu. */
  hint?: string;
  design?: ConnectDesign;
  onDesign?: (d: ConnectDesign) => void;
  /** Sit above a pinned bottom bar. */
  raised?: boolean;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = SHOPIFY_PROTO_STAGES.find((s) => s.path === pathname);
  const onApp = pathname === SHOPIFY_APP_PATH;
  const scenarioLabel = SCENARIOS.find((s) => s.value === scenario)?.label;

  const pickScenario = (s: ConnectScenario) => {
    if (onApp && onScenario) onScenario(s);
    else navigate(`${SHOPIFY_APP_PATH}?scenario=${s}`);
  };

  return (
    <div className={raised ? "fixed bottom-20 right-5 z-40" : "fixed bottom-5 right-5 z-40"}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-full text-xs shadow-lg">
            <FlaskConical className="size-3.5" strokeWidth={1.75} aria-hidden />
            Use case: {current?.label ?? "None"}
            {onApp && scenarioLabel ? (
              <span className="text-muted-foreground">· {scenarioLabel}</span>
            ) : null}
            <ChevronDown className="size-3.5" strokeWidth={1.75} aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top" className="w-64">
          {hint ? (
            <>
              <p className="px-2 py-1.5 text-xs text-muted-foreground">{hint}</p>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuLabel className="text-xs text-muted-foreground">Use case</DropdownMenuLabel>
          {SHOPIFY_PROTO_STAGES.map((s, i) =>
            s.path === SHOPIFY_APP_PATH ? (
              <DropdownMenuSub key={s.path}>
                <DropdownMenuSubTrigger className="gap-2 text-sm">
                  <Tick on={pathname === s.path} />
                  {i + 1}. {s.label}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-56">
                  {SCENARIOS.map((sc) => (
                    <DropdownMenuItem
                      key={sc.value}
                      className="gap-2 text-sm"
                      onSelect={() => pickScenario(sc.value)}
                    >
                      <Tick on={onApp && scenario === sc.value} />
                      {sc.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ) : (
              <DropdownMenuItem
                key={s.path}
                className="gap-2 text-sm"
                onSelect={() => navigate(s.path)}
              >
                <Tick on={pathname === s.path} />
                {i + 1}. {s.label}
              </DropdownMenuItem>
            )
          )}
          {onDesign ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2 text-sm">
                  <LayoutGrid className="size-3.5" strokeWidth={1.75} aria-hidden />
                  Design: {CONNECT_DESIGNS.find((d) => d.value === design)?.label ?? "A. Timeline"}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-72">
                  {CONNECT_DESIGNS.map((d) => (
                    <DropdownMenuItem
                      key={d.value}
                      className="items-start gap-2 text-sm"
                      onSelect={() => onDesign(d.value)}
                    >
                      <span className="pt-0.5">
                        <Tick on={design === d.value} />
                      </span>
                      <span>
                        <span className="block">{d.label}</span>
                        <span className="block text-xs text-muted-foreground">{d.note}</span>
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </>
          ) : null}
          {onRestart ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm" onSelect={onRestart}>
                <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden />
                Restart this use case
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
