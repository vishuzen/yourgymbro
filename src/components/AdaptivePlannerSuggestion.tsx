import React, { useMemo, useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { DayOfWeek } from "../types";
import { Calendar, Sparkles, Check, X, RefreshCw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface ScheduleShiftSuggestion {
  fromDay: DayOfWeek;
  toDay: DayOfWeek;
  templateId: string;
  templateName: string;
}

export const AdaptivePlannerSuggestion: React.FC = () => {
  const { history, weeklyPlanner, templates, updatePlannerDay } = useWorkout();
  const [dismissed, setDismissed] = useState(false);
  const [adapted, setAdapted] = useState(false);

  const daysList: DayOfWeek[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const shiftSuggestion = useMemo<ScheduleShiftSuggestion | null>(() => {
    if (dismissed || adapted) return null;

    const now = new Date();
    const past30Days = history.filter(s => {
      if (!s.isCompleted || !s.endedAt) return false;
      const diffDays = (now.getTime() - new Date(s.endedAt).getTime()) / (1000 * 3600 * 24);
      return diffDays <= 30;
    });

    if (past30Days.length < 3) return null; // Need minimum 3 sessions for pattern accuracy

    // Count completions per day of week for each template
    const templateDayCounts: Record<string, Record<string, number>> = {};
    past30Days.forEach(s => {
      if (!s.templateId) return;
      const dayName = daysList[new Date(s.endedAt).getDay()];
      if (!templateDayCounts[s.templateId]) templateDayCounts[s.templateId] = {};
      templateDayCounts[s.templateId][dayName] = (templateDayCounts[s.templateId][dayName] || 0) + 1;
    });

    // Look for misaligned assigned days
    for (const [dayName, templateId] of Object.entries(weeklyPlanner)) {
      if (!templateId) continue;
      const template = templates.find(t => t.id === templateId);
      if (!template) continue;

      const currentDayCount = templateDayCounts[templateId]?.[dayName] || 0;

      // Find if another unassigned day has significantly higher completions for this template
      const dayEntries = Object.entries(templateDayCounts[templateId] || {}).sort((a, b) => b[1] - a[1]);
      if (dayEntries.length > 0) {
        const [bestDay, bestCount] = dayEntries[0];
        if (bestDay !== dayName && bestCount >= 2 && currentDayCount === 0) {
          return {
            fromDay: dayName as DayOfWeek,
            toDay: bestDay as DayOfWeek,
            templateId,
            templateName: template.name
          };
        }
      }
    }

    return null;
  }, [dismissed, adapted, history, weeklyPlanner, templates]);

  if (!shiftSuggestion) return null;

  const handleApplyAdaptation = () => {
    // Clear old assigned day and set to new actual day
    updatePlannerDay(shiftSuggestion.fromDay, null);
    updatePlannerDay(shiftSuggestion.toDay, shiftSuggestion.templateId);
    setAdapted(true);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, height: 0 }}
        className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-4 shadow-lg border border-blue-500/30 space-y-3 relative overflow-hidden"
        id="adaptive-planner-suggestion-banner"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start space-x-3">
            <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 shrink-0 mt-0.5">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/20 uppercase tracking-widest">
                  Adaptive AI Planner
                </span>
                <span className="text-[10px] text-slate-400 font-semibold">• Schedule Shift</span>
              </div>
              <h4 className="font-extrabold text-xs text-white mt-1">
                Move "{shiftSuggestion.templateName}" to {shiftSuggestion.toDay}s?
              </h4>
              <p className="text-[11px] text-slate-300 font-medium leading-relaxed mt-0.5">
                Over the past month, you consistently train "{shiftSuggestion.templateName}" on {shiftSuggestion.toDay}s instead of {shiftSuggestion.fromDay}s.
              </p>
            </div>
          </div>

          <button
            onClick={() => setDismissed(true)}
            className="p-1 text-slate-400 hover:text-white transition-colors shrink-0"
            title="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-800">
          <button
            onClick={() => setDismissed(true)}
            className="px-3 py-1.5 rounded-xl border border-slate-700 text-slate-300 text-xs font-bold hover:bg-white/5 transition-all"
          >
            Keep Current
          </button>
          <button
            onClick={handleApplyAdaptation}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold transition-all shadow-md active:scale-95"
            id="apply-planner-adapt-btn"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Adapt Schedule to {shiftSuggestion.toDay}</span>
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
