import { EquipmentId } from "./data/equipmentIds";

export interface Profile {
  name: string;
  avatarUrl?: string;
  height: number;
  weight: number;
  heightUnit: "cm" | "inch";
  weightUnit: "kg" | "lbs";
  fitnessGoal: "Strength" | "Hypertrophy" | "Endurance" | "Weight Loss" | "General";
  gender: "Male" | "Female";
  isCompleted: boolean;
  coachName?: string;
  coachPersonality?: "Encouraging" | "Tough Love" | "Scientific" | "Casual";
  gymLatitude?: number;
  gymLongitude?: number;
  gymName?: string;
  gymRadiusMeters?: number;
  enableGymWelcomeVoice?: boolean;
  enableLiveWorkoutVoice?: boolean;
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  dailyStepGoal?: number;
}

export interface DailyStepLog {
  date: string; // YYYY-MM-DD
  steps: number;
  goal: number;
  distanceKm: number;
  caloriesBurned: number;
  activeMinutes: number;
  hourlySteps: Record<number, number>; // key: hour 0-23, value: steps
  casualMinutes?: number;
  briskMinutes?: number;
  powerMinutes?: number;
  standingMinutes?: number;
  slowWalkingMinutes?: number;
  normalWalkingMinutes?: number;
  briskWalkingMinutes?: number;
  fastWalkingMinutes?: number;
  joggingMinutes?: number;
  runningMinutes?: number;
  sprintingMinutes?: number;
}

export interface Exercise {
  exerciseId: string;
  id: number | string; // Backward compatibility
  name: string;
  bodyParts: string[];
  category: number | string; // Backward compatibility
  targetMuscles: string[];
  secondaryMuscles: string[];
  subcategory?: string | string[]; // Backward compatibility
  equipments: string[];
  equipment: string; // Backward compatibility
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  exerciseType: string;
  movementPattern?: string;
  forceType?: string;
  mechanic?: string;
  isUnilateral: boolean;
  isBodyweight: boolean;
  gifUrl: string;
  videoUrl?: string;
  instructions: string[];
  tips?: string[];
  commonMistakes?: string[];
  alternatives?: string[];
  tags: string[];
  isCustom?: boolean;
  ai?: {
    fatigueScore: number;
    recoveryHours: number;
    skillLevel: number;
    jointStress: "Low" | "Medium" | "High";
    spineLoad: "None" | "Low" | "Medium" | "High";
    recommendedRest: number;
  };
}

export interface WorkoutTemplateSet {
  id: string;
  reps: number;
  weight: number;
  restSeconds: number;
}

export interface WorkoutTemplateExercise {
  exerciseId: number | string;
  exerciseName?: string;
  sets: WorkoutTemplateSet[];
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description?: string;
  exercises: WorkoutTemplateExercise[];
  isGlobalPreset?: boolean;
  createdAt: string;
}

export interface WorkoutSessionSet {
  id: string;
  reps: number;
  weight: number;
  completed: boolean;
  restSeconds?: number;
}

export interface WorkoutSessionExercise {
  exerciseId: number | string;
  sets: WorkoutSessionSet[];
}

export interface WorkoutSession {
  id: string;
  templateId?: string;
  name: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  exercises: WorkoutSessionExercise[];
  notes?: string;
  isCompleted: boolean;
  isPaused?: boolean;
}

export interface PersonalRecord {
  exerciseId: number | string;
  exerciseName: string;
  weight: number;
  reps: number;
  estimatedOneRepMax: number;
  date: string;
  sessionId: string;
}

export interface BodyWeightLog {
  id: string;
  weight: number;
  date: string;
}

export interface BodyFatLog {
  id: string;
  bodyFat: number;
  date: string;
}

export interface MeasurementLog {
  id: string;
  date: string;
  neck?: number;
  shoulder?: number;
  chest?: number;
  waist?: number;
  hips?: number;
  bicep?: number;
  thigh?: number;
  calf?: number;
}

export interface ProgressPhoto {
  id: string;
  date: string;
  imageBase64: string;
  notes?: string;
}

export type DayOfWeek = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

export interface WeeklyPlanner {
  Monday: string | null;
  Tuesday: string | null;
  Wednesday: string | null;
  Thursday: string | null;
  Friday: string | null;
  Saturday: string | null;
  Sunday: string | null;
}

export interface Goal {
  id: string;
  type: "BodyWeight" | "ExercisePR" | "WeeklyWorkouts" | "Streak";
  targetValue: number;
  exerciseId?: string; // used for ExercisePR
  currentValue: number;
  startDate: string;
  targetDate?: string;
  isCompleted: boolean;
}

export interface Reminder {
  id: string;
  time: string; // e.g. "08:00"
  days: DayOfWeek[];
  active: boolean;
}

export type AchievementCategory = "Streak" | "Workouts" | "PRs" | "Goals" | "Weight" | "Photos" | "Steps";
export type AchievementType = "STREAK" | "WORKOUT_COUNT" | "PR_COUNT" | "GOALS_COMPLETED" | "WEIGHT_LOG_COUNT" | "PHOTO_COUNT" | "STEP_COUNT";
export type BadgeTier = "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  type: AchievementType;
  requirement: number;
  points: number;
  tier: BadgeTier;
  iconName: string;
}

export interface UserAchievement {
  achievementId: string;
  unlockedAt: string;
}

export type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export interface FoodItem {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  portionSize?: string;
  imageUrl?: string;
  loggedAt: string; // ISO string
  mealType: MealType;
}

export interface DailyCalorieLog {
  date: string; // YYYY-MM-DD
  items: FoodItem[];
  targetCalories: number;
  targetProtein: number; // in grams
  targetCarbs: number;   // in grams
  targetFat: number;     // in grams
}

export interface SavedMeal {
  id: string;
  name: string;
  mealType: MealType;
  portionSize?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  imageUrl?: string;
  createdAt: string;
}

