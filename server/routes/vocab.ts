import { Router } from "express";
import Deck from "../../database/models/Deck";
import Word from "../../database/models/Word";
import Notification from "../../database/models/Notification";
import { pickWordFields } from "../lib/words";

import { validateBody, schemas } from "../lib/validate";

const router = Router();

// Get all decks
router.get("/api/decks", async (req, res) => {
  try {
    const decks = await Deck.find().sort({ createdAt: -1 });
    res.json(decks);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new deck
router.post("/api/decks", validateBody(schemas.createDeck), async (req, res) => {
  try {
    const { name, description, language, isCustom, cards } = req.body;
    const newDeck = new Deck({ name, description, language, isCustom });
    const savedDeck = await newDeck.save();
    
    if (cards && Array.isArray(cards) && cards.length > 0) {
      const wordsToInsert = cards
        .filter((c: any) => (c.term || c.word) && c.definition)
        .map((c: any) => ({
          deckId: savedDeck._id,
          language: savedDeck.language, // AI output may carry "English"/"ja" etc.; the deck decides
          word: c.term || c.word,
          definition: c.definition,
          pronunciation: c.pronunciation || "",
          partOfSpeech: c.partOfSpeech || "Từ vựng",
          sampleSentence: c.sampleSentence || "",
          sampleSentenceTranslation: c.sampleSentenceTranslation || "",
          level: typeof c.level === "string" ? c.level.slice(0, 20) : "",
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
      metadata: {
        tags: [language || "english", isCustom ? "Custom" : "System"],
        i18n: { title: "notifications.title_deckCreated", message: "notifications.msg_deckCreated", params: { name } },
      }
    });

    res.status(201).json(savedDeck);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Delete a deck and all its words
router.delete("/api/decks/:id", async (req, res) => {
  try {
    await Deck.findByIdAndDelete(req.params.id);
    await Word.deleteMany({ deckId: req.params.id });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Add several words to an existing deck (AI "generate more", bulk add)
router.post("/api/decks/:id/words", validateBody(schemas.bulkWords), async (req, res) => {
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

// Get words (optionally filtered by deckId)
router.get("/api/words", async (req, res) => {
  try {
    const filter = req.query.deckId ? { deckId: req.query.deckId } : {};
    const words = await Word.find(filter).sort({ createdAt: -1 });
    res.json(words);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new word
router.post("/api/words", validateBody(schemas.createWord), async (req, res) => {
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
router.put("/api/words/:id", validateBody(schemas.updateWord), async (req, res) => {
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
router.delete("/api/words/:id", async (req, res) => {
  try {
    await Word.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
