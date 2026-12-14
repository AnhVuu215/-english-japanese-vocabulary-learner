import { dayRange } from "../../shared/date";

/** Query for ReviewHistory rows of one local day (timestamps are ISO UTC strings). */
export function reviewsOnDay(dateKey: string) {
  const { start, end } = dayRange(dateKey);
  return { timestamp: { $gte: start.toISOString(), $lt: end.toISOString() } };
}
