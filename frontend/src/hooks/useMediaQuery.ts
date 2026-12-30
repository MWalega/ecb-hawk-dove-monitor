import { useCallback, useSyncExternalStore } from "react";

/** Below Tailwind's "sm" breakpoint, so the chart and the "sm:" classes switch together. */
export const PHONE_QUERY = "(width < 40rem)";

/** Whether a CSS media query matches now; the component renders again when that changes. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
