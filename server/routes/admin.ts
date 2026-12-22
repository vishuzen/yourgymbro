import { Router, Response } from "express";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { prisma } from "../db";
import { verifyToken, requireAdmin, AuthenticatedRequest } from "../middleware/auth";
import {
  CONFIG_KEYS,
  DEFAULT_ELEVENLABS_VOICE_ID,
  DEFAULT_GEMINI_MODEL,
  getSystemConfigValue,
  maskApiKey,
  setSystemConfigValue,
} from "../utils/systemConfig";
import { serializeGlobalExercise } from "../utils/exerciseSerializer";
import { callServerGeminiWithFallback } from "./ai";
import os from "os";

export const adminRouter = Router();

// Enforce authentication & ADMIN role for all admin routes
adminRouter.use(verifyToken);
adminRouter.use(requireAdmin);

/**
 * GET /api/admin/stats
 * Aggregates high-level KPIs across the platform
 */
adminRouter.get("/stats", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const [
      totalUsers,
      adminCount,
      totalWorkouts,
      totalTemplates,
      totalStepLogs,
      totalFoodLogs,
      totalPRs,
      totalGlobalExercises,
      recentUsers,
      recentSessions
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.workoutSession.count(),
      prisma.workoutTemplate.count(),
      prisma.dailyStepLog.count(),
      prisma.foodLog.count(),
      prisma.personalRecord.count(),
      prisma.globalExercise.count(),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          _count: {
            select: { workouts: true }
          }
        }
      }),
      prisma.workoutSession.findMany({
        orderBy: { startedAt: "desc" },
        take: 5,
        include: {
          user: {
            select: {
              name: true,
              email: true
            }
          }
        }
      })
    ]);

    // Calculate workouts this week
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const workoutsThisWeek = await prisma.workoutSession.count({
      where: {
        startedAt: { gte: oneWeekAgo }
      }
    });

    const newUsersThisWeek = await prisma.user.count({
      where: {
        createdAt: { gte: oneWeekAgo }
      }
    });

    // Server telemetry
    const memoryUsage = process.memoryUsage();
    const systemInfo = {
      platform: os.platform(),
      arch: os.arch(),
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      memoryRssMb: Math.round(memoryUsage.rss / (1024 * 1024)),
      memoryHeapUsedMb: Math.round(memoryUsage.heapUsed / (1024 * 1024)),
      totalSystemMemGb: Math.round(os.totalmem() / (1024 * 1024 * 1024) * 10) / 10,
      freeSystemMemGb: Math.round(os.freemem() / (1024 * 1024 * 1024) * 10) / 10
    };

    res.json({
      success: true,
      stats: {
        totalUsers,
        adminCount,
        memberCount: totalUsers - adminCount,
        newUsersThisWeek,
        totalWorkouts,
        workoutsThisWeek,
        totalTemplates,
        totalStepLogs,
        totalFoodLogs,
        totalPRs,
        totalGlobalExercises
      },
      recentUsers: recentUsers.map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        workoutCount: u._count.workouts,
        createdAt: u.createdAt.toISOString()
      })),
      recentSessions: recentSessions.map(s => ({
        id: s.id,
        name: s.name,
        userName: s.user.name,
        userEmail: s.user.email,
        startedAt: s.startedAt.toISOString(),
        durationSeconds: s.durationSeconds,
        isCompleted: s.isCompleted
      })),
      systemInfo
    });
  } catch (error: any) {
    console.error("Admin stats error:", error);
    res.status(500).json({ error: error.message || "Failed to load admin statistics." });
  }
});

/**
 * GET /api/admin/users
 * Returns list of registered users with search, role filter, and counts
 */
adminRouter.get("/users", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { search, role, page = "1", limit = "50" } = req.query;
    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
    const skip = (pageNum - 1) * take;

    const where: any = {};

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q } },
        { email: { contains: q } }
      ];
    }

    if (role && (role === "USER" || role === "ADMIN")) {
      where.role = role;
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: {
          profile: {
            select: {
              fitnessGoal: true,
              gender: true,
              height: true,
              weight: true,
              gymName: true,
              updatedAt: true
            }
          },
          _count: {
            select: {
              workouts: true,
              templates: true,
              stepLogs: true,
              foodLogs: true,
              prs: true
            }
          }
        }
      })
    ]);

    const formatted = users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
      profile: u.profile,
      counts: {
        workouts: u._count.workouts,
        templates: u._count.templates,
        stepLogs: u._count.stepLogs,
        foodLogs: u._count.foodLogs,
        prs: u._count.prs
      }
    }));

    res.json({
      success: true,
      total,
      page: pageNum,
      limit: take,
      totalPages: Math.ceil(total / take),
      users: formatted
    });
  } catch (error: any) {
    console.error("Admin users list error:", error);
    res.status(500).json({ error: error.message || "Failed to load users list." });
  }
});

/**
 * POST /api/admin/users/:id/role
 * Toggles or updates a user's role (USER or ADMIN)
 */
adminRouter.post("/users/:id/role", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (role !== "USER" && role !== "ADMIN") {
      res.status(400).json({ error: "Invalid role. Role must be 'USER' or 'ADMIN'." });
      return;
    }

    // Safety: Prevent admin from demoting themselves if they are the only admin
    if (id === req.user!.id && role === "USER") {
      const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
      if (adminCount <= 1) {
        res.status(400).json({ error: "Cannot demote the last administrator account." });
        return;
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    res.json({
      success: true,
      user: updated,
      message: `User ${updated.name} updated to role ${updated.role}.`
    });
  } catch (error: any) {
    console.error("Admin update role error:", error);
    res.status(500).json({ error: error.message || "Failed to update user role." });
  }
});

/**
 * DELETE /api/admin/users/:id
 * Deletes a user account and all cascading data
 */
adminRouter.delete("/users/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    // Safety: Prevent deleting your own logged-in admin account
    if (id === req.user!.id) {
      res.status(400).json({ error: "You cannot delete your own active administrator account." });
      return;
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true }
    });

    if (!targetUser) {
      res.status(404).json({ error: "User account not found." });
      return;
    }

    // Cascaded delete
    await prisma.user.delete({ where: { id } });

    res.json({
      success: true,
      message: `User account '${targetUser.name}' (${targetUser.email}) and all associated workout logs have been deleted.`
    });
  } catch (error: any) {
    console.error("Admin delete user error:", error);
    res.status(500).json({ error: error.message || "Failed to delete user." });
  }
});

/**
 * GET /api/admin/workouts
 * List recent workouts across all users
 */
adminRouter.get("/workouts", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { limit = "30" } = req.query;
    const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 30));

    const sessions = await prisma.workoutSession.findMany({
      take,
      orderBy: { startedAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    const formatted = sessions.map(s => {
      let exerciseCount = 0;
      let totalSets = 0;
      try {
        const exercises = JSON.parse(s.exercisesJson || "[]");
        exerciseCount = exercises.length;
        totalSets = exercises.reduce((acc: number, ex: any) => acc + (ex.sets?.length || 0), 0);
      } catch {
        // ignore parse error
      }

      return {
        id: s.id,
        name: s.name,
        user: s.user,
        startedAt: s.startedAt.toISOString(),
        endedAt: s.endedAt.toISOString(),
        durationSeconds: s.durationSeconds,
        exerciseCount,
        totalSets,
        isCompleted: s.isCompleted
      };
    });

    res.json({
      success: true,
      sessions: formatted
    });
  } catch (error: any) {
    console.error("Admin workouts list error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch workouts." });
  }
});

/**
 * GET /api/admin/system
 * Returns database table stats and SystemConfig values
 */
adminRouter.get("/system", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const [
      configs,
      userCount,
      sessionCount,
      templateCount,
      stepCount,
      foodCount,
      measCount,
      prCount,
      globalExerciseCount
    ] = await Promise.all([
      prisma.systemConfig.findMany(),
      prisma.user.count(),
      prisma.workoutSession.count(),
      prisma.workoutTemplate.count(),
      prisma.dailyStepLog.count(),
      prisma.foodLog.count(),
      prisma.measurementLog.count(),
      prisma.personalRecord.count(),
      prisma.globalExercise.count()
    ]);

    const memoryUsage = process.memoryUsage();

    const maskedConfigs = configs.map(c => ({
      ...c,
      value: c.key.toUpperCase().includes("API_KEY") ? maskApiKey(c.value) : c.value
    }));

    const dbUrl = process.env.DATABASE_URL || "";
    const dbTarget = dbUrl.startsWith("mysql://")
      ? dbUrl.replace(/mysql:\/\/[^@]+@/, "")
      : "localhost:3306/yourgymbro";

    res.json({
      success: true,
      configs: maskedConfigs,
      database: {
        provider: "mysql",
        file: dbTarget,
        tableCounts: {
          users: userCount,
          workoutSessions: sessionCount,
          workoutTemplates: templateCount,
          dailyStepLogs: stepCount,
          foodLogs: foodCount,
          measurements: measCount,
          personalRecords: prCount,
          globalExercises: globalExerciseCount
        }
      },
      server: {
        platform: os.platform(),
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
        memoryRssMb: Math.round(memoryUsage.rss / (1024 * 1024)),
        memoryHeapUsedMb: Math.round(memoryUsage.heapUsed / (1024 * 1024)),
        cpuCores: os.cpus().length
      }
    });
  } catch (error: any) {
    console.error("Admin system info error:", error);
    res.status(500).json({ error: error.message || "Failed to load system info." });
  }
});

/**
 * POST /api/admin/system/config
 * Sets or updates a system configuration key-value
 */
adminRouter.post("/system/config", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { key, value, description } = req.body;

    if (!key || typeof key !== "string") {
      res.status(400).json({ error: "Configuration key is required." });
      return;
    }

    const saved = await prisma.systemConfig.upsert({
      where: { key: key.trim() },
      create: {
        key: key.trim(),
        value: String(value ?? ""),
        description: description || null
      },
      update: {
        value: String(value ?? ""),
        description: description !== undefined ? description : undefined
      }
    });

    res.json({
      success: true,
      config: saved
    });
  } catch (error: any) {
    console.error("Admin update config error:", error);
    res.status(500).json({ error: error.message || "Failed to update configuration." });
  }
});

// ─── API Keys & AI Integrations Management ──────────────────────────────────

/**
 * GET /api/admin/api-keys
 * Returns masked status for server-managed API keys so admins can configure them cleanly.
 */
adminRouter.get("/api-keys", async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const [geminiKey, geminiModel, elevenKey, elevenVoiceId] = await Promise.all([
      getSystemConfigValue(CONFIG_KEYS.GEMINI_API_KEY),
      getSystemConfigValue(CONFIG_KEYS.GEMINI_MODEL, DEFAULT_GEMINI_MODEL),
      getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_API_KEY),
      getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_VOICE_ID, DEFAULT_ELEVENLABS_VOICE_ID),
    ]);

    res.json({
      success: true,
      apiKeys: {
        gemini: {
          configured: Boolean(geminiKey),
          masked: maskApiKey(geminiKey),
          model: geminiModel,
        },
        elevenLabs: {
          configured: Boolean(elevenKey),
          masked: maskApiKey(elevenKey),
          voiceId: elevenVoiceId,
        },
      },
    });
  } catch (error: any) {
    console.error("Get admin API keys error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch API key status." });
  }
});

/**
 * POST /api/admin/api-keys
 * Saves server-wide API keys into SystemConfig (applied immediately for all users).
 */
adminRouter.post("/api-keys", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      geminiApiKey,
      geminiModel,
      clearGeminiKey,
      elevenLabsApiKey,
      elevenLabsVoiceId,
      clearElevenLabsKey,
    } = req.body;

    if (clearGeminiKey) {
      await setSystemConfigValue(CONFIG_KEYS.GEMINI_API_KEY, "");
    } else if (typeof geminiApiKey === "string" && geminiApiKey.trim()) {
      await setSystemConfigValue(
        CONFIG_KEYS.GEMINI_API_KEY,
        geminiApiKey,
        "Google Gemini API Key shared across all app AI features"
      );
    }

    if (typeof geminiModel === "string" && geminiModel.trim()) {
      await setSystemConfigValue(
        CONFIG_KEYS.GEMINI_MODEL,
        geminiModel,
        "Preferred Google Gemini model"
      );
    }

    if (clearElevenLabsKey) {
      await setSystemConfigValue(CONFIG_KEYS.ELEVENLABS_API_KEY, "");
    } else if (typeof elevenLabsApiKey === "string" && elevenLabsApiKey.trim()) {
      await setSystemConfigValue(
        CONFIG_KEYS.ELEVENLABS_API_KEY,
        elevenLabsApiKey,
        "ElevenLabs API Key for ultra-realistic coach voice TTS"
      );
    }

    if (typeof elevenLabsVoiceId === "string" && elevenLabsVoiceId.trim()) {
      await setSystemConfigValue(
        CONFIG_KEYS.ELEVENLABS_VOICE_ID,
        elevenLabsVoiceId,
        "Default ElevenLabs Voice ID"
      );
    }

    const [geminiKey, activeModel, elevenKey, activeVoiceId] = await Promise.all([
      getSystemConfigValue(CONFIG_KEYS.GEMINI_API_KEY),
      getSystemConfigValue(CONFIG_KEYS.GEMINI_MODEL, DEFAULT_GEMINI_MODEL),
      getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_API_KEY),
      getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_VOICE_ID, DEFAULT_ELEVENLABS_VOICE_ID),
    ]);

    res.json({
      success: true,
      message: "API settings saved and active for all users.",
      apiKeys: {
        gemini: {
          configured: Boolean(geminiKey),
          masked: maskApiKey(geminiKey),
          model: activeModel,
        },
        elevenLabs: {
          configured: Boolean(elevenKey),
          masked: maskApiKey(elevenKey),
          voiceId: activeVoiceId,
        },
      },
    });
  } catch (error: any) {
    console.error("Save admin API keys error:", error);
    res.status(500).json({ error: error.message || "Failed to save API keys." });
  }
});

/**
 * POST /api/admin/api-keys/test
 * Verifies the configured Gemini or ElevenLabs API key is valid.
 */
adminRouter.post("/api-keys/test", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { provider = "gemini" } = req.body;

    if (provider === "elevenlabs") {
      const key = await getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_API_KEY);
      if (!key) {
        res.status(400).json({ error: "No ElevenLabs API key is saved yet." });
        return;
      }
      const resp = await fetch("https://api.elevenlabs.io/v1/user", {
        headers: { "xi-api-key": key },
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => "");
        res.status(400).json({ error: `ElevenLabs verification failed (${resp.status}): ${errText}` });
        return;
      }
      res.json({ success: true, message: "ElevenLabs API key is valid and connected!" });
      return;
    }

    const data = await callServerGeminiWithFallback({
      contents: [{ parts: [{ text: "Reply with the exact word OK." }] }],
    });
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    res.json({
      success: true,
      message: `Gemini API key is valid and responding (${reply.trim().slice(0, 40)}).`,
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message || "API key verification failed." });
  }
});

// ─── Global Exercise Catalog Management ─────────────────────────────────────

function normalizeStringList(val: any, fallback: string[] = []): string[] {
  if (Array.isArray(val)) {
    return val.map(v => String(v).trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(/[\n,]+/)
      .map(v => v.trim())
      .filter(Boolean);
  }
  return fallback;
}

function buildGlobalExercisePayload(body: any) {
  const name = String(body.name || "").trim();
  const category = String(body.category || "Chest").trim();
  const equipment = String(body.equipment || "Barbell").trim();

  const bodyParts = normalizeStringList(body.bodyParts, [category]);
  const targetMuscles = normalizeStringList(body.targetMuscles, []);
  const secondaryMuscles = normalizeStringList(body.secondaryMuscles, []);
  const equipments = normalizeStringList(body.equipments, [equipment]);
  const instructions = Array.isArray(body.instructions)
    ? body.instructions.map((s: any) => String(s).trim()).filter(Boolean)
    : typeof body.instructions === "string"
    ? body.instructions.split("\n").map((s: string) => s.trim()).filter(Boolean)
    : ["Perform with controlled form and full range of motion."];
  const tips = normalizeStringList(body.tips, []);
  const tags = normalizeStringList(body.tags, [category.toLowerCase(), equipment.toLowerCase()]);

  const validDifficulties = ["Beginner", "Intermediate", "Advanced"];
  const difficulty = validDifficulties.includes(body.difficulty) ? body.difficulty : "Intermediate";

  return {
    name,
    category,
    bodyPartsJson: JSON.stringify(bodyParts.length ? bodyParts : [category]),
    targetMusclesJson: JSON.stringify(targetMuscles),
    secondaryMusclesJson: JSON.stringify(secondaryMuscles),
    equipmentsJson: JSON.stringify(equipments.length ? equipments : [equipment]),
    equipment,
    difficulty,
    exerciseType: String(body.exerciseType || "Compound").trim(),
    isUnilateral: Boolean(body.isUnilateral),
    isBodyweight: Boolean(body.isBodyweight),
    gifUrl: String(body.gifUrl || "").trim(),
    videoUrl: body.videoUrl ? String(body.videoUrl).trim() : null,
    instructionsJson: JSON.stringify(
      instructions.length ? instructions : ["Perform with controlled form and full range of motion."]
    ),
    tipsJson: JSON.stringify(tips),
    tagsJson: JSON.stringify(tags),
  };
}

/**
 * GET /api/admin/exercises
 * Lists all admin-added global exercises.
 */
adminRouter.get("/exercises", async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const items = await prisma.globalExercise.findMany({
      orderBy: { createdAt: "desc" },
    });
    res.json({
      success: true,
      exercises: items.map(serializeGlobalExercise),
    });
  } catch (error: any) {
    console.error("Admin list exercises error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch global exercises." });
  }
});

/**
 * POST /api/admin/exercises
 * Creates a new global exercise reflected across all user accounts.
 */
adminRouter.post("/exercises", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const data = buildGlobalExercisePayload(req.body);
    if (!data.name) {
      res.status(400).json({ error: "Exercise name is required." });
      return;
    }

    const existing = await prisma.globalExercise.findFirst({
      where: { name: data.name },
    });
    if (existing) {
      res.status(409).json({ error: `A global exercise named '${data.name}' already exists.` });
      return;
    }

    const exerciseId = `ADMIN_EX_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const created = await prisma.globalExercise.create({
      data: {
        exerciseId,
        ...data,
      },
    });

    res.status(201).json({
      success: true,
      exercise: serializeGlobalExercise(created),
      message: `Exercise '${created.name}' added and published to all users.`,
    });
  } catch (error: any) {
    console.error("Admin create exercise error:", error);
    res.status(500).json({ error: error.message || "Failed to create exercise." });
  }
});

/**
 * PUT /api/admin/exercises/:id
 * Updates an existing global exercise by database id or exerciseId.
 */
adminRouter.put("/exercises/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const data = buildGlobalExercisePayload(req.body);
    if (!data.name) {
      res.status(400).json({ error: "Exercise name is required." });
      return;
    }

    const target = await prisma.globalExercise.findFirst({
      where: {
        OR: [{ id }, { exerciseId: id }],
      },
    });
    if (!target) {
      res.status(404).json({ error: "Global exercise not found." });
      return;
    }

    const updated = await prisma.globalExercise.update({
      where: { id: target.id },
      data,
    });

    res.json({
      success: true,
      exercise: serializeGlobalExercise(updated),
      message: `Exercise '${updated.name}' updated.`,
    });
  } catch (error: any) {
    console.error("Admin update exercise error:", error);
    res.status(500).json({ error: error.message || "Failed to update exercise." });
  }
});

/**
 * DELETE /api/admin/exercises/:id
 * Deletes a global exercise by database id or exerciseId.
 */
adminRouter.delete("/exercises/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const target = await prisma.globalExercise.findFirst({
      where: {
        OR: [{ id }, { exerciseId: id }],
      },
    });
    if (!target) {
      res.status(404).json({ error: "Global exercise not found." });
      return;
    }

    await prisma.globalExercise.delete({ where: { id: target.id } });
    res.json({
      success: true,
      message: `Exercise '${target.name}' deleted.`,
    });
  } catch (error: any) {
    console.error("Admin delete exercise error:", error);
    res.status(500).json({ error: error.message || "Failed to delete exercise." });
  }
});

// ─── User Detail Inspection & Password Reset ────────────────────────────────

function safeParseJson<T = any>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * GET /api/admin/users/:id
 * Returns deep-dive account details, workouts, steps, food logs, PRs, and measurements.
 */
adminRouter.get("/users/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        profile: true,
        workouts: { orderBy: { startedAt: "desc" }, take: 20 },
        stepLogs: { orderBy: { date: "desc" }, take: 14 },
        foodLogs: { orderBy: { createdAt: "desc" }, take: 25 },
        prs: { orderBy: { estimatedOneRepMax: "desc" }, take: 15 },
        measurements: { orderBy: { date: "desc" }, take: 10 },
      },
    });

    if (!user) {
      res.status(404).json({ error: "User account not found." });
      return;
    }

    const bodyWeightLogs = safeParseJson(user.profile?.bodyWeightLogsJson, []);
    const unlockedAchievements = safeParseJson(user.profile?.unlockedAchievementsJson, []);
    const customExercises = safeParseJson(user.profile?.customExercisesJson, []);

    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      },
      profile: user.profile
        ? {
            height: user.profile.height,
            weight: user.profile.weight,
            heightUnit: user.profile.heightUnit,
            weightUnit: user.profile.weightUnit,
            fitnessGoal: user.profile.fitnessGoal,
            gender: user.profile.gender,
            coachName: user.profile.coachName,
            coachPersonality: user.profile.coachPersonality,
            gymName: user.profile.gymName,
            dailyStepGoal: user.profile.dailyStepGoal,
            dailyCalorieGoal: user.profile.dailyCalorieGoal,
            achievementsCount: Array.isArray(unlockedAchievements) ? unlockedAchievements.length : 0,
            customExercisesCount: Array.isArray(customExercises) ? customExercises.length : 0,
            bodyWeightLogsCount: Array.isArray(bodyWeightLogs) ? bodyWeightLogs.length : 0,
          }
        : null,
      workouts: user.workouts.map(w => {
        const exList = safeParseJson(w.exercisesJson, []);
        const totalSets = Array.isArray(exList)
          ? exList.reduce((acc: number, ex: any) => acc + (ex.sets?.length || 0), 0)
          : 0;
        return {
          id: w.id,
          name: w.name,
          startedAt: w.startedAt.toISOString(),
          durationSeconds: w.durationSeconds,
          exerciseCount: Array.isArray(exList) ? exList.length : 0,
          totalSets,
          isCompleted: w.isCompleted,
        };
      }),
      stepLogs: user.stepLogs.map(sl => ({
        date: sl.date,
        steps: sl.steps,
        goal: sl.goal,
        distanceKm: sl.distanceKm,
        caloriesBurned: sl.caloriesBurned,
      })),
      foodLogs: user.foodLogs.map(fl => ({
        id: fl.id,
        date: fl.date,
        mealType: fl.mealType,
        foodName: fl.foodName,
        calories: fl.calories,
        protein: fl.protein,
        carbs: fl.carbs,
        fat: fl.fat,
      })),
      prs: user.prs,
      measurements: user.measurements,
    });
  } catch (error: any) {
    console.error("Admin inspect user error:", error);
    res.status(500).json({ error: error.message || "Failed to inspect user details." });
  }
});

/**
 * POST /api/admin/users/:id/reset-password
 * Resets a user's password as an administrator.
 */
adminRouter.post("/users/:id/reset-password", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
      res.status(400).json({ error: "New password must be at least 6 characters long." });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true } });
    if (!user) {
      res.status(404).json({ error: "User account not found." });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id },
      data: { passwordHash },
    });

    res.json({
      success: true,
      message: `Password reset successfully for ${user.name} (${user.email}).`,
    });
  } catch (error: any) {
    console.error("Admin reset password error:", error);
    res.status(500).json({ error: error.message || "Failed to reset password." });
  }
});

// ─── Official Global Preset Workout Templates ───────────────────────────────

interface PickerExerciseItem {
  id: string | number;
  exerciseId: string;
  name: string;
  category: string;
  equipment: string;
}

const LEGACY_ID_NAMES: Record<string, number> = {
  "barbell bench press": 1,
  "dumbbell incline press": 2,
  "dumbbell fly": 3,
  "barbell row": 4,
  "dumbbell single-arm row": 5,
  "bodyweight pull-up": 6,
  "barbell overhead press": 7,
  "dumbbell lateral raise": 8,
  "dumbbell rear delt fly": 9,
  "barbell curl": 10,
  "dumbbell hammer curl": 11,
  "ez bar preacher curl": 12,
  "barbell close grip press": 13,
  "ez bar skull crusher": 14,
  "cable pushdown": 15,
  "barbell back squat": 16,
  "dumbbell bulgarian split squat": 17,
  "machine leg extension": 18,
  "barbell romanian deadlift": 19,
  "machine lying leg curl": 20,
  "barbell hip thrust": 21,
  "kettlebell swing": 22,
  "machine standing calf raise": 23,
  "bodyweight crunch": 24,
  "bodyweight leg raise": 25,
  "bodyweight plank": 26,
  "bodyweight russian twist": 27,
  "cable woodchopper": 28,
  "bodyweight extension": 29,
  "barbell good morning": 30,
};

let cachedBuiltInExercises: PickerExerciseItem[] | null = null;

function getBuiltInExerciseCatalog(): PickerExerciseItem[] {
  if (cachedBuiltInExercises) return cachedBuiltInExercises;

  const dir = path.join(process.cwd(), "public", "assets", "exercises");
  const seen = new Set<string>();
  const list: PickerExerciseItem[] = [];

  if (!fs.existsSync(dir)) {
    cachedBuiltInExercises = [];
    return [];
  }

  const files = fs.readdirSync(dir).filter(f => f.endsWith(".json")).sort((a, b) => {
    if (a === "exercisedb_full.json") return 1;
    if (b === "exercisedb_full.json") return -1;
    return a.localeCompare(b);
  });

  for (const file of files) {
    try {
      const items = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      if (!Array.isArray(items)) continue;
      for (const ex of items) {
        const name = String(ex.name || "").trim();
        if (!name) continue;
        const norm = name.toLowerCase();
        if (seen.has(norm)) continue;
        seen.add(norm);
        const exId = String(ex.exerciseId || ex.id || norm);
        const legacyId = LEGACY_ID_NAMES[norm];
        list.push({
          id: legacyId !== undefined ? legacyId : exId,
          exerciseId: exId,
          name,
          category: String((Array.isArray(ex.bodyParts) && ex.bodyParts[0]) || ex.category || "General"),
          equipment: String((Array.isArray(ex.equipments) && ex.equipments[0]) || ex.equipment || "None"),
        });
      }
    } catch {
      // ignore malformed json file
    }
  }

  cachedBuiltInExercises = list;
  return list;
}

/**
 * GET /api/admin/exercise-picker?q=...
 * Searches both admin global exercises and built-in exercises for the Preset Routine Builder.
 */
adminRouter.get("/exercise-picker", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const globalItems = await prisma.globalExercise.findMany({ orderBy: { createdAt: "desc" } });
    const mappedGlobal: PickerExerciseItem[] = globalItems.map(g => ({
      id: g.exerciseId,
      exerciseId: g.exerciseId,
      name: g.name,
      category: g.category,
      equipment: g.equipment,
    }));

    const combined = [...mappedGlobal, ...getBuiltInExerciseCatalog()];
    const filtered = q
      ? combined.filter(
          item =>
            item.name.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.equipment.toLowerCase().includes(q)
        )
      : combined;

    res.json({
      success: true,
      exercises: filtered.slice(0, 40),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to search exercises." });
  }
});

/**
 * GET /api/admin/templates
 * Lists all official global preset workout templates.
 */
adminRouter.get("/templates", async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const presets = await prisma.workoutTemplate.findMany({
      where: { isGlobalPreset: true },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      success: true,
      templates: presets.map(t => ({
        id: t.id,
        name: t.name,
        description: t.description || "",
        exercises: safeParseJson(t.exercisesJson, []),
        isGlobalPreset: true,
        createdAt: t.createdAt.toISOString(),
      })),
    });
  } catch (error: any) {
    console.error("Admin list templates error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch official templates." });
  }
});

function normalizePresetExercises(rawExercises: any) {
  if (!Array.isArray(rawExercises)) return [];
  return rawExercises
    .filter(ex => ex && (ex.exerciseId !== undefined || ex.name))
    .map((ex, idx) => {
      const setsCount = Math.max(1, Math.min(12, Number(ex.setsCount) || (Array.isArray(ex.sets) ? ex.sets.length : 3)));
      const reps = Math.max(1, Number(ex.reps) || (Array.isArray(ex.sets) && ex.sets[0]?.reps) || 10);
      const weight = Math.max(0, Number(ex.weight) || (Array.isArray(ex.sets) && ex.sets[0]?.weight) || 0);
      const restSeconds = Math.max(0, Number(ex.restSeconds) || (Array.isArray(ex.sets) && ex.sets[0]?.restSeconds) || 90);

      const sets = Array.isArray(ex.sets) && ex.sets.length > 0 && !ex.setsCount
        ? ex.sets
        : Array.from({ length: setsCount }, (_, sIdx) => ({
            id: `preset-set-${Date.now()}-${idx}-${sIdx}`,
            reps,
            weight,
            restSeconds,
          }));

      return {
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName || ex.name || undefined,
        sets,
      };
    });
}

/**
 * POST /api/admin/templates
 * Creates a new official global preset workout template visible to all users.
 */
adminRouter.post("/templates", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, description, exercises } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "Preset routine name is required." });
      return;
    }

    const normalizedExercises = normalizePresetExercises(exercises);
    if (normalizedExercises.length === 0) {
      res.status(400).json({ error: "Add at least one exercise to the preset routine." });
      return;
    }

    const id = `preset-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const created = await prisma.workoutTemplate.create({
      data: {
        id,
        userId: null,
        name: name.trim(),
        description: description ? String(description).trim() : null,
        exercisesJson: JSON.stringify(normalizedExercises),
        isGlobalPreset: true,
      },
    });

    res.status(201).json({
      success: true,
      template: {
        id: created.id,
        name: created.name,
        description: created.description || "",
        exercises: normalizedExercises,
        isGlobalPreset: true,
        createdAt: created.createdAt.toISOString(),
      },
      message: `Official preset routine '${created.name}' published to all users.`,
    });
  } catch (error: any) {
    console.error("Admin create template error:", error);
    res.status(500).json({ error: error.message || "Failed to publish preset routine." });
  }
});

/**
 * PUT /api/admin/templates/:id
 * Updates an existing official global preset workout template.
 */
adminRouter.put("/templates/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, description, exercises } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "Preset routine name is required." });
      return;
    }

    const target = await prisma.workoutTemplate.findUnique({ where: { id } });
    if (!target || !target.isGlobalPreset) {
      res.status(404).json({ error: "Official preset routine not found." });
      return;
    }

    const normalizedExercises = normalizePresetExercises(exercises);
    if (normalizedExercises.length === 0) {
      res.status(400).json({ error: "Add at least one exercise to the preset routine." });
      return;
    }

    const updated = await prisma.workoutTemplate.update({
      where: { id },
      data: {
        name: name.trim(),
        description: description ? String(description).trim() : null,
        exercisesJson: JSON.stringify(normalizedExercises),
      },
    });

    res.json({
      success: true,
      template: {
        id: updated.id,
        name: updated.name,
        description: updated.description || "",
        exercises: normalizedExercises,
        isGlobalPreset: true,
        createdAt: updated.createdAt.toISOString(),
      },
      message: `Official preset routine '${updated.name}' updated.`,
    });
  } catch (error: any) {
    console.error("Admin update template error:", error);
    res.status(500).json({ error: error.message || "Failed to update preset routine." });
  }
});

/**
 * DELETE /api/admin/templates/:id
 * Deletes an official global preset workout template.
 */
adminRouter.delete("/templates/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const target = await prisma.workoutTemplate.findUnique({ where: { id } });
    if (!target || !target.isGlobalPreset) {
      res.status(404).json({ error: "Official preset routine not found." });
      return;
    }

    await prisma.workoutTemplate.delete({ where: { id } });
    res.json({
      success: true,
      message: `Official preset routine '${target.name}' deleted.`,
    });
  } catch (error: any) {
    console.error("Admin delete template error:", error);
    res.status(500).json({ error: error.message || "Failed to delete preset routine." });
  }
});

