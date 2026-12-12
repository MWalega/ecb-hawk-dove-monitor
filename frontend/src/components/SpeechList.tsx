import type { SpeechSummary } from "../api/types";
import { formatDate } from "../utils/formatDate";
import styles from "./SpeechList.module.css";

export function SpeechList({ speeches }: { speeches: SpeechSummary[] }) {
  return (
    <ul className={styles.list}>
      {speeches.map((speech) => (
        // `key` lets React match rows between renders.
        <li key={speech.id} className={styles.item}>
          <h2 className={styles.title}>{speech.title}</h2>
          <p className={styles.meta}>
            {formatDate(speech.date)} · {speech.speakers.join(", ") || "Unknown speaker"}
          </p>
          <p className={styles.snippet}>{speech.snippet ?? "No text available."}</p>
        </li>
      ))}
    </ul>
  );
}
