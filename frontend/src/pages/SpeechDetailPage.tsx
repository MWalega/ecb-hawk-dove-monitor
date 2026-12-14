import { Link, useLocation, useParams } from "react-router";
import { speechPath } from "../api/client";
import type { SpeechRead } from "../api/types";
import { StatusMessage } from "../components/StatusMessage";
import { useApi } from "../hooks/useApi";
import { formatDate } from "../utils/formatDate";
import { splitParagraphs } from "../utils/paragraphs";
import styles from "./SpeechDetailPage.module.css";

/** Passed along by the links in SpeechList, so that "Back to list" can restore the filters. */
export interface SpeechLinkState {
  listSearch: string;
}

export function SpeechDetailPage() {
  // The route is "/speeches/:id", so for /speeches/42 the id is "42".
  const { id = "" } = useParams();
  const speech = useApi<SpeechRead>(speechPath(id));

  // There is no state when the page was opened directly, e.g. from a shared link.
  const linkState = useLocation().state as SpeechLinkState | null;

  return (
    <>
      <Link to={`/${linkState?.listSearch ?? ""}`}>← Back to list</Link>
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
    <article className={styles.article}>
      <h1 className={styles.title}>{speech.title}</h1>
      {speech.subtitle && <p className={styles.subtitle}>{speech.subtitle}</p>}
      <p className={styles.meta}>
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
