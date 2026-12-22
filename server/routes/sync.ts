import { Router, Response } from "express";
import { prisma } from "../db";
import { verifyToken, AuthenticatedRequest } from "../middleware/auth";
import { serializeGlobalExercise } from "../utils/exerciseSerializer";

export const syncRouter = Router();

// Protect all sync routes with JWT authentication
syncRouter.use(verifyToken);

/**
 * Helper to safely parse JSON strings
 */
function safeJsonParse<T = any>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

/**
 * GET /api/sync/pull
 * Fetches all user data from the cloud database to restore/hydrate the client.
 */
syncRouter.get("/pull", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    // 1. Fetch user & profile
    const userRecord = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true }
    });
    const profileRecord = userRecord?.profile;

    // 2. Fetch workout history
    const dbSessions = await prisma.workoutSession.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" }
    });

    const history = dbSessions.map(s => ({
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

    // 3. Fetch templates (user templates + global presets)
    const dbTemplates = await prisma.workoutTemplate.findMany({
      where: {
        OR: [
          { userId },
          { isGlobalPreset: true }
        ]
      },
      orderBy: { createdAt: "desc" }
    });

    const templates = dbTemplates.map(t => ({
      id: t.id,
      name: t.name,
      description: t.description || undefined,
      exercises: safeJsonParse(t.exercisesJson, []),
      isGlobalPreset: t.isGlobalPreset,
      createdAt: t.createdAt.toISOString()
    }));

    // 4. Fetch personal records
    const dbPRs = await prisma.personalRecord.findMany({
      where: { userId },
      orderBy: { date: "desc" }
    });

    const personalRecords = dbPRs.map(pr => ({
      id: pr.id,
      exerciseId: pr.exerciseId,
      exerciseName: pr.exerciseName,
      weight: pr.weight,
      reps: pr.reps,
      estimatedOneRepMax: pr.estimatedOneRepMax,
      date: pr.date
    }));

    // 5. Fetch step logs
    const dbStepLogs = await prisma.dailyStepLog.findMany({
      where: { userId },
      orderBy: { date: "desc" }
    });

    const stepLogs = dbStepLogs.map(sl => ({
      date: sl.date,
      steps: sl.steps,
      goal: sl.goal,
      distanceKm: sl.distanceKm,
      caloriesBurned: sl.caloriesBurned,
      activeMinutes: sl.activeMinutes,
      hourlySteps: safeJsonParse(sl.hourlyStepsJson, {})
    }));

    // 6. Fetch food logs & saved meals
    const dbFoodLogs = await prisma.foodLog.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" }
    });

    const foodLogs: Record<string, any> = {};
    for (const fl of dbFoodLogs) {
      if (!foodLogs[fl.date]) {
        foodLogs[fl.date] = {
          date: fl.date,
          totalCalories: 0,
          items: []
        };
      }
      foodLogs[fl.date].items.push({
        id: fl.id,
        name: fl.foodName,
        mealType: fl.mealType,
        calories: fl.calories,
        protein: fl.protein,
        carbs: fl.carbs,
        fat: fl.fat,
        portionSize: fl.portionSize || undefined,
        healthScore: fl.healthScore || undefined,
        imageUrl: fl.imageUrl || undefined,
        loggedAt: fl.createdAt.toISOString()
      });
      foodLogs[fl.date].totalCalories += fl.calories;
    }

    const dbSavedMeals = await prisma.savedMeal.findMany({
      where: { userId }
    });

    const savedMeals = dbSavedMeals.map(sm => ({
      id: sm.id,
      name: sm.name,
      mealType: sm.mealType,
      portionSize: sm.portionSize || undefined,
      calories: sm.calories,
      protein: sm.protein,
      carbs: sm.carbs,
      fat: sm.fat
    }));

    // 7. Fetch measurement logs
    const dbMeasurements = await prisma.measurementLog.findMany({
      where: { userId },
      orderBy: { date: "desc" }
    });

    const measurementLogs = dbMeasurements.map(m => ({
      id: m.id,
      date: m.date,
      neck: m.neck ?? undefined,
      shoulder: m.shoulder ?? undefined,
      chest: m.chest ?? undefined,
      waist: m.waist ?? undefined,
      hips: m.hips ?? undefined,
      bicep: m.bicep ?? undefined,
      thigh: m.thigh ?? undefined,
      calf: m.calf ?? undefined
    }));

    // 8. Fetch admin-published global exercises
    const dbGlobalExercises = await prisma.globalExercise.findMany({
      orderBy: { createdAt: "desc" }
    });
    const globalExercises = dbGlobalExercises.map(serializeGlobalExercise);

    // Extract weekly planner, goals, body weight logs, achievements, and custom exercises stored in profile
    const weeklyPlanner = safeJsonParse(profileRecord?.weeklyPlannerJson, null);
    const goals = safeJsonParse(profileRecord?.goalsJson, null);
    const bodyWeightLogs = safeJsonParse(profileRecord?.bodyWeightLogsJson, []);
    const unlockedAchievements = safeJsonParse(profileRecord?.unlockedAchievementsJson, []);
    const customExercises = safeJsonParse(profileRecord?.customExercisesJson, []);

    res.json({
      success: true,
      lastSyncedAt: new Date().toISOString(),
      profile: profileRecord ? {
        name: userRecord?.name || req.user?.name || "User",
        avatarUrl: profileRecord.avatarUrl || undefined,
        height: profileRecord.height,
        weight: profileRecord.weight,
        heightUnit: profileRecord.heightUnit,
        weightUnit: profileRecord.weightUnit,
        fitnessGoal: profileRecord.fitnessGoal,
        gender: profileRecord.gender,
        coachName: profileRecord.coachName,
        coachPersonality: profileRecord.coachPersonality,
        gymName: profileRecord.gymName || undefined,
        gymLatitude: profileRecord.gymLatitude ?? undefined,
        gymLongitude: profileRecord.gymLongitude ?? undefined,
        gymRadiusMeters: profileRecord.gymRadiusMeters,
        dailyStepGoal: profileRecord.dailyStepGoal,
        dailyCalorieGoal: profileRecord.dailyCalorieGoal,
        isCompleted: profileRecord.isCompleted
      } : null,
      history,
      templates,
      personalRecords,
      stepLogs,
      foodLogs,
      savedMeals,
      measurementLogs,
      globalExercises,
      weeklyPlanner,
      goals,
      bodyWeightLogs,
      unlockedAchievements,
      customExercises
    });
  } catch (error: any) {
    console.error("Sync pull error:", error);
    res.status(500).json({ error: error.message || "Failed to pull cloud data." });
  }
});

/**
 * POST /api/sync/push
 * Uploads and merges client data into the cloud database.
 */
syncRouter.post("/push", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const {
      profile,
      history,
      templates,
      personalRecords,
      stepLogs,
      foodLogs,
      savedMeals,
      measurementLogs,
      weeklyPlanner,
      goals,
      bodyWeightLogs,
      unlockedAchievements,
      customExercises
    } = req.body;

    const counts = {
      workouts: 0,
      templates: 0,
      stepLogs: 0,
      foodLogs: 0,
      savedMeals: 0
    };

    // 1. Sync Profile & Preferences
    if (profile) {
      await prisma.profile.upsert({
        where: { userId },
        create: {
          userId,
          height: Number(profile.height) || 175,
          weight: Number(profile.weight) || 70,
          heightUnit: profile.heightUnit || "cm",
          weightUnit: profile.weightUnit || "kg",
          fitnessGoal: profile.fitnessGoal || "General",
          gender: profile.gender || "Male",
          avatarUrl: profile.avatarUrl || null,
          coachName: profile.coachName || "GymBro AI",
          coachPersonality: profile.coachPersonality || "Casual",
          gymName: profile.gymName || null,
          gymLatitude: profile.gymLatitude ?? null,
          gymLongitude: profile.gymLongitude ?? null,
          gymRadiusMeters: Number(profile.gymRadiusMeters) || 100,
          dailyStepGoal: Number(profile.dailyStepGoal) || 10000,
          dailyCalorieGoal: Number(profile.dailyCalorieGoal) || 2200,
          weeklyPlannerJson: weeklyPlanner ? JSON.stringify(weeklyPlanner) : null,
          goalsJson: goals ? JSON.stringify(goals) : null,
          bodyWeightLogsJson: Array.isArray(bodyWeightLogs) ? JSON.stringify(bodyWeightLogs) : null,
          unlockedAchievementsJson: Array.isArray(unlockedAchievements) ? JSON.stringify(unlockedAchievements) : null,
          customExercisesJson: Array.isArray(customExercises) ? JSON.stringify(customExercises) : null,
          isCompleted: true
        },
        update: {
          height: Number(profile.height) || undefined,
          weight: Number(profile.weight) || undefined,
          heightUnit: profile.heightUnit || undefined,
          weightUnit: profile.weightUnit || undefined,
          fitnessGoal: profile.fitnessGoal || undefined,
          gender: profile.gender || undefined,
          avatarUrl: profile.avatarUrl !== undefined ? profile.avatarUrl : undefined,
          coachName: profile.coachName || undefined,
          coachPersonality: profile.coachPersonality || undefined,
          gymName: profile.gymName !== undefined ? profile.gymName : undefined,
          gymLatitude: profile.gymLatitude !== undefined ? profile.gymLatitude : undefined,
          gymLongitude: profile.gymLongitude !== undefined ? profile.gymLongitude : undefined,
          gymRadiusMeters: profile.gymRadiusMeters !== undefined ? Number(profile.gymRadiusMeters) : undefined,
          dailyStepGoal: profile.dailyStepGoal !== undefined ? Number(profile.dailyStepGoal) : undefined,
          dailyCalorieGoal: profile.dailyCalorieGoal !== undefined ? Number(profile.dailyCalorieGoal) : undefined,
          weeklyPlannerJson: weeklyPlanner ? JSON.stringify(weeklyPlanner) : undefined,
          goalsJson: goals ? JSON.stringify(goals) : undefined,
          bodyWeightLogsJson: Array.isArray(bodyWeightLogs) ? JSON.stringify(bodyWeightLogs) : undefined,
          unlockedAchievementsJson: Array.isArray(unlockedAchievements) ? JSON.stringify(unlockedAchievements) : undefined,
          customExercisesJson: Array.isArray(customExercises) ? JSON.stringify(customExercises) : undefined,
        }
      });

      // Update User name if provided in profile
      if (profile.name && profile.name.trim()) {
        await prisma.user.update({
          where: { id: userId },
          data: { name: profile.name.trim() }
        });
      }
    }

    // 2. Sync Workout Sessions
    if (Array.isArray(history) && history.length > 0) {
      for (const session of history) {
        if (!session.id || !session.name) continue;
        const startedDate = new Date(session.startedAt || Date.now());
        const endedDate = new Date(session.endedAt || Date.now());

        await prisma.workoutSession.upsert({
          where: { id: session.id },
          create: {
            id: session.id,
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
        counts.workouts++;
      }
    }

    // 3. Sync Workout Templates (skip global official presets so users never overwrite admin presets)
    if (Array.isArray(templates) && templates.length > 0) {
      for (const template of templates) {
        if (!template.id || !template.name || template.isGlobalPreset) continue;

        const existingTmpl = await prisma.workoutTemplate.findUnique({
          where: { id: template.id },
          select: { isGlobalPreset: true }
        });
        if (existingTmpl?.isGlobalPreset) continue;

        await prisma.workoutTemplate.upsert({
          where: { id: template.id },
          create: {
            id: template.id,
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
        counts.templates++;
      }
    }

    // 4. Sync Personal Records
    if (Array.isArray(personalRecords) && personalRecords.length > 0) {
      for (const pr of personalRecords) {
        if (!pr.exerciseId || !pr.exerciseName) continue;
        const prId = pr.id || `${userId}_pr_${pr.exerciseId}`;

        await prisma.personalRecord.upsert({
          where: { id: prId },
          create: {
            id: prId,
            userId,
            exerciseId: String(pr.exerciseId),
            exerciseName: pr.exerciseName,
            weight: Number(pr.weight) || 0,
            reps: Number(pr.reps) || 0,
            estimatedOneRepMax: Number(pr.estimatedOneRepMax) || 0,
            date: pr.date || new Date().toISOString().split("T")[0]
          },
          update: {
            exerciseName: pr.exerciseName,
            weight: Number(pr.weight) || 0,
            reps: Number(pr.reps) || 0,
            estimatedOneRepMax: Number(pr.estimatedOneRepMax) || 0,
            date: pr.date || new Date().toISOString().split("T")[0]
          }
        });
      }
    }

    // 5. Sync Step Logs
    if (Array.isArray(stepLogs) && stepLogs.length > 0) {
      for (const log of stepLogs) {
        if (!log.date) continue;

        await prisma.dailyStepLog.upsert({
          where: {
            userId_date: {
              userId,
              date: log.date
            }
          },
          create: {
            userId,
            date: log.date,
            steps: Number(log.steps) || 0,
            goal: Number(log.goal) || 10000,
            distanceKm: Number(log.distanceKm) || 0,
            caloriesBurned: Math.round(Number(log.caloriesBurned)) || 0,
            activeMinutes: Math.round(Number(log.activeMinutes)) || 0,
            hourlyStepsJson: log.hourlySteps ? JSON.stringify(log.hourlySteps) : null
          },
          update: {
            steps: Number(log.steps) || undefined,
            goal: Number(log.goal) || undefined,
            distanceKm: Number(log.distanceKm) || undefined,
            caloriesBurned: Math.round(Number(log.caloriesBurned)) || undefined,
            activeMinutes: Math.round(Number(log.activeMinutes)) || undefined,
            hourlyStepsJson: log.hourlySteps ? JSON.stringify(log.hourlySteps) : undefined
          }
        });
        counts.stepLogs++;
      }
    }

    // 6. Sync Food Logs
    if (foodLogs && typeof foodLogs === "object") {
      for (const [date, dailyLog] of Object.entries<any>(foodLogs)) {
        if (!dailyLog || !Array.isArray(dailyLog.items)) continue;
        for (const item of dailyLog.items) {
          if (!item.name || !item.calories) continue;
          const itemId = item.id || `food_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

          await prisma.foodLog.upsert({
            where: { id: itemId },
            create: {
              id: itemId,
              userId,
              date,
              mealType: item.mealType || "Snack",
              foodName: item.name,
              portionSize: item.portionSize || null,
              calories: Math.round(Number(item.calories)) || 0,
              protein: Math.round(Number(item.protein)) || 0,
              carbs: Math.round(Number(item.carbs)) || 0,
              fat: Math.round(Number(item.fat)) || 0,
              healthScore: item.healthScore ? Number(item.healthScore) : null,
              imageUrl: item.imageUrl || null
            },
            update: {
              mealType: item.mealType || "Snack",
              foodName: item.name,
              portionSize: item.portionSize || null,
              calories: Math.round(Number(item.calories)) || 0,
              protein: Math.round(Number(item.protein)) || 0,
              carbs: Math.round(Number(item.carbs)) || 0,
              fat: Math.round(Number(item.fat)) || 0
            }
          });
          counts.foodLogs++;
        }
      }
    }

    // 7. Sync Saved Meals
    if (Array.isArray(savedMeals) && savedMeals.length > 0) {
      for (const meal of savedMeals) {
        if (!meal.name) continue;
        const mealId = meal.id || `meal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        await prisma.savedMeal.upsert({
          where: { id: mealId },
          create: {
            id: mealId,
            userId,
            name: meal.name,
            mealType: meal.mealType || "Snack",
            portionSize: meal.portionSize || null,
            calories: Math.round(Number(meal.calories)) || 0,
            protein: Math.round(Number(meal.protein)) || 0,
            carbs: Math.round(Number(meal.carbs)) || 0,
            fat: Math.round(Number(meal.fat)) || 0
          },
          update: {
            name: meal.name,
            mealType: meal.mealType || "Snack",
            portionSize: meal.portionSize || null,
            calories: Math.round(Number(meal.calories)) || 0,
            protein: Math.round(Number(meal.protein)) || 0,
            carbs: Math.round(Number(meal.carbs)) || 0,
            fat: Math.round(Number(meal.fat)) || 0
          }
        });
        counts.savedMeals++;
      }
    }

    // 8. Sync Measurement Logs
    if (Array.isArray(measurementLogs) && measurementLogs.length > 0) {
      for (const m of measurementLogs) {
        if (!m.date) continue;
        const measId = m.id || `${userId}_meas_${m.date}`;

        await prisma.measurementLog.upsert({
          where: { id: measId },
          create: {
            id: measId,
            userId,
            date: m.date,
            neck: m.neck ? Number(m.neck) : null,
            shoulder: m.shoulder ? Number(m.shoulder) : null,
            chest: m.chest ? Number(m.chest) : null,
            waist: m.waist ? Number(m.waist) : null,
            hips: m.hips ? Number(m.hips) : null,
            bicep: m.bicep ? Number(m.bicep) : null,
            thigh: m.thigh ? Number(m.thigh) : null,
            calf: m.calf ? Number(m.calf) : null
          },
          update: {
            neck: m.neck !== undefined ? Number(m.neck) : undefined,
            shoulder: m.shoulder !== undefined ? Number(m.shoulder) : undefined,
            chest: m.chest !== undefined ? Number(m.chest) : undefined,
            waist: m.waist !== undefined ? Number(m.waist) : undefined,
            hips: m.hips !== undefined ? Number(m.hips) : undefined,
            bicep: m.bicep !== undefined ? Number(m.bicep) : undefined,
            thigh: m.thigh !== undefined ? Number(m.thigh) : undefined,
            calf: m.calf !== undefined ? Number(m.calf) : undefined
          }
        });
      }
    }

    res.json({
      success: true,
      lastSyncedAt: new Date().toISOString(),
      syncedCounts: counts
    });
  } catch (error: any) {
    console.error("Sync push error:", error);
    res.status(500).json({ error: error.message || "Failed to push cloud data." });
  }
});

