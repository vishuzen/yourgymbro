import React, { createContext, useContext, useState, useRef, useCallback } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AppScreen =
  | "dashboard"
  | "exercises"
  | "workouts"
  | "live_workout"
  | "progress"
  | "goals"
  | "achievements"
  | "recovery"
  | "muscle_map"
  | "ai_coach"
  | "steps"
  | "calories"
  | "settings"
  | "body_fat";

export type ActivityEventType =
  | "screen_visited"
  | "workout_started"
  | "workout_completed"
  | "workout_paused"
  | "workout_abandoned"
  | "set_completed"
  | "exercise_skipped"
  | "food_logged"
  | "calorie_goal_reached"
  | "protein_goal_reached"
  | "protein_deficit_detected"
  | "step_goal_reached"
  | "step_milestone"
  | "outdoor_walk_started"
  | "bodyweight_logged"
  | "measurement_logged"
  | "progress_photo_uploaded"
  | "body_fat_logged"
  | "goal_created"
  | "goal_completed"
  | "goal_milestone_reached"
  | "achievement_unlocked"
  | "pr_broken";

export interface ActivityEvent {
  type: ActivityEventType;
  screen: AppScreen;
  at: string;
  data?: Record<string, any>;
  label?: string;
}

export interface ScreenVisit {
  screen: AppScreen;
  arrivedAt: string;
  leftAt?: string;
  durationSeconds?: number;
}

interface AppActivityState {
  currentScreen: AppScreen;
  previousScreen: AppScreen | null;
  currentScreenArrivedAt: string;
  recentEvents: ActivityEvent[];
  screenHistory: ScreenVisit[];
}

interface AppActivityContextValue extends AppActivityState {
  setCurrentScreen: (screen: AppScreen) => void;
  logEvent: (type: ActivityEventType, data?: Record<string, any>, label?: string) => void;
  buildActivitySummary: () => string;
  getLastVisitedScreen: () => AppScreen | null;
  getTimeOnCurrentScreen: () => number;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const STORAGE_KEY = "coach_activity_log";
const MAX_EVENTS = 30;
const MAX_SCREEN_HISTORY = 10;

const screenLabels: Record<AppScreen, string> = {
  dashboard: "Dashboard",
  exercises: "Exercise Library",
  workouts: "Workout Planner",
  live_workout: "Live Workout",
  progress: "Progress & History",
  goals: "Goals",
  achievements: "Achievements",
  recovery: "Muscle Recovery",
  muscle_map: "Muscle Visualizer",
  ai_coach: "AI Coach",
  steps: "Step Tracker",
  calories: "Calorie Tracker",
  settings: "Settings",
  body_fat: "Body Fat Tracker",
};

// ─── Storage helpers ──────────────────────────────────────────────────────────
function loadFromStorage(): { events: ActivityEvent[]; screenHistory: ScreenVisit[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { events: [], screenHistory: [] };
    const parsed = JSON.parse(raw);
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      screenHistory: Array.isArray(parsed.screenHistory) ? parsed.screenHistory : [],
    };
  } catch {
    return { events: [], screenHistory: [] };
  }
}

function saveToStorage(events: ActivityEvent[], screenHistory: ScreenVisit[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ events, screenHistory }));
  } catch {}
}

function nowISO() {
  return new Date().toISOString();
}

function formatEventData(data: Record<string, any>): string {
  return Object.entries(data)
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");
}

// ─── Context ──────────────────────────────────────────────────────────────────
const AppActivityContext = createContext<AppActivityContextValue | null>(null);

export const AppActivityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const stored = loadFromStorage();

  const [state, setState] = useState<AppActivityState>({
    currentScreen: "dashboard",
    previousScreen: null,
    currentScreenArrivedAt: nowISO(),
    recentEvents: stored.events,
    screenHistory: stored.screenHistory,
  });

  const stateRef = useRef(state);
  stateRef.current = state;

  const setCurrentScreen = useCallback((screen: AppScreen) => {
    setState(prev => {
      const arrivedNow = nowISO();
      const duration = Math.round(
        (new Date(arrivedNow).getTime() - new Date(prev.currentScreenArrivedAt).getTime()) / 1000
      );
      const closedVisit: ScreenVisit = {
        screen: prev.currentScreen,
        arrivedAt: prev.currentScreenArrivedAt,
        leftAt: arrivedNow,
        durationSeconds: duration,
      };
      const updatedHistory = [...prev.screenHistory, closedVisit].slice(-MAX_SCREEN_HISTORY);

      const navEvent: ActivityEvent = {
        type: "screen_visited",
        screen,
        at: arrivedNow,
        label: `Opened ${screenLabels[screen]}`,
      };
      const updatedEvents = [...prev.recentEvents, navEvent].slice(-MAX_EVENTS);
      saveToStorage(updatedEvents, updatedHistory);

      return {
        ...prev,
        currentScreen: screen,
        previousScreen: prev.currentScreen,
        currentScreenArrivedAt: arrivedNow,
        recentEvents: updatedEvents,
        screenHistory: updatedHistory,
      };
    });
  }, []);

  const logEvent = useCallback((
    type: ActivityEventType,
    data?: Record<string, any>,
    label?: string
  ) => {
    setState(prev => {
      const event: ActivityEvent = {
        type,
        screen: prev.currentScreen,
        at: nowISO(),
        data,
        label: label || type.replace(/_/g, " "),
      };
      const updatedEvents = [...prev.recentEvents, event].slice(-MAX_EVENTS);
      saveToStorage(updatedEvents, prev.screenHistory);
      return { ...prev, recentEvents: updatedEvents };
    });
  }, []);

  const buildActivitySummary = useCallback((): string => {
    const s = stateRef.current;
    const timeOnScreen = Math.round(
      (Date.now() - new Date(s.currentScreenArrivedAt).getTime()) / 1000
    );

    const lines: string[] = [
      `=== USER CURRENT APP ACTIVITY ===`,
      `Current Screen: ${screenLabels[s.currentScreen]} (been here ${timeOnScreen}s)`,
      s.previousScreen ? `Came From: ${screenLabels[s.previousScreen]}` : "",
    ];

    const lastScreens = s.screenHistory.slice(-5);
    if (lastScreens.length > 0) {
      lines.push(
        `Recent Navigation: ${lastScreens
          .map(v => `${screenLabels[v.screen]}(${v.durationSeconds}s)`)
          .join(" → ")}`
      );
    }

    const behaviorEvents = s.recentEvents
      .filter(e => e.type !== "screen_visited")
      .slice(-10);

    if (behaviorEvents.length > 0) {
      lines.push(`\nRecent Actions:`);
      behaviorEvents.forEach(e => {
        const mins = Math.round((Date.now() - new Date(e.at).getTime()) / 60000);
        const timeLabel = mins < 1 ? "just now" : `${mins}m ago`;
        lines.push(
          `  • [${timeLabel}] ${e.label || e.type}${e.data ? ` — ${formatEventData(e.data)}` : ""}`
        );
      });
    } else {
      lines.push(`No significant activity logged yet this session.`);
    }

    return lines.filter(Boolean).join("\n");
  }, []);

  const getLastVisitedScreen = useCallback((): AppScreen | null => {
    return stateRef.current.previousScreen;
  }, []);

  const getTimeOnCurrentScreen = useCallback((): number => {
    return Math.round(
      (Date.now() - new Date(stateRef.current.currentScreenArrivedAt).getTime()) / 1000
    );
  }, []);

  return (
    <AppActivityContext.Provider value={{
      ...state,
      setCurrentScreen,
      logEvent,
      buildActivitySummary,
      getLastVisitedScreen,
      getTimeOnCurrentScreen,
    }}>
      {children}
    </AppActivityContext.Provider>
  );
};

// ─── Hook ──────────────────────────────────────────────────────────────────────
export function useAppActivity(): AppActivityContextValue {
  const ctx = useContext(AppActivityContext);
  if (!ctx) {
    throw new Error("useAppActivity must be used within AppActivityProvider");
  }
  return ctx;
}
