import { Router } from "express";
import Word from "../../database/models/Word";
import StudyLog from "../../database/models/StudyLog";
import Settings from "../../database/models/Settings";
import ReviewHistory from "../../database/models/ReviewHistory";
import Notification from "../../database/models/Notification";
import { calculateSrs } from "../../utils/srs";
import { toDateKey, startOfDay } from "../../shared/date";
import { SESSION_MAX_REVIEWS, RATINGS } from "../lib/words";

import { validateBody, schemas } from "../lib/validate";

const router = Router();

// Build a study batch: everything due (oldest first, capped) plus new words up to
// the remaining daily new-word quota. Without deckId, draws from all decks.
router.get("/api/study/session", async (req, res) => {
  try {
    const { deckId } = req.query;
    const deckFilter = typeof deckId === "string" && deckId ? { deckId } : {};
    const now = new Date();

    const dueWords = await Word.find({
      ...deckFilter,
      status: { $ne: "new" },
      nextReviewDate: { $lte: now },
    }).sort({ nextReviewDate: 1 }).limit(SESSION_MAX_REVIEWS);

    const settings = await Settings.findOne().lean();
    const newPerDay = settings?.newWordsPerDay ?? 10;
    const introducedToday = await Word.countDocuments({ firstReviewedAt: { $gte: startOfDay(now) } });
    const newQuota = Math.max(0, newPerDay - introducedToday);

    const newWords = newQuota > 0
      ? await Word.find({ ...deckFilter, status: "new" }).sort({ createdAt: 1 }).limit(newQuota)
      : [];

    res.json([...dueWords, ...newWords]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Bulk update SRS stats after a study session
router.post("/api/study-results", validateBody(schemas.studyResults), async (req, res) => {
  try {
    const { results } = req.body;
    if (!Array.isArray(results)) {
      res.status(400).json({ error: "results must be an array" });
      return;
    }
    
    let totalReviews = 0;
    let correctReviews = 0;
    const now = new Date();

    // Sequential on purpose: a word rated "again" and re-asked later in the same
    // session appears twice, and the second rating must build on the first.
    for (const r of results) {
      if (!RATINGS.includes(r.rating)) continue;
      const word = await Word.findById(r.wordId);
      if (!word) continue;

      totalReviews++;
      if (r.rating !== "again") correctReviews++;

      const srs = calculateSrs(r.rating, word, now);
      word.interval = srs.interval;
      word.repetitions = srs.repetitions;
      word.easeFactor = srs.easeFactor;
      word.nextReviewDate = srs.nextReviewDate;
      word.status = srs.status;
      if (!word.firstReviewedAt) word.firstReviewedAt = now;
      await word.save();

      await ReviewHistory.create({
        wordId: word._id,
        deckId: word.deckId,
        rating: r.rating,
        timestamp: new Date().toISOString(),
        timeTakenMs: Number(r.timeTakenMs) || 0,
      });
    }

    await StudyLog.findOneAndUpdate(
      { date: toDateKey(now) },
      { $inc: { totalReviews, correctReviews } },
      { upsert: true, new: true }
    );

    // Create a progress report notification
    if (totalReviews > 0) {
      const accuracy = Math.round((correctReviews / totalReviews) * 100);
      await Notification.create({
        title: "Study Session Completed",
        message: `Great job! You just reviewed ${totalReviews} cards. Accuracy: ${accuracy}%`,
        type: "report",
        // The client renders title/message from these keys in the user's language.
        metadata: {
          progress: accuracy,
          i18n: { title: "notifications.title_sessionDone", message: "notifications.msg_sessionDone", params: { count: totalReviews, accuracy } },
        }
      });
    }

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get all study logs
router.get("/api/study-logs", async (req, res) => {
  try {
    const logs = await StudyLog.find().sort({ date: 1 });
    res.json(logs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get review history
router.get("/api/reviews", async (req, res) => {
  try {
    const history = await ReviewHistory.find().sort({ timestamp: -1 }).limit(100);
    res.json(history);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
