import { Exercise } from "../types";
import fullExerciseDbJson from "../../public/assets/exercises/exercisedb_full.json";

export interface RawExerciseDbItem {
  id: string;
  name: string;
  bodyPart: string;
  equipment: string;
  gifUrl?: string;
  target: string;
  secondaryMuscles?: string[];
  instructions?: string[];
}

// Dynamically construct full 870+ ExerciseDB CDN image map
export const FULL_EXERCISE_DB_MAP: Record<string, string> = {};
(fullExerciseDbJson as any[]).forEach(item => {
  if (item.name && item.images && item.images[0]) {
    const normKey = item.name.toLowerCase().trim();
    const safePath = encodeURI(item.images[0]);
    FULL_EXERCISE_DB_MAP[normKey] = `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${safePath}`;
  }
});

/**
 * Resolves the best available working image/GIF URL for any exercise.
 */
export function resolveExerciseImageOrGifUrl(name: string, currentUrl?: string): string {
  const norm = (name || "").toLowerCase().trim();

  // If currentUrl is already a working http/https URL, keep it
  if (currentUrl && (currentUrl.startsWith("http://") || currentUrl.startsWith("https://"))) {
    return currentUrl;
  }

  // Check dynamic ExerciseDB map
  if (FULL_EXERCISE_DB_MAP[norm]) {
    return FULL_EXERCISE_DB_MAP[norm];
  }

  // Check fuzzy matches in FULL_EXERCISE_DB_MAP
  const matchKey = Object.keys(FULL_EXERCISE_DB_MAP).find(k => k.includes(norm) || norm.includes(k));
  if (matchKey) {
    return FULL_EXERCISE_DB_MAP[matchKey];
  }

  return currentUrl || "";
}

// ExerciseDB CDN GIF mappings for popular exercises
export const EXERCISEDB_GIF_MAP: Record<string, string> = {
  "barbell bench press": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Bench_Press_-_Medium_Grip/0.jpg",
  "close-grip bench press": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Bench_Press_-_Medium_Grip/0.jpg",
  "incline barbell bench press": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Incline_Bench_Press/0.jpg",
  "decline barbell bench press": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Decline_Bench_Press/0.jpg",
  "dumbbell bench press": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Bench_Press/0.jpg",
  "dumbbell incline press": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Incline_Bench_Press/0.jpg",
  "dumbbell fly": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Dumbbell_Flyes/0.jpg",
  "cable chest fly": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Cable_Crossover/0.jpg",
  "push-up": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Push-Ups/0.jpg",
  "barbell row": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Bent_Over_Barbell_Row/0.jpg",
  "dumbbell single-arm row": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/One-Arm_Dumbbell_Row/0.jpg",
  "lat pulldown": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Wide-Grip_Lat_Pulldown/0.jpg",
  "pull-up": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Pullups/0.jpg",
  "chin-up": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Chin-Up/0.jpg",
  "barbell overhead press": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Standing_Palms-In_Dumbbell_Press/0.jpg",
  "dumbbell lateral raise": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Side_Lateral_Raise/0.jpg",
  "dumbbell rear delt fly": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Seated_Bent-Over_Rear_Delt_Raise/0.jpg",
  "barbell curl": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Curl/0.jpg",
  "dumbbell hammer curl": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Alternate_Hammer_Curl/0.jpg",
  "ez bar preacher curl": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Preacher_Curl/0.jpg",
  "cable pushdown": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Triceps_Pushdown/0.jpg",
  "ez bar skull crusher": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Lying_Triceps_Extension/0.jpg",
  "barbell back squat": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Full_Squat/0.jpg",
  "dumbbell bulgarian split squat": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Single_Leg_Split_Squat/0.jpg",
  "machine leg extension": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Leg_Extensions/0.jpg",
  "barbell romanian deadlift": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Romanian_Deadlift/0.jpg",
  "machine lying leg curl": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Lying_Leg_Curls/0.jpg",
  "barbell hip thrust": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Barbell_Hip_Thrust/0.jpg",
  "machine standing calf raise": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Standing_Calf_Raises/0.jpg",
  "bodyweight crunch": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Crunches/0.jpg",
  "bodyweight leg raise": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Flat_Bench_Lying_Leg_Raise/0.jpg",
  "bodyweight plank": "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Plank/0.jpg"
};

// Map ExerciseDB body parts to GymBro core body part categories
const BODY_PART_MAP: Record<string, string> = {
  "chest": "Chest",
  "back": "Back",
  "shoulders": "Shoulders",
  "upper arms": "Arms",
  "lower arms": "Arms",
  "upper legs": "Legs",
  "lower legs": "Legs",
  "waist": "Core",
  "cardio": "Cardio",
  "neck": "Shoulders"
};

// Map ExerciseDB target muscles to GymBro target muscle taxonomy
const TARGET_MUSCLE_MAP: Record<string, string> = {
  "abs": "Rectus Abdominis",
  "abductors": "Glutes",
  "adductors": "Quadriceps",
  "biceps": "Biceps Brachii",
  "calves": "Calves",
  "cardiovascular system": "Cardiovascular System",
  "delts": "Lateral Deltoid",
  "forearms": "Forearms",
  "glutes": "Glutes",
  "hamstrings": "Hamstrings",
  "lats": "Latissimus Dorsi",
  "levator scapulae": "Trapezius",
  "pectorals": "Pectoralis Major",
  "quads": "Quadriceps",
  "serratus anterior": "Obliques",
  "spine": "Erectors",
  "traps": "Trapezius",
  "triceps": "Triceps Brachii",
  "upper back": "Rhomboids"
};

// Map ExerciseDB equipment to GymBro equipment taxonomy
const EQUIPMENT_MAP: Record<string, string> = {
  "assisted": "Machine",
  "band": "Resistance Band",
  "barbell": "Barbell",
  "body weight": "Bodyweight",
  "bosu ball": "Other",
  "cable": "Cable",
  "dumbbell": "Dumbbell",
  "elliptical machine": "Machine",
  "ez barbell": "EZ Barbell",
  "hammer": "Machine",
  "kettlebell": "Kettlebell",
  "leverage machine": "Machine",
  "medicine ball": "Medicine Ball",
  "olympic barbell": "Barbell",
  "resistance band": "Resistance Band",
  "roller": "Other",
  "rope": "Cable",
  "skierg machine": "Machine",
  "sled machine": "Machine",
  "smith machine": "Smith Machine",
  "stability ball": "Other",
  "stationary bike": "Machine",
  "stepmill machine": "Machine",
  "trap bar": "Barbell",
  "weighted": "Weighted",
  "wheel roller": "Bodyweight"
};

// Helper to capitalize words
export function capitalize(str: string): string {
  if (!str) return "";
  return str
    .split(" ")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Maps a raw ExerciseDB item into a full GymBro Exercise object, preserving 100% of fields.
 */
export function mapExerciseDbToGymBro(raw: RawExerciseDbItem): Exercise {
  const normName = capitalize(raw.name);
  const primaryBodyPart = BODY_PART_MAP[raw.bodyPart.toLowerCase()] || "Other";
  const primaryTarget = TARGET_MUSCLE_MAP[raw.target.toLowerCase()] || capitalize(raw.target);
  const primaryEquipment = EQUIPMENT_MAP[raw.equipment.toLowerCase()] || capitalize(raw.equipment);

  const mappedSecondary = (raw.secondaryMuscles || []).map(m => TARGET_MUSCLE_MAP[m.toLowerCase()] || capitalize(m));
  const isBodyweight = raw.equipment.toLowerCase().includes("body weight") || raw.equipment.toLowerCase() === "assisted";
  
  const lowerName = raw.name.toLowerCase();
  const isUnilateral = lowerName.includes("single") || lowerName.includes("one arm") || lowerName.includes("alternate") || lowerName.includes("single leg");

  // Determine exercise mechanic & movement pattern
  const isCompound = mappedSecondary.length > 0 || ["Barbell", "Dumbbell", "Smith Machine", "Bodyweight"].includes(primaryEquipment);
  const exerciseType = isCompound ? "Compound" : "Isolation";
  const mechanic = exerciseType;

  // Infer movement pattern & force type
  let forceType = "Push";
  if (lowerName.includes("pull") || lowerName.includes("row") || lowerName.includes("curl") || raw.bodyPart === "back") {
    forceType = "Pull";
  } else if (lowerName.includes("hold") || lowerName.includes("plank")) {
    forceType = "Static";
  }

  let movementPattern = "Compound Movement";
  if (lowerName.includes("press") || lowerName.includes("push")) {
    movementPattern = lowerName.includes("overhead") ? "Vertical Push" : "Horizontal Push";
  } else if (lowerName.includes("pull") || lowerName.includes("row") || lowerName.includes("chin")) {
    movementPattern = lowerName.includes("row") ? "Horizontal Pull" : "Vertical Pull";
  } else if (lowerName.includes("squat") || lowerName.includes("lunge")) {
    movementPattern = "Squat";
  } else if (lowerName.includes("deadlift") || lowerName.includes("hinge") || lowerName.includes("hip thrust")) {
    movementPattern = "Hinge";
  }

  // Difficulty estimation
  let difficulty: "Beginner" | "Intermediate" | "Advanced" = "Intermediate";
  if (isBodyweight || primaryEquipment === "Machine") {
    difficulty = "Beginner";
  } else if (["Barbell", "Olympic Barbell", "Kettlebell"].includes(primaryEquipment) || isCompound) {
    difficulty = "Intermediate";
  }

  // Resolve GIF URL from ExerciseDB CDN or fallback mirror
  let gifUrl = raw.gifUrl || EXERCISEDB_GIF_MAP[lowerName] || "";
  if (!gifUrl && raw.id) {
    const paddedId = String(raw.id).padStart(4, "0");
    gifUrl = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/${paddedId}/0.jpg`;
  }

  return {
    exerciseId: `EDB_${raw.id}`,
    id: `EDB_${raw.id}`,
    name: normName,
    bodyParts: [primaryBodyPart],
    category: primaryBodyPart,
    targetMuscles: [primaryTarget],
    secondaryMuscles: mappedSecondary,
    subcategory: [primaryTarget],
    equipments: [primaryEquipment],
    equipment: primaryEquipment,
    difficulty,
    exerciseType,
    movementPattern,
    forceType,
    mechanic,
    isUnilateral,
    isBodyweight,
    gifUrl,
    videoUrl: "",
    instructions: raw.instructions && raw.instructions.length > 0
      ? raw.instructions
      : [
          `Position yourself properly with the ${primaryEquipment}.`,
          `Engage your core and focus on contracting your ${primaryTarget}.`,
          `Perform the movement with controlled tempo through a full range of motion.`,
          `Exhale on exertion and inhale during the eccentric return.`
        ],
    tips: [
      `Maintain a firm grip and neutral spine.`,
      `Focus on mind-muscle connection with your ${primaryTarget}.`
    ],
    commonMistakes: [
      `Using momentum instead of controlled muscle contraction.`,
      `Rushing through the movement without full range of motion.`
    ],
    alternatives: [],
    tags: [
      primaryBodyPart.toLowerCase(),
      primaryTarget.toLowerCase(),
      primaryEquipment.toLowerCase(),
      exerciseType.toLowerCase()
    ],
    isCustom: false,
    ai: {
      fatigueScore: isCompound ? 6 : 3,
      recoveryHours: isCompound ? 36 : 24,
      skillLevel: difficulty === "Beginner" ? 1 : difficulty === "Intermediate" ? 2 : 3,
      jointStress: isCompound ? "Medium" : "Low",
      spineLoad: lowerName.includes("squat") || lowerName.includes("deadlift") ? "High" : "Low",
      recommendedRest: isCompound ? 120 : 60
    }
  };
}

/**
 * Maps items directly from the full 870+ ExerciseDB json format into GymBro Exercise schema.
 */
export function mapFullExerciseDbJsonItem(item: any): Exercise {
  const normName = capitalize(item.name || "");
  const primaryMuscleRaw = (item.primaryMuscles && item.primaryMuscles[0]) || "";
  const primaryTarget = TARGET_MUSCLE_MAP[primaryMuscleRaw.toLowerCase()] || capitalize(primaryMuscleRaw || "Target");
  
  // Primary Body Part mapping based on primary muscles
  let primaryBodyPart = "Other";
  const pLow = primaryMuscleRaw.toLowerCase();
  if (["chest", "pectorals"].some(m => pLow.includes(m))) primaryBodyPart = "Chest";
  else if (["lats", "latissimus", "traps", "trapezius", "rhomboids", "back", "lower back", "spine", "middle back"].some(m => pLow.includes(m))) primaryBodyPart = "Back";
  else if (["delts", "deltoid", "shoulders", "neck"].some(m => pLow.includes(m))) primaryBodyPart = "Shoulders";
  else if (["biceps", "triceps", "forearms", "brachialis", "wrist"].some(m => pLow.includes(m))) primaryBodyPart = "Arms";
  else if (["quads", "quadriceps", "hamstrings", "glutes", "calves", "adductors", "abductors"].some(m => pLow.includes(m))) primaryBodyPart = "Legs";
  else if (["abs", "abdominals", "obliques", "core"].some(m => pLow.includes(m))) primaryBodyPart = "Core";

  const rawEq = item.equipment || "bodyweight";
  const primaryEquipment = EQUIPMENT_MAP[rawEq.toLowerCase()] || capitalize(rawEq);

  const mappedSecondary = (item.secondaryMuscles || []).map((m: string) => TARGET_MUSCLE_MAP[m.toLowerCase()] || capitalize(m));
  const isBodyweight = rawEq.toLowerCase().includes("body") || rawEq.toLowerCase() === "none";
  
  const lowerName = (item.name || "").toLowerCase();
  const isUnilateral = lowerName.includes("single") || lowerName.includes("one arm") || lowerName.includes("alternate") || lowerName.includes("single leg");

  const mechanic = item.mechanic || (mappedSecondary.length > 0 ? "compound" : "isolation");
  const exerciseType = capitalize(mechanic);

  let forceType = item.force ? capitalize(item.force) : "Push";
  let movementPattern = "Compound Movement";
  if (lowerName.includes("press") || lowerName.includes("push")) {
    movementPattern = lowerName.includes("overhead") ? "Vertical Push" : "Horizontal Push";
  } else if (lowerName.includes("pull") || lowerName.includes("row") || lowerName.includes("chin")) {
    movementPattern = lowerName.includes("row") ? "Horizontal Pull" : "Vertical Pull";
  } else if (lowerName.includes("squat") || lowerName.includes("lunge")) {
    movementPattern = "Squat";
  } else if (lowerName.includes("deadlift") || lowerName.includes("hinge") || lowerName.includes("hip thrust")) {
    movementPattern = "Hinge";
  }

  let difficulty: "Beginner" | "Intermediate" | "Advanced" = "Intermediate";
  if (item.level === "beginner") difficulty = "Beginner";
  else if (item.level === "advanced") difficulty = "Advanced";

  // Construct high definition demonstration image/gif URL
  let gifUrl = EXERCISEDB_GIF_MAP[lowerName] || "";
  if (!gifUrl && item.images && item.images.length > 0) {
    const rawPath = item.images[0];
    const safePath = encodeURI(rawPath);
    gifUrl = `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${safePath}`;
  }

  return {
    exerciseId: `EDB_${item.id || normName.replace(/\s+/g, "_")}`,
    id: `EDB_${item.id || normName.replace(/\s+/g, "_")}`,
    name: normName,
    bodyParts: [primaryBodyPart],
    category: primaryBodyPart,
    targetMuscles: [primaryTarget],
    secondaryMuscles: mappedSecondary,
    subcategory: [primaryTarget],
    equipments: [primaryEquipment],
    equipment: primaryEquipment,
    difficulty,
    exerciseType,
    movementPattern,
    forceType,
    mechanic: exerciseType,
    isUnilateral,
    isBodyweight,
    gifUrl,
    videoUrl: "",
    instructions: item.instructions && item.instructions.length > 0 ? item.instructions : [
      `Setup with ${primaryEquipment}.`,
      `Contract ${primaryTarget} with control.`,
      `Exhale on effort.`
    ],
    tips: [`Keep core tight and posture solid.`],
    commonMistakes: [`Using momentum instead of controlled motion.`],
    alternatives: [],
    tags: [primaryBodyPart.toLowerCase(), primaryTarget.toLowerCase(), primaryEquipment.toLowerCase()],
    isCustom: false,
    ai: {
      fatigueScore: mechanic === "compound" ? 6 : 3,
      recoveryHours: mechanic === "compound" ? 36 : 24,
      skillLevel: difficulty === "Beginner" ? 1 : difficulty === "Intermediate" ? 2 : 3,
      jointStress: mechanic === "compound" ? "Medium" : "Low",
      spineLoad: lowerName.includes("squat") || lowerName.includes("deadlift") ? "High" : "Low",
      recommendedRest: mechanic === "compound" ? 120 : 60
    }
  };
}
