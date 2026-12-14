import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

/** Validates (and replaces) req.body with the parsed value; responds 400 with readable issues. */
export function validateBody(schema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        error: "Dữ liệu không hợp lệ",
        issues: result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      });
      return;
    }
    req.body = result.data;
    next();
  };
}

const objectId = z.string().regex(/^[0-9a-f]{24}$/i, "ObjectId không hợp lệ");
const language = z.enum(["english", "japanese"]);
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có dạng YYYY-MM-DD");
const text = (max: number) => z.string().trim().max(max);

const studyPlan = z.object({
  title: text(200).min(1),
  date: dateKey,
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  durationMins: z.number().positive().max(24 * 60),
  goal: text(500).optional(),
  mode: z.enum(["Standard", "Forest Mode"]).optional(),
  hasReminder: z.boolean().optional(),
  color: text(20).optional(),
  type: z.enum(["event", "task"]).optional(),
  recurrence: z.enum(["none", "daily", "weekly"]).optional(),
  isCompleted: z.boolean().optional(),
  seriesId: z.string().max(50).optional(),
});

const extractOptions = {
  language: language.default("english"),
  maxWords: z.number().int().min(3).max(30).default(10),
};

export const wordFields = z.object({
  word: text(200).min(1),
  definition: text(2000).min(1),
  pronunciation: text(200).optional(),
  partOfSpeech: text(100).optional(),
  sampleSentence: text(2000).optional(),
  sampleSentenceTranslation: text(2000).optional(),
  isFavorite: z.boolean().optional(),
  imageUrl: z.string().url().max(2000).or(z.literal("")).optional(),
  synonyms: z.array(text(200)).max(20).optional(),
  antonyms: z.array(text(200)).max(20).optional(),
  level: text(20).optional(),
});

export const schemas = {
  createWord: wordFields.extend({ deckId: objectId }),
  updateWord: wordFields.partial(),
  bulkWords: z.object({ words: z.array(z.object({}).passthrough()).max(500) }),

  createDeck: z.object({
    name: text(200).min(1),
    description: text(2000).optional(),
    language: language.default("english"),
    isCustom: z.boolean().optional(),
    cards: z.array(z.object({}).passthrough()).max(2000).optional(),
  }),

  studyResults: z.object({
    results: z.array(z.object({
      wordId: objectId,
      rating: z.enum(["again", "hard", "good", "easy"]),
      timeTakenMs: z.number().nonnegative().max(3_600_000).optional(),
    })).max(1000),
  }),

  studyPlan: studyPlan.extend({ recurrence: z.enum(["none", "daily", "weekly"]).default("none") }),
  studyPlanUpdate: studyPlan.partial(),

  settings: z.object({
    displayName: text(100).optional(),
    uiLanguage: z.enum(["vi", "en"]).optional(),
    dailyGoal: z.number().int().min(1).max(1000).optional(),
    newWordsPerDay: z.number().int().min(0).max(100).optional(),
    autoPlayAudio: z.boolean().optional(),
    strictMode: z.boolean().optional(),
    aiLevel: text(50).optional(),
    reminderTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    streakWarning: z.boolean().optional(),
    darkMode: z.boolean().optional(),
    reduceMotion: z.boolean().optional(),
  }), // unknown keys (_id, __v, timestamps sent back by the client) are stripped

  resource: z.object({
    title: text(500).min(1),
    type: z.enum(["pdf", "article", "image", "link"]),
    sourceUrl: z.string().max(2000).optional(),
    wordCount: z.number().int().nonnegative().optional(),
    linkedDeckId: objectId.optional(),
    category: text(100).optional(),
  }),

  importCsv: z.object({
    csvText: z.string().min(1).max(5_000_000),
    deckId: objectId.optional(),
    language: language.optional(),
  }),

  smartImportUrl: z.object({ url: z.string().url().max(2000), ...extractOptions }),
  smartImportFile: z.object({
    ...extractOptions,
    mimeType: z.string().regex(/^(image\/[\w.+-]+|application\/pdf)$/, "Chỉ hỗ trợ PDF hoặc ảnh"),
    data: z.string().min(1).max(20 * 1024 * 1024 * 1.4), // base64 of ≤ ~20 MB
  }),
};
