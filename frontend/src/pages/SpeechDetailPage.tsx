import { Link, useLocation, useParams } from "react-router";
import { speechPath } from "../api/client";
import type { SpeechRead } from "../api/types";
import { StatusMessage } from "../components/StatusMessage";
import { useApi } from "../hooks/useApi";
import { formatDate } from "../utils/formatDate";
import { splitParagraphs } from "../utils/paragraphs";

/**
 * Passed along by links to a speech (from the list or the chart), so "Back" returns to the
 * same view, filters included.
 */
export interface SpeechLinkState {
  backTo: string;
  backLabel: string;
}

export function SpeechDetailPage() {
  // The route is "/speeches/:id", so for /speeches/42 the id is "42".
  const { id = "" } = useParams();
  const speech = useApi<SpeechRead>(speechPath(id));

  // There is no state when the page was opened directly, e.g. from a shared link.
  const linkState = useLocation().state as SpeechLinkState | null;

  return (
    <>
      <Link to={linkState?.backTo ?? "/speeches"}>← {linkState?.backLabel ?? "All speeches"}</Link>
      {speech.status === "loading" && <StatusMessage message="Loading speech…" />}
      {speech.status === "error" && (
        <StatusMessage
          kind="error"
          message={speech.httpStatus === 404 ? "This speech does not exist." : speech.message}
        />
      )}
      {speech.status === "success" && <SpeechArticle speech={speech.data} />}
    </>
  );
}

function SpeechArticle({ speech }: { speech: SpeechRead }) {
  const paragraphs = splitParagraphs(speech.contents ?? "");

  return (
    // Narrower than the list: long text is easier to read in short lines.
    <article className="mt-6 max-w-2xl wrap-anywhere">
      <h1 className="m-0 leading-tight">{speech.title}</h1>
      {speech.subtitle && <p className="mt-2 mb-0 text-lg">{speech.subtitle}</p>}
      <p className="mt-2 mb-6 text-sm text-muted-foreground">
        {formatDate(speech.date)} · {speech.speakers.join(", ") || "Unknown speaker"}
      </p>
      {paragraphs.length === 0 && (
        <StatusMessage message="The ECB dataset has no text for this speech." />
      )}
      {paragraphs.map((paragraph, index) => (
        // The index is a safe key here: the paragraphs never change order.
        <p key={index}>{paragraph}</p>
      ))}
    </article>
  );
}
