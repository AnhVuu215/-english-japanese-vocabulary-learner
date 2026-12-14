import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import connectDB from "./database/db";

// Load environment variables from .env
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const PORT = 3000;

// Initialize Gemini SDK with named parameters and aistudio-build user-agent telemetry
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

import Deck from "./database/models/Deck";
import Word from "./database/models/Word";
import StudyLog from "./database/models/StudyLog";
import Settings from "./database/models/Settings";
import ReviewHistory from "./database/models/ReviewHistory";
import Resource from "./database/models/Resource";
import Notification from "./database/models/Notification";
import StudyPlan from "./database/models/StudyPlan";
import { calculateSrs, type Rating } from "./utils/srs";
import { toDateKey, dayRange, addDaysToKey, fromDateKey, startOfDay } from "./shared/date";

// Fields a client may set on a word. SRS state is only changed by /api/study-results.
const EDITABLE_WORD_FIELDS = [
  "word", "pronunciation", "definition", "partOfSpeech", "sampleSentence",
  "sampleSentenceTranslation", "isFavorite", "imageUrl", "synonyms", "antonyms",
] as const;

function pickWordFields(body: any): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of EDITABLE_WORD_FIELDS) {
    if (body?.[key] !== undefined) out[key] = body[key];
  }
  return out;
}

/** Query for ReviewHistory rows of one local day (timestamps are ISO UTC strings). */
function reviewsOnDay(dateKey: string) {
  const { start, end } = dayRange(dateKey);
  return { timestamp: { $gte: start.toISOString(), $lt: end.toISOString() } };
}

const SESSION_MAX_REVIEWS = 50;
const RATINGS: Rating[] = ["again", "hard", "good", "easy"];

// --- Dictionary API ---
app.get("/api/dictionary/lookup", async (req, res) => {
  const { word, language } = req.query;
  if (!word || typeof word !== "string") {
    return res.status(400).json({ error: "Missing word parameter" });
  }

  try {
    const prompt = `Define the ${language === "japanese" ? "Japanese" : "English"} word: "${word}".
Provide a Cambridge/Oxford-level definition, but translated naturally and elegantly into Vietnamese. Avoid robotic translations. Include a highly practical example sentence in ${language} and its natural Vietnamese translation.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            pronunciation: { type: Type.STRING },
            definition: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            example: { type: Type.STRING },
            exampleTranslation: { type: Type.STRING }
          },
          required: ["word", "pronunciation", "definition", "partOfSpeech", "example", "exampleTranslation"]
        }
      }
    });

    let text = response.text || "{}";
    const parsedData = JSON.parse(text);
    return res.json(parsedData);
    
  } catch (error: any) {
    console.error("Dictionary lookup error:", error);
    res.status(500).json({ error: "Failed to look up word via Advanced Dictionary" });
  }
});

// --- CRUD API for Decks ---

// Get all decks
app.get("/api/decks", async (req, res) => {
  try {
    const decks = await Deck.find().sort({ createdAt: -1 });
    res.json(decks);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new deck
app.post("/api/decks", async (req, res) => {
  try {
    const { name, description, language, isCustom, cards } = req.body;
    const newDeck = new Deck({ name, description, language, isCustom });
    const savedDeck = await newDeck.save();
    
    if (cards && Array.isArray(cards) && cards.length > 0) {
      const wordsToInsert = cards
        .filter((c: any) => (c.term || c.word) && c.definition)
        .map((c: any) => ({
          deckId: savedDeck._id,
          language: c.language || language || "english",
          word: c.term || c.word,
          definition: c.definition,
          pronunciation: c.pronunciation || "",
          partOfSpeech: c.partOfSpeech || "Từ vựng",
          sampleSentence: c.sampleSentence || "",
          sampleSentenceTranslation: c.sampleSentenceTranslation || "",
          interval: 1,
          repetitions: 0,
          easeFactor: 2.5,
          nextReviewDate: new Date(),
          status: "new"
        }));
      if (wordsToInsert.length > 0) {
        await Word.insertMany(wordsToInsert);
      }
    }
    
    await Notification.create({
      title: "New Vocabulary Pack Available",
      message: `Your new deck '${name}' has been created and is ready for study.`,
      type: "vocab",
      metadata: { tags: [language || "english", isCustom ? "Custom" : "System"] }
    });

    res.status(201).json(savedDeck);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a deck and all its words
app.delete("/api/decks/:id", async (req, res) => {
  try {
    await Deck.findByIdAndDelete(req.params.id);
    await Word.deleteMany({ deckId: req.params.id });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});



// Add several words to an existing deck (AI "generate more", bulk add)
app.post("/api/decks/:id/words", async (req, res) => {
  try {
    const deck = await Deck.findById(req.params.id);
    if (!deck) {
      res.status(404).json({ error: "Deck not found" });
      return;
    }
    const words = Array.isArray(req.body.words) ? req.body.words : [];
    const docs = words
      .map(pickWordFields)
      .filter((w: any) => typeof w.word === "string" && w.word.trim() && typeof w.definition === "string" && w.definition.trim())
      .map((w: any) => ({ ...w, deckId: deck._id, language: deck.language, status: "new" }));
    const inserted = docs.length ? await Word.insertMany(docs) : [];
    res.status(201).json(inserted);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- CRUD API for Words ---



// Get words (optionally filtered by deckId)
app.get("/api/words", async (req, res) => {
  try {
    const filter = req.query.deckId ? { deckId: req.query.deckId } : {};
    const words = await Word.find(filter).sort({ createdAt: -1 });
    res.json(words);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new word
app.post("/api/words", async (req, res) => {
  try {
    const { deckId } = req.body;
    const deck = deckId ? await Deck.findById(deckId) : null;
    if (!deck) {
      res.status(400).json({ error: "Invalid deckId" });
      return;
    }
    const newWord = new Word({ ...pickWordFields(req.body), deckId: deck._id, language: deck.language, status: "new" });
    const savedWord = await newWord.save();
    res.status(201).json(savedWord);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update a word (e.g., SRS stats after review)
app.put("/api/words/:id", async (req, res) => {
  try {
    const updatedWord = await Word.findByIdAndUpdate(req.params.id, { $set: pickWordFields(req.body) }, { new: true, runValidators: true });
    if (!updatedWord) {
      res.status(404).json({ error: "Word not found" });
      return;
    }
    res.json(updatedWord);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a word
app.delete("/api/words/:id", async (req, res) => {
  try {
    await Word.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Study Session APIs ---

// Build a study batch: everything due (oldest first, capped) plus new words up to
// the remaining daily new-word quota. Without deckId, draws from all decks.
app.get("/api/study/session", async (req, res) => {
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
app.post("/api/study-results", async (req, res) => {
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
        metadata: { progress: accuracy }
      });
    }

    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get all study logs
app.get("/api/study-logs", async (req, res) => {
  try {
    const logs = await StudyLog.find().sort({ date: 1 });
    res.json(logs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get review history
app.get("/api/reviews", async (req, res) => {
  try {
    const history = await ReviewHistory.find().sort({ timestamp: -1 }).limit(100);
    res.json(history);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- CRUD API for Study Plans ---

app.get("/api/study-plans", async (req, res) => {
  try {
    const plans = await StudyPlan.find().sort({ date: 1, startTime: 1 });
    res.json(plans);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/study-plans", async (req, res) => {
  try {
    const { recurrence, date, ...rest } = req.body;
    const seriesId = recurrence !== 'none' ? Math.random().toString(36).substring(2, 15) : "";
    
    let plansToInsert = [];
    
    if (recurrence === 'daily') {
      for (let i = 0; i < 30; i++) {
        plansToInsert.push({ ...rest, recurrence, seriesId, date: addDaysToKey(date, i) });
      }
    } else if (recurrence === 'weekly') {
      for (let i = 0; i < 12; i++) {
        plansToInsert.push({ ...rest, recurrence, seriesId, date: addDaysToKey(date, i * 7) });
      }
    } else {
      plansToInsert.push({ ...rest, recurrence, date });
    }

    const savedPlans = await StudyPlan.insertMany(plansToInsert);
    res.status(201).json(savedPlans[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/study-plans/:id", async (req, res) => {
  try {
    if (req.query.updateAll === 'true' && req.body.seriesId) {
      const { date, _id, id, ...fieldsToUpdate } = req.body;
      await StudyPlan.updateMany({ seriesId: req.body.seriesId }, { $set: fieldsToUpdate });
      res.json({ success: true });
    } else {
      const updatedPlan = await StudyPlan.findByIdAndUpdate(req.params.id, req.body, { new: true });
      res.json(updatedPlan);
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/study-plans/:id", async (req, res) => {
  try {
    if (req.query.deleteAll === 'true') {
      const plan = await StudyPlan.findById(req.params.id);
      if (plan && plan.seriesId) {
        await StudyPlan.deleteMany({ seriesId: plan.seriesId });
      } else {
        await StudyPlan.findByIdAndDelete(req.params.id);
      }
    } else {
      await StudyPlan.findByIdAndDelete(req.params.id);
    }
    res.json({ message: "Plan deleted" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- CRUD API for Notifications ---

app.get("/api/notifications", async (req, res) => {
  try {
    const notifications = await Notification.find().sort({ createdAt: -1 });
    res.json(notifications);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/notifications/seed", async (req, res) => {
  try {
    const count = await Notification.countDocuments();
    if (count === 0) {
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const earlier = new Date(now);
      earlier.setDate(earlier.getDate() - 3);

      await Notification.insertMany([
        { title: "Ready for your morning session?", message: "It's time for your daily vocabulary drill. Consistency is key to fluency!", type: "reminder", isRead: false, createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000) },
        { title: "New Achievement: 'Early Bird'", message: "You've completed your lessons before 8 AM for 7 days straight! Keep it up.", type: "achievement", isRead: false, createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000) },
        { title: "New Vocabulary Pack Available", message: "Boost your conversation skills with the new 'Business Essentials' pack now available in your library.", type: "vocab", isRead: false, metadata: { tags: ["Business", "N3 Level"] }, createdAt: yesterday },
        { title: "Weekly Progress Report is Ready", message: "You've mastered 45 new words this week! Tap to see a detailed breakdown of your performance.", type: "report", isRead: true, metadata: { progress: 85 }, createdAt: earlier },
        { title: "Maintenance Update Scheduled", message: "We'll be performing scheduled maintenance on Sunday at 2 AM EST. The app may be unavailable for 30 minutes.", type: "info", isRead: true, createdAt: earlier }
      ]);
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/notifications/mark-read", async (req, res) => {
  try {
    await Notification.updateMany({ isRead: false }, { $set: { isRead: true } });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/notifications", async (req, res) => {
  try {
    await Notification.deleteMany({});
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/notifications/:id", async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Stats & Dashboard APIs ---

// Get Dashboard Data
app.get("/api/dashboard", async (req, res) => {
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
      return { day: fromDateKey(date).toLocaleDateString("en-US", { weekday: "short" }), rate, total };
    });
    const timeSpentData = last7Days.map((date) => ({
      day: fromDateKey(date).toLocaleDateString("en-US", { weekday: "short" }),
      timeMs: timeByDate.get(date) || 0,
    }));

    res.json({
      streak,
      todayReviews,
      dueWordsCount,
      newWordsCount,
      deckStats,
      weakWords,
      retentionData,
      timeSpentData
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get Heatmap Data for a specific Year (Continuous Grid)
app.get("/api/stats/heatmap", async (req, res) => {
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
app.get("/api/stats/weak-words", async (req, res) => {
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
app.get("/api/stats/daily-details", async (req, res) => {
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

// --- Resources API ---
app.get("/api/resources", async (req, res) => {
  try {
    const resources = await Resource.find().sort({ createdAt: -1 });
    res.json(resources);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/resources", async (req, res) => {
  try {
    const newResource = new Resource(req.body);
    await newResource.save();
    res.status(201).json(newResource);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// --- Settings API ---
app.get("/api/settings", async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await new Settings().save();
    }
    res.json(settings);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/settings", async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings(req.body);
      await settings.save();
    } else {
      settings = await Settings.findOneAndUpdate({}, req.body, { new: true });
    }
    res.json(settings);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Settings: Reset Progress
app.post("/api/settings/reset-progress", async (req, res) => {
  try {
    await StudyLog.deleteMany({});
    await ReviewHistory.deleteMany({});
    
    await Word.updateMany({}, {
      $set: {
        status: "new",
        interval: 1,
        repetitions: 0,
        easeFactor: 2.5,
        nextReviewDate: new Date()
      }
    });
    res.json({ success: true, message: "Progress reset successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Settings: Delete All Data
app.delete("/api/settings/delete-all-data", async (req, res) => {
  try {
    await Deck.deleteMany({});
    await Word.deleteMany({});
    await StudyLog.deleteMany({});
    await ReviewHistory.deleteMany({});
    await StudyPlan.deleteMany({});
    await Notification.deleteMany({});
    await Resource.deleteMany({});
    
    res.json({ success: true, message: "All data deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Settings: Import CSV
app.post("/api/settings/import-csv", async (req, res) => {
  try {
    const { csvText, deckId, language } = req.body;
    if (!csvText) {
      return res.status(400).json({ error: "No CSV data provided" });
    }

    let targetDeckId = deckId;
    if (!targetDeckId) {
      const newDeck = new Deck({
        name: "Imported Deck " + new Date().toLocaleDateString(),
        description: "Imported from CSV",
        language: language || "english",
        isCustom: true
      });
      const savedDeck = await newDeck.save();
      targetDeckId = savedDeck._id;
    }

    const lines = csvText.split('\n');
    const wordsToInsert = [];
    
    let startIndex = 0;
    if (lines.length > 0 && lines[0].toLowerCase().includes('word')) {
      startIndex = 1;
    }

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      // Handle simple CSV splitting (does not handle commas inside quotes perfectly, but sufficient for basic usage)
      const parts = line.split(',');
      if (parts.length >= 2) {
        wordsToInsert.push({
          deckId: targetDeckId,
          language: language || "english",
          word: parts[0]?.trim() || "",
          pronunciation: parts[1]?.trim() || "",
          definition: parts[2]?.trim() || "",
          partOfSpeech: parts[3]?.trim() || "Từ vựng",
          sampleSentence: parts[4]?.trim() || "",
          sampleSentenceTranslation: parts[5]?.trim() || "",
          interval: 1,
          repetitions: 0,
          easeFactor: 2.5,
          nextReviewDate: new Date(),
          status: "new"
        });
      }
    }

    if (wordsToInsert.length > 0) {
      await Word.insertMany(wordsToInsert);
    }

    res.json({ success: true, count: wordsToInsert.length, deckId: targetDeckId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Settings: Export CSV
app.get("/api/settings/export-csv", async (req, res) => {
  try {
    const filter = req.query.deckId ? { deckId: req.query.deckId } : {};
    const words = await Word.find(filter);
    
    let csv = "word,pronunciation,definition,partOfSpeech,sampleSentence,sampleSentenceTranslation\n";
    
    for (const w of words) {
      const escape = (str: string) => `"${(str || "").replace(/"/g, '""')}"`;
      csv += `${escape(w.word)},${escape(w.pronunciation)},${escape(w.definition)},${escape(w.partOfSpeech)},${escape(w.sampleSentence)},${escape(w.sampleSentenceTranslation)}\n`;
    }
    
    res.header('Content-Type', 'text/csv');
    res.attachment('lexisflow-export.csv');
    res.send(csv);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});


// --- AI Endpoints ---

// API endpoint to generate a customized vocabulary deck
app.post("/api/ai/generate-deck", async (req, res) => {
  try {
    const { topic, language, level } = req.body;

    if (!topic || !language || !level) {
      res.status(400).json({ error: "Missing required fields: topic, language, level" });
      return;
    }

    const isJapanese = language.toLowerCase() === "japanese";
    const languageLabel = isJapanese ? "Japanese" : "English";

    const systemPrompt = `You are an expert ${languageLabel} language teacher who speaks fluent Vietnamese.
Your task is to generate a vocabulary list of exactly 10 useful words or phrases for a student learning ${languageLabel}.
The topic is "${topic}" and the level is "${level}".
You must return a JSON array containing objects with the following exact keys:
- "word": The word or phrase in ${languageLabel}. For Japanese, write in standard Kanji/Kana form (e.g., "図書館", "食べる").
- "pronunciation": For English, provide the IPA pronunciation (e.g., "/laɪˈbreri/"). For Japanese, provide Furigana in hiragana and optionally Romaji in parentheses (e.g., "としょかん (toshokan)").
- "definition": The meaning of the word/phrase translated into Vietnamese.
- "partOfSpeech": The part of speech in Vietnamese or standard abbreviations (e.g., "Danh từ", "Động từ", "Tính từ", "Noun", "Verb", "Adj").
- "sampleSentence": A clear, natural sample sentence in ${languageLabel} using this word. For Japanese, use standard polite form (e.g., 〜ます, 〜です).
- "sampleSentenceTranslation": The Vietnamese translation of the sample sentence.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Generate a list of 10 ${languageLabel} words for topic: ${topic}, level: ${level}.`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              pronunciation: { type: Type.STRING },
              definition: { type: Type.STRING },
              partOfSpeech: { type: Type.STRING },
              sampleSentence: { type: Type.STRING },
              sampleSentenceTranslation: { type: Type.STRING }
            },
            required: ["word", "pronunciation", "definition", "partOfSpeech", "sampleSentence", "sampleSentenceTranslation"]
          }
        }
      }
    });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No text response from Gemini");
    }

    const wordsData = JSON.parse(textResponse);
    res.json(wordsData);
  } catch (error: any) {
    console.error("AI Generation Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to generate sentence examples and grammar explanation
app.post("/api/ai/explain-word", async (req, res) => {
  try {
    const { word, language, level } = req.body;

    if (!word || !language) {
      res.status(400).json({ error: "Missing required fields: word, language" });
      return;
    }

    const languageLabel = language.toLowerCase() === "japanese" ? "Japanese" : "English";
    
    const systemPrompt = `You are an expert ${languageLabel} language teacher who speaks fluent Vietnamese.
The student is at ${level || "basic"} level and is struggling with the word "${word}".
Provide exactly 3 sample sentences using this word contextually suited for their level.
Then provide a brief, clear explanation of the grammar, nuances, or usage context of this word in Vietnamese.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Explain the word "${word}" in ${languageLabel}.`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sentence: { type: Type.STRING },
                  translation: { type: Type.STRING }
                }
              }
            },
            explanation: { type: Type.STRING }
          }
        }
      }
    });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No text response from Gemini");
    }

    const data = JSON.parse(textResponse);
    res.json(data);
  } catch (error: any) {
    console.error("AI Explain Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to generate AI insight based on user stats
app.post("/api/ai/insight", async (req, res) => {
  try {
    const { streak, mastered, totalReviewed, dailyGoal } = req.body;
    
    const systemPrompt = `You are a motivational AI language coach speaking Vietnamese. 
You are analyzing a student's progress data:
- Current Streak: ${streak} days
- Words Mastered: ${mastered}
- Total Reviews Today: ${totalReviewed}
- Daily Goal: ${dailyGoal} words

Provide a highly encouraging, 2-sentence insight. 
Praise their consistency or effort, and make a realistic, inspiring prediction about their future fluency (e.g. "Keep this up and you'll easily pass N4 in 3 months!").
Use a friendly and professional tone.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: "Analyze my progress and give me a motivational insight.",
      config: {
        systemInstruction: systemPrompt
      }
    });

    const text = response.text;
    res.json({ insight: text });
  } catch (error: any) {
    console.error("AI Insight Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to generate synonyms and antonyms for a given word
app.post("/api/ai/synonyms", async (req, res) => {
  try {
    const { word, language } = req.body;
    if (!word) {
      res.status(400).json({ error: "Missing word" });
      return;
    }

    const languageLabel = language?.toLowerCase() === "japanese" ? "Japanese" : "English";
    
    const systemPrompt = `You are a helpful language assistant.
For the ${languageLabel} word "${word}", provide exactly 3 synonyms and 3 antonyms in ${languageLabel}.
Output strictly in JSON format. Do not use markdown blocks.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Provide synonyms and antonyms for "${word}".`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            synonyms: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            antonyms: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          }
        }
      }
    });

    const textResponse = response.text;
    if (!textResponse) throw new Error("No response from Gemini");

    res.json(JSON.parse(textResponse));
  } catch (error: any) {
    console.error("AI Synonyms Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to get a detailed explanation of a single word/phrase
app.post("/api/ai/explain", async (req, res) => {
  try {
    const { word, language, definition } = req.body;

    if (!word) {
      res.status(400).json({ error: "Missing required field: word" });
      return;
    }

    const languageLabel = language ? language : "English/Japanese";
    const prompt = `Hãy giải thích chi tiết từ vựng "${word}" (${languageLabel}, nghĩa là "${definition || 'chưa rõ'}").
Cung cấp giải thích bằng tiếng Việt bao gồm:
1. Sắc thái nghĩa, cách dùng (khi nào nên dùng, trang trọng hay suồng sã).
2. Các từ đồng nghĩa (synonyms) hoặc trái nghĩa (antonyms).
3. Thêm 2 ví dụ thực tế khác kèm bản dịch tiếng Việt.
4. Mẹo nhớ từ này nhanh.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Bạn là một trợ lý học ngôn ngữ thân thiện, giải thích mọi thứ cực kỳ chi tiết, dễ hiểu bằng tiếng Việt và có định dạng Markdown đẹp mắt."
      }
    });

    res.json({ explanation: response.text });
  } catch (error: any) {
    console.error("Error explaining word:", error);
    res.status(500).json({ error: error.message || "Failed to explain word" });
  }
});

// API endpoint for AI helper chat inside flashcards
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { messages, currentWord, language } = req.body;

    if (!messages || !Array.isArray(messages)) {
      res.status(400).json({ error: "Missing or invalid messages array" });
      return;
    }

    const systemInstruction = `Bạn là một trợ lý AI đồng hành học từ vựng tiếng Anh và tiếng Nhật. Bạn nói tiếng Việt.
Người dùng đang học từ vựng. Từ vựng hiện tại họ đang xem là: "${currentWord || 'Chưa chọn'}".
Hãy trả lời các câu hỏi của người dùng một cách thân thiện, ngắn gọn và hữu ích. Giúp họ hiểu rõ cấu trúc ngữ pháp, cách phát âm hoặc cách ghép từ liên quan đến từ này.`;

    // Map historical messages to the format expected by the model or construct a unified prompt.
    // For simplicity with standard generateContent, we pass the conversation log.
    const promptLog = messages.map(m => `${m.role === 'user' ? 'Người dùng' : 'Trợ lý'}: ${m.content}`).join("\n");
    const prompt = `${promptLog}\nTrợ lý:`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction
      }
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.error("Error in AI chat:", error);
    res.status(500).json({ error: error.message || "AI Chat support error" });
  }
});

app.post("/api/ai/smart-import/url", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "Missing url" });

    const response = await fetch(url);
    if (!response.ok) throw new Error("Failed to fetch URL content");
    const htmlText = await response.text();

    const prompt = `Extract 5 to 10 important, advanced vocabulary words or phrases from the following webpage content.
For each word, provide:
- The word itself
- Part of speech
- A detailed definition TRANSLATED into Vietnamese.
- A practical context/example sentence from the text (or generate one) TRANSLATED into Vietnamese.

Return strictly in JSON format matching the schema. Ignore HTML tags.
HTML content:
${htmlText.substring(0, 25000)}
`;

    const aiRes = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                  definition: { type: Type.STRING },
                  context: { type: Type.STRING },
                  language: { type: Type.STRING }
                },
                required: ["word", "partOfSpeech", "definition", "context", "language"]
              }
            }
          },
          required: ["words"]
        }
      }
    });

    const textResponse = aiRes.text;
    if (!textResponse) throw new Error("No response from Gemini");
    res.json(JSON.parse(textResponse));
  } catch (error: any) {
    console.error("Smart Import URL Error:", error);
    if (error.message && error.message.includes("429")) {
      return res.status(429).json({ error: "Đã vượt quá giới hạn AI miễn phí của Google (20 lần/phút). Vui lòng đợi khoảng 30 giây rồi thử lại!" });
    }
    res.status(500).json({ error: "Lỗi trích xuất: " + error.message });
  }
});

app.post("/api/ai/smart-import/file", express.json({limit: '50mb'}), async (req, res) => {
  try {
    const { mimeType, data } = req.body;
    if (!mimeType || !data) {
      res.status(400).json({ error: "Missing mimeType or data" });
      return;
    }

    const prompt = `Analyze this document/image. Extract 5 to 10 important, advanced vocabulary words or phrases from it.
For each word, provide:
- The word itself
- Part of speech
- A detailed definition TRANSLATED into Vietnamese.
- A practical context/example sentence from the document (or generate one) TRANSLATED into Vietnamese.

Return strictly in JSON format matching the schema.`;

    const aiRes = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { inlineData: { mimeType, data } },
        { text: prompt }
      ],
      config: { 
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                  definition: { type: Type.STRING },
                  context: { type: Type.STRING },
                  language: { type: Type.STRING }
                },
                required: ["word", "partOfSpeech", "definition", "context", "language"]
              }
            }
          },
          required: ["words"]
        }
      }
    });

    const textResponse = aiRes.text;
    if (!textResponse) throw new Error("No response from Gemini");
    res.json(JSON.parse(textResponse));
  } catch (error: any) {
    console.error("Smart Import File Error:", error);
    if (error.message && error.message.includes("429")) {
      return res.status(429).json({ error: "Đã vượt quá giới hạn AI miễn phí của Google (20 lần/phút). Vui lòng đợi khoảng 30 giây rồi thử lại!" });
    }
    res.status(500).json({ error: "Lỗi xử lý file: " + error.message });
  }
});

// Integrate Vite middleware for development or static serving for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
