/** The only place that talks to the backend: address, errors and URL building. */
import type { SeriesQuery, SpeechesQuery, SpeechTimelineQuery } from "./types";

const API_URL = import.meta.env.VITE_API_URL;

/** An error whose message can be shown to the user. `status` is null if there was no response. */
export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** FastAPI sends `detail` as text for our own errors and as a list for invalid parameters. */
async function readErrorMessage(response: Response): Promise<string> {
  const fallback = `The API returned an error (HTTP ${response.status}).`;
  try {
    const { detail } = (await response.json()) as { detail?: string | { msg: string }[] };
    if (Array.isArray(detail)) {
      return detail.map((item) => item.msg).join("; ");
    }
    return detail ?? fallback;
  } catch {
    return fallback; // The body was not JSON.
  }
}

export async function fetchJson<T>(path: string, signal: AbortSignal): Promise<T> {
  if (!API_URL) {
    throw new ApiError("VITE_API_URL is not set. Copy .env.example to .env and restart.", null);
  }

  let response: Response;
  try {
    response = await fetch(API_URL + path, { signal });
  } catch {
    // fetch() only throws when there is no readable answer: API down, CORS, or aborted request.
    throw new ApiError(`Cannot reach the API at ${API_URL}. Is it running?`, null);
  }

  // Unlike httpx's raise_for_status(), nothing happens on 4xx/5xx unless we check ourselves.
  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }
  return (await response.json()) as T;
}

export function speechPath(id: string): string {
  return `/speeches/${encodeURIComponent(id)}`;
}

/** Add query parameters to a path, leaving out empty ones (an empty date would be a 422). */
function withQuery(path: string, query: object): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(name, String(value));
    }
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

export function speechesPath(query: SpeechesQuery): string {
  return withQuery("/speeches", query);
}

export function speechTimelinePath(query: SpeechTimelineQuery = {}): string {
  return withQuery("/speeches/timeline", query);
}

export function seriesPath(key: string, query: SeriesQuery = {}): string {
  return withQuery(`/series/${encodeURIComponent(key)}`, query);
}
