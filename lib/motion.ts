// Whether to animate: false when the visitor asked their system for reduced
// motion. CSS animations follow the same rule through a media query.
export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
}
