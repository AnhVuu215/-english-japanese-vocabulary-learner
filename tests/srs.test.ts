import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateSrs, statusForInterval, MIN_EASE, type Rating, type SrsState } from "../utils/srs";
import { toDateKey } from "../shared/date";

const NOW = new Date(2026, 11, 14, 6, 30); // 06:30 local: the hour that used to break with UTC keys
const fresh: SrsState = { repetitions: 0, easeFactor: 2.5, interval: 0 };

function run(ratings: Rating[], start: SrsState = fresh) {
  let s: SrsState = start;
  let last;
  for (const r of ratings) {
    last = calculateSrs(r, s, NOW);
    s = last;
  }
  return last!;
}

test("new word: good → 1 day, then 6 days, then interval × ease", () => {
  assert.equal(run(["good"]).interval, 1);
  assert.equal(run(["good", "good"]).interval, 6);
  assert.equal(run(["good", "good", "good"]).interval, 15); // 6 × 2.5
});

test("again resets repetitions and lowers ease, but never below the minimum", () => {
  const r = calculateSrs("again", { repetitions: 5, easeFactor: 1.35, interval: 40 }, NOW);
  assert.equal(r.repetitions, 0);
  assert.equal(r.interval, 1);
  assert.equal(r.easeFactor, MIN_EASE);
  assert.equal(r.status, "learning");
});

test("hard on the second review still grows the interval (old bug: stayed at ~1 day)", () => {
  assert.equal(run(["good", "hard"]).interval, 3);
});

test("easy is always at least as long as good", () => {
  const states: SrsState[] = [fresh, { repetitions: 1, easeFactor: 2.5, interval: 1 }, { repetitions: 4, easeFactor: 2.2, interval: 20 }];
  for (const s of states) {
    assert.ok(calculateSrs("easy", s, NOW).interval >= calculateSrs("good", s, NOW).interval);
  }
});

test("a successful mature review never shortens the interval", () => {
  for (const r of ["hard", "good", "easy"] as Rating[]) {
    const res = calculateSrs(r, { repetitions: 3, easeFactor: MIN_EASE, interval: 2 }, NOW);
    assert.ok(res.interval > 2, `${r} gave ${res.interval}`);
  }
});

test("next review date is local midnight of today + interval", () => {
  const r = run(["good", "good"]);
  assert.equal(toDateKey(r.nextReviewDate), "2026-12-20");
  assert.equal(r.nextReviewDate.getHours(), 0);
});

test("status follows the interval, not just the review count", () => {
  assert.equal(statusForInterval(1), "learning");
  assert.equal(statusForInterval(7), "familiar");
  assert.equal(statusForInterval(21), "mastered");
  // six quick "hard" answers should not make a word "mastered"
  assert.notEqual(run(["hard", "hard", "hard", "hard", "hard", "hard"]).status, "mastered");
});

test("missing fields fall back to defaults", () => {
  const r = calculateSrs("good", {}, NOW);
  assert.equal(r.interval, 1);
  assert.equal(r.easeFactor, 2.5);
});
