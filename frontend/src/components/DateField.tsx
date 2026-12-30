import { CalendarIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { isIsoDate, localIsoDate, parseLocalDate } from "../utils/isoDate";
import { Button } from "./ui/button";
import { Calendar } from "./ui/calendar";
import { Input } from "./ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

/** The speeches dataset starts in 1997. */
const FIRST_MONTH = new Date(1997, 0);

interface DateFieldProps {
  label: string;
  /** "YYYY-MM-DD", or null when there is no limit. */
  value: string | null;
  /** Called only with a real date, or null when the field is cleared. */
  onChange: (value: string | null) => void;
}

/** A date that can be typed or picked from a calendar. */
export function DateField({ label, value, onChange }: DateFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Text being typed, e.g. "2023-0"; null means "show the value".
  const [draft, setDraft] = useState<string | null>(null);
  const [leftField, setLeftField] = useState(false);

  // When the value changes (typed here, a preset, Back), drop the draft and show the value.
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    setDraft(null);
  }

  const isInvalid = draft !== null && draft !== "" && !isIsoDate(draft);
  const showError = isInvalid && leftField; // Not while the date is still being typed.

  useEffect(() => {
    // Tells the browser too, so a form with an unfinished date is not submitted.
    inputRef.current?.setCustomValidity(isInvalid ? "Enter a real date as YYYY-MM-DD." : "");
  }, [isInvalid]);

  function handleType(text: string) {
    setDraft(text);
    setLeftField(false);
    if (text === "" || isIsoDate(text)) {
      onChange(text || null);
    }
  }

  function handlePick(date: Date) {
    setDraft(null);
    onChange(localIsoDate(date));
    setCalendarOpen(false);
  }

  const selected = value === null ? undefined : parseLocalDate(value);
  return (
    <div className="flex w-full flex-col gap-1 text-sm sm:w-40">
      <div className="flex items-baseline justify-between">
        <label htmlFor={inputId}>{label}</label>
        {showError && (
          <span id={`${inputId}-error`} role="alert" className="text-xs text-destructive">
            Use YYYY-MM-DD
          </span>
        )}
      </div>
      <div className="relative">
        <Input
          id={inputId}
          ref={inputRef}
          className="pr-10"
          placeholder="YYYY-MM-DD"
          autoComplete="off"
          maxLength={10}
          value={draft ?? value ?? ""}
          onChange={(event) => handleType(event.target.value)}
          onBlur={() => setLeftField(true)}
          aria-invalid={showError}
          aria-describedby={showError ? `${inputId}-error` : undefined}
        />
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-0 right-0"
                aria-label={`${label}: open calendar`}
              />
            }
          >
            <CalendarIcon />
          </PopoverTrigger>
          <PopoverContent
            ref={popupRef}
            align="end"
            className="w-auto p-0"
            // Start on a day, not on the "previous month" button, so arrow keys work at once.
            // Only one day has tabindex 0: the selected one, or today.
            initialFocus={() =>
              popupRef.current?.querySelector<HTMLElement>("td button[tabindex='0']") ?? null
            }
          >
            <Calendar
              mode="single"
              required
              captionLayout="dropdown"
              weekStartsOn={1}
              startMonth={FIRST_MONTH}
              endMonth={new Date()}
              defaultMonth={selected}
              selected={selected}
              onSelect={handlePick}
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
