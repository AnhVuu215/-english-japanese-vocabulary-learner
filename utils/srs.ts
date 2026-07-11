export function calculateSrs(
  rating: "again" | "hard" | "good" | "easy",
  currentReps: number,
  currentEf: number,
  currentInterval: number
) {
  let nextReps = currentReps;
  let nextEf = currentEf;
  let nextInterval = currentInterval;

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
  const nextReviewDate = nextDate;

  let status: "new" | "learning" | "familiar" | "mastered" = "learning";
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
