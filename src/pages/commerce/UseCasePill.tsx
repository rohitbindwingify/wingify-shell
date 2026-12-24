/**
 * Prototype-only: the floating "Use case" switcher. Drag its grip to move it anywhere on the
 * page; the spot is remembered across visits.
 */
import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { GripVertical } from "@/components/icons/protoLucide";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SCENARIOS, type ScenarioId } from "@/data/commerceEventLinking";
import { cn } from "@/lib/utils";

const STORE_KEY = "use-case-pill-pos";

type UseCase<T extends string> = { id: T; label: string; note: string };

export default function UseCasePill<T extends string = ScenarioId>({
  value,
  onChange,
  options = SCENARIOS as unknown as UseCase<T>[],
  defaultClassName = "bottom-5 right-5",
  label = "Use case",
  extra,
}: {
  value: T;
  onChange: (s: T) => void;
  /** The cases to pick from. Defaults to the Get started linking cases. */
  options?: UseCase<T>[];
  /** Where it sits before it's ever moved. */
  defaultClassName?: string;
  /** Names the picker for screen readers. */
  label?: string;
  /** A second picker (UseCaseSelect), for pages whose cases vary in two ways. */
  extra?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) ?? "null");
    } catch {
      return null;
    }
  });

  const startDrag = (ev: ReactPointerEvent) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    ev.preventDefault();
    const dx = ev.clientX - box.left;
    const dy = ev.clientY - box.top;
    let last = { x: box.left, y: box.top };
    const move = (e: PointerEvent) => {
      last = {
        x: Math.min(Math.max(0, e.clientX - dx), window.innerWidth - box.width),
        y: Math.min(Math.max(0, e.clientY - dy), window.innerHeight - box.height),
      };
      setPos(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      localStorage.setItem(STORE_KEY, JSON.stringify(last));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div
      ref={ref}
      className={cn(
        "fixed z-50 flex items-center gap-1 rounded-full border border-border bg-popover py-1 pl-1.5 pr-1 text-popover-foreground shadow-lg",
        !pos && defaultClassName
      )}
      style={pos ? { left: pos.x, top: pos.y } : undefined}
    >
      <span
        role="button"
        aria-label="Move the use case panel"
        title="Drag to move"
        className="flex h-8 w-5 cursor-grab touch-none items-center justify-center rounded-full text-muted-foreground hover:bg-muted active:cursor-grabbing"
        onPointerDown={startDrag}
      >
        <GripVertical className="size-3.5" aria-hidden />
      </span>
      <span className="text-xs text-muted-foreground">Use case</span>
      <UseCaseSelect label={label} value={value} onChange={onChange} options={options} />
      {extra}
    </div>
  );
}

export function UseCaseSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (s: T) => void;
  options: UseCase<T>[];
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger aria-label={label} className="h-8 w-44 rounded-full border-0 bg-transparent text-xs shadow-none">
        <SelectValue>{options.find((s) => s.id === value)?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end" side="top">
        {options.map((s) => (
          <SelectItem key={s.id} value={s.id} className="text-xs">
            <span className="font-medium">{s.label}</span>
            <span className="block text-muted-foreground">{s.note}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
