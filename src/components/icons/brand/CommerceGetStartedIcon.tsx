/*
 * New file: Commerce "Get started" nav icon, a progress ring (half filled = 3/6 steps, dummy).
 * Paints with currentColor; the track is the same colour at low opacity, so no hex is needed.
 */
import type { SVGProps } from "react";

/** Share of onboarding steps done, 0–1 (dummy: 3 of 6). */
const PROGRESS = 3 / 6;

export function CommerceGetStartedIcon({
  size,
  strokeWidth: _strokeWidth,
  className,
  ...props
}: SVGProps<SVGSVGElement> & { size?: number | string }) {
  const r = 8;
  const c = 2 * Math.PI * r;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size ?? 24}
      height={size ?? 24}
      fill="none"
      className={className}
      aria-hidden
      {...props}
    >
      <circle cx="12" cy="12" r={r} stroke="currentColor" strokeOpacity={0.25} strokeWidth={4} />
      <circle
        cx="12"
        cy="12"
        r={r}
        stroke="currentColor"
        strokeWidth={4}
        strokeDasharray={`${c * PROGRESS} ${c}`}
        transform="rotate(-90 12 12)"
      />
    </svg>
  );
}
