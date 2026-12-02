/* Collapsed-rail hover for pinnable direct items: a dark grey name tooltip with
 * a working eye (hide from sidebar) at its end.
 *
 * Motion matches the product flyouts: a cold hover (coming from the page) opens
 * with the flyouts' scale-in; moving between rail items swaps instantly, with no
 * delay and no enter/exit animation, like Commerce ↔ Analytics. */
import { useState, type PointerEvent, type ReactElement } from "react";
import * as HoverCard from "@radix-ui/react-hover-card";
import { EyeOff } from "@/components/icons/protoLucide";
import { cn } from "@/lib/utils";

/** Rail column, product flyouts, and rail tooltips all count as "the rail". */
const RAIL_SURFACE =
  '[data-slot="app-nav"], [data-rail-surface], [data-radix-popper-content-wrapper]';

function cameFromRail(e: PointerEvent): boolean {
  const from = e.relatedTarget;
  return from instanceof Element && !!from.closest(RAIL_SURFACE);
}

type Props = {
  label: string;
  row: ReactElement;
  canUnpin: boolean;
  onUnpin: () => void;
};

export function RailPinnableTooltip({ label, row, canUnpin, onUnpin }: Props) {
  const [open, setOpen] = useState(false);
  /** Switching from another rail item: no delay, no animation. */
  const [instant, setInstant] = useState(false);

  return (
    <HoverCard.Root
      open={open}
      onOpenChange={setOpen}
      openDelay={150}
      closeDelay={150}
    >
      <HoverCard.Trigger
        asChild
        onPointerEnter={(e) => {
          if (e.pointerType === "touch") return;
          if (cameFromRail(e)) {
            setInstant(true);
            setOpen(true);
          } else {
            setInstant(false);
          }
        }}
        onPointerLeave={(e) => {
          // Into the tooltip itself: let Radix keep it open.
          const to = e.relatedTarget;
          if (to instanceof Element && to.closest("[data-rail-tooltip]")) return;
          // Onto another rail item: hand off immediately, no exit animation.
          if (to instanceof Element && to.closest('[data-slot="app-nav"]')) {
            setInstant(true);
            setOpen(false);
          } else {
            // Off to the page: close with the normal fade.
            setInstant(false);
          }
        }}
      >
        {row}
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          data-rail-tooltip
          side="right"
          sideOffset={0}
          // Transparent 8px bridge so the pointer never leaves the hover area
          // between the rail icon and the tooltip.
          className={cn(
            "z-50 origin-left pl-2",
            instant
              ? "animate-none"
              : "data-[state=open]:animate-scale-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-100"
          )}
        >
          <div className="flex items-center gap-1 rounded-md bg-foreground/90 py-0.5 pl-2 pr-0.5 text-xs text-background">
            <span className="cursor-default py-0.5 font-main-menu">{label}</span>
            {canUnpin && (
              <button
                type="button"
                aria-label={`Hide ${label} from sidebar`}
                title="Hide from sidebar"
                onClick={(e) => {
                  e.stopPropagation();
                  onUnpin();
                  setOpen(false);
                }}
                className="flex h-5 w-5 items-center justify-center rounded-sm text-background/70 outline-none transition-colors hover:bg-background/15 hover:text-background focus-visible:bg-background/15"
              >
                <EyeOff className="h-3 w-3" />
              </button>
            )}
          </div>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
