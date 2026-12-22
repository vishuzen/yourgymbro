import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { authRouter } from "./server/routes/auth";
import { syncRouter } from "./server/routes/sync";
import { workoutRouter } from "./server/routes/workouts";
import { activityRouter } from "./server/routes/activity";
import { nutritionRouter } from "./server/routes/nutrition";
import { adminRouter } from "./server/routes/admin";
import { aiRouter } from "./server/routes/ai";
import { exercisesRouter } from "./server/routes/exercises";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  // Enable CORS manually for Capacitor and cross-origin requests
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });

  // Mount Endpoints
  app.use("/api/auth", authRouter);
  app.use("/api/sync", syncRouter);
  app.use("/api/user/sync", syncRouter);
  app.use("/api/workouts", workoutRouter);
  app.use("/api/activity", activityRouter);
  app.use("/api/nutrition", nutritionRouter);
  app.use("/api/exercises", exercisesRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/admin", adminRouter);

  // Dedicated Admin Web Portal served at /admin
  const getAdminHtmlPath = () => {
    const candidates = [
      path.join(process.cwd(), "server", "admin", "index.html"),
    ];
    if (typeof __dirname !== "undefined") {
      candidates.push(
        path.join(__dirname, "server", "admin", "index.html"),
        path.join(__dirname, "admin", "index.html"),
        path.join(__dirname, "..", "server", "admin", "index.html")
      );
    }
    for (const p of candidates) {
      if (fs.existsSync(p)) return p;
    }
    return candidates[0];
  };

  app.get(["/admin", "/admin/*"], (req, res) => {
    res.sendFile(getAdminHtmlPath());
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
