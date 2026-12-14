import mongoose, { Schema, Document } from 'mongoose';

export interface IWord extends Document {
  deckId: mongoose.Types.ObjectId;
  word: string;
  pronunciation: string;
  definition: string;
  partOfSpeech: string;
  sampleSentence: string;
  sampleSentenceTranslation: string;
  language: 'english' | 'japanese';
  
  // SRS Fields
  interval: number;
  easeFactor: number;
  repetitions: number;
  nextReviewDate: Date;
  status: 'new' | 'learning' | 'familiar' | 'mastered';
  createdAt: Date;
  isFavorite: boolean;
  imageUrl?: string;
  firstReviewedAt?: Date;
  level?: string;
}

const WordSchema: Schema = new Schema({
  deckId: { type: Schema.Types.ObjectId, ref: 'Deck', required: true },
  word: { type: String, required: true },
  pronunciation: { type: String, default: '' },
  definition: { type: String, required: true },
  partOfSpeech: { type: String, default: '' },
  sampleSentence: { type: String, default: '' },
  sampleSentenceTranslation: { type: String, default: '' },
  language: { type: String, enum: ['english', 'japanese'], required: true },
  
  interval: { type: Number, default: 0 },
  easeFactor: { type: Number, default: 2.5 },
  repetitions: { type: Number, default: 0 },
  nextReviewDate: { type: Date, default: () => new Date() },
  status: { type: String, enum: ['new', 'learning', 'familiar', 'mastered'], default: 'new' },
  createdAt: { type: Date, default: Date.now },
  isFavorite: { type: Boolean, default: false },
  // Difficulty label from AI import: CEFR (A1–C2) or JLPT (N5–N1).
  level: { type: String, default: '' },
  // Set on the first review; used to cap how many new words are introduced per day.
  firstReviewedAt: { type: Date },
  imageUrl: {
    type: String
  },
  synonyms: {
    type: [String],
    default: []
  },
  antonyms: {
    type: [String],
    default: []
  }
}, { timestamps: true });

WordSchema.index({ deckId: 1, status: 1, nextReviewDate: 1 });
WordSchema.index({ firstReviewedAt: 1 });

export default (mongoose.models.Word as mongoose.Model<IWord>) || mongoose.model<IWord>('Word', WordSchema);
