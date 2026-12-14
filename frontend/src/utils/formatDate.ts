const formatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

/** "2026-11-30" -> "30 November 2026". UTC, so the day never shifts with the local time zone. */
export function formatDate(isoDate: string): string {
  return formatter.format(new Date(isoDate));
}
