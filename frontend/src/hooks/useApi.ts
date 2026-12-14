import { useEffect, useState } from "react";
import { ApiError, fetchJson } from "../api/client";

/** Exactly one of three situations, so a component cannot forget to handle one of them. */
export type ApiState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; message: string; httpStatus: number | null };

/** Fetch `path` from the API, and fetch again whenever `path` changes. */
export function useApi<T>(path: string): ApiState<T> {
  // The finished result is stored together with the path it belongs to.
  const [result, setResult] = useState<{ path: string; state: ApiState<T> } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      let state: ApiState<T>;
      try {
        state = { status: "success", data: await fetchJson<T>(path, controller.signal) };
      } catch (error) {
        state = {
          status: "error",
          message: error instanceof ApiError ? error.message : "Unexpected error.",
          httpStatus: error instanceof ApiError ? error.status : null,
        };
      }
      // Ignore requests we cancelled, so an old answer cannot replace a newer one.
      if (!controller.signal.aborted) {
        setResult({ path, state });
      }
    }

    void load();
    // Cleanup: React calls this before the next effect run and when the component disappears.
    return () => controller.abort();
  }, [path]);

  // A result for a different path is out of date: the new request is still running.
  return result?.path === path ? result.state : { status: "loading" };
}
