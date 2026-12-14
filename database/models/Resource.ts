import mongoose, { Schema, Document } from 'mongoose';

export interface IResource extends Document {
  title: string;
  type: 'pdf' | 'article' | 'image' | 'link';
  sourceUrl?: string; // For links or images
  wordCount: number;
  linkedDeckId?: mongoose.Types.ObjectId;
  category?: string;
  createdAt: Date;
}

const ResourceSchema: Schema = new Schema({
  title: { type: String, required: true },
  type: { type: String, enum: ['pdf', 'article', 'image', 'link'], required: true },
  sourceUrl: { type: String },
  wordCount: { type: Number, default: 0 },
  linkedDeckId: { type: Schema.Types.ObjectId, ref: 'Deck' },
  category: { type: String, default: 'General' },
  createdAt: { type: Date, default: Date.now }
});

export default (mongoose.models.Resource as mongoose.Model<IResource>) || mongoose.model<IResource>('Resource', ResourceSchema);
