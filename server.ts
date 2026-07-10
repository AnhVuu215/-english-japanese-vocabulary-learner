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
app.use(express.json());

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
        .filter((c: any) => c.term && c.definition)
        .map((c: any) => ({
          deckId: savedDeck._id,
          language: language || "english",
          word: c.term,
          definition: c.definition,
          pronunciation: "",
          partOfSpeech: "Từ vựng",
          sampleSentence: "",
          sampleSentenceTranslation: "",
          interval: 1,
          repetition: 0,
          efactor: 2.5,
          nextReviewDate: new Date(),
          status: "new"
        }));
      if (wordsToInsert.length > 0) {
        await Word.insertMany(wordsToInsert);
      }
    }
    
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
    const newWord = new Word(req.body);
    const savedWord = await newWord.save();
    res.status(201).json(savedWord);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update a word (e.g., SRS stats after review)
app.put("/api/words/:id", async (req, res) => {
  try {
    const updatedWord = await Word.findByIdAndUpdate(req.params.id, req.body, { new: true });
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

    for (const r of results) {
      totalReviews++;
      if (r.rating === "hard" || r.rating === "good" || r.rating === "easy") {
        correctReviews++;
      }

      await Word.findByIdAndUpdate(r.wordId, {
        interval: r.interval,
        repetition: r.repetition,
        efactor: r.efactor,
        nextReviewDate: r.nextReviewDate,
        status: r.status
      });

      // Log the review history
      const word = await Word.findById(r.wordId);
      if (word) {
        await new ReviewHistory({
          wordId: r.wordId,
          deckId: word.deckId,
          rating: r.rating,
          timestamp: new Date().toISOString(),
          timeTakenMs: r.timeTakenMs || 0
        }).save();
      }
    }

    // Update StudyLog for today
    const today = new Date().toISOString().split('T')[0];
    await StudyLog.findOneAndUpdate(
      { date: today },
      { $inc: { totalReviews, correctReviews } },
      { upsert: true, new: true }
    );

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

// --- Stats API ---

// Get Weak Words (Words with lowest E-Factor or status learning with reps > 2)
app.get("/api/stats/weak-words", async (req, res) => {
  try {
    const weakWords = await Word.find({ 
      $or: [
        { efactor: { $lt: 2.0 } },
        { status: "learning", repetition: { $gt: 2 } }
      ]
    }).sort({ efactor: 1 }).limit(5);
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
    const reviews = await ReviewHistory.find({ timestamp: { $regex: `^${date}` } });
    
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

    const textResponse = response.text();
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

    const textResponse = response.text();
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

    const text = response.text();
    res.json({ insight: text });
  } catch (error: any) {
    console.error("AI Insight Error:", error);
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
