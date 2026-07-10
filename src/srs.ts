import { Word } from "./types";

export function calculateSrs(
  rating: "fail" | "hard" | "easy",
  currentReps: number,
  currentEf: number,
  currentInterval: number
) {
  let nextReps = 0;
  let nextEf = currentEf;
  let nextInterval = 1;

  if (rating === "fail") {
    nextReps = 0;
    nextInterval = 1;
    // Decrease ease factor if forgot
    nextEf = Math.max(1.3, currentEf - 0.2);
  } else {
    nextReps = currentReps + 1;
    if (rating === "hard") {
      // Remembered with effort
      nextInterval = currentReps === 0 ? 1 : currentReps === 1 ? 3 : Math.ceil(currentInterval * currentEf * 0.8);
      nextEf = Math.max(1.3, currentEf - 0.1);
    } else {
      // Easy - remembered instantly
      nextInterval = currentReps === 0 ? 1 : currentReps === 1 ? 5 : Math.ceil(currentInterval * currentEf * 1.3);
      nextEf = Math.min(3.0, currentEf + 0.15);
    }
  }

  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + nextInterval);
  const nextReviewDate = nextDate.toISOString().split("T")[0];

  let status: Word["status"] = "learning";
  if (nextReps === 0) {
    status = "learning";
  } else if (nextReps <= 2) {
    status = "learning";
  } else if (nextReps <= 5) {
    status = "familiar";
  } else {
    status = "mastered";
  }

  return {
    repetitions: nextReps,
    easeFactor: parseFloat(nextEf.toFixed(2)),
    interval: nextInterval,
    nextReviewDate,
    status
  };
}

/**
 * Checks if a word is due for review today or overdue.
 */
export function isWordDue(word: Word, todayString: string): boolean {
  return word.nextReviewDate <= todayString;
}
