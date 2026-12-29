/** Helpers for dates written as "YYYY-MM-DD" strings, the format the API and the URL use. */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date in YYYY-MM-DD form ("2023-02-30" is false). */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && toIsoDate(date) === value;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Move a date by whole years; 29 February becomes 1 March in a non-leap year. */
export function addYears(isoDate: string, years: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return toIsoDate(date);
}

/**
 * The chart and the calendar work with Date objects at local midnight. Reading such a date in
 * UTC (as toIsoDate does) could give the day before, so these two helpers use local time.
 */
export function localIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The reverse of localIsoDate: "2022-01-31" -> 31 January 2022, local midnight. */
export function parseLocalDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}
