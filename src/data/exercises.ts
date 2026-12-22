import { Exercise } from "../types";
import chestExercises from "../../public/assets/exercises/chest.json";
import backExercises from "../../public/assets/exercises/back.json";
import shouldersExercises from "../../public/assets/exercises/shoulders.json";
import bicepsExercises from "../../public/assets/exercises/biceps.json";
import tricepsExercises from "../../public/assets/exercises/triceps.json";
import forearmsExercises from "../../public/assets/exercises/forearms.json";
import absCoreExercises from "../../public/assets/exercises/abs_core.json";
import quadricepsExercises from "../../public/assets/exercises/quadriceps.json";
import hamstringsExercises from "../../public/assets/exercises/hamstrings.json";
import glutesExercises from "../../public/assets/exercises/glutes.json";
import calvesExercises from "../../public/assets/exercises/calves.json";
import cardioExercises from "../../public/assets/exercises/cardio.json";
import mobilityExercises from "../../public/assets/exercises/mobility.json";
import stretchingExercises from "../../public/assets/exercises/stretching.json";
import fullBodyExercises from "../../public/assets/exercises/full_body.json";

const allExercisesData = [
  ...chestExercises,
  ...backExercises,
  ...shouldersExercises,
  ...bicepsExercises,
  ...tricepsExercises,
  ...forearmsExercises,
  ...absCoreExercises,
  ...quadricepsExercises,
  ...hamstringsExercises,
  ...glutesExercises,
  ...calvesExercises,
  ...cardioExercises,
  ...mobilityExercises,
  ...stretchingExercises,
  ...fullBodyExercises
];


export const SUBCATEGORIES_MAP: Record<string, string[]> = {
  "Chest": ["Pectoralis Major", "Upper Pectoralis Major", "Lower Pectoralis Major", "Inner Pectoralis Major"],
  "Back": ["Latissimus Dorsi", "Erectors", "Trapezius", "Rhomboids", "Grip Muscles"],
  "Shoulders": ["Anterior Deltoid", "Lateral Deltoid", "Rear Deltoid"],
  "Arms": ["Biceps Brachii", "Biceps Brachii Long Head", "Biceps Brachii Short Head", "Brachialis", "Brachioradialis", "Triceps Brachii", "Triceps Brachii Long Head", "Triceps Brachii Lateral Head", "Wrist Flexors", "Wrist Extensors", "Forearms"],
  "Legs": ["Quadriceps", "Hamstrings", "Glutes", "Posterior Chain", "Calves", "Gastrocnemius", "Soleus"],
  "Core": ["Rectus Abdominis", "Lower Rectus Abdominis", "Transverse Abdominis", "Obliques", "Erectors", "Lower Back", "Spinal Extensors"],
  "Cardio": ["Cardiovascular System"],
  "Other": ["Hips and Thoracic Spine", "Hips and Ankles", "Spine", "Hamstrings", "Quadriceps", "Spinal Extensors", "Abs", "Full Body Power", "Shoulders", "Posterior Chain", "Core and Grip"]
};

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
  "barbell Romanian deadlift": 19,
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
  "barbell good morning": 30
};

import fullExerciseDbData from "../../public/assets/exercises/exercisedb_full.json";
import { resolveExerciseImageOrGifUrl, mapFullExerciseDbJsonItem } from "./exerciseDbMapper";

// Base curated seed exercises mapped and deduplicated by normalized name
const uniqueBaseMap = new Map<string, Exercise>();

(allExercisesData as any[]).forEach(ex => {
  const normName = ex.name.toLowerCase().trim();
  const legacyId = LEGACY_ID_NAMES[normName];
  const finalGifUrl = resolveExerciseImageOrGifUrl(ex.name, ex.gifUrl);

  const mappedEx: Exercise = {
    ...ex,
    id: legacyId !== undefined ? legacyId : ex.exerciseId,
    category: ex.bodyParts[0],
    subcategory: ex.targetMuscles,
    equipment: ex.equipments[0],
    gifUrl: finalGifUrl
  };

  if (!uniqueBaseMap.has(normName)) {
    uniqueBaseMap.set(normName, mappedEx);
  } else {
    const existing = uniqueBaseMap.get(normName)!;
    const mergedBodyParts = Array.from(new Set([...(existing.bodyParts || []), ...(mappedEx.bodyParts || [])]));
    uniqueBaseMap.set(normName, {
      ...existing,
      bodyParts: mergedBodyParts
    });
  }
});

const baseSeedExercises: Exercise[] = Array.from(uniqueBaseMap.values());

// Map full 870+ ExerciseDB catalog
const mappedFullDbExercises: Exercise[] = (fullExerciseDbData as any[]).map(mapFullExerciseDbJsonItem);

// Combine and deduplicate against ExerciseDB catalog by normalized name
const existingNamesSet = new Set(baseSeedExercises.map(e => e.name.toLowerCase().trim()));
const additionalDbExercises = mappedFullDbExercises.filter(e => !existingNamesSet.has(e.name.toLowerCase().trim()));

export const SEED_EXERCISES: Exercise[] = [
  ...baseSeedExercises,
  ...additionalDbExercises
];

export const COMMON_MUSCLE_NAMES: Record<string, string> = {
  // Chest
  "Pectoralis Major": "Middle Chest",
  "Upper Pectoralis Major": "Upper Chest",
  "Lower Pectoralis Major": "Lower Chest",
  "Inner Pectoralis Major": "Inner Chest",
  // Back
  "Latissimus Dorsi": "Lats",
  "Erectors": "Lower Back (Spine)",
  "Trapezius": "Traps",
  "Rhomboids": "Upper Back",
  "Grip Muscles": "Grip Strength",
  // Shoulders
  "Anterior Deltoid": "Front Shoulder",
  "Lateral Deltoid": "Side Shoulder",
  "Rear Deltoid": "Rear Shoulder",
  // Arms
  "Biceps Brachii": "Biceps",
  "Biceps Brachii Long Head": "Outer Bicep",
  "Biceps Brachii Short Head": "Inner Bicep",
  "Brachialis": "Outer Arm",
  "Brachioradialis": "Forearm (Top)",
  "Triceps Brachii": "Triceps",
  "Triceps Brachii Long Head": "Triceps (Back)",
  "Triceps Brachii Lateral Head": "Triceps (Outer)",
  "Wrist Flexors": "Forearm (Underside)",
  "Wrist Extensors": "Forearm (Topsurface)",
  // Core
  "Rectus Abdominis": "Abs",
  "Lower Rectus Abdominis": "Lower Abs",
  "Transverse Abdominis": "Deep Core",
  "Obliques": "Obliques (Sides)",
  "Spinal Extensors": "Lower Back (Spine)",
  // Legs
  "Quadriceps": "Quads",
  "Hamstrings": "Hamstrings",
  "Glutes": "Glutes (Butt)",
  "Soleus": "Calf (Lower)",
  "Gastrocnemius": "Calf (Upper)"
};

export const getCommonMuscleName = (muscle: string): string => {
  return COMMON_MUSCLE_NAMES[muscle] || muscle;
};

/**
 * Maps an exercise's category, bodyParts, targetMuscles, subcategory, or name
 * to the core primary muscle groups ("Arms", "Chest", "Back", "Shoulders", "Legs", "Core", "Other").
 * Ensures Biceps + Triceps + Forearms are properly grouped into "Arms".
 */
export function getPrimaryMuscleGroup(ex: {
  category?: number | string;
  bodyParts?: string[];
  targetMuscles?: string[];
  subcategory?: string | string[];
  name?: string;
} | undefined): string {
  if (!ex) return "Other";

  const categoryStr = String(ex.category || "").toLowerCase();
  const bodyPartsList = (ex.bodyParts || []).map(b => String(b).toLowerCase());
  const bodyPartsStr = bodyPartsList.join(" ");
  const targetMusclesStr = (ex.targetMuscles || []).map(t => String(t).toLowerCase()).join(" ");
  const subcatStr = (
    Array.isArray(ex.subcategory) ? ex.subcategory.join(" ") : String(ex.subcategory || "")
  ).toLowerCase();
  const nameStr = String(ex.name || "").toLowerCase();

  const muscleText = `${categoryStr} ${bodyPartsStr} ${targetMusclesStr} ${subcatStr} ${nameStr}`.toLowerCase();

  // 1. SHOULDERS (Category "Shoulders" or Target Muscle "Deltoid" / "Rotator Cuff")
  if (
    categoryStr === "shoulders" ||
    bodyPartsList.includes("shoulders") ||
    bodyPartsList.includes("shoulder") ||
    muscleText.includes("deltoid") ||
    muscleText.includes("rotator cuff")
  ) {
    return "Shoulders";
  }

  // 2. CHEST (Category "Chest" or Target Muscle "Pectoralis")
  if (
    categoryStr === "chest" ||
    bodyPartsList.includes("chest") ||
    muscleText.includes("pectoral")
  ) {
    return "Chest";
  }

  // 3. BACK (Category "Back" or Target Muscle "Latissimus", "Rhomboid", "Erectors", "Trapezius")
  if (
    categoryStr === "back" ||
    bodyPartsList.includes("back") ||
    muscleText.includes("latissimus") ||
    muscleText.includes("lats") ||
    muscleText.includes("rhomboid") ||
    (muscleText.includes("trapezius") && !bodyPartsList.includes("shoulders")) ||
    muscleText.includes("erector")
  ) {
    return "Back";
  }

  // 4. ARMS (Category "Arms", "Biceps", "Triceps", "Forearms" or Target Muscle "Biceps", "Triceps", "Brachialis", "Brachioradialis", "Wrist Flexors/Extensors")
  if (
    categoryStr === "arms" ||
    categoryStr === "biceps" ||
    categoryStr === "triceps" ||
    categoryStr === "forearms" ||
    bodyPartsList.includes("biceps") ||
    bodyPartsList.includes("triceps") ||
    bodyPartsList.includes("forearms") ||
    bodyPartsList.includes("arms") ||
    muscleText.includes("bicep") ||
    muscleText.includes("tricep") ||
    muscleText.includes("forearm") ||
    muscleText.includes("brachialis") ||
    muscleText.includes("brachioradialis") ||
    muscleText.includes("wrist flexor") ||
    muscleText.includes("wrist extensor")
  ) {
    return "Arms";
  }

  // 5. LEGS (Category "Legs", "Quadriceps", "Hamstrings", "Glutes", "Calves" or Target Muscle "Quads", "Gastrocnemius", "Soleus", "Adductor", "Abductor")
  if (
    categoryStr === "legs" ||
    categoryStr === "quadriceps" ||
    categoryStr === "hamstrings" ||
    categoryStr === "glutes" ||
    categoryStr === "calves" ||
    bodyPartsList.includes("legs") ||
    bodyPartsList.includes("quadriceps") ||
    bodyPartsList.includes("hamstrings") ||
    bodyPartsList.includes("glutes") ||
    bodyPartsList.includes("calves") ||
    muscleText.includes("quad") ||
    muscleText.includes("hamstring") ||
    muscleText.includes("glute") ||
    muscleText.includes("calf") ||
    muscleText.includes("calves") ||
    muscleText.includes("gastrocnemius") ||
    muscleText.includes("soleus") ||
    muscleText.includes("adductor") ||
    muscleText.includes("abductor")
  ) {
    return "Legs";
  }

  // 6. CORE (Category "Core", "Abs" or Target Muscle "Rectus Abdominis", "Obliques", "Transverse Abdominis")
  if (
    categoryStr === "core" ||
    categoryStr === "abs" ||
    bodyPartsList.includes("core") ||
    bodyPartsList.includes("abs") ||
    muscleText.includes("abdominis") ||
    muscleText.includes("oblique")
  ) {
    return "Core";
  }

  return "Other";
}

