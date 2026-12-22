export interface MobilityStretch {
  id: string;
  name: string;
  targetMuscles: string[];
  type: "warmup" | "cooldown" | "both";
  durationSeconds: number;
  instructions: string;
  iconName: string;
  focusArea: string;
}

export const MOBILITY_STRETCHES: MobilityStretch[] = [
  // ── WARM-UP DYNAMIC STRETCHES ──
  {
    id: "m-1",
    name: "90/90 Hip Swivels",
    targetMuscles: ["Legs", "Hips", "Glutes"],
    type: "warmup",
    durationSeconds: 45,
    instructions: "Sit on the floor with knees bent at 90-degree angles. Smoothly rotate knees left to right to mobilize hip joints.",
    iconName: "RotateCcw",
    focusArea: "Hip Mobility & Glutes"
  },
  {
    id: "m-2",
    name: "Arm Circles & Hugs",
    targetMuscles: ["Chest", "Shoulders", "Arms"],
    type: "warmup",
    durationSeconds: 45,
    instructions: "Perform 10 forward arm circles, 10 backward circles, then hug arms across chest dynamically.",
    iconName: "RefreshCw",
    focusArea: "Shoulder Rotator Cuff & Chest"
  },
  {
    id: "m-3",
    name: "World's Greatest Stretch",
    targetMuscles: ["Legs", "Back", "Hips", "Core"],
    type: "warmup",
    durationSeconds: 60,
    instructions: "Step into a deep lunge, place inside hand on floor, rotate opposite hand to ceiling. Alternate sides.",
    iconName: "Zap",
    focusArea: "Thoracic Spine & Hip Flexors"
  },
  {
    id: "m-4",
    name: "Band Dislocates / Broomstick Pass-Throughs",
    targetMuscles: ["Shoulders", "Chest", "Back"],
    type: "warmup",
    durationSeconds: 45,
    instructions: "Hold band or stick wide. Pass smoothly over head to lower back and return without bending elbows.",
    iconName: "Activity",
    focusArea: "Anterior Shoulder & Pec Minor"
  },
  {
    id: "m-5",
    name: "Bodyweight Goblet Prying Squats",
    targetMuscles: ["Legs", "Hips", "Core"],
    type: "warmup",
    durationSeconds: 60,
    instructions: "Sink into deep bodyweight squat. Use elbows to gently press knees outwards, shifting weight heel to heel.",
    iconName: "Dumbbell",
    focusArea: "Adductors, Ankle Dorsiflexion & Hips"
  },
  {
    id: "m-6",
    name: "Cat-Cow Stretch",
    targetMuscles: ["Back", "Core", "LowerBack"],
    type: "warmup",
    durationSeconds: 45,
    instructions: "On hands and knees, arch spine to ceiling (Cat), then curve lower back downward while lifting head (Cow).",
    iconName: "Move",
    focusArea: "Spinal Articulation & Lower Back"
  },

  // ── COOLDOWN STATIC STRETCHES ──
  {
    id: "m-7",
    name: "Doorway Pec Stretch",
    targetMuscles: ["Chest", "Shoulders"],
    type: "cooldown",
    durationSeconds: 45,
    instructions: "Place forearm against doorway at 90 degrees. Lean forward until gentle stretch is felt in chest.",
    iconName: "Maximize2",
    focusArea: "Chest & Anterior Shoulder"
  },
  {
    id: "m-8",
    name: "Kneeling Lat Stretch",
    targetMuscles: ["Back", "LowerBack"],
    type: "cooldown",
    durationSeconds: 45,
    instructions: "Kneel on floor, extend hands onto bench or floor in front. Press chest down toward floor.",
    iconName: "ArrowDown",
    focusArea: "Lats & Mid-Back"
  },
  {
    id: "m-9",
    name: "Seated Hamstring & Calf Fold",
    targetMuscles: ["Legs", "Hamstrings", "Calves"],
    type: "cooldown",
    durationSeconds: 45,
    instructions: "Sit with legs straight out. Hinge at hips to reach for toes, holding gentle tension.",
    iconName: "CornerRightDown",
    focusArea: "Posterior Chain & Calves"
  },
  {
    id: "m-10",
    name: "Overhead Tricep & Shoulder Stretch",
    targetMuscles: ["Arms", "Shoulders"],
    type: "cooldown",
    durationSeconds: 45,
    instructions: "Raise one arm overhead, bend elbow so hand touches upper back. Use opposite hand to gently press elbow back.",
    iconName: "ArrowUp",
    focusArea: "Triceps Long Head & Shoulder"
  }
];

export function generateMobilityRoutine(
  targetCategories: string[],
  type: "warmup" | "cooldown" = "warmup"
): MobilityStretch[] {
  const cleanCats = targetCategories.map(c => c.toLowerCase());

  // Filter candidates matching type or both
  const candidates = MOBILITY_STRETCHES.filter(
    s => s.type === type || s.type === "both"
  );

  // Score candidates by matching muscles
  const scored = candidates.map(s => {
    let matchScore = 0;
    s.targetMuscles.forEach(m => {
      if (cleanCats.some(c => c.includes(m.toLowerCase()) || m.toLowerCase().includes(c))) {
        matchScore += 2;
      }
    });
    return { stretch: s, score: matchScore };
  });

  // Sort descending by score
  scored.sort((a, b) => b.score - a.score);

  // Return top 4 stretches
  return scored.slice(0, 4).map(item => item.stretch);
}
