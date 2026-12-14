import mongoose, { Schema, Document } from "mongoose";

export interface ISettings extends Document {
  displayName: string;
  uiLanguage: string;
  dailyGoal: number;
  newWordsPerDay: number;
  autoPlayAudio: boolean;
  strictMode: boolean;
  aiLevel: string;
  reminderTime: string;
  streakWarning: boolean;
  darkMode: boolean;
  reduceMotion: boolean;
}

const SettingsSchema: Schema = new Schema({
  displayName: { type: String, default: "Alex" },
  uiLanguage: { type: String, default: "vi" },
  dailyGoal: { type: Number, default: 30 },
  newWordsPerDay: { type: Number, default: 10, min: 0, max: 100 },
  autoPlayAudio: { type: Boolean, default: false },
  strictMode: { type: Boolean, default: true },
  aiLevel: { type: String, default: "basic" },
  reminderTime: { type: String, default: "20:00" },
  streakWarning: { type: Boolean, default: true },
  darkMode: { type: Boolean, default: false },
  reduceMotion: { type: Boolean, default: false },
});

export default (mongoose.models.Settings as mongoose.Model<ISettings>) || mongoose.model<ISettings>("Settings", SettingsSchema);
