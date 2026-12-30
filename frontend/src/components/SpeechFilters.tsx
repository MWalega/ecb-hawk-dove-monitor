import { useId, useState, type FormEvent } from "react";
import type { SpeakerSummary } from "../api/types";
import { DateField } from "./DateField";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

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
  // Part of the date fields' keys: Reset recreates them, which also clears half-typed dates.
  const [resetCount, setResetCount] = useState(0);
  const speakerId = useId();

  function update(name: keyof Filters, value: string) {
    setDraft({ ...draft, [name]: value });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault(); // Without this the browser would reload the whole page.
    onApply(draft);
  }

  function handleReset() {
    setDraft(NO_FILTERS); // Also clears edits that were never applied.
    setResetCount(resetCount + 1);
    onApply(NO_FILTERS);
  }

  // Keep the current choice selectable while speakers load, or if it came from the URL.
  const isListed = speakers.some((speaker) => speaker.name === draft.speaker);
  const speakerOptions = [
    { value: null, label: "All speakers" },
    ...(draft.speaker && !isListed ? [{ value: draft.speaker, label: draft.speaker }] : []),
    ...speakers.map((s) => ({ value: s.name, label: `${s.name} (${s.speech_count})` })),
  ];

  return (
    <form
      className="flex flex-wrap items-end gap-4 rounded-lg border border-border p-4"
      onSubmit={handleSubmit}
    >
      <div className="flex w-full flex-col gap-1 text-sm sm:w-74">
        <label htmlFor={speakerId}>Speaker</label>
        <Select
          items={speakerOptions}
          value={draft.speaker || null}
          onValueChange={(speaker) => update("speaker", speaker ?? "")}
        >
          {/* "All speakers" is a real choice, so no grey placeholder colour. */}
          <SelectTrigger id={speakerId} className="w-full data-placeholder:text-foreground">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} className="max-h-80">
            {speakerOptions.map((option) => (
              <SelectItem key={option.value ?? ""} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DateField
        key={`from-${resetCount}`}
        label="From"
        value={draft.date_from || null}
        onChange={(date) => update("date_from", date ?? "")}
      />
      <DateField
        key={`to-${resetCount}`}
        label="To"
        value={draft.date_to || null}
        onChange={(date) => update("date_to", date ?? "")}
      />
      <label className="flex w-full flex-col gap-1 text-sm sm:w-49">
        Search
        <Input
          type="search"
          placeholder="e.g. inflation"
          value={draft.q}
          onChange={(event) => update("q", event.target.value)}
        />
      </label>
      <div className="flex w-full gap-2 sm:w-auto">
        <Button type="submit" variant="outline" className="flex-1 sm:flex-none">
          Apply
        </Button>
        <Button variant="outline" className="flex-1 sm:flex-none" onClick={handleReset}>
          Reset
        </Button>
      </div>
    </form>
  );
}
