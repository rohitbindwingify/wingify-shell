/*
 * New file: Commerce brand mark for the standalone Commerce shell. Collapsed rail shows the icon;
 * expanded rail adds the "Commerce by wingify" wordmark (CommerceWordmark, brand SVG).
 * The icon is the same Wingify bird as the suite logo (MascotMark from WingifyLogoButton, with its
 * route pose and hover motion). Click lands on Commerce's first page.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { COMMERCE_NAV } from "@/config/navigation";
import { firstChildPath } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { MASCOT_LABELS, mascotForPath } from "@/config/mascots";
import { useThemeStore } from "@/store/theme";
import { MascotMark, preloadMascots } from "./WingifyLogoButton";
import CommerceWordmark from "@/components/icons/brand/CommerceWordmark";

export default function CommerceLogoButton({
  className,
  showWordmark = false,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const colorMode = useThemeStore((s) => s.colorMode);
  const mascotId = mascotForPath(pathname);
  const [logoHover, setLogoHover] = useState(false);

  useEffect(() => {
    preloadMascots();
  }, []);

  return (
    <button
      type="button"
      aria-label="Go to Commerce home"
      onClick={() => navigate(firstChildPath(COMMERCE_NAV[0]))}
      onMouseEnter={() => setLogoHover(true)}
      onMouseLeave={() => setLogoHover(false)}
      onFocus={() => setLogoHover(true)}
      onBlur={() => setLogoHover(false)}
      className={cn(
        "flex h-10 shrink-0 items-center overflow-visible rounded-lg",
        showWordmark && "gap-2",
        className
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center">
        <MascotMark
          id={mascotId}
          alt={`Wingify — ${MASCOT_LABELS[mascotId]}`}
          colorMode={colorMode}
          lively={logoHover}
        />
      </span>
      {showWordmark ? (
        <CommerceWordmark
          aria-hidden
          className="h-8 w-auto max-w-[168px] shrink-0 text-foreground"
        />
      ) : null}
    </button>
  );
}
