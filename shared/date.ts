// Date helpers shared by server and client.
// A "date key" is a calendar day in the LOCAL timezone, formatted YYYY-MM-DD.
// Never derive date keys with toISOString(): that yields the UTC day, which for
// UTC+7 shifts everything done between 00:00 and 07:00 onto the previous day.

export function toDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Parses a YYYY-MM-DD key as local midnight (new Date("YYYY-MM-DD") would be UTC midnight). */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysToKey(key: string, days: number): string {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Local midnight at the start of the given day. */
export function startOfDay(d: Date = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** [start, end) of a local calendar day. */
export function dayRange(key: string): { start: Date; end: Date } {
  const start = fromDateKey(key);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}
