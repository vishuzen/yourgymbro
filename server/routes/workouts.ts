import { Router, Response } from "express";
import { prisma } from "../db";
import { verifyToken, AuthenticatedRequest } from "../middleware/auth";

export const workoutRouter = Router();

// Require JWT authentication for all workout endpoints
workoutRouter.use(verifyToken);

function safeJsonParse<T = any>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

/**
 * GET /api/workouts/sessions
 * List all workout sessions for the logged-in user
 */
workoutRouter.get("/sessions", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const sessions = await prisma.workoutSession.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" }
    });

    const parsed = sessions.map(s => ({
      id: s.id,
      templateId: s.templateId || undefined,
      name: s.name,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt.toISOString(),
      durationSeconds: s.durationSeconds,
      exercises: safeJsonParse(s.exercisesJson, []),
      notes: s.notes || undefined,
      isCompleted: s.isCompleted
    }));

    res.json(parsed);
  } catch (error: any) {
    console.error("Get sessions error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch workout sessions." });
  }
});

/**
 * POST /api/workouts/sessions
 * Save or update a completed workout session
 */
workoutRouter.post("/sessions", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { session } = req.body;

    if (!session || !session.name) {
      res.status(400).json({ error: "Session data and name are required." });
      return;
    }

    const sessionId = session.id || `session-${Date.now()}`;
    const startedDate = new Date(session.startedAt || Date.now());
    const endedDate = new Date(session.endedAt || Date.now());

    const saved = await prisma.workoutSession.upsert({
      where: { id: sessionId },
      create: {
        id: sessionId,
        userId,
        templateId: session.templateId || null,
        name: session.name,
        startedAt: startedDate,
        endedAt: endedDate,
        durationSeconds: Math.round(Number(session.durationSeconds)) || 0,
        exercisesJson: JSON.stringify(session.exercises || []),
        notes: session.notes || null,
        isCompleted: session.isCompleted !== false
      },
      update: {
        name: session.name,
        templateId: session.templateId || null,
        durationSeconds: Math.round(Number(session.durationSeconds)) || 0,
        exercisesJson: JSON.stringify(session.exercises || []),
        notes: session.notes || null,
        isCompleted: session.isCompleted !== false
      }
    });

    res.status(201).json({
      success: true,
      session: {
        id: saved.id,
        templateId: saved.templateId || undefined,
        name: saved.name,
        startedAt: saved.startedAt.toISOString(),
        endedAt: saved.endedAt.toISOString(),
        durationSeconds: saved.durationSeconds,
        exercises: safeJsonParse(saved.exercisesJson, []),
        notes: saved.notes || undefined,
        isCompleted: saved.isCompleted
      }
    });
  } catch (error: any) {
    console.error("Save session error:", error);
    res.status(500).json({ error: error.message || "Failed to save workout session." });
  }
});

/**
 * DELETE /api/workouts/sessions/:id
 */
workoutRouter.delete("/sessions/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    await prisma.workoutSession.deleteMany({
      where: { id, userId }
    });

    res.json({ success: true, message: "Session deleted." });
  } catch (error: any) {
    console.error("Delete session error:", error);
    res.status(500).json({ error: error.message || "Failed to delete workout session." });
  }
});

/**
 * GET /api/workouts/templates
 * List user templates + global presets
 */
workoutRouter.get("/templates", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const templates = await prisma.workoutTemplate.findMany({
      where: {
        OR: [
          { userId },
          { isGlobalPreset: true }
        ]
      },
      orderBy: { createdAt: "desc" }
    });

    const parsed = templates.map(t => ({
      id: t.id,
      name: t.name,
      description: t.description || undefined,
      exercises: safeJsonParse(t.exercisesJson, []),
      isGlobalPreset: t.isGlobalPreset,
      createdAt: t.createdAt.toISOString()
    }));

    res.json(parsed);
  } catch (error: any) {
    console.error("Get templates error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch workout templates." });
  }
});

/**
 * POST /api/workouts/templates
 */
workoutRouter.post("/templates", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { template } = req.body;

    if (!template || !template.name) {
      res.status(400).json({ error: "Template name is required." });
      return;
    }

    const templateId = template.id || `template-${Date.now()}`;

    const existing = await prisma.workoutTemplate.findUnique({
      where: { id: templateId },
      select: { isGlobalPreset: true }
    });
    if (existing?.isGlobalPreset) {
      res.status(403).json({ error: "Official global preset templates cannot be modified." });
      return;
    }

    const saved = await prisma.workoutTemplate.upsert({
      where: { id: templateId },
      create: {
        id: templateId,
        userId,
        name: template.name,
        description: template.description || null,
        exercisesJson: JSON.stringify(template.exercises || []),
        isGlobalPreset: false
      },
      update: {
        name: template.name,
        description: template.description || null,
        exercisesJson: JSON.stringify(template.exercises || [])
      }
    });

    res.status(201).json({
      success: true,
      template: {
        id: saved.id,
        name: saved.name,
        description: saved.description || undefined,
        exercises: safeJsonParse(saved.exercisesJson, []),
        createdAt: saved.createdAt.toISOString()
      }
    });
  } catch (error: any) {
    console.error("Save template error:", error);
    res.status(500).json({ error: error.message || "Failed to save workout template." });
  }
});

/**
 * DELETE /api/workouts/templates/:id
 */
workoutRouter.delete("/templates/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    // Only allow deleting user's own templates (cannot delete global presets)
    await prisma.workoutTemplate.deleteMany({
      where: { id, userId, isGlobalPreset: false }
    });

    res.json({ success: true, message: "Template deleted." });
  } catch (error: any) {
    console.error("Delete template error:", error);
    res.status(500).json({ error: error.message || "Failed to delete workout template." });
  }
});

