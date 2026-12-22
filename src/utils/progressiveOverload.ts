import { WorkoutSession, Exercise } from "../types";

export type OverloadAction = "increase_weight" | "increase_reps" | "deload" | "maintain";

export interface OverloadSuggestion {
  exerciseId: string | number;
  exerciseName: string;
  action: OverloadAction;
  suggestedWeight: number;
  suggestedReps: string;
  previousWeight: number;
  previousReps: string;
  confidence: number;
  reasoning: string;
  sessionCount: number;
}

export interface ExerciseTrend {
  exerciseId: string | number;
  direction: "up" | "down" | "stable";
  percentChange: number;
  label: string;
  sessionCount: number;
}

function getCompletedSets(session: WorkoutSession, exerciseId: string | number) {
  if (!session || !Array.isArray(session.exercises)) return [];
  const ex = session.exercises.find(e => e && String(e.exerciseId) === String(exerciseId));
  if (!ex || !Array.isArray(ex.sets)) return [];
  return ex.sets.filter(s => s && s.completed);
}

function getAvgReps(session: WorkoutSession, exerciseId: string | number): number {
  const sets = getCompletedSets(session, exerciseId);
  if (sets.length === 0) return 0;
  return sets.reduce((sum, s) => sum + (s.reps || 0), 0) / sets.length;
}

function getAvgWeight(session: WorkoutSession, exerciseId: string | number): number {
  const sets = getCompletedSets(session, exerciseId);
  if (sets.length === 0) return 0;
  return sets.reduce((sum, s) => sum + (s.weight || 0), 0) / sets.length;
}

function roundToIncrement(value: number, increment: number): number {
  return Math.round(value / increment) * increment;
}

function getPreviousSessions(
  exerciseId: string | number,
  history: WorkoutSession[],
  excludeSessionId?: string
): WorkoutSession[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter(s =>
      s &&
      s.isCompleted &&
      s.id !== excludeSessionId &&
      s.endedAt &&
      Array.isArray(s.exercises) &&
      s.exercises.some(
        e =>
          e &&
          String(e.exerciseId) === String(exerciseId) &&
          Array.isArray(e.sets) &&
          e.sets.some(set => set && set.completed && (set.weight || 0) > 0)
      )
    )
    .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime());
}

export function formatWeight(weight: number): string {
  if (weight % 1 === 0) {
    return String(Math.round(weight));
  }
  return String(Number(weight.toFixed(1)));
}

function getSessionMaxWeightAndReps(session: WorkoutSession, exerciseId: string | number): { weight: number; reps: number; repsLabel: string } {
  const sets = getCompletedSets(session, exerciseId);
  if (sets.length === 0) return { weight: 0, reps: 0, repsLabel: "" };
  const maxWeightSet = sets.reduce((max, s) => {
    if (s.weight > max.weight) return s;
    if (s.weight === max.weight && s.reps > max.reps) return s;
    return max;
  }, sets[0]);
  return {
    weight: maxWeightSet.weight,
    reps: maxWeightSet.reps,
    repsLabel: String(maxWeightSet.reps)
  };
}

export function getExerciseSuggestion(
  exerciseId: string | number,
  exerciseName: string,
  history: WorkoutSession[],
  excludeSessionId?: string,
  weightUnit: "kg" | "lbs" = "kg"
): OverloadSuggestion | null {
  const prevSessions = getPreviousSessions(exerciseId, history, excludeSessionId);
  if (prevSessions.length === 0) return null;

  const lastSession = prevSessions[0];
  const lastSets = getCompletedSets(lastSession, exerciseId);
  if (lastSets.length === 0) return null;

  const increment = weightUnit === "kg" ? 2.5 : 5;
  const lastStats = getSessionMaxWeightAndReps(lastSession, exerciseId);
  const lastWeight = roundToIncrement(lastStats.weight, increment);
  const lastReps = lastStats.reps;
  const lastRepsLabel = lastStats.repsLabel;
  const confidence =
    prevSessions.length >= 4 ? 88 :
      prevSessions.length === 3 ? 80 :
        prevSessions.length === 2 ? 72 : 65;

  if (prevSessions.length >= 3) {
    const s0 = getSessionMaxWeightAndReps(prevSessions[0], exerciseId);
    const s1 = getSessionMaxWeightAndReps(prevSessions[1], exerciseId);
    const s2 = getSessionMaxWeightAndReps(prevSessions[2], exerciseId);

    const w0 = s0.weight;
    const w1 = s1.weight;
    const w2 = s2.weight;
    const r0 = s0.reps;
    const r2 = s2.reps;
    const weightsStable = Math.abs(w0 - w1) < 1.5 && Math.abs(w1 - w2) < 1.5;
    const repsDeclining = r0 < r2 * 0.88;
    const repsStable = Math.abs(r0 - r2) < 1.2;

    if (weightsStable && repsDeclining) {
      const deloadWeight = roundToIncrement(lastWeight * 0.9, increment);
      const suggestedRepsNum = Math.round(lastReps);
      return {
        exerciseId, exerciseName, action: "deload",
        suggestedWeight: deloadWeight,
        suggestedReps: `${suggestedRepsNum}-${suggestedRepsNum + 2}`,
        previousWeight: lastWeight, previousReps: lastRepsLabel,
        confidence: Math.min(confidence, 80),
        reasoning: `Reps dropped over ${prevSessions.length} sessions at the same weight. A short deload helps recovery and protects your technique.`,
        sessionCount: prevSessions.length
      };
    }

    if (weightsStable && repsStable) {
      const newWeight = roundToIncrement(lastWeight + increment, increment);
      const suggestedRepsNum = Math.round(lastReps);
      return {
        exerciseId, exerciseName, action: "increase_weight",
        suggestedWeight: newWeight,
        suggestedReps: `${Math.max(suggestedRepsNum - 2, 1)}-${suggestedRepsNum}`,
        previousWeight: lastWeight, previousReps: lastRepsLabel,
        confidence,
        reasoning: `Consistent performance at ${formatWeight(lastWeight)}${weightUnit} for ${prevSessions.length} sessions. Time to add weight.`,
        sessionCount: prevSessions.length
      };
    }
  }

  if (prevSessions.length >= 2) {
    const s0 = getSessionMaxWeightAndReps(prevSessions[0], exerciseId);
    const s1 = getSessionMaxWeightAndReps(prevSessions[1], exerciseId);

    const r0 = s0.reps;
    const r1 = s1.reps;
    const w0 = s0.weight;
    const w1 = s1.weight;

    if (r0 >= r1 * 1.08 && Math.abs(w0 - w1) < 1.5) {
      const newWeight = roundToIncrement(lastWeight + increment, increment);
      const suggestedRepsNum = Math.round(lastReps);
      return {
        exerciseId, exerciseName, action: "increase_weight",
        suggestedWeight: newWeight,
        suggestedReps: `${Math.max(suggestedRepsNum - 2, 1)}-${suggestedRepsNum}`,
        previousWeight: lastWeight, previousReps: lastRepsLabel,
        confidence,
        reasoning: `Reps improved from ~${Math.round(r1)} to ~${Math.round(r0)} at the same weight. You are ready for a heavier load.`,
        sessionCount: prevSessions.length
      };
    }

    if (r0 < r1 * 0.85) {
      const deloadWeight = roundToIncrement(lastWeight * 0.9, increment);
      const suggestedRepsNum = Math.round(lastReps);
      return {
        exerciseId, exerciseName, action: "deload",
        suggestedWeight: deloadWeight,
        suggestedReps: `${suggestedRepsNum}-${suggestedRepsNum + 2}`,
        previousWeight: lastWeight, previousReps: lastRepsLabel,
        confidence: Math.min(confidence, 75),
        reasoning: `Rep count dropped from ~${Math.round(r1)} to ~${Math.round(r0)}. A short deload will help your body recover.`,
        sessionCount: prevSessions.length
      };
    }
  }

  const suggestedRepsNum = Math.round(lastReps);
  return {
    exerciseId, exerciseName, action: "maintain",
    suggestedWeight: lastWeight,
    suggestedReps: `${suggestedRepsNum}-${suggestedRepsNum + 1}`,
    previousWeight: lastWeight, previousReps: lastRepsLabel,
    confidence: Math.min(confidence, 70),
    reasoning: `Keep the same weight. Try to squeeze out an extra rep each set this session.`,
    sessionCount: prevSessions.length
  };
}

export function getPostWorkoutSuggestions(
  session: WorkoutSession,
  history: WorkoutSession[],
  exercises: Exercise[],
  weightUnit: "kg" | "lbs" = "kg"
): OverloadSuggestion[] {
  const suggestions: OverloadSuggestion[] = [];
  for (const se of session.exercises) {
    const exDetail = exercises.find(e => String(e.id) === String(se.exerciseId));
    const name = exDetail ? String(exDetail.name) : "Unknown Exercise";
    const completedWeighted = se.sets.filter(s => s.completed && s.weight > 0);
    if (completedWeighted.length === 0) continue;
    const suggestion = getExerciseSuggestion(se.exerciseId, name, history, session.id, weightUnit);
    if (suggestion) suggestions.push(suggestion);
  }
  return suggestions;
}

export function getExerciseTrend(
  exerciseId: string | number,
  history: WorkoutSession[]
): ExerciseTrend | null {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 56);

  const relevantSessions = history
    .filter(s =>
      s.isCompleted &&
      new Date(s.endedAt) >= cutoff &&
      s.exercises.some(
        e =>
          String(e.exerciseId) === String(exerciseId) &&
          e.sets.some(set => set.completed && set.weight > 0 && set.reps > 0)
      )
    )
    .sort((a, b) => new Date(a.endedAt).getTime() - new Date(b.endedAt).getTime());

  if (relevantSessions.length < 2) return null;

  const session1RMs = relevantSessions.map(session => {
    const ex = session.exercises.find(e => String(e.exerciseId) === String(exerciseId));
    if (!ex) return 0;
    const validSets = ex.sets.filter(s => s.completed && s.weight > 0 && s.reps > 0);
    if (validSets.length === 0) return 0;
    const bests = validSets.map(s => s.reps === 1 ? s.weight : s.weight * (1 + s.reps / 30));
    return Math.max(...bests);
  }).filter(r => r > 0);

  if (session1RMs.length < 2) return null;

  const midpoint = Math.floor(session1RMs.length / 2);
  const firstHalf = session1RMs.slice(0, midpoint);
  const secondHalf = session1RMs.slice(midpoint);
  const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

  const percentChange = ((secondAvg - firstAvg) / firstAvg) * 100;
  const rounded = Math.round(percentChange * 10) / 10;

  let direction: "up" | "down" | "stable";
  let label: string;

  if (percentChange > 5) {
    direction = "up";
    label = rounded >= 15 ? "Excellent progress! Keep it up." : "Good improvement. Keep progressing.";
  } else if (percentChange < -5) {
    direction = "down";
    label = percentChange < -15 ? "Significant drop. Prioritize rest and recovery." : "Possible fatigue. Consider a deload week.";
  } else {
    direction = "stable";
    label = "Maintaining strength. Push for progression.";
  }

  return { exerciseId, direction, percentChange: rounded, label, sessionCount: relevantSessions.length };
}

export function getLastExerciseSession(
  exerciseId: string | number,
  history: WorkoutSession[],
  excludeSessionId?: string
): { weight: number; repsLabel: string } | null {
  const sessions = getPreviousSessions(exerciseId, history, excludeSessionId);
  if (sessions.length === 0) return null;
  const last = sessions[0];
  const sets = getCompletedSets(last, exerciseId);
  if (sets.length === 0) return null;
  const lastStats = getSessionMaxWeightAndReps(last, exerciseId);
  return { weight: lastStats.weight, repsLabel: lastStats.repsLabel };
}

// ── Performance Score ─────────────────────────────────────────────────────────

export interface PerformanceScoreBreakdown {
  consistency: number;      // 0-100, weight 30%
  progressiveOverload: number; // 0-100, weight 25%
  volume: number;           // 0-100, weight 20%
  completion: number;       // 0-100, weight 15%
  goalProgress: number;     // 0-100, weight 10%
  total: number;            // 0-100 weighted total
  grade: string;            // A+, A, B+, B, C+, C, D
  gradeColor: string;       // tailwind color class
  dataPoints: number;       // how many sessions were used
}

function getDateRangeHistory(history: WorkoutSession[], daysBack: number): WorkoutSession[] {
  if (!Array.isArray(history)) return [];
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysBack);
  return history.filter(s => s && s.isCompleted && s.endedAt && new Date(s.endedAt) >= cutoff);
}

function getWeekStart(): Date {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export function calculatePerformanceScore(
  history: WorkoutSession[],
  goals: Array<{ currentValue: number; targetValue: number; isCompleted: boolean }>,
  weeklyPlanner?: any
): PerformanceScoreBreakdown {
  const safeHistory = Array.isArray(history) ? history : [];
  const safeGoals = Array.isArray(goals) ? goals : [];
  const safePlanner = weeklyPlanner && typeof weeklyPlanner === "object" ? weeklyPlanner : {};

  const thisWeekStart = getWeekStart();
  const lastWeekStart = new Date(thisWeekStart);
  lastWeekStart.setDate(lastWeekStart.getDate() - 7);

  const thisWeekSessions = safeHistory.filter(
    s => s && s.isCompleted && s.endedAt && new Date(s.endedAt) >= thisWeekStart
  );
  const lastWeekSessions = safeHistory.filter(
    s => s && s.isCompleted && s.endedAt &&
      new Date(s.endedAt) >= lastWeekStart &&
      new Date(s.endedAt) < thisWeekStart
  );
  const last14DaySessions = getDateRangeHistory(safeHistory, 14);

  // ── 1. Consistency (30%) ──────────────────────────────────────────────────
  // Compare workouts done this week vs planned days in the weekly planner
  const plannedDays = Object.values(safePlanner).filter(v => v !== null && v !== undefined).length;
  const doneThisWeek = thisWeekSessions.length;
  let consistency: number;
  if (plannedDays > 0) {
    consistency = Math.min(100, Math.round((doneThisWeek / plannedDays) * 100));
  } else {
    // No planner set — reward for working out at all this week
    consistency = Math.min(100, doneThisWeek * 25); // 4 workouts = 100%
  }

  // ── 2. Progressive Overload (25%) ────────────────────────────────────────
  // For each exercise in the most recent workout, did weight or reps improve?
  let progressiveOverload = 50; // default neutral
  const recentSession = safeHistory.filter(s => s && s.isCompleted && s.endedAt)
    .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())[0];

  if (recentSession && Array.isArray(recentSession.exercises) && last14DaySessions.length >= 2) {
    let improvedCount = 0;
    let totalExercises = 0;

    recentSession.exercises.forEach(se => {
      if (!se) return;
      const prevSessions = getPreviousSessions(se.exerciseId, safeHistory, recentSession.id);
      if (prevSessions.length === 0) return;
      totalExercises++;

      const recentAvgW = getAvgWeight(recentSession, se.exerciseId);
      const recentAvgR = getAvgReps(recentSession, se.exerciseId);
      const prevAvgW = getAvgWeight(prevSessions[0], se.exerciseId);
      const prevAvgR = getAvgReps(prevSessions[0], se.exerciseId);

      if (recentAvgW > prevAvgW + 0.5 || recentAvgR > prevAvgR + 0.5) {
        improvedCount++;
      }
    });

    if (totalExercises > 0) {
      progressiveOverload = Math.round((improvedCount / totalExercises) * 100);
    }
  }

  // ── 3. Volume (20%) ──────────────────────────────────────────────────────
  // Total volume this week vs last week (weight × reps × sets per session)
  const calcVolume = (sessions: WorkoutSession[]) =>
    sessions.reduce((total, s) =>
      total + (Array.isArray(s?.exercises) ? s.exercises : []).reduce((exTotal, ex) =>
        exTotal + (Array.isArray(ex?.sets) ? ex.sets : []).reduce((setTotal, set) =>
          setTotal + ((set?.weight || 0) * (set?.reps || 0)), 0), 0), 0);

  const thisWeekVolume = calcVolume(thisWeekSessions);
  const lastWeekVolume = calcVolume(lastWeekSessions);
  let volume: number;
  if (lastWeekVolume === 0) {
    // No data last week — use absolute volume heuristic
    volume = thisWeekVolume > 0 ? Math.min(100, Math.round(thisWeekVolume / 5000 * 100)) : 0;
  } else {
    const ratio = thisWeekVolume / lastWeekVolume;
    volume = ratio >= 1.1 ? 100 :
      ratio >= 0.95 ? Math.round(ratio * 85) :
        ratio >= 0.8 ? Math.round(ratio * 70) : 40;
    volume = Math.min(100, Math.max(0, volume));
  }

  // ── 4. Workout Completion (15%) ──────────────────────────────────────────
  // Completed sets / total sets in the last session
  let completion = 75; // default if no data
  if (recentSession && Array.isArray(recentSession.exercises)) {
    const totalSets = recentSession.exercises.reduce((t, ex) => t + (Array.isArray(ex?.sets) ? ex.sets.length : 0), 0);
    const completedSets = recentSession.exercises.reduce(
      (t, ex) => t + (Array.isArray(ex?.sets) ? ex.sets.filter(s => s && s.completed).length : 0), 0
    );
    completion = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 75;
  }

  // ── 5. Goal Progress (10%) ───────────────────────────────────────────────
  // Average progress across all active goals
  let goalProgress = 0;
  const activeGoals = safeGoals.filter(g => g && !g.isCompleted);
  if (activeGoals.length === 0) {
    goalProgress = 70; // neutral — no goals set
  } else {
    const avgProgress = activeGoals.reduce((sum, g) => {
      const pct = (g?.targetValue || 0) > 0
        ? Math.min(100, ((g?.currentValue || 0) / g.targetValue) * 100)
        : 0;
      return sum + pct;
    }, 0) / activeGoals.length;
    goalProgress = Math.round(avgProgress);
  }

  // ── Weighted Total ────────────────────────────────────────────────────────
  const total = Math.round(
    consistency * 0.30 +
    progressiveOverload * 0.25 +
    volume * 0.20 +
    completion * 0.15 +
    goalProgress * 0.10
  );

  // ── Grade ─────────────────────────────────────────────────────────────────
  const grade =
    total >= 93 ? "A+" :
      total >= 85 ? "A" :
        total >= 78 ? "B+" :
          total >= 70 ? "B" :
            total >= 62 ? "C+" :
              total >= 55 ? "C" : "D";

  const gradeColor =
    total >= 85 ? "text-emerald-500" :
      total >= 70 ? "text-blue-500" :
        total >= 55 ? "text-amber-500" : "text-rose-500";
  return {
    consistency,
    progressiveOverload,
    volume,
    completion,
    goalProgress,
    total,
    grade,
    gradeColor,
    dataPoints: last14DaySessions.length
  };
}

// ── Strength Milestone Prediction ─────────────────────────────────────────────

export interface MilestonePrediction {
  targetWeight: number;
  weeksRemaining: number;
  targetDate: string;
  status: "on_track" | "slow" | "plateaued";
  confidence: number;
}

export interface ExercisePredictionResult {
  exerciseId: string | number;
  current1RM: number;
  progressRatePerWeek: number; // in weight unit (kg or lbs)
  milestones: MilestonePrediction[];
}

export function predictStrengthMilestones(
  exerciseId: string | number,
  history: WorkoutSession[],
  currentBestWeight: number
): ExercisePredictionResult | null {
  // Get all completed workouts containing this exercise
  const sessions = history
    .filter(s =>
      s.isCompleted &&
      s.exercises.some(
        e =>
          String(e.exerciseId) === String(exerciseId) &&
          e.sets.some(set => set.completed && set.weight > 0 && set.reps > 0)
      )
    )
    .sort((a, b) => new Date(a.endedAt).getTime() - new Date(b.endedAt).getTime());

  if (sessions.length < 3) return null;

  // Map to historical 1RM data points with dates
  const dataPoints = sessions.map(session => {
    const ex = session.exercises.find(e => String(e.exerciseId) === String(exerciseId));
    if (!ex) return { date: new Date(session.endedAt), oneRepMax: 0 };
    const validSets = ex.sets.filter(s => s.completed && s.weight > 0 && s.reps > 0);
    if (validSets.length === 0) return { date: new Date(session.endedAt), oneRepMax: 0 };

    // Max 1RM in this session
    const best1RM = Math.max(...validSets.map(s =>
      s.reps === 1 ? s.weight : s.weight * (1 + s.reps / 30)
    ));
    return {
      date: new Date(session.endedAt),
      oneRepMax: best1RM
    };
  }).filter(dp => dp.oneRepMax > 0);

  if (dataPoints.length < 3) return null;

  const current1RM = dataPoints[dataPoints.length - 1].oneRepMax;

  // Calculate average weekly progress rate using simple linear regression
  const firstDate = dataPoints[0].date.getTime();
  const lastDate = dataPoints[dataPoints.length - 1].date.getTime();
  const timeDiffWeeks = Math.max(1, (lastDate - firstDate) / (1000 * 60 * 60 * 24 * 7));

  const initial1RM = dataPoints[0].oneRepMax;
  const progressRatePerWeek = Math.max(0, (current1RM - initial1RM) / timeDiffWeeks);

  // Generate target milestones based on current weight
  // Milestones: round values larger than current 1RM
  const increments = [10, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 250];
  const activeMilestones = increments.filter(m => m > current1RM).slice(0, 3);

  // If no increments are larger, use relative increments
  if (activeMilestones.length === 0) {
    const nextRound = Math.ceil(current1RM / 10) * 10;
    activeMilestones.push(nextRound);
    activeMilestones.push(nextRound + 10);
    activeMilestones.push(nextRound + 20);
  }

  const milestones: MilestonePrediction[] = activeMilestones.map(targetWeight => {
    const weightNeeded = targetWeight - current1RM;

    let weeksRemaining = 999;
    let status: "on_track" | "slow" | "plateaued" = "plateaued";
    let confidence = 50;

    if (progressRatePerWeek > 0.1) {
      weeksRemaining = Math.ceil(weightNeeded / progressRatePerWeek);
      status = weeksRemaining <= 8 ? "on_track" : "slow";
      confidence = Math.max(30, Math.min(90, Math.round(90 - (weeksRemaining * 2))));
    } else {
      status = "plateaued";
      confidence = 20;
    }

    const targetDateObj = new Date();
    targetDateObj.setDate(targetDateObj.getDate() + (weeksRemaining === 999 ? 365 : weeksRemaining * 7));
    const targetDate = targetDateObj.toLocaleDateString(undefined, { month: "short", year: "numeric" });

    return {
      targetWeight,
      weeksRemaining,
      targetDate: weeksRemaining === 999 ? "N/A (Plateau)" : targetDate,
      status,
      confidence
    };
  });

  return {
    exerciseId,
    current1RM: Math.round(current1RM * 10) / 10,
    progressRatePerWeek: Math.round(progressRatePerWeek * 100) / 100,
    milestones
  };
}

export type OverloadScheme = "pyramid" | "reverse_pyramid" | "straight_sets";

export function detectProgressiveOverloadScheme(
  exerciseId?: string | number,
  history: WorkoutSession[] = [],
  currentSets?: Array<{ weight: number; reps: number; completed: boolean }>,
  excludeSessionId?: string
): { scheme: OverloadScheme; label: string } {
  if (!exerciseId) {
    return { scheme: "straight_sets", label: "Straight Sets" };
  }

  const sessionSetPatterns: Array<"pyramid" | "reverse_pyramid" | "straight_sets"> = [];

  // 1. Check current workout completed sets first if available
  if (currentSets && currentSets.length >= 2) {
    const completedCurrent = currentSets.filter(s => s.completed && s.weight > 0);
    if (completedCurrent.length >= 2) {
      let strictlyIncreasing = true;
      let strictlyDecreasing = true;
      let allEqual = true;

      for (let i = 1; i < completedCurrent.length; i++) {
        const diff = completedCurrent[i].weight - completedCurrent[i - 1].weight;
        if (diff <= 0) strictlyIncreasing = false;
        if (diff >= 0) strictlyDecreasing = false;
        if (Math.abs(diff) > 0.5) allEqual = false;
      }

      if (strictlyIncreasing && !allEqual) sessionSetPatterns.push("pyramid");
      else if (strictlyDecreasing && !allEqual) sessionSetPatterns.push("reverse_pyramid");
      else if (allEqual) sessionSetPatterns.push("straight_sets");
    }
  }

  // 2. Check past completed sessions
  const prevSessions = getPreviousSessions(exerciseId, history, excludeSessionId);
  for (const session of prevSessions.slice(0, 3)) {
    const sets = getCompletedSets(session, exerciseId).filter(s => s.weight > 0);
    if (sets.length >= 2) {
      let strictlyIncreasing = true;
      let strictlyDecreasing = true;
      let allEqual = true;

      for (let i = 1; i < sets.length; i++) {
        const diff = sets[i].weight - sets[i - 1].weight;
        if (diff <= 0) strictlyIncreasing = false;
        if (diff >= 0) strictlyDecreasing = false;
        if (Math.abs(diff) > 0.5) allEqual = false;
      }

      if (strictlyIncreasing && !allEqual) sessionSetPatterns.push("pyramid");
      else if (strictlyDecreasing && !allEqual) sessionSetPatterns.push("reverse_pyramid");
      else if (allEqual) sessionSetPatterns.push("straight_sets");
    }
  }

  if (sessionSetPatterns.length === 0) {
    return { scheme: "straight_sets", label: "Straight Sets" };
  }

  let pyramidCount = 0;
  let reversePyramidCount = 0;
  let straightSetsCount = 0;

  for (const p of sessionSetPatterns) {
    if (p === "pyramid") pyramidCount++;
    else if (p === "reverse_pyramid") reversePyramidCount++;
    else straightSetsCount++;
  }

  let scheme: OverloadScheme = sessionSetPatterns[0];

  if (pyramidCount > reversePyramidCount && pyramidCount > straightSetsCount) {
    scheme = "pyramid";
  } else if (reversePyramidCount > pyramidCount && reversePyramidCount > straightSetsCount) {
    scheme = "reverse_pyramid";
  } else if (straightSetsCount > pyramidCount && straightSetsCount > reversePyramidCount) {
    scheme = "straight_sets";
  }

  const label =
    scheme === "pyramid" ? "Pyramid Setup" :
      scheme === "reverse_pyramid" ? "Reverse Pyramid" :
        "Straight Sets";

  return { scheme, label };
}

export interface AdaptiveAdvice {
  action: "increase_weight" | "maintain" | "adjust_reps";
  suggestedWeight: number;
  suggestedReps: number;
  reason: string;
  scheme: OverloadScheme;
  schemeLabel: string;
}

export function getAdaptiveSuggestion(
  lastWeight: number,
  lastReps: number,
  setIndex: number,
  baselineWeight: number,
  baselineRepsRange: string,
  weightUnit: "kg" | "lbs" = "kg",
  exerciseId?: string | number,
  history: WorkoutSession[] = [],
  currentSets?: Array<{ weight: number; reps: number; completed: boolean }>,
  excludeSessionId?: string
): AdaptiveAdvice {
  const increment = weightUnit === "kg" ? 2.5 : 5;

  const { scheme, label: schemeLabel } = detectProgressiveOverloadScheme(
    exerciseId,
    history,
    currentSets,
    excludeSessionId
  );

  // Extract target reps from target range (e.g. "8-10" -> 10)
  let targetReps = 10;
  if (baselineRepsRange) {
    const parts = baselineRepsRange.split("-").map(p => parseInt(p.trim(), 10));
    const validParts = parts.filter(p => !isNaN(p));
    if (validParts.length > 0) {
      targetReps = Math.max(...validParts);
    }
  }

  const nextSetNum = setIndex + 2;

  let action: "increase_weight" | "maintain" | "adjust_reps" = "maintain";
  let suggestedWeight = lastWeight;
  let suggestedReps = targetReps;
  let reason = "";

  if (scheme === "pyramid") {
    if (lastReps <= targetReps - 3 && lastReps > 0) {
      action = "adjust_reps";
      suggestedWeight = lastWeight;
      suggestedReps = targetReps;
      reason = `[Pyramid Setup] Set ${setIndex + 1} was challenging (${lastReps} reps). Hold at ${formatWeight(lastWeight)}${weightUnit} for Set ${nextSetNum} before stepping up further.`;
    } else if (lastReps >= targetReps + 3) {
      action = "increase_weight";
      suggestedWeight = lastWeight + increment;
      suggestedReps = Math.max(1, targetReps - 2);
      reason = `[Pyramid Setup] You crushed Set ${setIndex + 1} with ${lastReps} reps! Step up to ${formatWeight(suggestedWeight)}${weightUnit} for ${suggestedReps} reps on Set ${nextSetNum}.`;
    } else {
      action = "increase_weight";
      suggestedWeight = lastWeight + increment;
      suggestedReps = Math.max(1, targetReps - 1);
      reason = `[Pyramid Setup] Solid Set ${setIndex + 1} (${lastReps} reps)! Following your pyramid progression, step up to ${formatWeight(suggestedWeight)}${weightUnit} for ${suggestedReps} reps on Set ${nextSetNum}.`;
    }
  } else if (scheme === "reverse_pyramid") {
    if (setIndex === 0) {
      action = "adjust_reps";
      const dropPct = 0.9;
      suggestedWeight = roundToIncrement(Math.max(increment, lastWeight * dropPct), increment);
      suggestedReps = targetReps + 2;
      reason = `[Reverse Pyramid] Top Set completed! Back-off for Set ${nextSetNum}: drop weight ~10% to ${formatWeight(suggestedWeight)}${weightUnit} and target ${suggestedReps} hypertrophy reps.`;
    } else if (lastReps <= targetReps - 3 && lastReps > 0) {
      action = "adjust_reps";
      suggestedWeight = Math.max(0, lastWeight - increment);
      if (suggestedWeight === 0) suggestedWeight = lastWeight;
      suggestedReps = targetReps;
      reason = `[Reverse Pyramid] Set ${setIndex + 1} was tough (${lastReps} reps). Drop to ${formatWeight(suggestedWeight)}${weightUnit} for Set ${nextSetNum} to maintain clean technique.`;
    } else {
      action = "maintain";
      suggestedWeight = Math.max(increment, lastWeight - increment);
      suggestedReps = targetReps + 1;
      reason = `[Reverse Pyramid] Great set! Drop to ${formatWeight(suggestedWeight)}${weightUnit} (or keep steady) for ${suggestedReps} reps on Set ${nextSetNum} to push volume.`;
    }
  } else {
    // STRAIGHT SETS
    if (lastReps >= targetReps + 3) {
      action = "increase_weight";
      suggestedWeight = lastWeight + increment;
      suggestedReps = targetReps;
      reason = `[Straight Sets] You crushed Set ${setIndex + 1} with ${lastReps} reps (target was ${targetReps})! You can step up to ${formatWeight(suggestedWeight)}${weightUnit} or maintain ${formatWeight(lastWeight)}${weightUnit}.`;
    } else if (lastReps >= targetReps + 1) {
      action = "maintain";
      suggestedWeight = lastWeight;
      suggestedReps = targetReps;
      reason = `[Straight Sets] Strong set! Maintain ${formatWeight(lastWeight)}${weightUnit} for Set ${nextSetNum} and hit your target of ${targetReps} reps.`;
    } else if (lastReps <= targetReps - 3 && lastReps > 0) {
      action = "adjust_reps";
      const nextWeight = Math.max(0, lastWeight - increment);
      suggestedWeight = nextWeight === 0 ? lastWeight : nextWeight;
      suggestedReps = targetReps;
      reason = `[Straight Sets] Set ${setIndex + 1} was challenging (${lastReps} reps). Consider dropping to ${formatWeight(suggestedWeight)}${weightUnit} to complete Set ${nextSetNum} safely.`;
    } else {
      action = "maintain";
      suggestedWeight = lastWeight;
      suggestedReps = targetReps;
      reason = `[Straight Sets] Great pace! Maintain ${formatWeight(lastWeight)}${weightUnit} for ${targetReps} reps on Set ${nextSetNum}.`;
    }
  }

  return {
    action,
    suggestedWeight,
    suggestedReps,
    reason,
    scheme,
    schemeLabel
  };
}


