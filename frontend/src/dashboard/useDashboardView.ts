import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { applyViewPatch, parseView, serializeView, type DashboardView } from "./view";

export type UpdateView = (patch: Partial<DashboardView>) => void;

/** The current dashboard view (read from the URL) and a function that changes it. */
export function useDashboardView(): [DashboardView, UpdateView] {
  const [searchParams, setSearchParams] = useSearchParams();
  const view = useMemo(() => parseView(searchParams), [searchParams]);

  const updateView: UpdateView = (patch) => {
    // Start from the latest URL, not from `view`, so two quick changes cannot overwrite each other.
    setSearchParams((current) => serializeView(applyViewPatch(parseView(current), patch)));
  };

  return [view, updateView];
}
