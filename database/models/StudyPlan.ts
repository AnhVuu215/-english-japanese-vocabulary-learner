import mongoose from "mongoose";

const studyPlanSchema = new mongoose.Schema({
  title: { type: String, required: true },
  date: { type: String, required: true }, // "YYYY-MM-DD"
  startTime: { type: String, required: true }, // "09:00"
  durationMins: { type: Number, required: true },
  goal: { type: String, default: "" },
  mode: { type: String, enum: ["Standard", "Forest Mode"], default: "Standard" },
  hasReminder: { type: Boolean, default: true },
  color: { type: String, default: "#4F46E5" }, // Default indigo
  type: { type: String, enum: ['event', 'task'], default: 'event' },
  recurrence: { type: String, enum: ['none', 'daily', 'weekly'], default: 'none' },
  isCompleted: { type: Boolean, default: false },
  seriesId: { type: String, default: "" }
}, { timestamps: true });

export type StudyPlanDoc = mongoose.InferSchemaType<typeof studyPlanSchema>;

export default (mongoose.models.StudyPlan as mongoose.Model<StudyPlanDoc>) || mongoose.model<StudyPlanDoc>("StudyPlan", studyPlanSchema);
