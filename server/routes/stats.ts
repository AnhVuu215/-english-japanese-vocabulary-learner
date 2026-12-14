import { Router } from "express";
import Deck from "../../database/models/Deck";
import Word from "../../database/models/Word";
import StudyLog from "../../database/models/StudyLog";
import Settings from "../../database/models/Settings";
import ReviewHistory from "../../database/models/ReviewHistory";
import { toDateKey, dayRange, addDaysToKey, fromDateKey, startOfDay } from "../../shared/date";
import { reviewsOnDay } from "../lib/reviews";

const router = Router();

// Get Dashboard Data
router.get("/api/dashboard", async (req, res) => {
  try {
    const now = new Date();
    const todayStr = toDateKey(now);

    // 1. Due words, and how many new words the next session will introduce
    const dueWordsCount = await Word.countDocuments({
      status: { $ne: "new" },
      nextReviewDate: { $lte: now }
    });
    const settings = await Settings.findOne().lean();
    const introducedToday = await Word.countDocuments({ firstReviewedAt: { $gte: startOfDay(now) } });
    const newQuota = Math.max(0, (settings?.newWordsPerDay ?? 10) - introducedToday);
    const newWordsAvailable = await Word.countDocuments({ status: "new" });
    const newWordsCount = Math.min(newQuota, newWordsAvailable);

    // 2. Weak Words
    const weakWords = await Word.find({
      $or: [
        { easeFactor: { $lt: 2.0 } },
        { status: "learning", repetitions: { $gt: 2 } }
      ]
    }).sort({ easeFactor: 1 }).limit(5);

    // 3. Streak & Today Reviews
    const logs = await StudyLog.find({ totalReviews: { $gt: 0 } }, { date: 1 }).lean();
    const logDates = new Set(logs.map((l: any) => l.date));
    // A streak is still alive if today hasn't been studied yet but yesterday was.
    let checkKey = logDates.has(todayStr) ? todayStr : addDaysToKey(todayStr, -1);
    let streak = 0;
    while (logDates.has(checkKey)) {
      streak++;
      checkKey = addDaysToKey(checkKey, -1);
    }

    const todayLog = await StudyLog.findOne({ date: todayStr }).lean();
    const todayReviews = todayLog ? todayLog.totalReviews : 0;

    // 4. Deck Stats (Optimized using Aggregation)
    const decks = await Deck.find().lean();
    const statusRows = await Word.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]);
    const statusCounts = { new: 0, learning: 0, familiar: 0, mastered: 0 } as Record<string, number>;
    for (const row of statusRows) if (row._id in statusCounts) statusCounts[row._id] = row.n;

    const aggregatedStats = await Word.aggregate([
      {
        $group: {
          _id: "$deckId",
          total: { $sum: 1 },
          studied: {
            $sum: { $cond: [{ $ne: ["$status", "new"] }, 1, 0] }
          },
          mastered: {
            $sum: { $cond: [{ $eq: ["$status", "mastered"] }, 1, 0] }
          }
        }
      }
    ]);

    const deckStats = decks.map((deck: any) => {
      const stat = aggregatedStats.find(s => s._id?.toString() === deck._id?.toString());
      return {
        deckId: deck._id,
        total: stat ? stat.total : 0,
        studied: stat ? stat.studied : 0,
        mastered: stat ? stat.mastered : 0
      };
    });

    // 5. Retention & time spent for the last 7 local days (2 queries instead of 14)
    const last7Days = Array.from({ length: 7 }, (_, i) => addDaysToKey(todayStr, i - 6));
    const weekLogs = await StudyLog.find({ date: { $in: last7Days } }).lean();
    const logByDate = new Map(weekLogs.map((l: any) => [l.date, l]));
    const weekStart = dayRange(last7Days[0]).start.toISOString();
    const weekReviews = await ReviewHistory.find({ timestamp: { $gte: weekStart } }, { timestamp: 1, timeTakenMs: 1 }).lean();
    const timeByDate = new Map<string, number>();
    for (const r of weekReviews) {
      const key = toDateKey(new Date(r.timestamp));
      timeByDate.set(key, (timeByDate.get(key) || 0) + (r.timeTakenMs || 0));
    }

    const retentionData = last7Days.map((date) => {
      const log: any = logByDate.get(date);
      const total = log?.totalReviews || 0;
      const rate = total > 0 ? (log.correctReviews / total) * 100 : 0;
      return { date, day: fromDateKey(date).toLocaleDateString("en-US", { weekday: "short" }), rate, total };
    });
    const timeSpentData = last7Days.map((date) => ({
      date,
      day: fromDateKey(date).toLocaleDateString("en-US", { weekday: "short" }),
      timeMs: timeByDate.get(date) || 0,
    }));

    res.json({
      streak,
      todayReviews,
      dueWordsCount,
      newWordsCount,
      deckStats,
      statusCounts,
      weakWords,
      retentionData,
      timeSpentData
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get Heatmap Data for a specific Year (Continuous Grid)
router.get("/api/stats/heatmap", async (req, res) => {
  try {
    const yearParam = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();
    
    const startDate = new Date(yearParam, 0, 1);
    const endDate = new Date(yearParam, 11, 31);
    
    // We want the grid to start on the Sunday before or on Jan 1st
    const startDayOfWeek = startDate.getDay();
    const gridStartDate = new Date(yearParam, 0, 1 - startDayOfWeek);
    
    // We want the grid to end on the Saturday after or on Dec 31st
    const endDayOfWeek = endDate.getDay();
    const gridEndDate = new Date(yearParam, 11, 31 + (6 - endDayOfWeek));
    
    const heatmapLogs = await StudyLog.find({ 
      date: { 
        $gte: toDateKey(gridStartDate),
        $lte: toDateKey(gridEndDate)
      } 
    }).lean();
    
    const heatmapLogMap = new Map<string, number>(heatmapLogs.map((l: any) => [l.date, l.totalReviews]));
    const today = new Date();
    today.setHours(0,0,0,0);

    const weeksData = [];
    const totalDays = Math.round((gridEndDate.getTime() - gridStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const weeksCount = totalDays / 7;

    for (let w = 0; w < weeksCount; w++) {
      const currentWeek = [];
      for (let d = 0; d < 7; d++) {
        const currentDate = new Date(gridStartDate);
        currentDate.setDate(gridStartDate.getDate() + w * 7 + d);
        
        // If the day does not belong to the requested year, pad it with null
        if (currentDate.getFullYear() !== yearParam) {
          currentWeek.push(null);
          continue;
        }
        
        const y = currentDate.getFullYear();
        const mo = String(currentDate.getMonth() + 1).padStart(2, '0');
        const da = String(currentDate.getDate()).padStart(2, '0');
        const dateStr = `${y}-${mo}-${da}`;
        
        const isFuture = currentDate.getTime() > today.getTime();
        
        let reviewsCount = 0;
        let level = 0;
        
        if (!isFuture) {
          reviewsCount = heatmapLogMap.get(dateStr) || 0;
          if (reviewsCount > 0) {
            if (reviewsCount < 10) level = 1;
            else if (reviewsCount < 30) level = 2;
            else if (reviewsCount < 60) level = 3;
            else level = 4;
          }
        }
        
        currentWeek.push({ date: dateStr, level, reviews: reviewsCount, isFuture });
      }
      weeksData.push(currentWeek);
    }

    res.json(weeksData);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get Weak Words (Legacy, keeping for compatibility if needed)
router.get("/api/stats/weak-words", async (req, res) => {
  try {
    const weakWords = await Word.find({ 
      $or: [
        { easeFactor: { $lt: 2.0 } },
        { status: "learning", repetitions: { $gt: 2 } }
      ]
    }).sort({ easeFactor: 1 }).limit(5);
    res.json(weakWords);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get Daily Review Details
router.get("/api/stats/daily-details", async (req, res) => {
  try {
    const { date } = req.query;
    if (!date || typeof date !== "string") {
      res.status(400).json({ error: "Date is required (YYYY-MM-DD)" });
      return;
    }
    
    // Find all review histories starting with this date string
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: "Date must be YYYY-MM-DD" });
      return;
    }
    const reviews = await ReviewHistory.find(reviewsOnDay(date)).sort({ timestamp: 1 });
    
    // Aggregate by wordId to count unique words studied, and get their ratings
    const wordIds = [...new Set(reviews.map(r => r.wordId.toString()))];
    const words = await Word.find({ _id: { $in: wordIds } });
    
    const details = words.map(w => {
      const wordReviews = reviews.filter(r => r.wordId.toString() === w._id.toString());
      const ratings = wordReviews.map(r => r.rating);
      return {
        word: w.word,
        translation: w.definition,
        reviewCount: wordReviews.length,
        lastRating: ratings[ratings.length - 1]
      };
    });
    
    res.json(details);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
