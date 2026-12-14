import { Router } from "express";
import StudyPlan from "../../database/models/StudyPlan";
import { addDaysToKey } from "../../shared/date";

import { validateBody, schemas } from "../lib/validate";

const router = Router();

router.get("/api/study-plans", async (req, res) => {
  try {
    const plans = await StudyPlan.find().sort({ date: 1, startTime: 1 });
    res.json(plans);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/api/study-plans", validateBody(schemas.studyPlan), async (req, res) => {
  try {
    const { recurrence, date, ...rest } = req.body;
    const seriesId = recurrence !== 'none' ? Math.random().toString(36).substring(2, 15) : "";
    
    let plansToInsert = [];
    
    if (recurrence === 'daily') {
      for (let i = 0; i < 30; i++) {
        plansToInsert.push({ ...rest, recurrence, seriesId, date: addDaysToKey(date, i) });
      }
    } else if (recurrence === 'weekly') {
      for (let i = 0; i < 12; i++) {
        plansToInsert.push({ ...rest, recurrence, seriesId, date: addDaysToKey(date, i * 7) });
      }
    } else {
      plansToInsert.push({ ...rest, recurrence, date });
    }

    const savedPlans = await StudyPlan.insertMany(plansToInsert);
    res.status(201).json(savedPlans[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/api/study-plans/:id", validateBody(schemas.studyPlanUpdate), async (req, res) => {
  try {
    if (req.query.updateAll === 'true' && req.body.seriesId) {
      const { date, _id, id, ...fieldsToUpdate } = req.body;
      await StudyPlan.updateMany({ seriesId: req.body.seriesId }, { $set: fieldsToUpdate });
      res.json({ success: true });
    } else {
      const updatedPlan = await StudyPlan.findByIdAndUpdate(req.params.id, req.body, { new: true });
      res.json(updatedPlan);
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/api/study-plans/:id", async (req, res) => {
  try {
    if (req.query.deleteAll === 'true') {
      const plan = await StudyPlan.findById(req.params.id);
      if (plan && plan.seriesId) {
        await StudyPlan.deleteMany({ seriesId: plan.seriesId });
      } else {
        await StudyPlan.findByIdAndDelete(req.params.id);
      }
    } else {
      await StudyPlan.findByIdAndDelete(req.params.id);
    }
    res.json({ message: "Plan deleted" });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
