// Spaced-repetition scheduling (SM-2 variant with Anki-style 4 buttons).
// Pure function: pass `now` explicitly in tests.

import { startOfDay } from "../shared/date";

export type Rating = "again" | "hard" | "good" | "easy";
export type WordStatus = "new" | "learning" | "familiar" | "mastered";

export interface SrsState {
  repetitions: number; // consecutive successful reviews
  easeFactor: number;
  interval: number; // days
}

export interface SrsResult extends SrsState {
  nextReviewDate: Date;
  status: WordStatus;
}

export const MIN_EASE = 1.3;
export const DEFAULT_EASE = 2.5;
/** Interval (days) at which a word counts as familiar / mastered. */
export const FAMILIAR_INTERVAL = 7;
export const MASTERED_INTERVAL = 21;

export function statusForInterval(interval: number): WordStatus {
  if (interval >= MASTERED_INTERVAL) return "mastered";
  if (interval >= FAMILIAR_INTERVAL) return "familiar";
  return "learning";
}

export function calculateSrs(rating: Rating, state: Partial<SrsState>, now: Date = new Date()): SrsResult {
  const reps = state.repetitions ?? 0;
  const ease = state.easeFactor ?? DEFAULT_EASE;
  const prevInterval = Math.max(0, state.interval ?? 0);

  let nextReps: number;
  let nextEase = ease;
  let nextInterval: number;

  if (rating === "again") {
    nextReps = 0;
    nextEase = Math.max(MIN_EASE, ease - 0.2);
    nextInterval = 1;
  } else {
    nextReps = reps + 1;
    if (rating === "hard") nextEase = Math.max(MIN_EASE, ease - 0.15);
    if (rating === "easy") nextEase = ease + 0.15;

    if (reps === 0) {
      nextInterval = rating === "easy" ? 4 : 1;
    } else if (reps === 1) {
      nextInterval = rating === "hard" ? 3 : rating === "good" ? 6 : 8;
    } else if (rating === "hard") {
      nextInterval = Math.round(prevInterval * 1.2);
    } else if (rating === "good") {
      nextInterval = Math.round(prevInterval * nextEase);
    } else {
      nextInterval = Math.round(prevInterval * nextEase * 1.3);
    }

    // A successful review must never shorten or stall the interval.
    if (reps >= 2) nextInterval = Math.max(nextInterval, prevInterval + 1);
  }

  // Due from the start of the target local day, so it shows up in that morning's session.
  const nextReviewDate = startOfDay(now);
  nextReviewDate.setDate(nextReviewDate.getDate() + nextInterval);

  return {
    repetitions: nextReps,
    easeFactor: Math.round(nextEase * 100) / 100,
    interval: nextInterval,
    nextReviewDate,
    status: statusForInterval(nextInterval),
  };
}
