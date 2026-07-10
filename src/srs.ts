import { Word } from "./types";

export function calculateSrs(
  rating: "again" | "hard" | "good" | "easy",
  currentReps: number,
  currentEf: number,
  currentInterval: number
) {
  let nextReps = currentReps;
  let nextEf = currentEf;
  let nextInterval = currentInterval;

  // Rating mapping based on SM-2:
  // 0: "again" (complete blackout) -> reset
  // 1: "hard" (incorrect but remembered upon seeing answer) -> not exactly SM2, but we treat it as hard/fail
  // Actually, standard 4 buttons: Again (fail), Hard, Good, Easy
  
  if (rating === "again") {
    nextReps = 0;
    nextInterval = 1;
    nextEf = Math.max(1.3, currentEf - 0.2);
  } else {
    nextReps = currentReps + 1;
    
    // Calculate EF
    if (rating === "hard") {
      nextEf = Math.max(1.3, currentEf - 0.15);
    } else if (rating === "easy") {
      nextEf = currentEf + 0.15;
    }
    
    // Calculate Interval
    if (currentReps === 0) {
      nextInterval = 1;
    } else if (currentReps === 1) {
      nextInterval = 6;
    } else {
      nextInterval = Math.round(currentInterval * currentEf);
    }

    // Apply modifiers based on rating
    if (rating === "hard") {
      nextInterval = Math.max(1, Math.round(currentInterval * 1.2)); // Small bump
    } else if (rating === "easy") {
      nextInterval = Math.round(nextInterval * 1.3); // Easy bonus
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
