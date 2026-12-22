import React, { createContext, useContext, useState, useEffect } from "react";
import { LocalNotifications } from "@capacitor/local-notifications";
import {
  Profile,
  Exercise,
  WorkoutTemplate,
  WorkoutSession,
  PersonalRecord,
  BodyWeightLog,
  BodyFatLog,
  MeasurementLog,
  ProgressPhoto,
  WeeklyPlanner,
  Goal,
  Reminder,
  DayOfWeek,
  WorkoutSessionSet,
  UserAchievement,
  DailyStepLog,
  FoodItem,
  DailyCalorieLog,
  SavedMeal
} from "../types";
import { SEED_EXERCISES } from "../data/exercises";
import { OverloadSuggestion, getPostWorkoutSuggestions } from "../utils/progressiveOverload";
import { MASTER_ACHIEVEMENTS } from "../data/achievements";
import { GpsPedometerService, GpsTrackingState } from "../utils/gpsPedometerService";
import { announceRest15SecondWarning, announceRestFinished, primeSpeechSynthesis } from "../utils/audioAnnouncerService";
import { authApi, syncApi, workoutApi, exercisesApi, clearAuthSession, ApiError, AuthUser, getStoredUser, getAuthToken } from "../services/api";
import {
  getTodayDateString,
  createEmptyDailyStepLog,
  calculateDistanceKm,
  calculateStepCalories,
  calculateActiveMinutes,
  calculatePaceMinutesBreakdown,
  StepSensorPermission,
  requestStepSensorPermission,
  getStepSensorPermissionStatus,
  startStepSensorListener,
  fetchNativeBackgroundSteps,
  NativeStepCounter,
  StepTrackingMode
} from "../utils/stepTracker";

interface WorkoutContextType {
  profile: Profile;
  updateProfile: (profile: Profile) => void;
  exercises: Exercise[];
  addCustomExercise: (exercise: Partial<Exercise> & { name: string }) => string;
  editCustomExercise: (exercise: Exercise) => void;
  templates: WorkoutTemplate[];
  saveTemplate: (template: WorkoutTemplate) => void;
  deleteTemplate: (id: string) => void;
  history: WorkoutSession[];
  saveSession: (session: WorkoutSession) => void;
  deleteSession: (id: string) => void;
  personalRecords: PersonalRecord[];
  bodyWeightLogs: BodyWeightLog[];
  addWeightLog: (weight: number, date?: string) => void;
  deleteWeightLog: (id: string) => void;
  measurementLogs: MeasurementLog[];
  addMeasurementLog: (log: Omit<MeasurementLog, "id">) => void;
  deleteMeasurementLog: (id: string) => void;
  progressPhotos: ProgressPhoto[];
  addProgressPhoto: (imageBase64: string, notes?: string) => void;
  deleteProgressPhoto: (id: string) => void;
  weeklyPlanner: WeeklyPlanner;
  updatePlannerDay: (day: DayOfWeek, templateId: string | null) => void;
  goals: Goal[];
  addGoal: (goal: Omit<Goal, "id" | "currentValue" | "isCompleted">) => void;
  deleteGoal: (id: string) => void;
  reminders: Reminder[];
  updateReminder: (reminder: Reminder) => void;
  streak: number;
  activeSession: WorkoutSession | null;
  startNewSession: (templateId?: string) => void;
  updateActiveSession: (session: WorkoutSession) => void;
  pauseActiveSession: () => void;
  resumeActiveSession: () => void;
  finishActiveSession: (notes?: string, customDuration?: number) => void;
  discardActiveSession: () => void;
  clearAllData: () => void;
  // Global Rest Timer
  restRemaining: number | null;
  totalRestTime: number;
  restPaused: boolean;
  startRestTimer: (seconds: number) => void;
  setRestRemaining: (val: number | null) => void;
  setRestPaused: (val: boolean) => void;
  adjustRestTime: (seconds: number) => void;
  // Progressive Overload
  progressiveOverloadSuggestions: OverloadSuggestion[];
  clearProgressiveOverloadSuggestions: () => void;
  // Achievements Add-on
  unlockedAchievements: UserAchievement[];
  achievementPoints: number;
  achievementCelebrationQueue: string[];
  dismissAchievementCelebration: () => void;
  // Step Tracking
  stepLogs: DailyStepLog[];
  todayStepLog: DailyStepLog;
  dailyStepGoal: number;
  updateDailyStepGoal: (goal: number) => void;
  addSteps: (stepsToAdd: number) => void;
  setTodaySteps: (totalSteps: number) => void;
  stepSensorPermission: StepSensorPermission;
  requestStepPermission: () => Promise<void>;
  stepTrackingMode: StepTrackingMode;
  updateStepTrackingMode: (mode: StepTrackingMode) => void;
  gpsTrackingState: GpsTrackingState;
  finishOutdoorWalkSession: (data: {
    durationSeconds: number;
    distanceKm: number;
    steps: number;
    routePolyline: Array<[number, number]>;
  }) => void;
  resetGpsTracking: () => void;
  // Calorie & Nutrition Tracking
  foodLogs: Record<string, DailyCalorieLog>;
  todayCalorieLog: DailyCalorieLog;
  dailyCalorieGoal: number;
  updateCalorieGoal: (goal: number) => void;
  logFoodItem: (date: string, item: Omit<FoodItem, "id" | "loggedAt">) => void;
  deleteFoodItem: (date: string, itemId: string) => void;
  savedMeals: SavedMeal[];
  saveCustomMeal: (meal: Omit<SavedMeal, "id" | "createdAt">) => void;
  deleteSavedMeal: (id: string) => void;
  // User Authentication & Cloud Sync
  currentUser: AuthUser | null;
  loginUser: (email: string, password: string) => Promise<void>;
  registerUser: (email: string, password: string, name: string, fitnessGoal?: Profile["fitnessGoal"]) => Promise<void>;
  logoutUser: () => void;
  syncStatus: "idle" | "syncing" | "success" | "error";
  lastSyncedAt: string | null;
  syncWithCloud: () => Promise<void>;
}

const defaultProfile: Profile = {
  name: "",
  height: 175,
  weight: 70,
  heightUnit: "cm",
  weightUnit: "kg",
  fitnessGoal: "General",
  gender: "Male",
  isCompleted: false,
  coachName: "GymBro AI",
  coachPersonality: "Casual",
};

const defaultPlanner: WeeklyPlanner = {
  Monday: null,
  Tuesday: null,
  Wednesday: null,
  Thursday: null,
  Friday: null,
  Saturday: null,
  Sunday: null,
};

const WorkoutContext = createContext<WorkoutContextType | undefined>(undefined);

export const WorkoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load initial states from localStorage or defaults
  const [profile, setProfile] = useState<Profile>(() => {
    const saved = localStorage.getItem("workout_profile");
    return saved ? JSON.parse(saved) : defaultProfile;
  });

  const [exercises, setExercises] = useState<Exercise[]>(() => {
    const saved = localStorage.getItem("workout_exercises");
    const custom = saved ? JSON.parse(saved) : [];
    const savedGlobal = localStorage.getItem("workout_global_exercises");
    const globalList: Exercise[] = savedGlobal ? JSON.parse(savedGlobal) : [];

    // Migration: Assign default subcategory if missing
    let migrated = false;
    const migratedCustom = custom.map((ex: Exercise) => {
      if (!ex.subcategory) {
        migrated = true;
        const defaults: Record<string, string> = {
          "Chest": "Middle chest",
          "Arms": "Biceps",
          "Shoulders": "Side delts",
          "Legs": "Quad",
          "Back": "Upper back",
          "Core": "Abs",
          "Cardio": "LISS",
          "Other": "Mobility"
        };
        return {
          ...ex,
          subcategory: defaults[String(ex.category)] || "General"
        };
      }
      return ex;
    });

    if (migrated) {
      localStorage.setItem("workout_exercises", JSON.stringify(migratedCustom));
    }

    return [...globalList, ...SEED_EXERCISES, ...migratedCustom];
  });

  const [templates, setTemplates] = useState<WorkoutTemplate[]>(() => {
    const saved = localStorage.getItem("workout_templates");
    return saved ? JSON.parse(saved) : [];
  });

  const [history, setHistory] = useState<WorkoutSession[]>(() => {
    const saved = localStorage.getItem("workout_history");
    return saved ? JSON.parse(saved) : [];
  });

  const [bodyWeightLogs, setBodyWeightLogs] = useState<BodyWeightLog[]>(() => {
    const saved = localStorage.getItem("workout_weight_logs");
    return saved ? JSON.parse(saved) : [];
  });

  const [measurementLogs, setMeasurementLogs] = useState<MeasurementLog[]>(() => {
    const saved = localStorage.getItem("workout_measurement_logs");
    return saved ? JSON.parse(saved) : [];
  });

  const [progressPhotos, setProgressPhotos] = useState<ProgressPhoto[]>(() => {
    const saved = localStorage.getItem("workout_photos");
    return saved ? JSON.parse(saved) : [];
  });

  const [weeklyPlanner, setWeeklyPlanner] = useState<WeeklyPlanner>(() => {
    const saved = localStorage.getItem("workout_planner");
    return saved ? JSON.parse(saved) : defaultPlanner;
  });

  const [goals, setGoals] = useState<Goal[]>(() => {
    const saved = localStorage.getItem("workout_goals");
    return saved ? JSON.parse(saved) : [];
  });

  const [reminders, setReminders] = useState<Reminder[]>(() => {
    const saved = localStorage.getItem("workout_reminders");
    return saved ? JSON.parse(saved) : [
      { id: "1", time: "08:00", days: ["Monday", "Wednesday", "Friday"], active: true }
    ];
  });

  // Active workout session state
  const [activeSession, setActiveSession] = useState<WorkoutSession | null>(() => {
    const saved = localStorage.getItem("workout_active_session");
    return saved ? JSON.parse(saved) : null;
  });

  // Derived states
  const [personalRecords, setPersonalRecords] = useState<PersonalRecord[]>([]);
  const [streak, setStreak] = useState<number>(0);

  // Progressive Overload suggestions (auto-computed after each workout)
  const [progressiveOverloadSuggestions, setProgressiveOverloadSuggestions] = useState<OverloadSuggestion[]>(() => {
    const saved = localStorage.getItem("workout_po_suggestions");
    return saved ? JSON.parse(saved) : [];
  });

  // Achievements State
  const [unlockedAchievements, setUnlockedAchievements] = useState<UserAchievement[]>(() => {
    const saved = localStorage.getItem("workout_unlocked_achievements");
    return saved ? JSON.parse(saved) : [];
  });

  const [achievementCelebrationQueue, setAchievementCelebrationQueue] = useState<string[]>([]);

  // Step Tracking State
  const [dailyStepGoal, setDailyStepGoal] = useState<number>(() => {
    return profile.dailyStepGoal || 10000;
  });

  const [stepLogs, setStepLogs] = useState<DailyStepLog[]>(() => {
    const saved = localStorage.getItem("workout_step_logs");
    return saved ? JSON.parse(saved) : [];
  });

  // User Authentication & Cloud Sync State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    localStorage.removeItem("workout_is_guest");
    return getAuthToken() ? getStoredUser() : null;
  });
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "success" | "error">("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => {
    return localStorage.getItem("workout_last_synced_at");
  });

  const [stepSensorPermission, setStepSensorPermission] = useState<StepSensorPermission>(() => {
    return getStepSensorPermissionStatus();
  });

  const [stepTrackingMode, setStepTrackingMode] = useState<StepTrackingMode>(() => {
    const saved = localStorage.getItem("workout_step_tracking_mode");
    return (saved as StepTrackingMode) || "outdoor_gps";
  });

  const [gpsTrackingState, setGpsTrackingState] = useState<GpsTrackingState>({
    isTracking: false,
    totalDistanceMeters: 0,
    currentSteps: 0,
    lastCoordinate: null,
    gpsAccuracyMeters: null,
    routePolyline: [],
    currentSpeedKmh: 0,
    currentPaceMinPerKm: "0'00\"",
    error: null,
  });

  const updateStepTrackingMode = (mode: StepTrackingMode) => {
    setStepTrackingMode(mode);
    localStorage.setItem("workout_step_tracking_mode", mode);
  };

  const todayStr = getTodayDateString();
  const todayStepLog: DailyStepLog = stepLogs.find(log => log.date === todayStr) || createEmptyDailyStepLog(todayStr, dailyStepGoal);

  // Calorie & Nutrition State
  const [dailyCalorieGoal, setDailyCalorieGoal] = useState<number>(() => {
    const saved = localStorage.getItem("workout_calorie_goal");
    return saved ? JSON.parse(saved) : 2000;
  });

  const [foodLogs, setFoodLogs] = useState<Record<string, DailyCalorieLog>>(() => {
    const saved = localStorage.getItem("workout_food_logs");
    return saved ? JSON.parse(saved) : {};
  });

  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>(() => {
    const saved = localStorage.getItem("workout_saved_meals");
    return saved ? JSON.parse(saved) : [];
  });

  const createEmptyCalorieLog = (dateStr: string, targetCals: number = dailyCalorieGoal): DailyCalorieLog => ({
    date: dateStr,
    items: [],
    targetCalories: targetCals,
    targetProtein: Math.round((targetCals * 0.30) / 4),
    targetCarbs: Math.round((targetCals * 0.40) / 4),
    targetFat: Math.round((targetCals * 0.30) / 9)
  });

  const todayCalorieLog: DailyCalorieLog = foodLogs[todayStr] || createEmptyCalorieLog(todayStr, dailyCalorieGoal);

  // Global Rest Timer State
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [totalRestTime, setTotalRestTime] = useState<number>(0);
  const [restPaused, setRestPaused] = useState(false);

  // Update rest countdown timer
  useEffect(() => {
    if (restRemaining === null || restPaused) return;

    if (restRemaining === 15) {
      announceRest15SecondWarning(
        undefined,
        undefined,
        undefined,
        undefined,
        profile.weightUnit
      );
    }

    if (restRemaining <= 0) {
      announceRestFinished();
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const audioCtx = new AudioContextClass();
          const oscillator = audioCtx.createOscillator();
          const gainNode = audioCtx.createGain();

          oscillator.connect(gainNode);
          gainNode.connect(audioCtx.destination);

          oscillator.type = "sine";
          oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
          gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);

          oscillator.start();
          oscillator.stop(audioCtx.currentTime + 0.15);

          setTimeout(() => {
            const osc2 = audioCtx.createOscillator();
            const gain2 = audioCtx.createGain();
            osc2.connect(gain2);
            gain2.connect(audioCtx.destination);
            osc2.type = "sine";
            osc2.frequency.setValueAtTime(1000, audioCtx.currentTime);
            gain2.gain.setValueAtTime(0.15, audioCtx.currentTime);
            osc2.start();
            osc2.stop(audioCtx.currentTime + 0.25);
          }, 200);
        }
      } catch (e) {
        console.error("Failed to play global rest timer beep:", e);
      }
      setRestRemaining(null);
      return;
    }

    const timer = setTimeout(() => {
      setRestRemaining(prev => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearTimeout(timer);
  }, [restRemaining, restPaused, profile.weightUnit]);

  const startRestTimer = (seconds: number) => {
    primeSpeechSynthesis();
    let restSecs = seconds;
    if (restSecs > 300 || restSecs <= 0) {
      restSecs = 90;
    }
    setTotalRestTime(restSecs);
    setRestRemaining(restSecs);
    setRestPaused(false);
  };

  const adjustRestTime = (seconds: number) => {
    if (restRemaining === null) return;
    const newVal = Math.max(0, restRemaining + seconds);
    setRestRemaining(newVal);
    if (newVal > totalRestTime) {
      setTotalRestTime(newVal);
    }
  };

  const achievementPoints = unlockedAchievements.reduce((sum, ua) => {
    const ach = MASTER_ACHIEVEMENTS.find(a => a.id === ua.achievementId);
    return sum + (ach ? ach.points : 0);
  }, 0);

  const dismissAchievementCelebration = () => {
    setAchievementCelebrationQueue(prev => prev.slice(1));
  };

  // Sync to localStorage when states change
  useEffect(() => {
    localStorage.setItem("workout_profile", JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    const customEx = exercises.filter(e => e.isCustom);
    localStorage.setItem("workout_exercises", JSON.stringify(customEx));
  }, [exercises]);

  useEffect(() => {
    localStorage.setItem("workout_templates", JSON.stringify(templates));
  }, [templates]);

  useEffect(() => {
    localStorage.setItem("workout_history", JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem("workout_weight_logs", JSON.stringify(bodyWeightLogs));
  }, [bodyWeightLogs]);

  useEffect(() => {
    localStorage.setItem("workout_measurement_logs", JSON.stringify(measurementLogs));
  }, [measurementLogs]);

  useEffect(() => {
    try {
      localStorage.setItem("workout_photos", JSON.stringify(progressPhotos));
    } catch (e) {
      console.warn("Failed to save progressPhotos to localStorage (quota limit reached):", e);
    }
  }, [progressPhotos]);

  useEffect(() => {
    localStorage.setItem("workout_planner", JSON.stringify(weeklyPlanner));
  }, [weeklyPlanner]);

  useEffect(() => {
    localStorage.setItem("workout_goals", JSON.stringify(goals));
  }, [goals]);

  useEffect(() => {
    localStorage.setItem("workout_reminders", JSON.stringify(reminders));
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem("workout_step_logs", JSON.stringify(stepLogs));
    } catch (e) {
      console.warn("Failed to save stepLogs to localStorage:", e);
    }
  }, [stepLogs]);

  useEffect(() => {
    try {
      localStorage.setItem("workout_calorie_goal", JSON.stringify(dailyCalorieGoal));
    } catch (e) {
      console.warn("Failed to save dailyCalorieGoal to localStorage:", e);
    }
  }, [dailyCalorieGoal]);

  useEffect(() => {
    try {
      localStorage.setItem("workout_food_logs", JSON.stringify(foodLogs));
    } catch (e) {
      console.warn("Failed to save foodLogs to localStorage:", e);
    }
  }, [foodLogs]);

  useEffect(() => {
    try {
      localStorage.setItem("workout_saved_meals", JSON.stringify(savedMeals));
    } catch (e) {
      console.warn("Failed to save savedMeals to localStorage:", e);
    }
  }, [savedMeals]);

  useEffect(() => {
    try {
      if (activeSession) {
        localStorage.setItem("workout_active_session", JSON.stringify(activeSession));
      } else {
        localStorage.removeItem("workout_active_session");
      }
    } catch (e) {
      console.warn("Failed to save activeSession to localStorage:", e);
    }
  }, [activeSession]);

  // Request permissions and schedule daily local notifications when reminders change
  useEffect(() => {
    const handleNotifications = async () => {
      try {
        const activeReminder = reminders[0];
        if (!activeReminder || !activeReminder.active) {
          // Cancel any scheduled reminders
          await LocalNotifications.cancel({
            notifications: [{ id: 1 }]
          });
          return;
        }

        // Request permissions first
        const permission = await LocalNotifications.checkPermissions();
        let displayStatus = permission.display;

        if (displayStatus !== "granted") {
          const reqResult = await LocalNotifications.requestPermissions();
          displayStatus = reqResult.display;
        }

        if (displayStatus === "granted") {
          const [hourStr, minuteStr] = activeReminder.time.split(":");
          const hour = parseInt(hourStr, 10) || 8;
          const minute = parseInt(minuteStr, 10) || 0;

          // Cancel first to avoid duplicates
          await LocalNotifications.cancel({
            notifications: [{ id: 1 }]
          });

          // Schedule daily notification
          await LocalNotifications.schedule({
            notifications: [
              {
                title: "Time for Your Gym Workout! 🏋️‍♂️",
                body: "Consistency is key! Tap to open GymBro and start your session.",
                id: 1,
                schedule: {
                  on: {
                    hour,
                    minute
                  },
                  repeats: true,
                  allowWhileIdle: true
                },
                sound: "default"
              }
            ]
          });
        }
      } catch (err) {
        console.warn("LocalNotifications error or web fallback: ", err);
      }
    };

    handleNotifications();
  }, [reminders]);

  // Recalculate PRs & Streak & Update Goal Progress when history changes
  useEffect(() => {
    // 1. Calculate PRs from completed sessions in history
    const prMap = new Map<string, PersonalRecord>();

    history.forEach(session => {
      if (!session.isCompleted) return;

      session.exercises.forEach(ex => {
        const exerciseDetail = exercises.find(e => String(e.id) === String(ex.exerciseId));
        const name = exerciseDetail ? exerciseDetail.name : "Unknown Exercise";

        ex.sets.forEach(set => {
          if (!set.completed || set.weight <= 0 || set.reps <= 0) return;

          // Epley Formula for 1RM: 1RM = Weight * (1 + Reps/30)
          const epley1RM = set.reps === 1 ? set.weight : set.weight * (1 + set.reps / 30);
          const currentPR = prMap.get(String(ex.exerciseId));

          if (!currentPR || epley1RM > currentPR.estimatedOneRepMax) {
            prMap.set(String(ex.exerciseId), {
              exerciseId: ex.exerciseId,
              exerciseName: name,
              weight: set.weight,
              reps: set.reps,
              estimatedOneRepMax: Math.round(epley1RM * 10) / 10,
              date: session.endedAt.split("T")[0],
              sessionId: session.id,
            });
          }
        });
      });
    });

    const calculatedPRs = Array.from(prMap.values());
    setPersonalRecords(calculatedPRs);

    // 2. Calculate Streak using local calendar dates to prevent UTC timezone drift
    const toLocalDateKey = (input: Date | string): string => {
      if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
        return input.trim();
      }
      const d = typeof input === "string" ? new Date(input) : input;
      if (isNaN(d.getTime())) return String(input).split("T")[0];
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    // Get unique workout dates (YYYY-MM-DD in local timezone) sorted descending
    const completedDates = (Array.from(
      new Set(
        history
          .filter(s => s.isCompleted)
          .map(s => toLocalDateKey(s.endedAt))
      )
    ) as string[]).sort((a, b) => b.localeCompare(a));

    if (completedDates.length === 0) {
      setStreak(0);
    } else {
      const today = new Date();
      const todayKey = toLocalDateKey(today);
      const oldestDateStr = completedDates[completedDates.length - 1];

      const daysOfWeekNames: DayOfWeek[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

      let currentStreak = 0;
      const checkDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      let loopSafety = 0;

      while (loopSafety < 1000) {
        loopSafety++;
        const checkStr = toLocalDateKey(checkDate);

        // Stop if we have gone past the oldest workout in history
        if (checkStr < oldestDateStr) {
          break;
        }

        const dayOfWeek = daysOfWeekNames[checkDate.getDay()];
        const isScheduledWorkoutDay = weeklyPlanner[dayOfWeek] !== null;
        const didWorkout = completedDates.includes(checkStr);

        if (didWorkout) {
          currentStreak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          if (checkStr === todayKey) {
            // If it is today, they still have time to complete a workout, so do not break
            checkDate.setDate(checkDate.getDate() - 1);
          } else if (!isScheduledWorkoutDay) {
            // If it is a scheduled rest day, the streak is not broken
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            // It was a scheduled workout day and they missed it
            break;
          }
        }
      }
      setStreak(currentStreak);
    }
  }, [history, exercises, weeklyPlanner]);

  // Update goal progress dynamically when PRs, bodyWeightLogs, or history change
  useEffect(() => {
    setGoals(prevGoals => {
      let changed = false;
      const updated = prevGoals.map(g => {
        let currentVal = g.currentValue;

        if (g.type === "BodyWeight") {
          // Get latest weight log
          if (bodyWeightLogs.length > 0) {
            const sortedLogs = [...bodyWeightLogs].sort((a, b) => b.date.localeCompare(a.date));
            currentVal = sortedLogs[0].weight;
          } else {
            currentVal = profile.weight;
          }
        } else if (g.type === "ExercisePR" && g.exerciseId) {
          const matchedPR = personalRecords.find(p => String(p.exerciseId) === String(g.exerciseId));
          currentVal = matchedPR ? matchedPR.estimatedOneRepMax : 0;
        } else if (g.type === "WeeklyWorkouts") {
          // Count workouts in current ISO week
          const now = new Date();
          const oneJan = new Date(now.getFullYear(), 0, 1);
          const numberOfDays = Math.floor((now.getTime() - oneJan.getTime()) / (24 * 60 * 60 * 1000));
          const currentWeekNum = Math.ceil((numberOfDays + oneJan.getDay() + 1) / 7);

          const workoutsThisWeek = history.filter(s => {
            if (!s.isCompleted) return false;
            const wDate = new Date(s.endedAt);
            const wJan = new Date(wDate.getFullYear(), 0, 1);
            const wDays = Math.floor((wDate.getTime() - wJan.getTime()) / (24 * 60 * 60 * 1000));
            const wWeekNum = Math.ceil((wDays + wJan.getDay() + 1) / 7);
            return wDate.getFullYear() === now.getFullYear() && wWeekNum === currentWeekNum;
          });
          currentVal = workoutsThisWeek.length;
        } else if (g.type === "Streak") {
          currentVal = streak;
        }

        const isCompleted = g.type === "BodyWeight"
          ? (profile.fitnessGoal === "Weight Loss" ? currentVal <= g.targetValue : currentVal >= g.targetValue)
          : currentVal >= g.targetValue;

        if (g.currentValue !== currentVal || g.isCompleted !== isCompleted) {
          changed = true;
          return { ...g, currentValue: currentVal, isCompleted };
        }
        return g;
      });

      return changed ? updated : prevGoals;
    });
  }, [personalRecords, bodyWeightLogs, streak, history, profile.fitnessGoal, profile.weight]);

  // Achievements evaluation trigger effect
  useEffect(() => {
    if (!profile.isCompleted) return;

    const completedWorkoutCount = history.filter(s => s.isCompleted).length;
    const prCount = personalRecords.length;
    const completedGoalsCount = goals.filter(g => g.isCompleted).length;
    const weightLogCount = bodyWeightLogs.length;
    const photoCount = progressPhotos.length;

    const currentMetrics: Record<string, number> = {
      STREAK: streak,
      WORKOUT_COUNT: completedWorkoutCount,
      PR_COUNT: prCount,
      GOALS_COMPLETED: completedGoalsCount,
      WEIGHT_LOG_COUNT: weightLogCount,
      PHOTO_COUNT: photoCount,
      STEP_COUNT: todayStepLog.steps
    };

    const unlockedIds = new Set(unlockedAchievements.map(ua => ua.achievementId));
    const newlyUnlocked: string[] = [];
    const nowIso = new Date().toISOString();

    const nextUnlocked = [...unlockedAchievements];
    let changed = false;

    MASTER_ACHIEVEMENTS.forEach(achievement => {
      if (!unlockedIds.has(achievement.id)) {
        const metricVal = currentMetrics[achievement.type] || 0;
        if (metricVal >= achievement.requirement) {
          nextUnlocked.push({
            achievementId: achievement.id,
            unlockedAt: nowIso
          });
          newlyUnlocked.push(achievement.id);
          changed = true;
        }
      }
    });

    if (changed) {
      setUnlockedAchievements(nextUnlocked);
      localStorage.setItem("workout_unlocked_achievements", JSON.stringify(nextUnlocked));
      setAchievementCelebrationQueue(q => [...q, ...newlyUnlocked]);
    }
  }, [history, streak, personalRecords, goals, bodyWeightLogs, progressPhotos, profile.isCompleted, unlockedAchievements, todayStepLog.steps]);

  const applyGlobalExercises = (incomingGlobal: any[]) => {
    const safeGlobal: Exercise[] = Array.isArray(incomingGlobal) ? incomingGlobal : [];
    localStorage.setItem("workout_global_exercises", JSON.stringify(safeGlobal));

    const globalNames = new Set(safeGlobal.map(g => g.name.trim().toLowerCase()));
    setExercises(prev => {
      const customOnly = prev.filter(e => e.isCustom && !globalNames.has(e.name.trim().toLowerCase()));
      const seedFiltered = SEED_EXERCISES.filter(e => !globalNames.has(e.name.trim().toLowerCase()));
      return [...safeGlobal, ...seedFiltered, ...customOnly];
    });
  };

  const refreshGlobalExercises = async () => {
    if (!getAuthToken()) return;
    try {
      const res = await exercisesApi.listGlobal();
      if (res && Array.isArray(res.exercises)) {
        applyGlobalExercises(res.exercises);
      }
    } catch (e) {
      console.warn("Failed to refresh global exercises:", e);
    }
  };

  // Refresh admin-published exercises whenever the user returns to the app
  useEffect(() => {
    let lastCheckedAt = 0;
    const handleFocusRefresh = () => {
      if (document.visibilityState && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastCheckedAt < 15000) return;
      lastCheckedAt = now;
      refreshGlobalExercises();
    };
    window.addEventListener("focus", handleFocusRefresh);
    document.addEventListener("visibilitychange", handleFocusRefresh);
    return () => {
      window.removeEventListener("focus", handleFocusRefresh);
      document.removeEventListener("visibilitychange", handleFocusRefresh);
    };
  }, []);

  // Silent auto-login session check on mount
  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      authApi.getMe()
        .then(user => {
          if (user) {
            localStorage.setItem("workout_last_user_id", user.id);
            setCurrentUser(user);
            pullCloudData();
          }
        })
        .catch((err) => {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403 || err.status === 404)) {
            clearAuthSession();
            setCurrentUser(null);
          }
        });
    } else {
      setCurrentUser(null);
    }
  }, []);

  // Cloud Synchronization Handlers
  const pullCloudData = async () => {
    try {
      const data = await syncApi.pull();
      if (!data) return;

      if (data.profile) {
        setProfile(prev => ({
          ...prev,
          ...data.profile,
          name: data.profile.name || prev.name,
          isCompleted: true
        }));
      }

      if (Array.isArray(data.history) && data.history.length > 0) {
        setHistory(prev => {
          const map = new Map<string, WorkoutSession>();
          prev.forEach(s => map.set(s.id, s));
          data.history.forEach(s => map.set(s.id, s));
          const merged = Array.from(map.values()).sort(
            (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
          );
          localStorage.setItem("workout_history", JSON.stringify(merged));
          return merged;
        });
      }

      if (Array.isArray(data.templates)) {
        setTemplates(prev => {
          const personalMap = new Map<string, WorkoutTemplate>();
          prev.filter(t => !t.isGlobalPreset).forEach(t => personalMap.set(t.id, t));
          const serverPresets: WorkoutTemplate[] = [];
          data.templates.forEach((t: WorkoutTemplate) => {
            if (t.isGlobalPreset) {
              serverPresets.push(t);
            } else {
              personalMap.set(t.id, t);
            }
          });
          const merged = [...serverPresets, ...Array.from(personalMap.values())];
          localStorage.setItem("workout_templates", JSON.stringify(merged));
          return merged;
        });
      }

      if (Array.isArray(data.personalRecords) && data.personalRecords.length > 0) {
        setPersonalRecords(prev => {
          const map = new Map<string, PersonalRecord>();
          prev.forEach(p => map.set(String(p.exerciseId), p));
          data.personalRecords.forEach(p => {
            const existing = map.get(String(p.exerciseId));
            if (!existing || p.weight > existing.weight) {
              map.set(String(p.exerciseId), p);
            }
          });
          return Array.from(map.values());
        });
      }

      if (Array.isArray(data.stepLogs) && data.stepLogs.length > 0) {
        setStepLogs(prev => {
          const map = new Map<string, DailyStepLog>();
          prev.forEach(sl => map.set(sl.date, sl));
          data.stepLogs.forEach(sl => map.set(sl.date, sl));
          const merged = Array.from(map.values()).sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          localStorage.setItem("workout_step_logs", JSON.stringify(merged));
          return merged;
        });
      }

      if (data.foodLogs && Object.keys(data.foodLogs).length > 0) {
        setFoodLogs(prev => {
          const merged = { ...prev, ...data.foodLogs };
          localStorage.setItem("workout_food_logs", JSON.stringify(merged));
          return merged;
        });
      }

      if (Array.isArray(data.savedMeals) && data.savedMeals.length > 0) {
        setSavedMeals(prev => {
          const map = new Map<string, SavedMeal>();
          prev.forEach(m => map.set(m.id, m));
          data.savedMeals.forEach(m => map.set(m.id, m));
          const merged = Array.from(map.values());
          localStorage.setItem("workout_saved_meals", JSON.stringify(merged));
          return merged;
        });
      }

      if (data.weeklyPlanner) {
        setWeeklyPlanner(data.weeklyPlanner);
        localStorage.setItem("workout_planner", JSON.stringify(data.weeklyPlanner));
      }

      if (Array.isArray(data.goals) && data.goals.length > 0) {
        setGoals(data.goals);
        localStorage.setItem("workout_goals", JSON.stringify(data.goals));
      }

      if (Array.isArray(data.measurementLogs) && data.measurementLogs.length > 0) {
        setMeasurementLogs(prev => {
          const map = new Map<string, MeasurementLog>();
          prev.forEach(m => map.set(m.id, m));
          data.measurementLogs.forEach(m => map.set(m.id, m));
          const merged = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
          localStorage.setItem("workout_measurement_logs", JSON.stringify(merged));
          return merged;
        });
      }

      if (Array.isArray(data.bodyWeightLogs) && data.bodyWeightLogs.length > 0) {
        setBodyWeightLogs(prev => {
          const map = new Map<string, BodyWeightLog>();
          prev.forEach(w => map.set(w.id, w));
          data.bodyWeightLogs!.forEach((w: BodyWeightLog) => map.set(w.id, w));
          const merged = Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
          localStorage.setItem("workout_weight_logs", JSON.stringify(merged));
          return merged;
        });
      }

      if (Array.isArray(data.unlockedAchievements) && data.unlockedAchievements.length > 0) {
        setUnlockedAchievements(prev => {
          const map = new Map<string, UserAchievement>();
          prev.forEach(a => map.set(a.achievementId, a));
          data.unlockedAchievements!.forEach((a: UserAchievement) => {
            if (!map.has(a.achievementId)) {
              map.set(a.achievementId, a);
            }
          });
          const merged = Array.from(map.values());
          localStorage.setItem("workout_unlocked_achievements", JSON.stringify(merged));
          return merged;
        });
      }

      if (Array.isArray(data.customExercises) && data.customExercises.length > 0) {
        setExercises(prev => {
          const map = new Map<string, Exercise>();
          prev.filter(e => e.isCustom).forEach(e => map.set(String(e.id), e));
          data.customExercises!.forEach((e: Exercise) => map.set(String(e.id), { ...e, isCustom: true }));
          const mergedCustom = Array.from(map.values());
          const nonCustom = prev.filter(e => !e.isCustom);
          return [...nonCustom, ...mergedCustom];
        });
      }

      if (Array.isArray(data.globalExercises)) {
        applyGlobalExercises(data.globalExercises);
      }

      if (data.lastSyncedAt) {
        setLastSyncedAt(data.lastSyncedAt);
        localStorage.setItem("workout_last_synced_at", data.lastSyncedAt);
      }
    } catch (e) {
      console.warn("Silent cloud pull encountered an error:", e);
    }
  };

  const syncWithCloud = async () => {
    if (!getAuthToken()) {
      return;
    }
    setSyncStatus("syncing");
    try {
      // 1. Push local state to server
      await syncApi.push({
        profile,
        history,
        templates: templates.filter(t => !t.isGlobalPreset),
        personalRecords,
        stepLogs,
        foodLogs,
        savedMeals,
        measurementLogs,
        weeklyPlanner,
        goals,
        bodyWeightLogs,
        unlockedAchievements,
        customExercises: exercises.filter(e => e.isCustom)
      });

      // 2. Pull server state
      await pullCloudData();

      const now = new Date().toISOString();
      setLastSyncedAt(now);
      localStorage.setItem("workout_last_synced_at", now);
      setSyncStatus("success");
      setTimeout(() => setSyncStatus("idle"), 4000);
    } catch (error) {
      console.error("Cloud synchronization error:", error);
      setSyncStatus("error");
      setTimeout(() => setSyncStatus("idle"), 5000);
    }
  };

  // Clears all user-scoped data in React state and localStorage (preserving device & global exercise config)
  const resetUserScopedStateAndStorage = () => {
    const userStorageKeys = [
      "workout_profile",
      "workout_exercises",
      "workout_templates",
      "workout_history",
      "workout_weight_logs",
      "workout_measurement_logs",
      "workout_photos",
      "workout_planner",
      "workout_goals",
      "workout_reminders",
      "workout_active_session",
      "workout_po_suggestions",
      "workout_unlocked_achievements",
      "workout_step_logs",
      "workout_step_tracking_mode",
      "workout_calorie_goal",
      "workout_food_logs",
      "workout_saved_meals",
      "workout_last_synced_at",
      "workout_weekly_review",
      "workout_monthly_review",
      "workout_ai_chat_history",
      "workout_ai_coach_preferences"
    ];
    userStorageKeys.forEach(k => localStorage.removeItem(k));

    const savedGlobal = localStorage.getItem("workout_global_exercises");
    const globalList: Exercise[] = savedGlobal ? JSON.parse(savedGlobal) : [];
    const globalNames = new Set(globalList.map(g => g.name.trim().toLowerCase()));
    const seedFiltered = SEED_EXERCISES.filter(e => !globalNames.has(e.name.trim().toLowerCase()));

    setProfile(defaultProfile);
    setExercises([...globalList, ...seedFiltered]);
    setTemplates([]);
    setHistory([]);
    setPersonalRecords([]);
    setBodyWeightLogs([]);
    setMeasurementLogs([]);
    setProgressPhotos([]);
    setWeeklyPlanner(defaultPlanner);
    setGoals([]);
    setReminders([
      { id: "1", time: "08:00", days: ["Monday", "Wednesday", "Friday"], active: true }
    ]);
    setActiveSession(null);
    setProgressiveOverloadSuggestions([]);
    setUnlockedAchievements([]);
    setAchievementCelebrationQueue([]);
    setStepLogs([]);
    setDailyStepGoal(10000);
    setFoodLogs({});
    setSavedMeals([]);
    setDailyCalorieGoal(2200);
    setLastSyncedAt(null);
  };

  // Authentication Handlers
  const loginUser = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    const prevUserId = localStorage.getItem("workout_last_user_id");
    if (prevUserId && prevUserId !== res.user.id) {
      resetUserScopedStateAndStorage();
    }
    localStorage.setItem("workout_last_user_id", res.user.id);
    setCurrentUser(res.user);
    if (res.profile) {
      setProfile(prev => ({
        ...prev,
        ...res.profile,
        name: res.user.name || prev.name,
        isCompleted: true,
      }));
    }
    pullCloudData();
  };

  const registerUser = async (email: string, password: string, name: string, fitnessGoal?: Profile["fitnessGoal"]) => {
    const res = await authApi.register({ email, password, name, fitnessGoal });
    const prevUserId = localStorage.getItem("workout_last_user_id");
    if (prevUserId && prevUserId !== res.user.id) {
      resetUserScopedStateAndStorage();
    }
    localStorage.setItem("workout_last_user_id", res.user.id);
    setCurrentUser(res.user);
    if (res.profile) {
      setProfile(prev => ({
        ...prev,
        ...res.profile,
        name: res.user.name,
        isCompleted: true,
      }));
    }
    syncWithCloud();
  };

  const logoutUser = () => {
    authApi.logout();
    localStorage.removeItem("workout_last_user_id");
    resetUserScopedStateAndStorage();
    setCurrentUser(null);
  };

  // Actions
  const updateProfile = (newProfile: Profile) => {
    setProfile(newProfile);
    // Add initial weight log if it's the first profile log
    if (bodyWeightLogs.length === 0) {
      addWeightLog(newProfile.weight);
    }
  };

  const addCustomExercise = (ex: Partial<Exercise> & { name: string }): string => {
    const isDuplicate = exercises.some(
      e => e.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
    );
    if (isDuplicate) {
      throw new Error("An exercise with this name already exists.");
    }
    const id = "custom-" + Date.now().toString() + "-" + Math.random().toString(36).substring(2, 9);
    const fullExercise: Exercise = {
      id,
      exerciseId: ex.exerciseId || id,
      name: ex.name,
      bodyParts: ex.bodyParts || [String(ex.category || "General")],
      category: ex.category || "General",
      targetMuscles: ex.targetMuscles || [],
      secondaryMuscles: ex.secondaryMuscles || [],
      subcategory: ex.subcategory || [],
      equipments: ex.equipments || (ex.equipment ? [ex.equipment] : ["None"]),
      equipment: ex.equipment || "None",
      difficulty: ex.difficulty || "Intermediate",
      exerciseType: ex.exerciseType || "Strength",
      isUnilateral: ex.isUnilateral || false,
      isBodyweight: ex.isBodyweight || false,
      gifUrl: ex.gifUrl || "",
      instructions: ex.instructions || ["No specific instructions provided."],
      tags: ex.tags || [],
      ...ex,
      isCustom: true
    };
    setExercises(prev => [...prev, fullExercise]);
    return id;
  };

  const editCustomExercise = (ex: Exercise) => {
    const isDuplicate = exercises.some(
      e => e.id !== ex.id && e.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
    );
    if (isDuplicate) {
      throw new Error("An exercise with this name already exists.");
    }
    setExercises(prev => prev.map(e => e.id === ex.id ? ex : e));
  };

  const saveTemplate = (template: WorkoutTemplate) => {
    if (template.isGlobalPreset) return;
    setTemplates(prev => {
      const idx = prev.findIndex(t => t.id === template.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = template;
        return updated;
      }
      return [...prev, template];
    });
    if (getAuthToken()) {
      workoutApi.saveTemplate(template).catch(err => {
        console.warn("Background template cloud sync failed:", err);
      });
    }
  };

  const deleteTemplate = (id: string) => {
    const target = templates.find(t => t.id === id);
    if (target?.isGlobalPreset) return;
    setTemplates(prev => prev.filter(t => t.id !== id));
    if (getAuthToken()) {
      workoutApi.deleteTemplate(id).catch(err => {
        console.warn("Background template cloud delete failed:", err);
      });
    }
    // Remove from planner
    setWeeklyPlanner(prev => {
      const updated = { ...prev };
      (Object.keys(updated) as DayOfWeek[]).forEach(day => {
        if (updated[day] === id) {
          updated[day] = null;
        }
      });
      return updated;
    });
  };

  const saveSession = (session: WorkoutSession) => {
    setHistory(prev => [session, ...prev]);
    if (getAuthToken()) {
      workoutApi.saveSession(session).catch(err => {
        console.warn("Background workout session cloud sync failed:", err);
      });
    }
  };

  const deleteSession = (id: string) => {
    setHistory(prev => prev.filter(s => s.id !== id));
    if (getAuthToken()) {
      workoutApi.deleteSession(id).catch(err => {
        console.warn("Background workout session cloud delete failed:", err);
      });
    }
  };

  const addWeightLog = (weight: number, date?: string) => {
    const logDate = date || new Date().toISOString().split("T")[0];
    const newLog: BodyWeightLog = {
      id: "weight-" + Date.now().toString(),
      weight,
      date: logDate
    };
    setBodyWeightLogs(prev => [newLog, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
    // Also update current profile weight
    setProfile(prev => ({ ...prev, weight }));
  };

  const deleteWeightLog = (id: string) => {
    setBodyWeightLogs(prev => prev.filter(l => l.id !== id));
  };

  const addMeasurementLog = (log: Omit<MeasurementLog, "id">) => {
    const newLog: MeasurementLog = {
      id: "meas-" + Date.now().toString(),
      ...log
    };
    setMeasurementLogs(prev => [newLog, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
  };

  const deleteMeasurementLog = (id: string) => {
    setMeasurementLogs(prev => prev.filter(l => l.id !== id));
  };

  const addProgressPhoto = (imageBase64: string, notes?: string) => {
    const newPhoto: ProgressPhoto = {
      id: "photo-" + Date.now().toString(),
      date: new Date().toISOString().split("T")[0],
      imageBase64,
      notes
    };
    setProgressPhotos(prev => [newPhoto, ...prev]);
  };

  const deleteProgressPhoto = (id: string) => {
    setProgressPhotos(prev => prev.filter(p => p.id !== id));
  };

  const updatePlannerDay = (day: DayOfWeek, templateId: string | null) => {
    setWeeklyPlanner(prev => ({ ...prev, [day]: templateId }));
  };

  const addGoal = (g: Omit<Goal, "id" | "currentValue" | "isCompleted">) => {
    const newGoal: Goal = {
      id: "goal-" + Date.now().toString(),
      ...g,
      currentValue: 0,
      isCompleted: false
    };
    setGoals(prev => [newGoal, ...prev]);
  };

  const deleteGoal = (id: string) => {
    setGoals(prev => prev.filter(g => g.id !== id));
  };

  const updateReminder = (reminder: Reminder) => {
    setReminders(prev => prev.map(r => r.id === reminder.id ? reminder : r));
  };

  // Live Session Workflows
  const startNewSession = (templateId?: string) => {
    const template = templates.find(t => t.id === templateId);
    const sessionName = template ? `${template.name}` : "Custom Workout";

    const sessionExercises = template
      ? template.exercises.map(te => {
        // Find most recent completed workout session containing this exercise
        const prevSession = history
          .filter(s =>
            s.isCompleted &&
            s.exercises.some(e => String(e.exerciseId) === String(te.exerciseId) && e.sets.some(st => st.completed))
          )
          .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())[0];

        const prevEx = prevSession?.exercises.find(e => String(e.exerciseId) === String(te.exerciseId));
        const prevCompletedSets = prevEx ? prevEx.sets.filter(st => st.completed) : [];

        if (prevCompletedSets.length > 0) {
          // Dynamic set count: use maximum of template set count or previous set count
          const targetSetCount = Math.max(te.sets.length, prevCompletedSets.length);
          const liveSets: WorkoutSessionSet[] = [];

          for (let i = 0; i < targetSetCount; i++) {
            const prevSet = prevCompletedSets[i];
            const templateSet = te.sets[i] || te.sets[te.sets.length - 1];

            liveSets.push({
              id: "live-set-" + Math.random().toString(36).substring(2, 9),
              reps: prevSet ? prevSet.reps : (templateSet ? templateSet.reps : 10),
              weight: prevSet ? prevSet.weight : (templateSet ? templateSet.weight : 0),
              completed: false,
              restSeconds: prevSet && (prevSet as any).restSeconds ? (prevSet as any).restSeconds : (templateSet ? templateSet.restSeconds : 90)
            });
          }

          return {
            exerciseId: te.exerciseId,
            sets: liveSets
          };
        }

        // Fallback to template defaults if no previous history exists
        return {
          exerciseId: te.exerciseId,
          sets: te.sets.map(set => ({
            id: "live-set-" + Math.random().toString(36).substring(2, 9),
            reps: set.reps,
            weight: set.weight,
            completed: false,
            restSeconds: set.restSeconds
          })),
        };
      })
      : [];

    const newSession: WorkoutSession = {
      id: "session-" + Date.now().toString(),
      templateId,
      name: sessionName,
      startedAt: new Date().toISOString(),
      endedAt: "",
      durationSeconds: 0,
      exercises: sessionExercises,
      isCompleted: false,
      isPaused: false,
    };

    setActiveSession(newSession);
  };

  const updateActiveSession = (session: WorkoutSession) => {
    setActiveSession(session);
  };

  const pauseActiveSession = () => {
    if (!activeSession) return;
    const elapsed = activeSession.durationSeconds + (activeSession.isPaused ? 0 : Math.floor((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000));
    setActiveSession({
      ...activeSession,
      isPaused: true,
      durationSeconds: elapsed
    });
  };

  const resumeActiveSession = () => {
    if (!activeSession) return;
    setActiveSession({
      ...activeSession,
      isPaused: false,
      startedAt: new Date().toISOString()
    });
  };

  const finishActiveSession = (notes?: string, customDuration?: number) => {
    if (!activeSession) return;

    // Filter sets to only include completed sets for history saving
    const finishedExercises = activeSession.exercises
      .map(ex => ({
        ...ex,
        sets: ex.sets.filter(s => s.completed)
      }))
      .filter(ex => ex.sets.length > 0);

    const endIso = new Date().toISOString();
    const duration = typeof customDuration === "number"
      ? customDuration
      : activeSession.durationSeconds + (activeSession.isPaused ? 0 : Math.floor((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000));

    const completedSession: WorkoutSession = {
      ...activeSession,
      endedAt: endIso,
      durationSeconds: duration,
      exercises: finishedExercises,
      notes,
      isCompleted: true,
    };

    delete completedSession.isPaused;

    saveSession(completedSession);

    // Auto-compute progressive overload suggestions using the full updated history
    const updatedHistory = [completedSession, ...history];
    const suggestions = getPostWorkoutSuggestions(
      completedSession,
      updatedHistory,
      exercises,
      profile.weightUnit
    );
    setProgressiveOverloadSuggestions(suggestions);
    localStorage.setItem("workout_po_suggestions", JSON.stringify(suggestions));

    setRestRemaining(null);
    setActiveSession(null);
  };

  const finishOutdoorWalkSession = (data: {
    durationSeconds: number;
    distanceKm: number;
    steps: number;
    routePolyline: Array<[number, number]>;
  }) => {
    const endIso = new Date().toISOString();
    const startIso = new Date(Date.now() - data.durationSeconds * 1000).toISOString();

    const walkSession: WorkoutSession = {
      id: "walk-" + Date.now().toString(),
      name: "Outdoor GPS Walk",
      startedAt: startIso,
      endedAt: endIso,
      durationSeconds: data.durationSeconds,
      exercises: [],
      notes: `Outdoor GPS Walk: ${data.distanceKm} km | ${data.steps.toLocaleString()} steps`,
      isCompleted: true,
    };

    saveSession(walkSession);
    if (data.steps > 0) {
      addSteps(data.steps);
    }
    GpsPedometerService.resetRoute();
  };

  const resetGpsTracking = () => {
    GpsPedometerService.resetRoute();
  };

  const clearProgressiveOverloadSuggestions = () => {
    setProgressiveOverloadSuggestions([]);
    localStorage.removeItem("workout_po_suggestions");
  };

  const discardActiveSession = () => {
    setRestRemaining(null);
    setActiveSession(null);
  };

  const clearAllData = () => {
    resetUserScopedStateAndStorage();
  };

  const updateDailyStepGoal = (newGoal: number) => {
    if (newGoal <= 0) return;
    setDailyStepGoal(newGoal);
    setProfile(prev => ({ ...prev, dailyStepGoal: newGoal }));
    setStepLogs(prev => {
      const existingIndex = prev.findIndex(l => l.date === todayStr);
      if (existingIndex >= 0) {
        const next = [...prev];
        next[existingIndex] = { ...next[existingIndex], goal: newGoal };
        return next;
      }
      return [createEmptyDailyStepLog(todayStr, newGoal), ...prev];
    });
  };

  const addSteps = (stepsToAdd: number) => {
    if (stepsToAdd <= 0) return;
    const currentHour = new Date().getHours();
    const currentTodayStr = getTodayDateString();

    setStepLogs(prev => {
      const existingIndex = prev.findIndex(l => l.date === currentTodayStr);
      let log: DailyStepLog;
      if (existingIndex >= 0) {
        log = { ...prev[existingIndex] };
      } else {
        log = createEmptyDailyStepLog(currentTodayStr, dailyStepGoal);
      }

      const newSteps = log.steps + stepsToAdd;
      const hourly = { ...(log.hourlySteps || {}) };
      hourly[currentHour] = (hourly[currentHour] || 0) + stepsToAdd;
      const paceBreakdown = calculatePaceMinutesBreakdown(newSteps);

      const updatedLog: DailyStepLog = {
        ...log,
        steps: newSteps,
        distanceKm: calculateDistanceKm(newSteps, profile.height, profile.gender),
        caloriesBurned: calculateStepCalories(newSteps, profile.weight),
        activeMinutes: calculateActiveMinutes(newSteps),
        hourlySteps: hourly,
        casualMinutes: paceBreakdown.casualMinutes,
        briskMinutes: paceBreakdown.briskMinutes,
        powerMinutes: paceBreakdown.powerMinutes,
      };

      if (existingIndex >= 0) {
        const next = [...prev];
        next[existingIndex] = updatedLog;
        return next;
      } else {
        return [updatedLog, ...prev];
      }
    });
  };

  const setTodaySteps = (totalSteps: number) => {
    if (totalSteps < 0) return;
    const currentHour = new Date().getHours();
    const currentTodayStr = getTodayDateString();

    setStepLogs(prev => {
      const existingIndex = prev.findIndex(l => l.date === currentTodayStr);
      let log: DailyStepLog;
      if (existingIndex >= 0) {
        log = { ...prev[existingIndex] };
      } else {
        log = createEmptyDailyStepLog(currentTodayStr, dailyStepGoal);
      }

      // If existing steps are higher, do not overwrite with lower count unless it's a new day
      if (existingIndex >= 0 && totalSteps < log.steps) {
        return prev;
      }

      const hourly = { ...(log.hourlySteps || {}) };
      hourly[currentHour] = totalSteps;
      const paceBreakdown = calculatePaceMinutesBreakdown(totalSteps);

      const updatedLog: DailyStepLog = {
        ...log,
        steps: totalSteps,
        distanceKm: calculateDistanceKm(totalSteps, profile.height, profile.gender),
        caloriesBurned: calculateStepCalories(totalSteps, profile.weight),
        activeMinutes: calculateActiveMinutes(totalSteps),
        hourlySteps: hourly,
        casualMinutes: paceBreakdown.casualMinutes,
        briskMinutes: paceBreakdown.briskMinutes,
        powerMinutes: paceBreakdown.powerMinutes,
      };

      if (existingIndex >= 0) {
        const next = [...prev];
        next[existingIndex] = updatedLog;
        return next;
      } else {
        return [updatedLog, ...prev];
      }
    });
  };

  const requestStepPermission = async () => {
    const status = await requestStepSensorPermission();
    setStepSensorPermission(status);
  };

  // Automatic Native Android Step Permission Check & Initialization Effect
  useEffect(() => {
    const initNativePermissions = async () => {
      const isNative = typeof window !== "undefined" && (window as any).Capacitor?.isNativePlatform?.();
      if (!isNative) return;

      try {
        const status = await NativeStepCounter.checkPermission();
        if (status && status.granted) {
          setStepSensorPermission("granted");
          localStorage.setItem("gymbro_step_permission", "granted");
          await NativeStepCounter.startStepCounter();
        } else {
          const saved = localStorage.getItem("gymbro_step_permission");
          if (saved !== "denied") {
            const req = await NativeStepCounter.requestPermission();
            if (req && req.granted) {
              setStepSensorPermission("granted");
              localStorage.setItem("gymbro_step_permission", "granted");
              await NativeStepCounter.startStepCounter();
            } else {
              setStepSensorPermission("denied");
              localStorage.setItem("gymbro_step_permission", "denied");
            }
          } else {
            setStepSensorPermission("denied");
          }
        }
      } catch (err) {
        console.warn("Native step counter permission initialization error:", err);
      }
    };

    initNativePermissions();
  }, []);

  // GPS Outdoor Tracking Effect (Lat/Lng Haversine Distance & Step Calculation)
  useEffect(() => {
    if (stepTrackingMode !== "outdoor_gps") {
      GpsPedometerService.stopTracking();
      setGpsTrackingState(prev => ({ ...prev, isTracking: false }));
      return;
    }

    GpsPedometerService.startTracking(
      profile.height || 175,
      profile.gender || "Male",
      (state) => {
        setGpsTrackingState(state);
        if (state.currentSteps > 0) {
          setTodaySteps(state.currentSteps);
        }
      }
    );

    return () => {
      GpsPedometerService.stopTracking();
    };
  }, [stepTrackingMode, profile.height, profile.gender]);

  // Real-time Motion Sensor Auto-Listener Effect (Only active during Indoor Treadmill Mode)
  useEffect(() => {
    if (stepSensorPermission === "denied" || stepTrackingMode !== "indoor_treadmill") return;

    const stopListener = startStepSensorListener((stepsAdded) => {
      addSteps(stepsAdded);
    });

    return () => {
      stopListener();
    };
  }, [stepSensorPermission, stepTrackingMode]);

  // Seamless 24/7 Hardware Step Sync Engine for Native Android & Background Sync
  useEffect(() => {
    let appStateListener: any = null;
    let nativeStepListener: any = null;
    let pollInterval: any = null;

    const isNative = typeof window !== "undefined" && (window as any).Capacitor?.isNativePlatform?.();

    const syncBackgroundHardwareSteps = async () => {
      const bgSteps = await fetchNativeBackgroundSteps();
      if (bgSteps !== null && bgSteps >= 0) {
        setTodaySteps(bgSteps);
      }
    };

    if (isNative) {
      // 1. Initial immediate sync from native hardware
      syncBackgroundHardwareSteps();

      // 2. High-frequency background sync timer (checks hardware SharedPreferences every 1.5 seconds)
      pollInterval = setInterval(() => {
        syncBackgroundHardwareSteps();
      }, 1500);

      // 3. Direct event-driven Native hardware listener
      try {
        NativeStepCounter.addListener("stepUpdate", (data: { steps: number; date: string }) => {
          if (typeof data?.steps === "number") {
            setTodaySteps(data.steps);
          }
        }).then(listener => {
          nativeStepListener = listener;
        }).catch(err => {
          console.warn("Failed to subscribe to native stepUpdate listener:", err);
        });
      } catch (err) {
        console.warn("NativeStepCounter addListener error:", err);
      }

      // 4. Immediate sync when user unlocks phone or re-opens app from background
      import("@capacitor/app").then(({ App }) => {
        App.addListener("appStateChange", (state) => {
          if (state.isActive) {
            syncBackgroundHardwareSteps();
          }
        }).then(listener => {
          appStateListener = listener;
        });
      }).catch(() => { });
    }

    return () => {
      if (pollInterval) clearInterval(pollInterval);
      if (nativeStepListener && typeof nativeStepListener.remove === "function") {
        nativeStepListener.remove();
      }
      if (appStateListener && typeof appStateListener.remove === "function") {
        appStateListener.remove();
      }
    };
  }, []);

  const updateCalorieGoal = (newGoal: number) => {
    if (newGoal <= 0) return;
    setDailyCalorieGoal(newGoal);
    setFoodLogs(prev => {
      const currentLog = prev[todayStr] || createEmptyCalorieLog(todayStr, newGoal);
      return {
        ...prev,
        [todayStr]: {
          ...currentLog,
          targetCalories: newGoal,
          targetProtein: Math.round((newGoal * 0.30) / 4),
          targetCarbs: Math.round((newGoal * 0.40) / 4),
          targetFat: Math.round((newGoal * 0.30) / 9)
        }
      };
    });
  };

  const logFoodItem = (date: string, itemData: Omit<FoodItem, "id" | "loggedAt">) => {
    const targetDate = date || todayStr;
    const newItem: FoodItem = {
      ...itemData,
      id: Date.now().toString() + Math.random().toString(36).substring(2, 7),
      loggedAt: new Date().toISOString()
    };

    setFoodLogs(prev => {
      const existingLog = prev[targetDate] || createEmptyCalorieLog(targetDate, dailyCalorieGoal);
      return {
        ...prev,
        [targetDate]: {
          ...existingLog,
          items: [newItem, ...existingLog.items]
        }
      };
    });
  };

  const deleteFoodItem = (date: string, itemId: string) => {
    const targetDate = date || todayStr;
    setFoodLogs(prev => {
      const existingLog = prev[targetDate];
      if (!existingLog) return prev;
      return {
        ...prev,
        [targetDate]: {
          ...existingLog,
          items: existingLog.items.filter(item => item.id !== itemId)
        }
      };
    });
  };

  const saveCustomMeal = (mealData: Omit<SavedMeal, "id" | "createdAt">) => {
    const newSavedMeal: SavedMeal = {
      ...mealData,
      id: "saved_" + Date.now().toString() + Math.random().toString(36).substring(2, 7),
      createdAt: new Date().toISOString()
    };
    setSavedMeals(prev => [newSavedMeal, ...prev.filter(m => m.name.toLowerCase() !== mealData.name.toLowerCase())]);
  };

  const deleteSavedMeal = (id: string) => {
    setSavedMeals(prev => prev.filter(m => m.id !== id));
  };

  return (
    <WorkoutContext.Provider
      value={{
        profile,
        updateProfile,
        exercises,
        addCustomExercise,
        editCustomExercise,
        templates,
        saveTemplate,
        deleteTemplate,
        history,
        saveSession,
        deleteSession,
        personalRecords,
        bodyWeightLogs,
        addWeightLog,
        deleteWeightLog,
        measurementLogs,
        addMeasurementLog,
        deleteMeasurementLog,
        progressPhotos,
        addProgressPhoto,
        deleteProgressPhoto,
        weeklyPlanner,
        updatePlannerDay,
        goals,
        addGoal,
        deleteGoal,
        reminders,
        updateReminder,
        streak,
        activeSession,
        startNewSession,
        updateActiveSession,
        finishActiveSession,
        discardActiveSession,
        pauseActiveSession,
        resumeActiveSession,
        clearAllData,
        progressiveOverloadSuggestions,
        clearProgressiveOverloadSuggestions,
        unlockedAchievements,
        achievementPoints,
        achievementCelebrationQueue,
        dismissAchievementCelebration,
        restRemaining,
        totalRestTime,
        restPaused,
        startRestTimer,
        setRestRemaining,
        setRestPaused,
        adjustRestTime,
        stepLogs,
        todayStepLog,
        dailyStepGoal,
        updateDailyStepGoal,
        addSteps,
        setTodaySteps,
        stepSensorPermission,
        requestStepPermission,
        stepTrackingMode,
        updateStepTrackingMode,
        gpsTrackingState,
        finishOutdoorWalkSession,
        resetGpsTracking,
        foodLogs,
        todayCalorieLog,
        dailyCalorieGoal,
        updateCalorieGoal,
        logFoodItem,
        deleteFoodItem,
        savedMeals,
        saveCustomMeal,
        deleteSavedMeal,
        currentUser,
        loginUser,
        registerUser,
        logoutUser,
        syncStatus,
        lastSyncedAt,
        syncWithCloud
      }}
    >
      {children}
    </WorkoutContext.Provider>
  );
};

export const useWorkout = () => {
  const context = useContext(WorkoutContext);
  if (context === undefined) {
    throw new Error("useWorkout must be used within a WorkoutProvider");
  }
  return context;
};
