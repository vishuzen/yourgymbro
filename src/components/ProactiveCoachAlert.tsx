import React, { useMemo, useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { Sparkles, Utensils, Flame, Play, Footprints, X, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface ProactiveCoachAlertProps {
  onAskCoach: (prompt: string) => void;
  onStartWorkout?: (templateId: string) => void;
}

export const ProactiveCoachAlert: React.FC<ProactiveCoachAlertProps> = ({
  onAskCoach,
  onStartWorkout
}) => {
  const {
    profile,
    history,
    weeklyPlanner,
    templates,
    todayCalorieLog,
    dailyCalorieGoal,
    todayStepLog,
    dailyStepGoal,
    streak
  } = useWorkout();

  const [dismissed, setDismissed] = useState(false);

  const activeAlert = useMemo(() => {
    if (dismissed) return null;

    const hour = new Date().getHours();
    const todayISO = new Date().toISOString().split("T")[0];

    const completedToday = history.find(
      s => s.isCompleted && s.endedAt && s.endedAt.split("T")[0] === todayISO
    );

    // Rule 1: Protein Deficit Alert (After 4 PM and protein < 50% target)
    const proteinConsumed = todayCalorieLog?.items
      ? todayCalorieLog.items.reduce((sum, item) => sum + (item.protein || 0), 0)
      : 0;
    const targetProtein = todayCalorieLog?.targetProtein || Math.round((profile.weight || 70) * 2);

    if (hour >= 16 && proteinConsumed < targetProtein * 0.5) {
      const deficit = targetProtein - proteinConsumed;
      return {
        id: "protein-deficit",
        type: "nutrition",
        icon: Utensils,
        iconBg: "bg-amber-500/20 text-amber-400 border-amber-500/30",
        badge: "Protein Deficit Alert",
        title: `${deficit}g Protein Short Today`,
        message: `You've logged ${proteinConsumed}g / ${targetProtein}g protein so far. Hitting your target is critical for muscle repair tonight!`,
        actionLabel: "Get High-Protein Meal Ideas",
        onAction: () => onAskCoach("Can you suggest 3 quick high-protein meals or snacks I can eat tonight to hit my protein goal?")
      };
    }

    // Rule 2: Scheduled Workout Pending
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const todayDayName = days[new Date().getDay()];
    const todayTemplateId = weeklyPlanner[todayDayName as keyof typeof weeklyPlanner];
    const todayTemplate = templates.find(t => t.id === todayTemplateId);

    if (todayTemplate && !completedToday) {
      return {
        id: "workout-pending",
        type: "workout",
        icon: Play,
        iconBg: "bg-blue-500/20 text-blue-400 border-blue-500/30",
        badge: "Today's Training Plan",
        title: `${todayTemplate.name} Ready`,
        message: `Your weekly planner has "${todayTemplate.name}" scheduled for today. Ready to log your sets?`,
        actionLabel: `Start ${todayTemplate.name}`,
        onAction: () => {
          if (onStartWorkout) onStartWorkout(todayTemplate.id);
          else onAskCoach(`I'm ready for my ${todayTemplate.name} workout today. Give me quick warm-up advice!`);
        }
      };
    }

    // Rule 3: Step Count Catch-up (After 3 PM and steps < 40% goal)
    const currentSteps = todayStepLog?.steps || 0;
    const stepGoal = dailyStepGoal || 10000;
    if (hour >= 15 && currentSteps < stepGoal * 0.4) {
      return {
        id: "steps-lagging",
        type: "steps",
        icon: Footprints,
        iconBg: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        badge: "Daily Step Catch-up",
        title: `${currentSteps.toLocaleString()} / ${stepGoal.toLocaleString()} Steps`,
        message: `You're currently behind on your daily step target. A 20-minute evening walk can help close the gap!`,
        actionLabel: "Ask Coach for Walking Strategy",
        onAction: () => onAskCoach("How can I hit my step goal with a quick walk today?")
      };
    }

    // Rule 4: Streak Celebration
    if (completedToday && streak >= 3) {
      return {
        id: "streak-celebration",
        type: "streak",
        icon: Flame,
        iconBg: "bg-rose-500/20 text-rose-400 border-rose-500/30",
        badge: "Consistency Streak!",
        title: `🔥 ${streak}-Day Workout Streak!`,
        message: `Phenomenal discipline! You've logged workouts for ${streak} days in a row.`,
        actionLabel: "Ask Coach for Recovery Tips",
        onAction: () => onAskCoach("What recovery routine should I follow tonight to keep my streak strong?")
      };
    }

    return null;
  }, [dismissed, history, todayCalorieLog, profile.weight, weeklyPlanner, templates, todayStepLog, dailyStepGoal, streak, onAskCoach, onStartWorkout]);

  if (!activeAlert) return null;

  const IconComp = activeAlert.icon;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, height: 0 }}
        className="mb-3 p-3.5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-850 to-blue-950 text-white border border-blue-500/30 shadow-lg relative overflow-hidden shrink-0"
        id="proactive-coach-alert-banner"
      >
        <div className="flex items-start justify-between gap-3 relative z-10">
          <div className="flex items-start space-x-3">
            <div className={`p-2 rounded-xl border shrink-0 mt-0.5 ${activeAlert.iconBg}`}>
              <IconComp className="h-4 w-4" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/20 uppercase tracking-widest">
                  {activeAlert.badge}
                </span>
                <span className="text-[10px] text-slate-400 font-semibold">• Proactive Insight</span>
              </div>
              <h4 className="font-extrabold text-xs text-white tracking-tight">
                {activeAlert.title}
              </h4>
              <p className="text-[11px] text-slate-300 leading-relaxed font-medium">
                {activeAlert.message}
              </p>
            </div>
          </div>

          <button
            onClick={() => setDismissed(true)}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            title="Dismiss Alert"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action Button */}
        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-end relative z-10">
          <button
            onClick={activeAlert.onAction}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold transition-all shadow-sm active:scale-95"
            id="proactive-alert-action-btn"
          >
            <Sparkles className="h-3 w-3" />
            <span>{activeAlert.actionLabel}</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
