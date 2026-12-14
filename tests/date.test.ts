import { test } from "node:test";
import assert from "node:assert/strict";
import { toDateKey, fromDateKey, addDaysToKey, dayRange } from "../shared/date";

test("toDateKey uses the local calendar day, not UTC", () => {
  // 00:30 local on Dec 14 is still Dec 13 in UTC for any positive offset.
  assert.equal(toDateKey(new Date(2026, 11, 14, 0, 30)), "2026-12-14");
});

test("fromDateKey round-trips and is local midnight", () => {
  const d = fromDateKey("2026-03-09");
  assert.equal(toDateKey(d), "2026-03-09");
  assert.equal(d.getHours(), 0);
});

test("addDaysToKey crosses month and year boundaries", () => {
  assert.equal(addDaysToKey("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysToKey("2026-03-01", -1), "2026-02-28");
});

test("dayRange spans exactly one local day", () => {
  const { start, end } = dayRange("2026-12-14");
  assert.equal(toDateKey(start), "2026-12-14");
  assert.equal(toDateKey(end), "2026-12-15");
});
