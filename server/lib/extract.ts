import { Type, type Part } from "@google/genai";
import { ai } from "./ai";

export type SourceLanguage = "english" | "japanese";

export interface ExtractedWord {
  word: string;
  reading: string; // IPA for English; hiragana + (romaji) for Japanese
  partOfSpeech: string;
  definition: string; // Vietnamese
  context: string; // example sentence in the source language
  contextTranslation: string; // Vietnamese
  level: string; // CEFR (A1–C2) or JLPT (N5–N1)
}

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    words: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          reading: { type: Type.STRING },
          partOfSpeech: { type: Type.STRING },
          definition: { type: Type.STRING },
          context: { type: Type.STRING },
          contextTranslation: { type: Type.STRING },
          level: { type: Type.STRING },
        },
        required: ["word", "reading", "partOfSpeech", "definition", "context", "contextTranslation", "level"],
      },
    },
  },
  required: ["words"],
};

const LANGUAGE_RULES: Record<SourceLanguage, string> = {
  english: `The source is English.
- "word": the word or phrase in its dictionary (base) form.
- "reading": British or American IPA, e.g. "/ˈvɪv.ɪd/".
- "level": the CEFR level of the word: one of A1, A2, B1, B2, C1, C2.`,
  japanese: `The source is Japanese.
- "word": the word in standard written form with kanji where normally used (e.g. "勉強", "食べる"), in dictionary form.
- "reading": the reading in hiragana followed by romaji in parentheses, e.g. "べんきょう (benkyou)".
- "level": the JLPT level of the word: one of N5, N4, N3, N2, N1.
- Skip particles, proper names and words written only in katakana loanwords unless they are important.`,
};

export function buildExtractionPrompt(language: SourceLanguage, maxWords: number, source: "page" | "file"): string {
  return `You are building flashcards for a Vietnamese learner.
From the ${source === "page" ? "web page text below" : "attached document or image"}, pick up to ${maxWords} vocabulary items that are the most useful to learn: prefer words that carry the meaning of the text, skip trivial ones.
${LANGUAGE_RULES[language]}
- "partOfSpeech": in Vietnamese (e.g. "Danh từ", "Động từ", "Tính từ", "Trạng từ", "Cụm từ").
- "definition": a natural Vietnamese meaning that fits how the word is used in the source.
- "context": one sentence in the ORIGINAL language that uses the word — quote it from the source when possible, otherwise write a natural one.
- "contextTranslation": the Vietnamese translation of "context".
If the source contains no ${language === "japanese" ? "Japanese" : "English"} text, return an empty "words" array.`;
}

/** Runs extraction and normalizes the model output (trims, drops empty/duplicate words). */
export async function extractVocabulary(parts: Part[], language: SourceLanguage): Promise<ExtractedWord[]> {
  const response = await withRetry(() => ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: [{ role: "user", parts }],
    config: { responseMimeType: "application/json", responseSchema },
  }));
  const text = response.text;
  if (!text) throw new Error("AI không trả về kết quả");

  return normalizeExtracted(JSON.parse(text)?.words);
}

/** Trims fields, uppercases the level, drops entries without word/definition and case-insensitive duplicates. */
export function normalizeExtracted(raw: unknown): ExtractedWord[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const out: ExtractedWord[] = [];
  for (const w of raw as any[]) {
    const word = str(w?.word);
    const definition = str(w?.definition);
    if (!word || !definition || seen.has(word.toLowerCase())) continue;
    seen.add(word.toLowerCase());
    out.push({
      word,
      definition,
      reading: str(w.reading),
      partOfSpeech: str(w.partOfSpeech),
      context: str(w.context),
      contextTranslation: str(w.contextTranslation),
      level: str(w.level).toUpperCase(),
    });
  }
  return out;
}

/** Maps quota/rate errors from Gemini to a user-facing 429. */
export function isQuotaError(error: any): boolean {
  return /\b429\b|RESOURCE_EXHAUSTED/i.test(String(error?.message ?? error?.status ?? ""));
}

/** Gemini answers 503 UNAVAILABLE when the model is overloaded; that is usually brief. */
export function isOverloadedError(error: any): boolean {
  return /\b503\b|UNAVAILABLE|overloaded|high demand/i.test(String(error?.message ?? error?.status ?? ""));
}

/** Retries overloaded responses with backoff (1s, 3s); other errors are thrown at once. */
export async function withRetry<T>(fn: () => Promise<T>, delaysMs: number[] = [1000, 3000]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt >= delaysMs.length || !isOverloadedError(error)) throw error;
      await new Promise((r) => setTimeout(r, delaysMs[attempt]));
    }
  }
}

/** Status + Vietnamese message for an AI failure, without leaking raw provider JSON. */
export function describeAiError(error: any): { status: number; message: string } {
  if (isQuotaError(error)) return { status: 429, message: "Đã vượt giới hạn gọi AI của Google. Vui lòng đợi khoảng 30 giây rồi thử lại!" };
  if (isOverloadedError(error)) return { status: 503, message: "AI của Google đang quá tải. Vui lòng thử lại sau ít phút." };
  return { status: 500, message: "AI xử lý thất bại. Vui lòng thử lại." };
}
