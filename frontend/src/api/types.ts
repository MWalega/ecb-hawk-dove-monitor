/** Short names for the API types generated from the backend's OpenAPI schema. */
import type { components, operations } from "./schema";

type Schemas = components["schemas"];

export type SpeakerSummary = Schemas["SpeakerSummary"];
export type SpeechSummary = Schemas["SpeechSummary"];
export type SpeechListResponse = Schemas["SpeechListResponse"];
export type SpeechRead = Schemas["SpeechRead"];

/** Query parameters accepted by GET /speeches. */
export type SpeechesQuery = NonNullable<
  operations["list_speeches_speeches_get"]["parameters"]["query"]
>;
