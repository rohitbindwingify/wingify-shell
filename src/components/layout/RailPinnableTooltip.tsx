/* Collapsed-rail hover for pinnable direct items: a dark grey name tooltip with
 * a working eye (hide from sidebar) at its end. */
import { useState, type ReactElement } from "react";
import * as HoverCard from "@radix-ui/react-hover-card";
import { EyeOff } from "@/components/icons/protoLucide";

type Props = {
  label: string;
  row: ReactElement;
  canUnpin: boolean;
  onUnpin: () => void;
};

export function RailPinnableTooltip({ label, row, canUnpin, onUnpin }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <HoverCard.Root open={open} onOpenChange={setOpen} openDelay={150} closeDelay={200}>
      <HoverCard.Trigger asChild>{row}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="right"
          sideOffset={0}
          // Transparent 8px bridge so the pointer never leaves the hover area
          // between the rail icon and the tooltip.
          // Same open/close motion as the shadcn tooltip (fade + zoom + slide).
          className="z-50 origin-[--radix-hover-card-content-transform-origin] pl-2 duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-left-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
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
