import { Router, Response } from "express";
import { prisma } from "../db";
import { verifyToken, AuthenticatedRequest } from "../middleware/auth";
import { serializeGlobalExercise } from "../utils/exerciseSerializer";

export const exercisesRouter = Router();

exercisesRouter.use(verifyToken);

/**
 * GET /api/exercises
 * Returns all admin-published global exercises so every user app reflects updates automatically.
 */
exercisesRouter.get("/", async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const items = await prisma.globalExercise.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.json({
      success: true,
      exercises: items.map(serializeGlobalExercise),
    });
  } catch (error: any) {
    console.error("Fetch global exercises error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch global exercises." });
  }
});
