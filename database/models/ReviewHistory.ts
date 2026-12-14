import mongoose, { Schema, Document } from "mongoose";

export interface IReviewHistory extends Document {
  wordId: mongoose.Types.ObjectId;
  deckId: mongoose.Types.ObjectId;
  rating: "again" | "hard" | "good" | "easy";
  timestamp: string;
  timeTakenMs: number;
}

const ReviewHistorySchema: Schema = new Schema({
  wordId: { type: Schema.Types.ObjectId, ref: "Word", required: true },
  deckId: { type: Schema.Types.ObjectId, ref: "Deck", required: true },
  rating: { type: String, enum: ["again", "hard", "good", "easy"], required: true },
  timestamp: { type: String, required: true },
  timeTakenMs: { type: Number, required: true },
});

export default (mongoose.models.ReviewHistory as mongoose.Model<IReviewHistory>) || mongoose.model<IReviewHistory>("ReviewHistory", ReviewHistorySchema);
