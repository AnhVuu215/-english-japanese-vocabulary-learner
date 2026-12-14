import type { Rating } from "../../utils/srs";

// Fields a client may set on a word. SRS state is only changed by /api/study-results.
const EDITABLE_WORD_FIELDS = [
  "word", "pronunciation", "definition", "partOfSpeech", "sampleSentence",
  "sampleSentenceTranslation", "isFavorite", "imageUrl", "synonyms", "antonyms", "level",
] as const;

export function pickWordFields(body: any): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of EDITABLE_WORD_FIELDS) {
    if (body?.[key] !== undefined) out[key] = body[key];
  }
  return out;
}

export const SESSION_MAX_REVIEWS = 50;
export const RATINGS: Rating[] = ["again", "hard", "good", "easy"];
