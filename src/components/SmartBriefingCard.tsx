import React, { useMemo } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { useAppActivity } from "../context/AppActivityContext";
import {
  Sparkles,
  Play,
  BrainCircuit,
  Flame,
  Footprints,
  Utensils,
  Activity,
  CheckCircle,
  Clock,
  ArrowRight,
  TrendingUp,
  AlertCircle
} from "lucide-react";
import { motion } from "motion/react";

interface SmartBriefingCardProps {
  onNavigate?: (tab: string) => void;
}

export const SmartBriefingCard: React.FC<SmartBriefingCardProps> = ({ onNavigate }) => {
  const {
    profile,
    history,
    weeklyPlanner,
    templates,
    todayCalorieLog,
    dailyCalorieGoal,
    todayStepLog,
    dailyStepGoal,
    startNewSession
  } = useWorkout();

  const { recentEvents } = useAppActivity();

  // Time of day greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return { title: "Morning Briefing", icon: "☀️" };
    if (hour < 18) return { title: "Afternoon Update", icon: "🌤️" };
    return { title: "Evening Summary", icon: "🌙" };
  }, []);

  // Today's Date String
  const todayDateStr = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric"
    });
  }, []);

  // Today's Planned Workout
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const todayDayName = days[new Date().getDay()];
  const todayTemplateId = weeklyPlanner[todayDayName as keyof typeof weeklyPlanner];
  const todayTemplate = templates.find(t => t.id === todayTemplateId);

  // Today's completed workout check
  const todayISO = new Date().toISOString().split("T")[0];
  const completedToday = useMemo(() => {
    return history.find(
      s => s.isCompleted && s.endedAt && s.endedAt.split("T")[0] === todayISO
    );
  }, [history, todayISO]);

  // Today's Nutrition Stats
  const caloriesConsumed = useMemo(() => {
    if (!todayCalorieLog?.items) return 0;
    return todayCalorieLog.items.reduce((sum, item) => sum + (item.calories || 0), 0);
  }, [todayCalorieLog]);

  const proteinConsumed = useMemo(() => {
    if (!todayCalorieLog?.items) return 0;
    return todayCalorieLog.items.reduce((sum, item) => sum + (item.protein || 0), 0);
  }, [todayCalorieLog]);

  const targetProtein = todayCalorieLog?.targetProtein || Math.round((profile.weight || 70) * 2);
  const calGoal = dailyCalorieGoal || todayCalorieLog?.targetCalories || 2200;

  // Today's Step Stats
  const currentSteps = todayStepLog?.steps || 0;
  const stepGoal = dailyStepGoal || 10000;
  const stepPct = Math.min(100, Math.round((currentSteps / stepGoal) * 100));

  // Synthesize Coach Insight (Fully Local Logic)
  const coachInsight = useMemo(() => {
    if (completedToday) {
      return `Awesome work completing "${completedToday.name}" today! ${caloriesConsumed} kcal consumed. Prioritize protein & hydration tonight for recovery.`;
    }

    if (todayTemplate) {
      if (proteinConsumed < targetProtein * 0.5 && new Date().getHours() >= 17) {
        return `You have "${todayTemplate.name}" scheduled today. You're currently behind on protein (${proteinConsumed}g / ${targetProtein}g). Refuel before your workout!`;
      }
      return `Today is training day: "${todayTemplate.name}". Recovery is good — get ready for a strong session!`;
    }

    if (currentSteps < stepGoal * 0.5 && new Date().getHours() >= 16) {
      return `Today is an active recovery day. You're at ${currentSteps.toLocaleString()} steps. A 25-minute brisk walk will help hit your daily step goal.`;
    }

    return `Rest & recovery day! Keep protein around ${targetProtein}g to support muscle repair.`;
  }, [completedToday, todayTemplate, proteinConsumed, targetProtein, caloriesConsumed, currentSteps, stepGoal]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-850 to-blue-950 text-white p-5 md:p-6 shadow-xl border border-slate-800/80"
      id="smart-daily-briefing-card"
    >
      {/* Decorative Glow Elements */}
      <div className="absolute -top-16 -right-16 w-48 h-48 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* Header Bar */}
      <div className="flex items-center justify-between gap-3 mb-4 relative z-10">
        <div className="flex items-center space-x-2.5">
          <div className="h-9 w-9 rounded-2xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-lg shadow-sm">
            {greeting.icon}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-display font-extrabold text-sm tracking-tight text-white">
                {greeting.title}
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/20">
                {profile.coachName || "AI Coach"}
              </span>
            </div>
            <p className="text-[11px] font-semibold text-slate-400">{todayDateStr}</p>
          </div>
        </div>

        {/* Coach Personality Badge */}
        <button
          onClick={() => onNavigate?.("ai-coach")}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-xs font-bold text-slate-200 transition-all active:scale-95 shrink-0"
        >
          <BrainCircuit className="h-3.5 w-3.5 text-blue-400" />
          <span className="hidden sm:inline">Ask Coach</span>
        </button>
      </div>

      {/* Smart Coach Insight Directive Bubble */}
      <div className="mb-4 p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 backdrop-blur-sm relative z-10 flex items-start space-x-3">
        <div className="p-1.5 rounded-xl bg-blue-600/20 text-blue-400 shrink-0 mt-0.5">
          <Sparkles className="h-4 w-4" />
        </div>
        <p className="text-xs font-medium text-slate-200 leading-relaxed flex-1">
          {coachInsight}
        </p>
      </div>

      {/* 4-Pill Status Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4 relative z-10">
        {/* Today's Workout Pill */}
        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Workout</span>
            <Activity className="h-3.5 w-3.5 text-blue-400" />
          </div>
          {completedToday ? (
            <div className="flex items-center space-x-1 text-emerald-400 font-extrabold text-xs">
              <CheckCircle className="h-3.5 w-3.5" />
              <span className="truncate">Done</span>
            </div>
          ) : todayTemplate ? (
            <div className="truncate">
              <span className="font-extrabold text-xs text-white block truncate">{todayTemplate.name}</span>
              <span className="text-[10px] text-slate-400 font-semibold">{todayTemplate.exercises.length} Exercises</span>
            </div>
          ) : (
            <span className="font-extrabold text-xs text-slate-300">Rest Day</span>
          )}
        </div>

        {/* Calories Pill */}
        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Calories</span>
            <Utensils className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div>
            <span className="font-extrabold text-xs text-white block">
              {caloriesConsumed.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">/ {calGoal.toLocaleString()}</span>
            </span>
            <div className="w-full bg-slate-700/50 rounded-full h-1 mt-1 overflow-hidden">
              <div
                className="bg-amber-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((caloriesConsumed / calGoal) * 100))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Protein Pill */}
        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Protein</span>
            <Flame className="h-3.5 w-3.5 text-rose-400" />
          </div>
          <div>
            <span className="font-extrabold text-xs text-white block">
              {proteinConsumed}g <span className="text-[10px] font-normal text-slate-400">/ {targetProtein}g</span>
            </span>
            <div className="w-full bg-slate-700/50 rounded-full h-1 mt-1 overflow-hidden">
              <div
                className="bg-rose-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((proteinConsumed / targetProtein) * 100))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Steps Pill */}
        <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-700/40 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Steps</span>
            <Footprints className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div>
            <span className="font-extrabold text-xs text-white block">
              {currentSteps.toLocaleString()} <span className="text-[10px] font-normal text-slate-400">/ {stepGoal.toLocaleString()}</span>
            </span>
            <div className="w-full bg-slate-700/50 rounded-full h-1 mt-1 overflow-hidden">
              <div
                className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${stepPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 relative z-10">
        {!completedToday && todayTemplate ? (
          <button
            onClick={() => startNewSession(todayTemplate.id)}
            className="flex items-center space-x-2 py-2 px-4 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl transition-all shadow-md shadow-blue-600/20 active:scale-95"
            id="briefing-start-workout-btn"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Start {todayTemplate.name}</span>
          </button>
        ) : (
          <button
            onClick={() => onNavigate?.("planner")}
            className="flex items-center space-x-1.5 text-xs font-bold text-slate-300 hover:text-white transition-colors"
          >
            <span>View Weekly Schedule</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}

        <div className="flex items-center space-x-2">
          <button
            onClick={() => onNavigate?.("calories")}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-700/60 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700/40"
          >
            + Meal
          </button>
          <button
            onClick={() => onNavigate?.("steps")}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-700/60 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700/40"
          >
            + Steps
          </button>
        </div>
      </div>
    </motion.div>
  );
};
