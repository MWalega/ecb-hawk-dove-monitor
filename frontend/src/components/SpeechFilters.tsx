import { useState, type FormEvent } from "react";
import type { SpeakerSummary } from "../api/types";
import styles from "./SpeechFilters.module.css";

/** Filter values as form text; an empty string means "no filter". */
export interface Filters {
  speaker: string;
  date_from: string;
  date_to: string;
  q: string;
}

const NO_FILTERS: Filters = { speaker: "", date_from: "", date_to: "", q: "" };

interface SpeechFiltersProps {
  applied: Filters;
  speakers: SpeakerSummary[];
  onApply: (filters: Filters) => void;
}

export function SpeechFilters({ applied, speakers, onApply }: SpeechFiltersProps) {
  // What the user is editing now; it reaches the page only after "Apply".
  const [draft, setDraft] = useState(applied);

  function update(name: keyof Filters, value: string) {
    setDraft({ ...draft, [name]: value });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault(); // Without this the browser would reload the whole page.
    onApply(draft);
  }

  function handleReset() {
    setDraft(NO_FILTERS); // Also clears edits that were never applied.
    onApply(NO_FILTERS);
  }

  // Keep the current choice selectable while speakers load, or if it came from the URL.
  const isListed = speakers.some((speaker) => speaker.name === draft.speaker);

  return (
    <form className={styles.filters} onSubmit={handleSubmit}>
      <label>
        Speaker
        <select value={draft.speaker} onChange={(event) => update("speaker", event.target.value)}>
          <option value="">All speakers</option>
          {draft.speaker && !isListed && <option value={draft.speaker}>{draft.speaker}</option>}
          {speakers.map((speaker) => (
            <option key={speaker.id} value={speaker.name}>
              {speaker.name} ({speaker.speech_count})
            </option>
          ))}
        </select>
      </label>
      <label>
        From
        <input
          type="date"
          value={draft.date_from}
          onChange={(event) => update("date_from", event.target.value)}
        />
      </label>
      <label>
        To
        <input
          type="date"
          value={draft.date_to}
          onChange={(event) => update("date_to", event.target.value)}
        />
      </label>
      <label>
        Search
        <input
          type="search"
          placeholder="e.g. inflation"
          value={draft.q}
          onChange={(event) => update("q", event.target.value)}
        />
      </label>
      <div className={styles.buttons}>
        <button type="submit">Apply</button>
        <button type="button" onClick={handleReset}>
          Reset
        </button>
      </div>
    </form>
  );
}
