import { Link, useLocation } from "react-router";
import type { SpeechSummary } from "../api/types";
import type { SpeechLinkState } from "../pages/SpeechDetailPage";
import { formatDate } from "../utils/formatDate";
import styles from "./SpeechList.module.css";

export function SpeechList({ speeches }: { speeches: SpeechSummary[] }) {
  // The current filters and page, e.g. "?q=inflation&page=2", to come back to.
  const linkState: SpeechLinkState = {
    backTo: `/speeches${useLocation().search}`,
    backLabel: "Back to list",
  };

  return (
    <ul className={styles.list}>
      {speeches.map((speech) => (
        // `key` lets React match rows between renders.
        <li key={speech.id} className={styles.item}>
          <h2 className={styles.title}>
            <Link to={`/speeches/${speech.id}`} state={linkState}>
              {speech.title}
            </Link>
          </h2>
          <p className={styles.meta}>
            {formatDate(speech.date)} · {speech.speakers.join(", ") || "Unknown speaker"}
          </p>
          <p className={styles.snippet}>{speech.snippet ?? "No text available."}</p>
        </li>
      ))}
    </ul>
  );
}
