import type { GlobalExercise } from "@prisma/client";

function parseJsonArray(raw: string | null | undefined, fallback: string[] = []): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Serializes a Prisma GlobalExercise row into the client Exercise format.
 */
export function serializeGlobalExercise(ex: GlobalExercise) {
  const bodyParts = parseJsonArray(ex.bodyPartsJson, [ex.category]);
  const targetMuscles = parseJsonArray(ex.targetMusclesJson, []);
  const secondaryMuscles = parseJsonArray(ex.secondaryMusclesJson, []);
  const equipments = parseJsonArray(ex.equipmentsJson, [ex.equipment]);
  const instructions = parseJsonArray(ex.instructionsJson, ["Perform with controlled form."]);
  const tips = parseJsonArray(ex.tipsJson, []);
  const tags = parseJsonArray(ex.tagsJson, []);

  return {
    dbId: ex.id,
    id: ex.exerciseId,
    exerciseId: ex.exerciseId,
    name: ex.name,
    category: ex.category,
    bodyParts,
    targetMuscles,
    subcategory: targetMuscles,
    secondaryMuscles,
    equipments,
    equipment: ex.equipment,
    difficulty: ex.difficulty as "Beginner" | "Intermediate" | "Advanced",
    exerciseType: ex.exerciseType,
    isUnilateral: ex.isUnilateral,
    isBodyweight: ex.isBodyweight,
    gifUrl: ex.gifUrl || "",
    videoUrl: ex.videoUrl || undefined,
    instructions,
    tips,
    tags,
    isCustom: false,
    isAdminGlobal: true,
    createdAt: ex.createdAt.toISOString(),
    updatedAt: ex.updatedAt.toISOString(),
  };
}
