import { Link, useLocation } from "react-router";
import type { SpeechSummary } from "../api/types";
import type { SpeechLinkState } from "../pages/SpeechDetailPage";
import { formatDate } from "../utils/formatDate";

export function SpeechList({ speeches }: { speeches: SpeechSummary[] }) {
  // The current filters and page, e.g. "?q=inflation&page=2", to come back to.
  const linkState: SpeechLinkState = {
    backTo: `/speeches${useLocation().search}`,
    backLabel: "Back to list",
  };

  return (
    <ul>
      {speeches.map((speech) => (
        // `key` lets React match rows between renders.
        <li key={speech.id} className="border-b border-border py-4">
          <h2 className="text-lg">
            <Link to={`/speeches/${speech.id}`} state={linkState}>
              {speech.title}
            </Link>
          </h2>
          <p className="my-1 text-sm text-muted-foreground">
            {formatDate(speech.date)} · {speech.speakers.join(", ") || "Unknown speaker"}
          </p>
          <p className="m-0 wrap-anywhere">{speech.snippet ?? "No text available."}</p>
        </li>
      ))}
    </ul>
  );
}
