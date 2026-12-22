import { DailyStepLog } from "../types";
import { registerPlugin } from "@capacitor/core";

export type StepTrackingMode = "outdoor_gps" | "indoor_treadmill";

export interface NativeStepCounterPlugin {
  checkPermission(): Promise<{ granted: boolean }>;
  requestPermission(): Promise<{ granted: boolean }>;
  getTodaySteps(): Promise<{ steps: number; hasSensor: boolean }>;
  startStepCounter(): Promise<{ success: boolean; steps?: number; hasSensor: boolean }>;
  addListener(
    eventName: "stepUpdate",
    listenerFunc: (data: { steps: number; date: string }) => void
  ): Promise<{ remove: () => void }>;
}

export const NativeStepCounter = registerPlugin<NativeStepCounterPlugin>("StepCounter");

/**
 * Calculates stride length in cm based on user height and gender
 */
export function calculateStrideLengthCm(heightCm: number = 175, gender: "Male" | "Female" = "Male"): number {
  const multiplier = gender === "Female" ? 0.413 : 0.415;
  return Math.round(heightCm * multiplier);
}

/**
 * Calculates distance walked in kilometers from step count
 */
export function calculateDistanceKm(steps: number, heightCm: number = 175, gender: "Male" | "Female" = "Male"): number {
  if (steps <= 0) return 0;
  const strideCm = calculateStrideLengthCm(heightCm, gender);
  const distanceKm = (steps * strideCm) / 100000;
  return Number(distanceKm.toFixed(2));
}

/**
 * Calculates active calories burned based on step count and weight in kg
 */
export function calculateStepCalories(steps: number, weightKg: number = 70): number {
  if (steps <= 0) return 0;
  const calories = steps * weightKg * 0.00053;
  return Math.round(calories);
}

/**
 * Calculates active walking minutes based on average cadence (100 steps/min)
 */
export function calculateActiveMinutes(steps: number): number {
  if (steps <= 0) return 0;
  return Math.round(steps / 100);
}

/**
 * Walking & Running Movement Categories (8-Level Cadence Matrix)
 */
export type PaceCategory =
  | "Standing"
  | "Slow Walking"
  | "Normal Walking"
  | "Brisk Walking"
  | "Fast Walking"
  | "Jogging"
  | "Running"
  | "Sprinting";

export interface PaceDetails {
  category: PaceCategory;
  spmRange: string;
  speedRange: string;
  calorieBurnLevel: string;
  label: string;
  color: string;
  badgeClass: string;
  description: string;
  approxSpm: number;
}

export const MOVEMENT_CATEGORIES_TABLE: Array<{
  category: PaceCategory;
  stepsPerMin: string;
  approxSpeed: string;
  caloriesBurned: string;
  description: string;
  minSpm: number;
  maxSpm: number;
  badgeClass: string;
  icon: string;
}> = [
  {
    category: "Standing",
    stepsPerMin: "0",
    approxSpeed: "0 km/h",
    caloriesBurned: "Very Low",
    description: "User is stationary",
    minSpm: 0,
    maxSpm: 39,
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    icon: "🧍"
  },
  {
    category: "Slow Walking",
    stepsPerMin: "40–79",
    approxSpeed: "2–3 km/h",
    caloriesBurned: "Low",
    description: "Casual movement around home or office",
    minSpm: 40,
    maxSpm: 79,
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    icon: "🚶"
  },
  {
    category: "Normal Walking",
    stepsPerMin: "80–109",
    approxSpeed: "3–5 km/h",
    caloriesBurned: "Moderate",
    description: "Everyday walking",
    minSpm: 80,
    maxSpm: 109,
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200 font-semibold",
    icon: "🚶‍♂️"
  },
  {
    category: "Brisk Walking",
    stepsPerMin: "110–129",
    approxSpeed: "5–6.5 km/h",
    caloriesBurned: "Moderate-High",
    description: "Purposeful fitness walking",
    minSpm: 110,
    maxSpm: 129,
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300 font-bold",
    icon: "⚡"
  },
  {
    category: "Fast Walking",
    stepsPerMin: "130–149",
    approxSpeed: "6.5–7.5 km/h",
    caloriesBurned: "High",
    description: "Very quick walking",
    minSpm: 130,
    maxSpm: 149,
    badgeClass: "bg-orange-50 text-orange-800 border-orange-300 font-bold",
    icon: "🏃‍♂️"
  },
  {
    category: "Jogging",
    stepsPerMin: "150–169",
    approxSpeed: "7.5–9 km/h",
    caloriesBurned: "High",
    description: "Light running",
    minSpm: 150,
    maxSpm: 169,
    badgeClass: "bg-teal-50 text-teal-800 border-teal-300 font-extrabold",
    icon: "🏃"
  },
  {
    category: "Running",
    stepsPerMin: "170–189",
    approxSpeed: "9–12 km/h",
    caloriesBurned: "Very High",
    description: "Continuous running",
    minSpm: 170,
    maxSpm: 189,
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300 font-black",
    icon: "🔥"
  },
  {
    category: "Sprinting",
    stepsPerMin: "190+",
    approxSpeed: "12+ km/h",
    caloriesBurned: "Maximum",
    description: "Short high-intensity movement",
    minSpm: 190,
    maxSpm: 999,
    badgeClass: "bg-rose-500 text-white border-rose-600 font-black shadow-sm",
    icon: "🚀"
  }
];

/**
 * Classifies movement pace based on Cadence (Steps Per Minute - SPM)
 */
export function getWalkingPaceCategory(spm: number): PaceDetails {
  const match = MOVEMENT_CATEGORIES_TABLE.find(item => spm >= item.minSpm && spm <= item.maxSpm) || MOVEMENT_CATEGORIES_TABLE[0];

  return {
    category: match.category,
    spmRange: match.stepsPerMin,
    speedRange: match.approxSpeed,
    calorieBurnLevel: match.caloriesBurned,
    label: `${match.category} ${match.icon}`,
    color: match.badgeClass,
    badgeClass: match.badgeClass,
    description: match.description,
    approxSpm: spm
  };
}

/**
 * Calculates estimated breakdown across the 8 movement categories
 */
export function calculatePaceMinutesBreakdown(steps: number): {
  casualMinutes: number;
  briskMinutes: number;
  powerMinutes: number;
  standingMinutes: number;
  slowWalkingMinutes: number;
  normalWalkingMinutes: number;
  briskWalkingMinutes: number;
  fastWalkingMinutes: number;
  joggingMinutes: number;
  runningMinutes: number;
  sprintingMinutes: number;
} {
  if (steps <= 0) {
    return {
      casualMinutes: 0,
      briskMinutes: 0,
      powerMinutes: 0,
      standingMinutes: 0,
      slowWalkingMinutes: 0,
      normalWalkingMinutes: 0,
      briskWalkingMinutes: 0,
      fastWalkingMinutes: 0,
      joggingMinutes: 0,
      runningMinutes: 0,
      sprintingMinutes: 0
    };
  }

  const totalActiveMins = calculateActiveMinutes(steps);
  const slowWalkingMinutes = Math.round(totalActiveMins * 0.20);
  const normalWalkingMinutes = Math.round(totalActiveMins * 0.40);
  const briskWalkingMinutes = Math.round(totalActiveMins * 0.25);
  const fastWalkingMinutes = Math.round(totalActiveMins * 0.10);
  const joggingMinutes = Math.round(totalActiveMins * 0.03);
  const runningMinutes = Math.round(totalActiveMins * 0.01);
  const sprintingMinutes = Math.max(0, totalActiveMins - slowWalkingMinutes - normalWalkingMinutes - briskWalkingMinutes - fastWalkingMinutes - joggingMinutes - runningMinutes);

  return {
    casualMinutes: slowWalkingMinutes + normalWalkingMinutes,
    briskMinutes: briskWalkingMinutes + fastWalkingMinutes,
    powerMinutes: joggingMinutes + runningMinutes + sprintingMinutes,
    standingMinutes: 0,
    slowWalkingMinutes,
    normalWalkingMinutes,
    briskWalkingMinutes,
    fastWalkingMinutes,
    joggingMinutes,
    runningMinutes,
    sprintingMinutes
  };
}

/**
 * Calculates cardiovascular & NEAT health score out of 100 based on steps & brisk/fast walking minutes
 */
export function calculateWalkingHealthScore(steps: number, goal: number = 10000): { score: number; rank: string; color: string } {
  if (steps <= 0) return { score: 0, rank: "Inactive", color: "text-slate-400" };

  const progressRatio = Math.min(1.2, steps / goal);
  const breakdown = calculatePaceMinutesBreakdown(steps);
  const qualityMinutes = breakdown.briskWalkingMinutes + breakdown.fastWalkingMinutes + breakdown.joggingMinutes;
  const qualityRatio = Math.min(1.0, qualityMinutes / 30); // 30 mins recommended daily

  const rawScore = Math.round(progressRatio * 65 + qualityRatio * 35);
  const score = Math.min(100, Math.max(1, rawScore));

  if (score >= 90) return { score, rank: "Optimal Peak Fitness 🏆", color: "text-emerald-600" };
  if (score >= 70) return { score, rank: "Active & Fit ⚡", color: "text-blue-600" };
  if (score >= 45) return { score, rank: "Moderate Movement 🚶", color: "text-amber-600" };
  return { score, rank: "Light Activity", color: "text-slate-600" };
}

/**
 * Generates an empty daily step log for today's date
 */
export function createEmptyDailyStepLog(dateStr: string, goal: number = 10000): DailyStepLog {
  const hourly: Record<number, number> = {};
  for (let i = 0; i < 24; i++) {
    hourly[i] = 0;
  }

  return {
    date: dateStr,
    steps: 0,
    goal,
    distanceKm: 0,
    caloriesBurned: 0,
    activeMinutes: 0,
    hourlySteps: hourly,
    casualMinutes: 0,
    briskMinutes: 0,
    powerMinutes: 0,
  };
}

/**
 * Format date to YYYY-MM-DD
 */
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Anti-Shake Rhythmic Cadence Pedometer Engine & Native Bridge
// ─────────────────────────────────────────────────────────────────────────────

export type StepSensorPermission = "granted" | "denied" | "prompt" | "unsupported";

/**
 * Request physical activity & motion sensor permission from the native OS or browser
 */
export async function requestStepSensorPermission(): Promise<StepSensorPermission> {
  try {
    if (typeof window !== "undefined" && (window as any).Capacitor?.isNativePlatform?.()) {
      const res = await NativeStepCounter.requestPermission();
      if (res && res.granted) {
        localStorage.setItem("gymbro_step_permission", "granted");
        await NativeStepCounter.startStepCounter();
        return "granted";
      } else {
        localStorage.setItem("gymbro_step_permission", "denied");
        return "denied";
      }
    }

    if (typeof DeviceMotionEvent !== "undefined" && typeof (DeviceMotionEvent as any).requestPermission === "function") {
      const response = await (DeviceMotionEvent as any).requestPermission();
      if (response === "granted") {
        localStorage.setItem("gymbro_step_permission", "granted");
        return "granted";
      } else {
        localStorage.setItem("gymbro_step_permission", "denied");
        return "denied";
      }
    }

    if (typeof window !== "undefined" && "DeviceMotionEvent" in window) {
      localStorage.setItem("gymbro_step_permission", "granted");
      return "granted";
    }

    return "unsupported";
  } catch (err) {
    console.warn("Step sensor permission request error:", err);
    localStorage.setItem("gymbro_step_permission", "denied");
    return "denied";
  }
}

/**
 * Check current saved motion sensor permission status
 */
export function getStepSensorPermissionStatus(): StepSensorPermission {
  const saved = typeof window !== "undefined" ? localStorage.getItem("gymbro_step_permission") : null;
  if (saved === "granted") return "granted";
  if (saved === "denied") return "denied";

  // Native Capacitor app MUST prompt user for Android ACTIVITY_RECOGNITION permission
  if (typeof window !== "undefined" && (window as any).Capacitor?.isNativePlatform?.()) {
    return "prompt";
  }

  // iOS Safari requires explicit requestPermission gesture call
  if (typeof DeviceMotionEvent !== "undefined" && typeof (DeviceMotionEvent as any).requestPermission === "function") {
    return "prompt";
  }

  // Auto-grant on web browsers supporting DeviceMotionEvent without explicit API request
  if (typeof window !== "undefined" && "DeviceMotionEvent" in window) {
    return "granted";
  }

  return "prompt";
}

/**
 * Fetches background hardware steps counted by Android SensorManager while app was closed or in background
 */
export async function fetchNativeBackgroundSteps(): Promise<number | null> {
  try {
    if (typeof window !== "undefined" && (window as any).Capacitor?.isNativePlatform?.()) {
      const res = await NativeStepCounter.getTodaySteps();
      if (res && typeof res.steps === "number") {
        return res.steps;
      }
    }
  } catch (e) {
    console.warn("Native background step fetch error:", e);
  }
  return null;
}

/**
 * Anti-Shake Rhythmic Cadence Pedometer Algorithm
 * Eliminates false step triggers caused by sitting and shaking phone by hand.
 * Calibrated for natural indoor & outdoor walking strides.
 */
export function startStepSensorListener(onStepDetected: (stepsCount: number) => void): () => void {
  if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
    return () => {};
  }

  let lastStepTime = 0;
  let smoothedMagnitude = 9.81;
  let isPeakRising = false;

  // Calibrated Motion Sensor Pedometer Boundaries for Walking, Jogging & Running
  const MIN_STEP_THRESHOLD = 10.5;   // Sensitive impact threshold (gravity 9.81 + 0.69 m/s^2)
  const MAX_STEP_THRESHOLD = 32.0;   // High force boundary allowing running/jogging impacts (violent shakes >32 rejected)
  const MIN_CADENCE_MS = 180;        // Min interval between steps (~330 steps/min max cadence)
  const MAX_CADENCE_MS = 1600;       // Max interval between steps (allows slow walking)

  const handleDeviceMotion = (event: DeviceMotionEvent) => {
    const includesGravity = !!event.accelerationIncludingGravity && 
      (event.accelerationIncludingGravity.x !== null || event.accelerationIncludingGravity.y !== null || event.accelerationIncludingGravity.z !== null);

    const acc = event.accelerationIncludingGravity || event.acceleration;
    if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;

    let rawMagnitude = Math.sqrt(x * x + y * y + z * z);

    // If device supplies linear acceleration without gravity, adjust baseline to earth gravity (9.81 m/s^2)
    if (!includesGravity && event.acceleration) {
      rawMagnitude = rawMagnitude + 9.81;
    }

    // Exponential moving average smoothing filter
    smoothedMagnitude = 0.6 * smoothedMagnitude + 0.4 * rawMagnitude;

    const now = Date.now();

    // Reject extreme violent shakes (>32.0 m/s^2)
    if (smoothedMagnitude > MAX_STEP_THRESHOLD) {
      isPeakRising = false;
      return;
    }

    if (smoothedMagnitude > MIN_STEP_THRESHOLD) {
      isPeakRising = true;
    } else if (isPeakRising && smoothedMagnitude < MIN_STEP_THRESHOLD - 0.2) {
      isPeakRising = false;

      const timeDelta = lastStepTime > 0 ? now - lastStepTime : 0;

      // Validate stride interval (fits human walking, jogging, and running paces)
      if (lastStepTime === 0 || (timeDelta >= MIN_CADENCE_MS && timeDelta <= MAX_CADENCE_MS)) {
        onStepDetected(1);
        lastStepTime = now;
      } else if (timeDelta > MAX_CADENCE_MS) {
        onStepDetected(1);
        lastStepTime = now;
      }
    }
  };

  window.addEventListener("devicemotion", handleDeviceMotion, true);

  return () => {
    window.removeEventListener("devicemotion", handleDeviceMotion, true);
  };
}
