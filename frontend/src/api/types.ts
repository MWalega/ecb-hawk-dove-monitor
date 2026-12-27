/** Short names for the API types generated from the backend's OpenAPI schema. */
import type { components, operations } from "./schema";

type Schemas = components["schemas"];

export type SpeakerSummary = Schemas["SpeakerSummary"];
export type SpeechSummary = Schemas["SpeechSummary"];
export type SpeechListResponse = Schemas["SpeechListResponse"];
export type SpeechRead = Schemas["SpeechRead"];
export type SpeechTimelineItem = Schemas["SpeechTimelineItem"];
export type SeriesObservationsResponse = Schemas["SeriesObservationsResponse"];

/** Query parameters accepted by GET /speeches. */
export type SpeechesQuery = NonNullable<
  operations["list_speeches_speeches_get"]["parameters"]["query"]
>;

/** Query parameters accepted by GET /series/{key}. */
export type SeriesQuery = NonNullable<
  operations["read_series_series__key__get"]["parameters"]["query"]
>;

/** Query parameters accepted by GET /speeches/timeline. */
export type SpeechTimelineQuery = NonNullable<
  operations["list_speech_timeline_speeches_timeline_get"]["parameters"]["query"]
>;
