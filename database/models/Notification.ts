import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['reminder', 'achievement', 'vocab', 'report', 'info'], required: true },
  isRead: { type: Boolean, default: false },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

export type NotificationDoc = mongoose.InferSchemaType<typeof notificationSchema>;

export default (mongoose.models.Notification as mongoose.Model<NotificationDoc>) || mongoose.model<NotificationDoc>("Notification", notificationSchema);
