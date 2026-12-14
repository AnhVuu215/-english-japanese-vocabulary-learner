import { Router } from "express";
import Notification from "../../database/models/Notification";

const router = Router();

router.get("/api/notifications", async (req, res) => {
  try {
    const notifications = await Notification.find().sort({ createdAt: -1 });
    res.json(notifications);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/api/notifications/seed", async (req, res) => {
  try {
    const count = await Notification.countDocuments();
    if (count === 0) {
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const earlier = new Date(now);
      earlier.setDate(earlier.getDate() - 3);

      await Notification.insertMany([
        { title: "Ready for your morning session?", message: "It's time for your daily vocabulary drill. Consistency is key to fluency!", type: "reminder", isRead: false, createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000) },
        { title: "New Achievement: 'Early Bird'", message: "You've completed your lessons before 8 AM for 7 days straight! Keep it up.", type: "achievement", isRead: false, createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000) },
        { title: "New Vocabulary Pack Available", message: "Boost your conversation skills with the new 'Business Essentials' pack now available in your library.", type: "vocab", isRead: false, metadata: { tags: ["Business", "N3 Level"] }, createdAt: yesterday },
        { title: "Weekly Progress Report is Ready", message: "You've mastered 45 new words this week! Tap to see a detailed breakdown of your performance.", type: "report", isRead: true, metadata: { progress: 85 }, createdAt: earlier },
        { title: "Maintenance Update Scheduled", message: "We'll be performing scheduled maintenance on Sunday at 2 AM EST. The app may be unavailable for 30 minutes.", type: "info", isRead: true, createdAt: earlier }
      ]);
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/api/notifications/mark-read", async (req, res) => {
  try {
    await Notification.updateMany({ isRead: false }, { $set: { isRead: true } });
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/api/notifications", async (req, res) => {
  try {
    await Notification.deleteMany({});
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/api/notifications/:id", async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
