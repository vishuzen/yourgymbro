import { Router, Response } from "express";
import { prisma } from "../db";
import { verifyToken, AuthenticatedRequest } from "../middleware/auth";

export const activityRouter = Router();

activityRouter.use(verifyToken);

function safeJsonParse<T = any>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

/**
 * GET /api/activity/steps
 */
activityRouter.get("/steps", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const logs = await prisma.dailyStepLog.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 60
    });

    const parsed = logs.map(l => ({
      date: l.date,
      steps: l.steps,
      goal: l.goal,
      distanceKm: l.distanceKm,
      caloriesBurned: l.caloriesBurned,
      activeMinutes: l.activeMinutes,
      hourlySteps: safeJsonParse(l.hourlyStepsJson, {})
    }));

    res.json(parsed);
  } catch (error: any) {
    console.error("Get steps error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch step logs." });
  }
});

/**
 * POST /api/activity/steps
 */
activityRouter.post("/steps", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { stepLog } = req.body;

    if (!stepLog || !stepLog.date) {
      res.status(400).json({ error: "Step log with date is required." });
      return;
    }

    const saved = await prisma.dailyStepLog.upsert({
      where: {
        userId_date: {
          userId,
          date: stepLog.date
        }
      },
      create: {
        userId,
        date: stepLog.date,
        steps: Number(stepLog.steps) || 0,
        goal: Number(stepLog.goal) || 10000,
        distanceKm: Number(stepLog.distanceKm) || 0,
        caloriesBurned: Math.round(Number(stepLog.caloriesBurned)) || 0,
        activeMinutes: Math.round(Number(stepLog.activeMinutes)) || 0,
        hourlyStepsJson: stepLog.hourlySteps ? JSON.stringify(stepLog.hourlySteps) : null
      },
      update: {
        steps: Number(stepLog.steps) || undefined,
        goal: Number(stepLog.goal) || undefined,
        distanceKm: Number(stepLog.distanceKm) || undefined,
        caloriesBurned: Math.round(Number(stepLog.caloriesBurned)) || undefined,
        activeMinutes: Math.round(Number(stepLog.activeMinutes)) || undefined,
        hourlyStepsJson: stepLog.hourlySteps ? JSON.stringify(stepLog.hourlySteps) : undefined
      }
    });

    res.json({
      success: true,
      stepLog: {
        date: saved.date,
        steps: saved.steps,
        goal: saved.goal,
        distanceKm: saved.distanceKm,
        caloriesBurned: saved.caloriesBurned,
        activeMinutes: saved.activeMinutes,
        hourlySteps: safeJsonParse(saved.hourlyStepsJson, {})
      }
    });
  } catch (error: any) {
    console.error("Save step error:", error);
    res.status(500).json({ error: error.message || "Failed to save step log." });
  }
});

