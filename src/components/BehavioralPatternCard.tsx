import React, { useMemo } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { WorkoutSession, WeeklyPlanner } from "../types";
import { TrendingUp, AlertTriangle, Calendar, Activity, Zap, CheckCircle2 } from "lucide-react";
import { motion } from "motion/react";

export interface BehavioralPattern {
  id: string;
  category: "consistency" | "nutrition" | "volume" | "pacing";
  title: string;
  description: string;
  severity: "insight" | "warning" | "positive";
  actionHint?: string;
}

export const BehavioralPatternCard: React.FC = () => {
  const { history, weeklyPlanner } = useWorkout();

  const patterns = useMemo(() => {
    const list: BehavioralPattern[] = [];
    const now = new Date();

    // Pattern 1: Day of week skip consistency check (past 28 days)
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const past28Days = history.filter(s => {
      if (!s.isCompleted || !s.endedAt) return false;
      const diffDays = (now.getTime() - new Date(s.endedAt).getTime()) / (1000 * 3600 * 24);
      return diffDays <= 28;
    });

    const dayCounts: Record<string, number> = {};
    past28Days.forEach(s => {
      const dayName = days[new Date(s.endedAt).getDay()];
      dayCounts[dayName] = (dayCounts[dayName] || 0) + 1;
    });

    Object.entries(weeklyPlanner).forEach(([dayName, templateId]) => {
      if (templateId && (dayCounts[dayName] || 0) <= 1) {
        list.push({
          id: `skip-${dayName}`,
          category: "consistency",
          title: `Low Attendance on ${dayName}s`,
          description: `Logged only ${dayCounts[dayName] || 0} session on ${dayName}s in the past 4 weeks despite routine planned.`,
          severity: "warning",
          actionHint: "Consider adjusting rest day schedule to fit your routine."
        });
      }
    });

    // Pattern 2: Volume Growth (last 14 days vs prior 14 days)
    const last14DaysVol = history
      .filter(s => s.isCompleted && s.endedAt && (now.getTime() - new Date(s.endedAt).getTime()) <= 14 * 86400000)
      .reduce((sum, s) => sum + (s.exercises || []).reduce((eSum, ex) => eSum + (ex.sets || []).reduce((stSum, st) => stSum + (st.completed ? (st.weight || 0) * (st.reps || 0) : 0), 0), 0), 0);

    const prev14DaysVol = history
      .filter(s => s.isCompleted && s.endedAt && (now.getTime() - new Date(s.endedAt).getTime()) > 14 * 86400000 && (now.getTime() - new Date(s.endedAt).getTime()) <= 28 * 86400000)
      .reduce((sum, s) => sum + (s.exercises || []).reduce((eSum, ex) => eSum + (ex.sets || []).reduce((stSum, st) => stSum + (st.completed ? (st.weight || 0) * (st.reps || 0) : 0), 0), 0), 0);

    if (prev14DaysVol > 0 && last14DaysVol > prev14DaysVol * 1.1) {
      const growthPct = Math.round(((last14DaysVol - prev14DaysVol) / prev14DaysVol) * 100);
      list.push({
        id: "volume-growth",
        category: "volume",
        title: `+${growthPct}% Volume Acceleration`,
        description: `Total 14-day lifting volume grew by ${growthPct}% over previous cycle.`,
        severity: "positive",
        actionHint: "Excellent progressive overload progression!"
      });
    }

    // Pattern 3: Training Density
    const past7DaysCount = history.filter(s => s.isCompleted && s.endedAt && (now.getTime() - new Date(s.endedAt).getTime()) <= 7 * 86400000).length;
    if (past7DaysCount >= 5) {
      list.push({
        id: "high-frequency",
        category: "pacing",
        title: "High Training Density (5+ Workouts/Week)",
        description: `You logged ${past7DaysCount} workouts in the last 7 days. Ensure adequate sleep & recovery.`,
        severity: "insight",
        actionHint: "Prioritize nutrition & rest between heavy lifts."
      });
    }

    return list;
  }, [history, weeklyPlanner]);

  if (patterns.length === 0) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm space-y-3" id="behavioral-patterns-panel">
      <div className="flex items-center space-x-2 border-b border-slate-100 pb-2.5">
        <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
          <Zap className="h-4 w-4" />
        </div>
        <div>
          <h3 className="font-extrabold text-xs text-slate-800 tracking-tight">
            Detected Behavioral Patterns
          </h3>
          <p className="text-[10px] font-semibold text-slate-400">
            Algorithmic insights calculated from your workout history
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        {patterns.map((p) => (
          <div
            key={p.id}
            className={`p-3 rounded-xl border flex items-start space-x-3 transition-all ${
              p.severity === "positive"
                ? "bg-emerald-50/50 border-emerald-200/60"
                : p.severity === "warning"
                ? "bg-amber-50/50 border-amber-200/60"
                : "bg-blue-50/50 border-blue-200/60"
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {p.severity === "positive" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              {p.severity === "warning" && <AlertTriangle className="h-4 w-4 text-amber-600" />}
              {p.severity === "insight" && <Activity className="h-4 w-4 text-blue-600" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-slate-800 truncate">{p.title}</span>
                <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/80 border border-slate-200 text-slate-600">
                  {p.category}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 font-medium leading-relaxed mt-0.5">
                {p.description}
              </p>
              {p.actionHint && (
                <p className="text-[10px] font-bold text-slate-500 mt-1 italic">
                  💡 {p.actionHint}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
