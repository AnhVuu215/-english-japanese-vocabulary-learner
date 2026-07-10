export type LanguageType = "english" | "japanese";

export interface Word {
  id: string;
  deckId: string;
  word: string;
  pronunciation: string;
  definition: string;
  partOfSpeech: string;
  sampleSentence: string;
  sampleSentenceTranslation: string;
  language: LanguageType;
  createdAt: string;
  
  // Spaced Repetition System (SRS) fields
  interval: number;       // in days
  easeFactor: number;     // SM-2 multiplier (default 2.5)
  repetitions: number;    // consecutive correct answers
  nextReviewDate: string; // ISO String or YYYY-MM-DD
  status: "new" | "learning" | "familiar" | "mastered";
  isFavorite?: boolean;
  imageUrl?: string;
}

export interface Deck {
  id: string;
  name: string;
  description: string;
  language: LanguageType;
  isCustom: boolean;
  createdAt: string;
}

export interface DailyHistory {
  date: string; // YYYY-MM-DD
  reviewsCount: number;
  correctCount: number;
}

export interface LearningStats {
  streak: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  totalReviewsCount: number;
  totalCorrectCount: number;
  history: DailyHistory[];
}

export interface StudyLog {
  _id?: string;
  id?: string;
  date: string;
  totalReviews: number;
  correctReviews: number;
}

export interface UserSettings {
  displayName: string;
  uiLanguage: string;
  dailyGoal: number;
  autoPlayAudio: boolean;
  strictMode: boolean;
  aiLevel: string;
  reminderTime: string;
  streakWarning: boolean;
  darkMode: boolean;
  reduceMotion: boolean;
}

export interface ReviewHistory {
  _id?: string;
  id?: string;
  wordId: string;
  deckId: string;
  rating: "again" | "hard" | "good" | "easy";
  timestamp: string;
  timeTakenMs: number;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}
