import { Router, Response } from "express";
import { prisma } from "../db";
import { verifyToken, AuthenticatedRequest } from "../middleware/auth";

export const nutritionRouter = Router();

nutritionRouter.use(verifyToken);

/**
 * GET /api/nutrition/logs?date=YYYY-MM-DD
 */
nutritionRouter.get("/logs", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { date } = req.query;

    const whereClause: any = { userId };
    if (date && typeof date === "string") {
      whereClause.date = date;
    }

    const items = await prisma.foodLog.findMany({
      where: whereClause,
      orderBy: { createdAt: "asc" }
    });

    const parsed = items.map(item => ({
      id: item.id,
      name: item.foodName,
      mealType: item.mealType,
      portionSize: item.portionSize || undefined,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      healthScore: item.healthScore || undefined,
      imageUrl: item.imageUrl || undefined,
      loggedAt: item.createdAt.toISOString()
    }));

    res.json(parsed);
  } catch (error: any) {
    console.error("Get food logs error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch food logs." });
  }
});

/**
 * POST /api/nutrition/logs
 */
nutritionRouter.post("/logs", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { date, item } = req.body;

    if (!date || !item || !item.name) {
      res.status(400).json({ error: "Date and food item details are required." });
      return;
    }

    const saved = await prisma.foodLog.create({
      data: {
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
      }
    });

    res.status(201).json({
      success: true,
      item: {
        id: saved.id,
        name: saved.foodName,
        mealType: saved.mealType,
        portionSize: saved.portionSize || undefined,
        calories: saved.calories,
        protein: saved.protein,
        carbs: saved.carbs,
        fat: saved.fat,
        loggedAt: saved.createdAt.toISOString()
      }
    });
  } catch (error: any) {
    console.error("Save food item error:", error);
    res.status(500).json({ error: error.message || "Failed to save food item." });
  }
});

/**
 * DELETE /api/nutrition/logs/:date/:id
 */
nutritionRouter.delete("/logs/:date/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    await prisma.foodLog.deleteMany({
      where: { id, userId }
    });

    res.json({ success: true, message: "Food log item deleted." });
  } catch (error: any) {
    console.error("Delete food item error:", error);
    res.status(500).json({ error: error.message || "Failed to delete food log item." });
  }
});

/**
 * GET /api/nutrition/saved-meals
 */
nutritionRouter.get("/saved-meals", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const meals = await prisma.savedMeal.findMany({
      where: { userId }
    });

    const parsed = meals.map(m => ({
      id: m.id,
      name: m.name,
      mealType: m.mealType,
      portionSize: m.portionSize || undefined,
      calories: m.calories,
      protein: m.protein,
      carbs: m.carbs,
      fat: m.fat
    }));

    res.json(parsed);
  } catch (error: any) {
    console.error("Get saved meals error:", error);
    res.status(500).json({ error: error.message || "Failed to fetch saved meals." });
  }
});

/**
 * POST /api/nutrition/saved-meals
 */
nutritionRouter.post("/saved-meals", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { meal } = req.body;

    if (!meal || !meal.name) {
      res.status(400).json({ error: "Meal name is required." });
      return;
    }

    const mealId = meal.id || `meal-${Date.now()}`;

    const saved = await prisma.savedMeal.upsert({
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

    res.status(201).json({
      success: true,
      meal: {
        id: saved.id,
        name: saved.name,
        mealType: saved.mealType,
        portionSize: saved.portionSize || undefined,
        calories: saved.calories,
        protein: saved.protein,
        carbs: saved.carbs,
        fat: saved.fat
      }
    });
  } catch (error: any) {
    console.error("Save meal error:", error);
    res.status(500).json({ error: error.message || "Failed to save meal." });
  }
});

/**
 * DELETE /api/nutrition/saved-meals/:id
 */
nutritionRouter.delete("/saved-meals/:id", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { id } = req.params;

    await prisma.savedMeal.deleteMany({
      where: { id, userId }
    });

    res.json({ success: true, message: "Saved meal deleted." });
  } catch (error: any) {
    console.error("Delete saved meal error:", error);
    res.status(500).json({ error: error.message || "Failed to delete saved meal." });
  }
});

