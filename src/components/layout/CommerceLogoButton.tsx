/*
 * New file: Commerce brand mark for the standalone Commerce shell. Collapsed rail shows the icon;
 * expanded rail adds the "Commerce by wingify" wordmark (CommerceWordmark, brand SVG).
 * The "C" monogram is a stand-in until the Figma icon is exported. Click lands on Commerce's first page.
 */
import { useNavigate } from "react-router-dom";
import { COMMERCE_NAV } from "@/config/navigation";
import { firstChildPath } from "@/lib/nav";
import { cn } from "@/lib/utils";
import CommerceWordmark from "@/components/icons/brand/CommerceWordmark";

export default function CommerceLogoButton({
  className,
  showWordmark = false,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      aria-label="Go to Commerce home"
      onClick={() => navigate(firstChildPath(COMMERCE_NAV[0]))}
      className={cn(
        "flex h-10 shrink-0 items-center overflow-visible rounded-lg",
        showWordmark && "gap-2",
        className
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center">
        <span className="flex size-8 items-center justify-center rounded-lg bg-foreground font-serif text-lg font-bold leading-none text-background">
          C
        </span>
      </span>
      {showWordmark ? (
        <CommerceWordmark
          aria-hidden
          className="h-6 w-auto max-w-[130px] shrink-0 text-foreground"
        />
      ) : null}
    </button>
  );
}
