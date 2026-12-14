import "dotenv/config"; // must run before modules that read process.env at import time
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import connectDB from "./database/db";
import { rateLimit } from "./server/lib/security";
import aiRoutes from "./server/routes/ai";
import vocabRoutes from "./server/routes/vocab";
import studyRoutes from "./server/routes/study";
import planRoutes from "./server/routes/plans";
import notificationRoutes from "./server/routes/notifications";
import statsRoutes from "./server/routes/stats";
import resourceRoutes from "./server/routes/resources";
import settingsRoutes from "./server/routes/settings";

const PORT = Number(process.env.PORT) || 3000;
// Local-only by default: the API has no authentication and can delete all data
// and spend the Gemini quota. Set HOST=0.0.0.0 only on a trusted network.
const HOST = process.env.HOST || "127.0.0.1";

connectDB();

const app = express();
app.disable("x-powered-by");

// File uploads for Smart Import arrive as base64 JSON; everything else is small.
// body-parser skips bodies that were already parsed, so the larger limit applies only here.
app.use("/api/ai/smart-import/file", express.json({ limit: "30mb" }));
app.use("/api/settings/restore", express.json({ limit: "200mb" }));
app.use(express.json({ limit: "6mb" }));

// AI endpoints cost money/quota: cap them per client.
app.use(["/api/ai", "/api/dictionary"], rateLimit({
  windowMs: 60_000,
  max: 15,
  message: "Bạn gọi AI quá nhanh. Vui lòng đợi một chút rồi thử lại.",
}));

app.use(aiRoutes);
app.use(vocabRoutes);
app.use(studyRoutes);
app.use(planRoutes);
app.use(notificationRoutes);
app.use(statsRoutes);
app.use(resourceRoutes);
app.use(settingsRoutes);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Last-resort handler: malformed JSON, oversized bodies, and anything a route didn't catch.
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status === 413 ? "Dữ liệu gửi lên quá lớn" : status < 500 ? err.message : "Lỗi máy chủ",
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
  });
}

startServer();
