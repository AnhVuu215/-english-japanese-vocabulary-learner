import mongoose, { Schema, Document } from 'mongoose';

export interface IDeck extends Document {
  name: string;
  description: string;
  language: 'english' | 'japanese';
  isCustom: boolean;
  createdAt: Date;
}

const DeckSchema: Schema = new Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  language: { type: String, enum: ['english', 'japanese'], required: true },
  isCustom: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

export default (mongoose.models.Deck as mongoose.Model<IDeck>) || mongoose.model<IDeck>('Deck', DeckSchema);
