import { Router } from "express";
import Deck from "../../database/models/Deck";
import Word from "../../database/models/Word";
import StudyLog from "../../database/models/StudyLog";
import Settings from "../../database/models/Settings";
import ReviewHistory from "../../database/models/ReviewHistory";
import Resource from "../../database/models/Resource";
import Notification from "../../database/models/Notification";
import StudyPlan from "../../database/models/StudyPlan";

import { validateBody, schemas } from "../lib/validate";

import { exportAll, restoreAll, writeSnapshot, BackupValidationError } from "../lib/backup";
import { toDateKey } from "../../shared/date";

const router = Router();

// --- Settings API ---
router.get("/api/settings", async (req, res) => {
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

router.put("/api/settings", validateBody(schemas.settings), async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings(req.body);
      await settings.save();
    } else {
      settings = await Settings.findOneAndUpdate({}, { $set: req.body }, { new: true, runValidators: true });
    }
    res.json(settings);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Settings: Reset Progress
router.post("/api/settings/reset-progress", async (req, res) => {
  try {
    await writeSnapshot("before-reset");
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
router.delete("/api/settings/delete-all-data", async (req, res) => {
  try {
    await writeSnapshot("before-delete-all");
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
router.post("/api/settings/import-csv", validateBody(schemas.importCsv), async (req, res) => {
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

// Settings: Full JSON backup (all collections, ids preserved)
router.get("/api/settings/backup", async (req, res) => {
  try {
    const backup = await exportAll();
    res.attachment(`vocab-backup-${toDateKey()}.json`);
    res.json(backup);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Settings: Restore from a JSON backup (replaces everything; snapshot + rollback on failure)
router.post("/api/settings/restore", async (req, res) => {
  try {
    const result = await restoreAll(req.body);
    res.json({ success: true, ...result });
  } catch (error: any) {
    if (error instanceof BackupValidationError) {
      return res.status(400).json({ error: error.message, issues: error.issues });
    }
    console.error("Restore error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Settings: Export CSV
router.get("/api/settings/export-csv", async (req, res) => {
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

export default router;
