import { Router } from "express";
import Resource from "../../database/models/Resource";

import { validateBody, schemas } from "../lib/validate";

const router = Router();

// --- Resources API ---
router.get("/api/resources", async (req, res) => {
  try {
    const resources = await Resource.find().sort({ createdAt: -1 });
    res.json(resources);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/api/resources", validateBody(schemas.resource), async (req, res) => {
  try {
    const newResource = new Resource(req.body);
    await newResource.save();
    res.status(201).json(newResource);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
