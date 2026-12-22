import React, { useState, useEffect, useMemo } from "react";
import { useWorkout } from "../context/WorkoutContext";
import {
  Flame,
  Calendar,
  Plus,
  Scale,
  Award,
  TrendingUp,
  History,
  CheckCircle,
  Play,
  Clock,
  Sparkles,
  Trophy,
  Activity,
  Zap,
  Target,
  BrainCircuit,
  TrendingDown,
  Minus,
  X,
  MapPin,
  Volume2,
  Utensils,
  Camera
} from "lucide-react";
import { motion, AnimatePresence, Variants } from "motion/react";
import { SEED_EXERCISES, getPrimaryMuscleGroup } from "../data/exercises";
import { BodyFatModal } from "./BodyFatModal";
import { StepTrackerCard } from "./StepTrackerCard";
import { ProfileAvatar } from "./ProfileAvatar";
import { SmartBriefingCard } from "./SmartBriefingCard";
import { calculatePerformanceScore, formatWeight } from "../utils/progressiveOverload";
import {
  checkGymArrival,
  shouldTriggerWelcomeGreeting,
  markWelcomeGreetingTriggered,
  generateWelcomeMessage,
  speakText
} from "../utils/gymLocationService";

// Spectacular dynamic particle burst animation on workout save
const CelebrationOverlay: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const particles = Array.from({ length: 45 });
  const colors = [
    "bg-rose-500",
    "bg-sky-500",
    "bg-amber-500",
    "bg-emerald-500",
    "bg-indigo-500",
    "bg-purple-500",
    "bg-pink-500"
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md overflow-hidden p-4">
      {/* Dynamic drifting particles */}
      {particles.map((_, i) => {
        const angle = Math.random() * Math.PI * 2;
        const velocity = 80 + Math.random() * 260;
        const xTarget = Math.cos(angle) * velocity;
        const yTarget = Math.sin(angle) * velocity;
        const size = 6 + Math.random() * 12;
        const randomColor = colors[Math.floor(Math.random() * colors.length)];
        const delay = Math.random() * 0.15;

        return (
          <motion.div
            key={i}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0 }}
            animate={{
              x: xTarget,
              y: yTarget,
              opacity: 0,
              scale: [0, 1.3, 1, 0.4],
              rotate: Math.random() * 360
            }}
            transition={{
              duration: 1.8 + Math.random() * 1.4,
              ease: "easeOut",
              delay
            }}
            className={`absolute rounded-full ${randomColor} shadow-md`}
            style={{ width: size, height: size }}
          />
        );
      })}

      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ type: "spring", damping: 15 }}
        className="text-center p-8 bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full space-y-5 shadow-2xl relative z-10 text-white"
      >
        <div className="relative inline-flex">
          <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 opacity-75 blur-md animate-pulse" />
          <div className="relative p-4 bg-slate-800 text-emerald-400 rounded-2xl border border-emerald-500/25">
            <Trophy className="h-10 w-10 animate-bounce" />
          </div>
        </div>

        <div className="space-y-1.5">
          <h2 className="text-2xl font-black tracking-tight bg-gradient-to-r from-amber-200 via-emerald-300 to-teal-200 bg-clip-text text-transparent">
            Phenomenal Lift! 🎉
          </h2>
          <p className="text-slate-400 text-xs leading-relaxed">
            You've successfully completed and saved your workout session. Every set logged counts towards building consistency. Keep it up!
          </p>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/20 active:scale-95 transition-all"
        >
          Heck Yes!
        </button>
      </motion.div>
    </div>
  );
};

export const Dashboard: React.FC<{
  onNavigate?: (tab: string) => void;
}> = ({ onNavigate }) => {
  const {
    profile,
    history,
    personalRecords,
    weeklyPlanner,
    templates,
    goals,
    streak,
    addWeightLog,
    startNewSession,
    measurementLogs,
    exercises,
    progressiveOverloadSuggestions,
    clearProgressiveOverloadSuggestions,
    todayCalorieLog,
    dailyCalorieGoal
  } = useWorkout();

  // Compute performance score (memoized — only recalculates when history/goals/planner change)
  const performanceScore = useMemo(
    () => calculatePerformanceScore(history, goals, weeklyPlanner),
    [history, goals, weeklyPlanner]
  );

  const [weightInput, setWeightInput] = useState("");
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showBodyFatModal, setShowBodyFatModal] = useState(false);

  // Completed workouts tracker to celebrate automatically
  const [prevCompletedCount, setPrevCompletedCount] = useState<number | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  const calculateCalculatedBodyFat = () => {
    if (!measurementLogs || measurementLogs.length === 0) return null;
    const latest = measurementLogs[0];
    if (!latest.neck || !latest.waist) return null;
    if (profile.gender === "Female" && !latest.hips) return null;

    const scale = profile.heightUnit === "inch" ? 2.54 : 1;
    const hCm = profile.height * (profile.heightUnit === "inch" ? 2.54 : 1);
    const nCm = latest.neck * scale;
    const wCm = latest.waist * scale;

    if (profile.gender === "Male") {
      if (wCm <= nCm) return null;
      const density = 1.0324 - 0.19077 * Math.log10(wCm - nCm) + 0.15456 * Math.log10(hCm);
      const bf = 495 / density - 450;
      return isNaN(bf) || bf < 2 || bf > 80 ? null : parseFloat(bf.toFixed(1));
    } else {
      const hpCm = (latest.hips || 0) * scale;
      if (wCm + hpCm <= nCm) return null;
      const density = 1.29579 - 0.35004 * Math.log10(wCm + hpCm - nCm) + 0.22100 * Math.log10(hCm);
      const bf = 495 / density - 450;
      return isNaN(bf) || bf < 2 || bf > 80 ? null : parseFloat(bf.toFixed(1));
    }
  };

  const currentBodyFat = calculateCalculatedBodyFat();

  const completedCount = history.filter(s => s.isCompleted).length;

  useEffect(() => {
    if (prevCompletedCount === null) {
      setPrevCompletedCount(completedCount);
    } else if (completedCount > prevCompletedCount) {
      setShowCelebration(true);
      setPrevCompletedCount(completedCount);
    }
  }, [completedCount, prevCompletedCount]);

  // Determine current day of week to get today's scheduled workout
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const todayDayName = days[new Date().getDay()];
  const todayTemplateId = weeklyPlanner[todayDayName as keyof typeof weeklyPlanner];
  const todayTemplate = templates.find(t => t.id === todayTemplateId);

  // Gym Welcome Banner state
  const [welcomeBanner, setWelcomeBanner] = useState<string | null>(null);

  // Gym Arrival Geofence Check
  useEffect(() => {
    if (
      profile.gymLatitude === undefined ||
      profile.gymLongitude === undefined ||
      profile.enableGymWelcomeVoice === false ||
      !shouldTriggerWelcomeGreeting()
    ) {
      return;
    }

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const isAtGym = checkGymArrival(
            position.coords.latitude,
            position.coords.longitude,
            profile.gymLatitude!,
            profile.gymLongitude!,
            profile.gymRadiusMeters || 100
          );

          if (isAtGym) {
            const msg = generateWelcomeMessage(
              profile.name,
              profile.gymName,
              todayTemplate?.name,
              profile.coachPersonality
            );
            setWelcomeBanner(msg);
            speakText(msg);
            markWelcomeGreetingTriggered();
          }
        },
        (err) => {
          console.log("Geofence arrival check failed:", err.message);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    }
  }, [profile.gymLatitude, profile.gymLongitude, profile.enableGymWelcomeVoice, profile.gymRadiusMeters, profile.name, profile.gymName, profile.coachPersonality, todayTemplate?.name]);

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const weightVal = parseFloat(weightInput);
    if (!isNaN(weightVal) && weightVal > 0) {
      addWeightLog(weightVal);
      setWeightInput("");
      setShowWeightModal(false);
    }
  };

  // Get recent 1 completed sessions (last workout)
  const recentSessions = history.filter(s => s.isCompleted).slice(0, 1);

  // Format duration
  const formatDuration = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    return `${mins} min${mins !== 1 ? "s" : ""}`;
  };

  // Calculate BMI metrics
  const calculateBMI = () => {
    const heightInCm = profile.heightUnit === "cm" ? profile.height : profile.height * 2.54;
    const weightInKg = profile.weightUnit === "kg" ? profile.weight : profile.weight * 0.45359237;
    if (!heightInCm || !weightInKg) return null;
    const bmi = weightInKg / Math.pow(heightInCm / 100, 2);
    return parseFloat(bmi.toFixed(1));
  };

  const bmi = calculateBMI();

  const getBMICategory = (val: number) => {
    if (val < 18.5) return { label: "Underweight", color: "text-sky-500", bg: "bg-sky-500", pct: 15 };
    if (val < 25) return { label: "Normal Weight", color: "text-emerald-500", bg: "bg-emerald-500", pct: 45 };
    if (val < 30) return { label: "Overweight", color: "text-amber-500", bg: "bg-amber-500", pct: 75 };
    return { label: "Obese", color: "text-rose-500", bg: "bg-rose-500", pct: 90 };
  };

  // Fetch consistency logs for the week (Monday through Sunday)
  const getWeeklyActivity = () => {
    const current = new Date();
    const day = current.getDay();
    // Adjust day so Monday is 0, Sunday is 6
    const distance = day === 0 ? -6 : 1 - day;
    const monday = new Date(current);
    monday.setDate(current.getDate() + distance);

    const weekData = [];
    const daysShort = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const completedDates = history
      .filter(s => s.isCompleted)
      .map(s => s.endedAt.split("T")[0]);

    for (let i = 0; i < 7; i++) {
      const nextDate = new Date(monday);
      nextDate.setDate(monday.getDate() + i);
      const dateStr = nextDate.toISOString().split("T")[0];

      const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][nextDate.getDay()];
      const plannedTemplateId = weeklyPlanner[dayName as keyof typeof weeklyPlanner];
      const plannedTemplate = templates.find(t => t.id === plannedTemplateId);

      const isCompleted = completedDates.includes(dateStr);
      const isToday = new Date().toDateString() === nextDate.toDateString();

      weekData.push({
        dayLabel: daysShort[i],
        dateNum: nextDate.getDate(),
        isCompleted,
        isToday,
        plannedTemplate,
      });
    }
    return weekData;
  };

  // Calculate muscle group focus density
  const getMuscleFocusData = () => {
    const targetCategories = ["Chest", "Legs", "Arms", "Back", "Shoulders", "Core"];
    const distribution: { [key: string]: number } = {};
    
    targetCategories.forEach(cat => {
      distribution[cat] = 0;
    });

    let totalSets = 0;

    // Calculate current week Monday 00:00:00 and Sunday 23:59:59
    const now = new Date();
    const day = now.getDay();
    const distToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + distToMonday);
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    history
      .filter(s => {
        if (!s.isCompleted || !s.endedAt) return false;
        const sessionDate = new Date(s.endedAt);
        return sessionDate >= monday && sessionDate <= sunday;
      })
      .forEach(session => {
        session.exercises.forEach(se => {
          const ex = exercises.find(e => String(e.id) === String(se.exerciseId));
          const primaryGroup = getPrimaryMuscleGroup(ex);
          const completedSets = se.sets.filter(s => s.completed).length;

          if (completedSets > 0 && targetCategories.includes(primaryGroup)) {
            distribution[primaryGroup] += completedSets;
            totalSets += completedSets;
          }
        });
      });

    if (totalSets === 0) {
      return [];
    }

    return targetCategories
      .map(category => {
        const sets = distribution[category] || 0;
        return {
          category,
          sets,
          percentage: totalSets > 0 ? Math.round((sets / totalSets) * 100) : 0
        };
      })
      .sort((a, b) => b.sets - a.sets);
  };

  // Framer Motion staggered grid settings
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 120, damping: 15 } }
  };

  return (
    <div className="space-y-6" id="dashboard-container">
      {/* Celebration Particle Splash */}
      <AnimatePresence>
        {showCelebration && (
          <CelebrationOverlay onClose={() => setShowCelebration(false)} />
        )}
      </AnimatePresence>

      {/* Gym Welcome Banner */}
      <AnimatePresence>
        {welcomeBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-emerald-600 text-white rounded-2xl p-4 shadow-lg flex items-center justify-between gap-3"
            id="gym-welcome-arrival-banner"
          >
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-white/20 rounded-xl backdrop-blur-xs shrink-0">
                <MapPin className="h-5 w-5 text-white" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200 block">Gym Arrival Voice Greeting</span>
                <p className="text-xs font-bold leading-snug text-white mt-0.5">{welcomeBanner}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => speakText(welcomeBanner)}
                className="p-1.5 bg-white/20 hover:bg-white/30 active:scale-95 text-white rounded-xl backdrop-blur-xs transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                title="Speak AI Voice Greeting"
              >
                <Volume2 className="h-4 w-4 text-emerald-100" />
                <span className="hidden sm:inline">Play Voice</span>
              </button>
              <button
                onClick={() => setWelcomeBanner(null)}
                className="p-1 text-emerald-200 hover:text-white transition-all cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <ProfileAvatar
            avatarUrl={profile.avatarUrl}
            name={profile.name}
            size="lg"
            className="cursor-pointer hover:scale-105 transition-transform"
            onClick={() => onNavigate && onNavigate("settings")}
          />
          <div>
            <motion.h1
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-2xl font-black text-slate-800 tracking-tight"
              id="dashboard-welcome"
            >
              Welcome back, {profile.name}!
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-slate-500 text-sm mt-0.5 flex items-center space-x-1"
            >
              <span>Your primary goal is</span>
              <span className="font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-lg text-xs">
                {profile.fitnessGoal}
              </span>
              <span>.</span>
            </motion.p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowWeightModal(true)}
            className="flex items-center space-x-2 px-4 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition-all shadow-sm active:scale-95 hover:bg-slate-50"
            id="log-weight-btn"
          >
            <Scale className="h-4 w-4 text-slate-400" />
            <span>Weight ({profile.weight} {profile.weightUnit})</span>
          </button>

          <button
            onClick={() => {
              if (todayTemplate) {
                startNewSession(todayTemplate.id);
              } else {
                startNewSession();
              }
            }}
            className="relative flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow-md shadow-blue-500/10 active:scale-95 group overflow-hidden"
            id="quick-start-workout-btn"
          >
            <span className="absolute inset-0 bg-white/15 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
            <Play className="h-3 w-3 fill-current relative z-10" />
            <span className="relative z-10">Start Workout</span>
          </button>
        </div>
      </div>

      {/* Smart Daily Briefing Card */}
      <SmartBriefingCard onNavigate={onNavigate} />

      {/* Weekly Consistency Strips */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12 }}
        className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4"
        id="weekly-activity-tracker"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <Calendar className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-extrabold text-slate-800 tracking-tight">Consistency Tracker</h2>
          </div>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 px-2 py-1 rounded-md">
            This Week
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {getWeeklyActivity().map((day, idx) => (
            <div
              key={idx}
              className={`flex flex-col items-center p-2.5 rounded-xl border transition-all ${day.isToday
                ? "bg-blue-50/50 border-blue-200 shadow-sm ring-1 ring-blue-500/10"
                : "bg-slate-50/30 border-slate-100"
                }`}
            >
              <span className={`text-[9px] font-bold uppercase tracking-wider ${day.isToday ? "text-blue-600" : "text-slate-400"}`}>
                {day.dayLabel}
              </span>
              <span className={`text-sm font-black mt-1 ${day.isToday ? "text-blue-700" : "text-slate-700"}`}>
                {day.dateNum}
              </span>
              <div className="mt-2.5 flex items-center justify-center">
                {day.isCompleted ? (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="p-1.5 bg-amber-500 text-white rounded-full shadow-sm"
                  >
                    <Flame className="h-3 w-3 fill-current animate-pulse" />
                  </motion.div>
                ) : day.plannedTemplate ? (
                  <div className="p-1.5 bg-blue-100 border border-dashed border-blue-300 rounded-full animate-pulse">
                    <div className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                  </div>
                ) : (
                  <div className="h-5 w-5 rounded-full bg-slate-100/50 border border-slate-100 flex items-center justify-center">
                    <span className="text-[10px] text-slate-300 font-bold">-</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Step Tracker Card Widget */}
      <StepTrackerCard onOpenFullView={() => onNavigate && onNavigate("steps")} />

      {/* Calorie & AI Vision Food Tracker Card Widget */}
      {(() => {
        const cals = todayCalorieLog.items.reduce((s, i) => s + i.calories, 0);
        const rem = Math.max(0, dailyCalorieGoal - cals);
        const pct = Math.min(100, Math.round((cals / dailyCalorieGoal) * 100));

        return (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4"
            id="dashboard-calorie-widget"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-orange-50 text-orange-600 rounded-xl">
                  <Utensils className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-800 tracking-tight">AI Calorie & Nutrition</h2>
                  <p className="text-[10px] text-slate-400 font-medium">Scan photos or log food items</p>
                </div>
              </div>
              <button
                onClick={() => onNavigate && onNavigate("calories")}
                className="flex items-center space-x-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100/80 px-3 py-1.5 rounded-xl border border-orange-100 transition-all cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Scan Food</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <div className="space-y-1">
                <div className="flex items-baseline space-x-2">
                  <span className="text-2xl font-black text-slate-900">{cals}</span>
                  <span className="text-xs text-slate-400 font-bold">/ {dailyCalorieGoal} kcal</span>
                </div>
                <p className="text-xs text-slate-500 font-medium">
                  {rem > 0 ? `${rem} kcal remaining today` : "Daily target reached!"}
                </p>
              </div>

              <div className="w-full sm:w-48 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                  <span>Progress</span>
                  <span className="text-orange-600">{pct}%</span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-orange-500 to-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        );
      })()}

      {/* ── AI Coach Insights (Progressive Overload) ── */}
      <AnimatePresence>
        {progressiveOverloadSuggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 200, damping: 22 }}
            className="relative bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-xl border border-indigo-500/20 overflow-hidden"
            id="ai-overload-insights-card"
          >
            {/* Glowing background orb */}
            <div className="absolute -top-8 -right-8 h-32 w-32 rounded-full bg-indigo-600/20 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-6 -left-6 h-24 w-24 rounded-full bg-violet-600/15 blur-2xl pointer-events-none" />

            {/* Header */}
            <div className="flex items-center justify-between relative z-10 mb-4">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-500/20 rounded-xl border border-indigo-500/30">
                  <BrainCircuit className="h-4 w-4 text-indigo-300" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-white tracking-tight">AI Coach Insights</h2>
                  <p className="text-[10px] text-indigo-300 font-semibold mt-0.5">
                    Based on your last workout — {progressiveOverloadSuggestions.length} exercise{progressiveOverloadSuggestions.length !== 1 ? "s" : ""} analyzed
                  </p>
                </div>
              </div>
              <button
                onClick={clearProgressiveOverloadSuggestions}
                className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all"
                id="dismiss-ai-insights-btn"
                title="Dismiss insights"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Suggestion Rows */}
            <div className="space-y-2.5 relative z-10">
              {progressiveOverloadSuggestions.map((s, idx) => {
                const isIncrease = s.action === "increase_weight";
                const isDeload = s.action === "deload";
                const isMaintain = s.action === "maintain";

                return (
                  <motion.div
                    key={String(s.exerciseId)}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.06 }}
                    className="flex flex-col sm:flex-row sm:items-center justify-between bg-white/5 hover:bg-white/8 border border-white/8 rounded-xl p-3 sm:px-4 sm:py-3 gap-2"
                    id={`ai-insight-row-${String(s.exerciseId)}`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-white text-xs block truncate" title={s.exerciseName}>
                        {s.exerciseName}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium leading-tight block mt-0.5 truncate">
                        Prev: {formatWeight(s.previousWeight)} {profile.weightUnit} × {s.previousReps}
                      </span>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end space-x-3 shrink-0 pt-1.5 sm:pt-0 border-t border-white/5 sm:border-none">
                      {/* Action Badge */}
                      <div className={`flex items-center space-x-1 px-2 py-0.5 rounded-lg text-[9px] font-extrabold shrink-0 ${isIncrease ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" :
                          isDeload ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" :
                            "bg-slate-500/20 text-slate-300 border border-slate-500/30"
                        }`}>
                        {isIncrease && <TrendingUp className="h-2.5 w-2.5" />}
                        {isDeload && <TrendingDown className="h-2.5 w-2.5" />}
                        {isMaintain && <Minus className="h-2.5 w-2.5" />}
                        <span>{isIncrease ? "Increase" : isDeload ? "Deload" : "Maintain"}</span>
                      </div>

                      {/* Suggested Target */}
                      <div className="text-right shrink-0">
                        <span className="text-xs font-black text-white block">
                          {formatWeight(s.suggestedWeight)} {profile.weightUnit}
                        </span>
                        <span className="text-[9px] text-indigo-300 font-semibold block leading-none mt-0.5">
                          × {s.suggestedReps} reps
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Footer hint */}
            <p className="text-[9px] text-slate-500 font-medium mt-3 relative z-10 text-center">
              Confidence: {Math.round(progressiveOverloadSuggestions.reduce((a, s) => a + s.confidence, 0) / progressiveOverloadSuggestions.length)}% avg · Dismiss to clear
            </p>
          </motion.div>
        )}
      </AnimatePresence>


      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 md:grid-cols-3 gap-5"
      >
        {/* Streak Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, boxShadow: "0 12px 24px -10px rgba(249, 115, 22, 0.25)" }}
          className="bg-gradient-to-br from-amber-500 via-orange-500 to-red-600 text-white rounded-2xl p-5 shadow-lg shadow-orange-500/10 relative overflow-hidden"
          id="streak-card"
        >
          <div className="absolute right-[-10px] bottom-[-10px] opacity-15 pointer-events-none">
            <Flame className="h-32 w-32" />
          </div>
          <div className="flex justify-between items-start relative z-10">
            <span className="text-xs font-bold text-orange-100 uppercase tracking-wider">Workout Streak</span>
            <div className="p-2 bg-white/10 rounded-xl backdrop-blur-md">
              <Flame className="h-4 w-4 text-amber-200 fill-amber-200" />
            </div>
          </div>
          <div className="mt-4 relative z-10">
            <span className="text-4xl font-black tracking-tight">{streak}</span>
            <span className="text-lg font-bold text-orange-100 ml-1.5">day{streak !== 1 ? "s" : ""}</span>
          </div>
          <p className="text-orange-50 text-[11px] mt-3 leading-relaxed relative z-10 font-medium">
            {streak > 0
              ? "Phenomenal momentum! Complete another routine today to protect your streak."
              : "Kick off your streak! Start a workout template to track your dynamic journey."}
          </p>
        </motion.div>

        {/* Today's Planner Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, boxShadow: "0 12px 24px -10px rgba(0, 0, 0, 0.05)" }}
          className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
          id="today-planner-card"
        >
          <div>
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Today's Schedule</span>
              <div className="p-2 bg-blue-50 text-blue-500 rounded-xl">
                <Calendar className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4">
              <div className="inline-flex px-2 py-0.5 bg-slate-50 text-slate-500 rounded-lg text-[10px] font-bold mb-1.5">
                {todayDayName}
              </div>
              <h3 className="text-base font-black text-slate-800 tracking-tight">
                {todayTemplate ? todayTemplate.name : "Rest Day"}
              </h3>
              <p className="text-slate-400 text-xs mt-1 leading-normal">
                {todayTemplate
                  ? `${todayTemplate.exercises.length} exercises programmed in this routine.`
                  : "No formal workouts planned for today. Perfect day for active rest!"}
              </p>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between">
            {todayTemplate ? (
              <button
                onClick={() => startNewSession(todayTemplate.id)}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1 transition-all hover:translate-x-0.5"
                id="start-planned-workout-btn"
              >
                <span>Initiate routine</span>
                <Play className="h-3 w-3 fill-current" />
              </button>
            ) : (
              <button
                onClick={() => onNavigate && onNavigate("workouts")}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                id="edit-schedule-btn"
              >
                <span>Schedule a routine</span>
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </motion.div>

        {/* Weight & Body Metrics Card */}
        <motion.div
          variants={itemVariants}
          whileHover={{ y: -4, boxShadow: "0 12px 24px -10px rgba(0, 0, 0, 0.05)" }}
          className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
          id="weight-tracker-card"
        >
          <div>
            <div className="flex justify-between items-start">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Weight & Metrics</span>
              <div className="p-2 bg-emerald-50 text-emerald-500 rounded-xl">
                <Scale className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex items-baseline space-x-1">
                <span className="text-3xl font-black text-slate-800 tracking-tight">{profile.weight}</span>
                <span className="text-sm font-semibold text-slate-500">{profile.weightUnit}</span>
              </div>

              {/* Interactive BMI spectrum visualizer */}
              {bmi && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-slate-400">BMI: <span className="text-slate-700 font-extrabold">{bmi}</span></span>
                    <span className={`font-black ${getBMICategory(bmi).color}`}>
                      {getBMICategory(bmi).label}
                    </span>
                  </div>
                  {/* Visual spectrum bar */}
                  <div className="relative h-2 bg-gradient-to-r from-sky-300 via-emerald-300 via-amber-300 to-rose-300 rounded-full overflow-visible">
                    <motion.div
                      className="absolute -top-1 h-4 w-1 bg-slate-800 border-x border-white rounded shadow"
                      initial={{ left: 0 }}
                      animate={{ left: `${getBMICategory(bmi).pct}%` }}
                      transition={{ type: "spring", stiffness: 80, damping: 15 }}
                    />
                  </div>
                </div>
              )}

              {/* Interactive Body Fat spectrum visualizer */}
              {currentBodyFat && (
                <div className="space-y-1.5 pt-1.5 border-t border-slate-50 mt-1.5">
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-slate-400">Body Fat: <span className="text-slate-700 font-extrabold">{currentBodyFat}%</span></span>
                    <button
                      onClick={() => onNavigate && onNavigate("body-fat")}
                      className="text-blue-600 hover:text-blue-700 font-extrabold flex items-center space-x-0.5"
                      id="view-body-model-link"
                    >
                      <span>View Model</span>
                    </button>
                  </div>
                  {/* Visual spectrum bar for body fat */}
                  <div className="relative h-2 bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-400 rounded-full overflow-visible">
                    <motion.div
                      className="absolute -top-1 h-4 w-1 bg-slate-800 border-x border-white rounded shadow"
                      initial={{ left: 0 }}
                      animate={{ left: `${Math.min(90, Math.max(10, (currentBodyFat / 45) * 100))}%` }}
                      transition={{ type: "spring", stiffness: 80, damping: 15 }}
                    />
                  </div>
                </div>
              )}

              {!currentBodyFat && (
                <div className="pt-2 border-t border-slate-50 mt-2">
                  <button
                    onClick={() => setShowBodyFatModal(true)}
                    className="w-full text-center py-2 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-200 text-[10px] font-bold text-slate-500 rounded-xl flex items-center justify-center space-x-1 transition-all"
                    id="setup-body-fat-btn"
                  >
                    <Plus className="h-3 w-3 text-slate-400" />
                    <span>Setup Body Fat Tracker</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between">
            <button
              onClick={() => onNavigate && onNavigate("progress")}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
              id="view-weight-history-btn"
            >
              <span>History</span>
              <TrendingUp className="h-3 w-3" />
            </button>
            <button
              onClick={() => setShowBodyFatModal(true)}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
              id="log-body-fat-dashboard-btn"
            >
              <span>Log Fat %</span>
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      </motion.div>

      {/* ── AI Performance Score Card ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.18 }}
        className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm"
        id="performance-score-card"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 bg-violet-50 text-violet-600 rounded-lg">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-800 tracking-tight">Performance Score</h2>
              <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                Based on last 14 days · {performanceScore.dataPoints} session{performanceScore.dataPoints !== 1 ? "s" : ""} analyzed
              </p>
            </div>
          </div>
          <span className={`text-[10px] font-extrabold uppercase tracking-widest bg-slate-50 px-2 py-1 rounded-md text-slate-400`}>
            Weekly
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-6">
          {/* Circular Score Arc */}
          <div className="flex-shrink-0 flex flex-col items-center justify-center">
            <div className="relative h-28 w-28">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                {/* Background track */}
                <circle cx="50" cy="50" r="40" fill="none" stroke="#f1f5f9" strokeWidth="8" />
                {/* Score arc */}
                <motion.circle
                  cx="50" cy="50" r="40"
                  fill="none"
                  strokeWidth="8"
                  strokeLinecap="round"
                  stroke={
                    performanceScore.total >= 85 ? "#10b981" :
                      performanceScore.total >= 70 ? "#3b82f6" :
                        performanceScore.total >= 55 ? "#f59e0b" : "#ef4444"
                  }
                  strokeDasharray="251.2"
                  initial={{ strokeDashoffset: 251.2 }}
                  animate={{ strokeDashoffset: 251.2 - (251.2 * performanceScore.total / 100) }}
                  transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
                />
              </svg>
              {/* Center text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.span
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5, type: "spring" }}
                  className={`text-2xl font-black ${performanceScore.gradeColor}`}
                >
                  {performanceScore.grade}
                </motion.span>
                <span className="text-[10px] font-extrabold text-slate-400">{performanceScore.total}/100</span>
              </div>
            </div>
          </div>

          {/* Component Breakdown Bars */}
          <div className="flex-1 space-y-2.5">
            {/* Legend Header */}
            <div className="flex items-center justify-between text-[10px] text-slate-400 pb-1.5 border-b border-slate-100/60 mb-2">
              <span className="font-semibold">Metric Breakdown</span>
              <div className="flex items-center space-x-3">
                <span>Weight (Importance)</span>
                <span className="font-bold text-slate-500">Your Score %</span>
              </div>
            </div>
            {([
              { label: "Consistency", value: performanceScore.consistency, weight: "30%", color: "bg-violet-500" },
              { label: "Progressive Overload", value: performanceScore.progressiveOverload, weight: "25%", color: "bg-blue-500" },
              { label: "Volume", value: performanceScore.volume, weight: "20%", color: "bg-emerald-500" },
              { label: "Completion", value: performanceScore.completion, weight: "15%", color: "bg-amber-500" },
              { label: "Goal Progress", value: performanceScore.goalProgress, weight: "10%", color: "bg-rose-500" },
            ] as const).map(({ label, value, weight, color }) => (
              <div key={label} className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-slate-600">{label}</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-slate-400 font-medium">{weight}</span>
                    <span className="font-extrabold text-slate-700">{value}%</span>
                  </div>
                </div>
                <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${color}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${value}%` }}
                    transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Main Content Grid (Recent History & Active Goals / Muscle Focus) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Workout History (Col span 2) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="p-1 bg-slate-100 text-slate-700 rounded-lg">
                <History className="h-4 w-4" />
              </div>
              <h2 className="text-lg font-bold text-slate-800 tracking-tight">Last Workout Log</h2>
            </div>
            <button
              onClick={() => onNavigate && onNavigate("progress")}
              className="text-xs font-extrabold text-blue-600 hover:text-blue-700"
              id="view-all-history-btn"
            >
              Full History
            </button>
          </div>

          {recentSessions.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-white border border-slate-100 rounded-2xl p-10 text-center shadow-sm"
              id="empty-history-widget"
            >
              <div className="inline-flex items-center justify-center p-3.5 bg-slate-50 rounded-full text-slate-400 mb-3 border border-slate-100">
                <History className="h-6 w-6" />
              </div>
              <p className="text-slate-700 text-sm font-bold">No completed logs yet</p>
              <p className="text-slate-400 text-xs mt-1 max-w-xs mx-auto leading-relaxed">
                Your completed training plans will accumulate here. Start a session to track your fitness progression!
              </p>
            </motion.div>
          ) : (
            <div className="space-y-3">
              {recentSessions.map((session, sIdx) => (
                <motion.div
                  key={session.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + sIdx * 0.05 }}
                  whileHover={{ scale: 1.005, borderColor: "rgba(226,232,240,0.8)" }}
                  className="bg-white border border-slate-100 hover:border-slate-200 transition-all rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
                  id={`recent-session-${session.id}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center space-x-2">
                      <span className="font-extrabold text-slate-800 text-sm md:text-base">{session.name}</span>
                      <span className="text-[9px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-lg flex items-center space-x-0.5 border border-emerald-500/10">
                        <CheckCircle className="h-2.5 w-2.5 fill-current" />
                        <span>Completed</span>
                      </span>
                    </div>
                    <div className="flex items-center space-x-3 text-xs text-slate-500 font-semibold">
                      <span className="flex items-center space-x-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>{new Date(session.endedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span>{formatDuration(session.durationSeconds)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 md:max-w-[55%]">
                    {session.exercises.map((se) => {
                      const ex = exercises.find(e => String(e.id) === String(se.exerciseId));
                      return (
                        <span
                          key={se.exerciseId}
                          className="text-[10px] font-bold bg-slate-50 border border-slate-100 text-slate-600 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                        >
                          {ex ? ex.name : "Custom Exercise"} ({se.sets.length} sets)
                        </span>
                      );
                    })}
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          {/* Prompt AI Coach Action Card */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-slate-900 text-white rounded-2xl p-5 shadow-md flex items-center justify-between relative overflow-hidden"
            id="ai-coach-banner"
          >
            <div className="absolute right-0 top-0 h-full w-1/3 bg-gradient-to-l from-blue-500/10 to-transparent opacity-60 pointer-events-none" />
            <div className="space-y-1.5 z-10">
              <div className="flex items-center space-x-2">
                <Sparkles className="h-4.5 w-4.5 text-blue-400 fill-blue-400/20" />
                <span className="font-extrabold tracking-tight text-[10px] uppercase text-blue-400">AI Trainer Consultation</span>
              </div>
              <h3 className="text-base font-black tracking-tight">Construct a custom training blueprint</h3>
              <p className="text-slate-400 text-xs max-w-md leading-relaxed">
                Unlock structured routine guides, targeted weights overload advice, and nutrition hacks powered by AI.
              </p>
            </div>
            <button
              onClick={() => onNavigate && onNavigate("ai-coach")}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-md active:scale-95 whitespace-nowrap z-10"
              id="dashboard-consult-ai-btn"
            >
              Consult AI Coach
            </button>
          </motion.div>
        </div>

        {/* Right Columns: Muscle Focus, Goals, and PRs */}
        <div className="space-y-6">
          {/* Muscle Focus Distribution */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <div className="p-1 bg-slate-100 text-slate-700 rounded-lg">
                <Activity className="h-4 w-4" />
              </div>
              <h2 className="text-lg font-bold text-slate-800 tracking-tight">Muscle Group Focus</h2>
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm space-y-3">
              {getMuscleFocusData().length === 0 ? (
                <div className="text-center py-4" id="empty-muscle-focus-widget">
                  <p className="text-slate-500 text-xs font-medium">No muscle density logged.</p>
                  <p className="text-slate-400 text-[10px] mt-0.5">Logs sets to see a custom training distribution chart!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {getMuscleFocusData().map((item, idx) => {
                    const barColors = [
                      "bg-blue-500",
                      "bg-indigo-500",
                      "bg-emerald-500",
                      "bg-amber-500",
                      "bg-rose-500",
                    ];
                    const barBg = barColors[idx % barColors.length];

                    return (
                      <div key={item.category} className="space-y-1" id={`muscle-focus-${item.category}`}>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="font-extrabold text-slate-700">{item.category}</span>
                          <span className="text-slate-400 font-bold">{item.sets} set{item.sets !== 1 ? "s" : ""} ({item.percentage}%)</span>
                        </div>
                        <div className="relative w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full rounded-full ${barBg}`}
                            initial={{ width: 0 }}
                            animate={{ width: `${item.percentage}%` }}
                            transition={{ duration: 0.8, ease: "easeOut" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Active Goals Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="p-1 bg-slate-100 text-slate-700 rounded-lg">
                  <Target className="h-4 w-4" />
                </div>
                <h2 className="text-lg font-bold text-slate-800 tracking-tight">Your Goals</h2>
              </div>
              <button
                onClick={() => onNavigate && onNavigate("goals")}
                className="text-xs font-extrabold text-blue-600 hover:text-blue-700"
                id="manage-goals-btn"
              >
                Manage
              </button>
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm space-y-4">
              {goals.length === 0 ? (
                <div className="text-center py-4" id="empty-goals-widget">
                  <p className="text-slate-500 text-xs font-medium">No active fitness targets.</p>
                  <button
                    onClick={() => onNavigate && onNavigate("goals")}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 mt-1"
                    id="add-first-goal-btn"
                  >
                    Set a goal target +
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {goals.slice(0, 3).map((goal) => {
                    const percent = Math.min(
                      100,
                      Math.max(0, Math.round((goal.currentValue / goal.targetValue) * 100))
                    );
                    const isCompleted = goal.isCompleted;

                    return (
                      <div key={goal.id} className="space-y-1.5" id={`dashboard-goal-${goal.id}`}>
                        <div className="flex justify-between text-xs">
                          <span className="font-extrabold text-slate-700">
                            {goal.type === "BodyWeight" && "Target Bodyweight"}
                            {goal.type === "ExercisePR" && "Estimated 1RM Target"}
                            {goal.type === "WeeklyWorkouts" && "Weekly Workout Target"}
                            {goal.type === "Streak" && "Workout Streak Goal"}
                          </span>
                          <span className="text-slate-500 font-bold">
                            {goal.currentValue} / {goal.targetValue}
                          </span>
                        </div>
                        <div className="relative w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full rounded-full ${isCompleted ? "bg-emerald-500" : "bg-blue-500"
                              }`}
                            initial={{ width: 0 }}
                            animate={{ width: `${percent}%` }}
                            transition={{ duration: 0.6, ease: "easeOut" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Personal Records Summary Section */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <div className="p-1 bg-slate-100 text-slate-700 rounded-lg">
                <Award className="h-4 w-4" />
              </div>
              <h2 className="text-lg font-bold text-slate-800 tracking-tight">Best Personal Records</h2>
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm space-y-3">
              {personalRecords.length === 0 ? (
                <div className="text-center py-4" id="empty-prs-widget">
                  <p className="text-slate-500 text-xs font-medium">No personal records unlocked yet.</p>
                  <p className="text-slate-400 text-[10px] mt-0.5 leading-normal">PRs are computed automatically when completing high-effort lifts!</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-50 space-y-2">
                  {personalRecords.slice(0, 4).map((pr) => (
                    <div
                      key={pr.exerciseId}
                      className="flex justify-between items-center pt-2 first:pt-0"
                      id={`dashboard-pr-${pr.exerciseId}`}
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-extrabold text-slate-800 block leading-tight">{pr.exerciseName}</span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {pr.weight} {profile.weightUnit} × {pr.reps} rep{pr.reps !== 1 ? "s" : ""}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-blue-600 block flex items-center justify-end space-x-0.5">
                          <Zap className="h-3 w-3 text-amber-500 fill-amber-400" />
                          <span>{pr.estimatedOneRepMax} {profile.weightUnit}</span>
                        </span>
                        <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wide">
                          Est. 1RM
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Body Weight Log Modal */}
      {showWeightModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl border border-slate-100 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-extrabold text-slate-800 text-base flex items-center space-x-2">
                <Scale className="h-5 w-5 text-blue-500" />
                <span>Log Current Weight</span>
              </h3>
              <button
                onClick={() => setShowWeightModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleWeightSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Body Weight ({profile.weightUnit})
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    required
                    autoFocus
                    placeholder={`e.g. 72.5`}
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 font-bold text-sm"
                    id="weight-log-modal-input"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    {profile.weightUnit}
                  </span>
                </div>
              </div>

              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowWeightModal(false)}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl hover:bg-slate-50"
                  id="weight-log-modal-cancel"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/10"
                  id="weight-log-modal-submit"
                >
                  Save Log
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {showBodyFatModal && (
        <BodyFatModal onClose={() => setShowBodyFatModal(false)} />
      )}
    </div>
  );
};
