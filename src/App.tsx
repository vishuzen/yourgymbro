import React, { useState, useEffect } from "react";
import { WorkoutProvider, useWorkout } from "./context/WorkoutContext";
import { AppActivityProvider, useAppActivity } from "./context/AppActivityContext";
import { ProfileSetup } from "./components/ProfileSetup";
import { Dashboard } from "./components/Dashboard";
import { ExerciseLibraryView } from "./components/ExerciseLibraryView";
import { WorkoutTemplatesView } from "./components/WorkoutTemplatesView";
import { LiveWorkoutView } from "./components/LiveWorkoutView";
import { ProgressView } from "./components/ProgressView";
import { GoalsView } from "./components/GoalsView";
import { SettingsView } from "./components/SettingsView";
import { AICoachView } from "./components/AICoachView";
import { BodyFatScreen } from "./components/BodyFatScreen";
import { AchievementsView } from "./components/AchievementsView";
import { AchievementCelebrationModal } from "./components/AchievementCelebrationModal";
import { MuscleRecoveryTracker } from "./components/MuscleRecoveryTracker";
import { MuscleHeatmapView } from "./components/MuscleHeatmapView";
import { StepTrackerView } from "./components/StepTrackerView";
import { CalorieTrackerView } from "./components/CalorieTrackerView";
import { ProfileAvatar } from "./components/ProfileAvatar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AuthScreen } from "./components/AuthScreen";

import {
  Flame,
  Dumbbell,
  Calendar,
  Target,
  TrendingUp,
  BrainCircuit,
  Settings,
  Menu,
  X,
  Play,
  Pause,
  Award,
  Maximize2,
  Clock,
  Activity,
  Sparkles,
  Footprints,
  Utensils
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

type TabId = "dashboard" | "exercises" | "workouts" | "goals" | "progress" | "ai" | "settings" | "body-fat" | "achievements" | "recovery" | "muscle-map" | "steps" | "calories";

const primaryNavItems = [
  { id: "dashboard", label: "Dashboard", icon: Flame },
  { id: "workouts", label: "Planner", icon: Calendar },
  { id: "exercises", label: "Exercises", icon: Dumbbell },
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "ai", label: "Coach", icon: BrainCircuit },
];

const secondaryNavItems = [
  { id: "calories", label: "Calorie Tracker", icon: Utensils },
  { id: "steps", label: "Step Counter", icon: Footprints },
  { id: "recovery", label: "Muscle Recovery", icon: Activity },
  { id: "muscle-map", label: "Muscle Visualizer", icon: Sparkles },
  { id: "goals", label: "Goals & Milestones", icon: Target },
  { id: "achievements", label: "Achievements", icon: Award },
  { id: "settings", label: "Settings", icon: Settings },
];

// Simple reactive elapsed timer for the minimized widget
const AppStopwatch: React.FC<{ activeSession: any }> = ({ activeSession }) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const calcElapsed = () => {
      if (!activeSession) return 0;
      const base = activeSession.durationSeconds || 0;
      if (activeSession.isPaused) return base;
      const started = new Date(activeSession.startedAt).getTime();
      return base + Math.floor((Date.now() - started) / 1000);
    };

    setElapsed(calcElapsed());

    if (activeSession && !activeSession.isPaused) {
      const interval = setInterval(() => {
        setElapsed(calcElapsed());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeSession]);

  const pad = (num: number) => num.toString().padStart(2, "0");
  const hrs = Math.floor(elapsed / 3600);
  const mins = Math.floor((elapsed % 3600) / 60);
  const secs = elapsed % 60;

  if (hrs > 0) {
    return <span>{`${pad(hrs)}:${pad(mins)}:${pad(secs)}`}</span>;
  }
  return <span>{`${pad(mins)}:${pad(secs)}`}</span>;
};

const AppContent: React.FC = () => {
  const {
    profile,
    activeSession,
    startNewSession,
    templates,
    pauseActiveSession,
    resumeActiveSession,
    restRemaining,
    totalRestTime,
    restPaused,
    setRestRemaining,
    setRestPaused,
    adjustRestTime,
    currentUser
  } = useWorkout();

  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [tabHistory, setTabHistory] = useState<TabId[]>(["dashboard"]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [workoutMinimized, setWorkoutMinimized] = useState(false);

  const { setCurrentScreen } = useAppActivity();

  // Tab navigation helper
  const navigateToTab = (tabId: TabId) => {
    setActiveTab(tabId);
    setTabHistory(prev => {
      const filtered = prev.filter(t => t !== tabId);
      return [...filtered, tabId];
    });
    // Map TabId → AppScreen and notify Activity Bus
    const tabToScreen: Record<string, string> = {
      dashboard: "dashboard",
      exercises: "exercises",
      workouts: "workouts",
      goals: "goals",
      achievements: "achievements",
      progress: "progress",
      recovery: "recovery",
      "muscle-map": "muscle_map",
      ai: "ai_coach",
      steps: "steps",
      calories: "calories",
      settings: "settings",
      "body-fat": "body_fat",
    };
    const mapped = tabToScreen[tabId];
    if (mapped) setCurrentScreen(mapped as any);
  };

  // Hardware Back Button listener
  useEffect(() => {
    let backListener: any = null;

    const handleBackAction = () => {
      // 1. If menu open, close it
      if (mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }

      // 2. If workout is active and full-screen, minimize it
      if (activeSession && !workoutMinimized) {
        setWorkoutMinimized(true);
        return;
      }

      // 3. Navigate back in tab history
      if (tabHistory.length > 1) {
        setTabHistory(prev => {
          const newHistory = [...prev];
          newHistory.pop(); // Remove the current tab
          const prevTab = newHistory[newHistory.length - 1] || "dashboard";
          setActiveTab(prevTab);
          return newHistory;
        });
      } else {
        // We are on home tab (dashboard) with no more history. Exit the app.
        import("@capacitor/app").then(({ App }) => {
          App.exitApp();
        }).catch(() => {
          // Fallback if browser/not native
          window.history.back();
        });
      }
    };

    import("@capacitor/app").then(({ App }) => {
      App.addListener("backButton", () => {
        handleBackAction();
      }).then(listener => {
        backListener = listener;
      });
    }).catch(() => {
      // Not on native device, ignore
    });

    return () => {
      if (backListener) {
        backListener.remove();
      }
    };
  }, [tabHistory, mobileMenuOpen, activeSession, workoutMinimized]);

  // Auto-maximize on new session start
  useEffect(() => {
    if (activeSession) {
      setWorkoutMinimized(false);
    }
  }, [activeSession?.id]);

  // 1. Require mandatory authentication (Login / Sign Up) before entering the app
  if (!currentUser) {
    return <AuthScreen />;
  }

  // 2. If user hasn't set up their profile, force profile onboarding setup
  if (!profile.isCompleted) {
    return <ProfileSetup />;
  }



  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50" id="main-app-layout">
      {/* Mobile Top Header */}
      <div className="md:hidden bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between fixed top-0 left-0 right-0 w-full z-40 shadow-sm" id="main-app-layout-header">
        <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigateToTab("dashboard")}>
          <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Dumbbell className="h-4.5 w-4.5 text-white" />
          </div>
          <span className="font-display font-extrabold text-sm tracking-tight text-slate-800">YourGymBro</span>
        </div>

        <div className="flex items-center space-x-2">
          {/* Active Coach Badge */}
          <button
            onClick={() => navigateToTab("ai")}
            className="px-2.5 py-1 bg-blue-50 border border-blue-100 text-blue-700 font-extrabold text-[10px] rounded-full flex items-center space-x-1 active:scale-95 transition-all"
          >
            <BrainCircuit className="h-3 w-3 text-blue-600" />
            <span>{profile.coachName || "AI Coach"}</span>
          </button>

          {/* Drawer Menu Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-slate-700 hover:text-slate-900 rounded-xl bg-slate-100/80 active:scale-95 transition-all"
            id="mobile-menu-toggle"
            title="More Options"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Options Side Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-900 z-50 md:hidden"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 250 }}
              className="md:hidden fixed inset-y-0 right-0 w-72 bg-white z-50 shadow-2xl flex flex-col justify-between p-5 border-l border-slate-100"
              id="mobile-drawer"
            >
              <div className="space-y-6">
                {/* Drawer Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center space-x-2.5">
                    <div className="h-9 w-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-md shadow-blue-500/10">
                      <Dumbbell className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <span className="font-display font-extrabold text-sm text-slate-900 block leading-tight">YourGymBro</span>
                      <span className="text-[10px] text-slate-400 font-semibold">More Tools & Settings</span>
                    </div>
                  </div>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 bg-slate-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* User Profile Mini Card */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center space-x-3 cursor-pointer" onClick={() => { navigateToTab("settings"); setMobileMenuOpen(false); }}>
                  <ProfileAvatar avatarUrl={profile.avatarUrl} name={profile.name} size="md" />
                  <div className="truncate flex-1">
                    <span className="font-extrabold text-xs text-slate-800 block truncate">{profile.name || "Champion"}</span>
                    <span className="text-[10px] text-slate-400 font-semibold">{profile.fitnessGoal} Goal</span>
                  </div>
                </div>

                {/* Secondary Menu Links */}
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest px-2 block mb-2">
                    Secondary Features
                  </span>
                  {secondaryNavItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        navigateToTab(item.id as TabId);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === item.id
                          ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      id={`mobile-nav-${item.id}`}
                    >
                      <item.icon className="h-4.5 w-4.5" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="border-t border-slate-100 pt-4 text-center">
                <p className="text-[10px] font-bold text-slate-400">YourGymBro App • v2.5</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <div className="hidden md:flex flex-col w-64 bg-white border-r border-slate-100 h-screen sticky top-0 p-5 shrink-0 justify-between">
        <div className="space-y-6">
          {/* Logo Brand */}
          <div className="flex items-center space-x-2.5 px-2">
            <div className="h-9 w-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-md shadow-blue-500/10">
              <Dumbbell className="h-5 w-5 text-white" />
            </div>
            <span className="font-display font-extrabold text-base tracking-tight text-slate-900">YourGymBro</span>
          </div>

          {/* Primary Navigation Links */}
          <div className="space-y-1">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest px-3 block mb-1">
              Main Arena
            </span>
            {primaryNavItems.map((item) => (
              <button
                key={item.id}
                onClick={() => navigateToTab(item.id as TabId)}
                className={`w-full flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === item.id
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                id={`desktop-nav-${item.id}`}
              >
                <item.icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Secondary Navigation Links */}
          <div className="space-y-1 pt-2 border-t border-slate-100">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest px-3 block mb-1">
              Tools & Analytics
            </span>
            {secondaryNavItems.map((item) => (
              <button
                key={item.id}
                onClick={() => navigateToTab(item.id as TabId)}
                className={`w-full flex items-center space-x-3 px-3 py-2 rounded-xl text-xs font-bold transition-all ${activeTab === item.id
                    ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                id={`desktop-nav-${item.id}`}
              >
                <item.icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* User Info & Fast Quick-start widget */}
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex items-center space-x-2.5 px-2 cursor-pointer" onClick={() => navigateToTab("settings")}>
            <ProfileAvatar avatarUrl={profile.avatarUrl} name={profile.name} size="sm" />
            <div className="truncate">
              <span className="font-bold text-slate-800 text-xs block leading-tight">{profile.name}</span>
              <span className="text-[10px] text-slate-400 font-semibold">{profile.fitnessGoal} Goal</span>
            </div>
          </div>

          {!activeSession && templates.length > 0 && (
            <button
              onClick={() => startNewSession(templates[0].id)}
              className="w-full flex items-center justify-center space-x-1.5 py-2 px-3 bg-slate-900 hover:bg-slate-850 text-white font-bold text-xs rounded-xl transition-all shadow active:scale-95"
              id="sidebar-quick-start"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Quick Start Routine</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile 5-Tab Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200/80 px-2 py-1.5 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] flex items-center justify-around" id="mobile-bottom-nav">
        {primaryNavItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => navigateToTab(item.id as TabId)}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all relative ${isActive ? "text-blue-600 font-extrabold" : "text-slate-400 hover:text-slate-600 font-medium"
                }`}
              id={`bottom-nav-${item.id}`}
            >
              {isActive && (
                <motion.div
                  layoutId="bottomNavPill"
                  className="absolute inset-0 bg-blue-50 rounded-xl -z-10"
                  transition={{ type: "spring", stiffness: 350, damping: 30 }}
                />
              )}
              <item.icon className={`h-5 w-5 transition-transform ${isActive ? "scale-110 text-blue-600" : ""}`} />
              <span className="text-[10px] mt-0.5 tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Viewport Workspace Container */}
      <div className="flex-1 p-4 pt-16 md:pt-8 pb-24 md:pb-8 overflow-y-auto max-w-5xl mx-auto w-full">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === "dashboard" && <Dashboard onNavigate={(tab) => {
            if (tab === "ai-coach") {
              navigateToTab("ai");
            } else if (tab === "planner") {
              navigateToTab("workouts");
            } else {
              navigateToTab(tab as TabId);
            }
          }} />}
          {activeTab === "exercises" && <ExerciseLibraryView />}
          {activeTab === "workouts" && <WorkoutTemplatesView />}
          {activeTab === "goals" && <GoalsView />}
          {activeTab === "achievements" && <AchievementsView />}
          {activeTab === "progress" && <ProgressView />}
          {activeTab === "recovery" && <MuscleRecoveryTracker />}
          {activeTab === "muscle-map" && <MuscleHeatmapView />}
          {activeTab === "ai" && (
            <ErrorBoundary fallbackTitle="AI Coach Error">
              <AICoachView />
            </ErrorBoundary>
          )}
          {activeTab === "steps" && <StepTrackerView />}
          {activeTab === "calories" && <CalorieTrackerView />}
          {activeTab === "settings" && <SettingsView />}
          {activeTab === "body-fat" && <BodyFatScreen onNavigate={(tab) => navigateToTab(tab as TabId)} />}
        </motion.div>
      </div>

      {/* Minimized Workout / Rest Timer Widgets */}
      <AnimatePresence>
        {activeSession && workoutMinimized && restRemaining !== null ? (
          /* Scenario A: Unified Card */
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-16 left-4 right-4 z-40 bg-slate-950 text-white p-4 rounded-3xl border border-slate-800 shadow-2xl flex flex-col gap-3 max-w-sm sm:left-auto sm:right-6 sm:bottom-6 w-[calc(100%-2rem)] sm:w-80"
            id="unified-workout-rest-widget"
          >
            {/* Workout Info Header */}
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-800/80">
              <div className="flex items-center space-x-2.5 min-w-0 flex-1 cursor-pointer" onClick={() => setWorkoutMinimized(false)}>
                <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center animate-pulse shrink-0">
                  <Dumbbell className="h-4 w-4 text-white" />
                </div>
                <div className="truncate">
                  <span className="font-extrabold text-[11px] block text-slate-200 truncate">{activeSession.name}</span>
                  <span className="text-[9px] text-slate-400 font-mono flex items-center space-x-1 mt-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    <span>{activeSession.isPaused ? "Paused" : "Active"} • </span>
                    <AppStopwatch activeSession={activeSession} />
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setWorkoutMinimized(false)}
                className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-all cursor-pointer"
                title="Restore Workout"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Rest Timer Block */}
            <div className="flex items-center space-x-3">
              <div className="relative h-11 w-11 flex items-center justify-center shrink-0">
                <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                  <circle cx="22" cy="22" r="18" stroke="#1e293b" strokeWidth="3.5" fill="transparent" />
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    stroke="#3b82f6"
                    strokeWidth="3.5"
                    fill="transparent"
                    strokeDasharray="113"
                    strokeDashoffset={113 - (113 * restRemaining) / totalRestTime}
                    className="transition-all duration-1000"
                  />
                </svg>
                <span className="font-mono font-extrabold text-xs text-blue-400">{restRemaining}s</span>
              </div>

              <div className="min-w-0 flex-1">
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-blue-400 block">Rest Period Active</span>
                <p className="text-slate-300 text-[10px] font-semibold mt-0.5 truncate">Prepare for your next set.</p>
              </div>
            </div>

            {/* Controls Footer */}
            <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 gap-2">
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => adjustRestTime(-15)}
                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-[10px] font-bold cursor-pointer"
                >
                  -15s
                </button>
                <button
                  type="button"
                  onClick={() => adjustRestTime(15)}
                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-[10px] font-bold cursor-pointer"
                >
                  +15s
                </button>
              </div>

              <div className="flex items-center space-x-1.5">
                {/* Play/Pause Workout */}
                <button
                  type="button"
                  onClick={() => activeSession.isPaused ? resumeActiveSession() : pauseActiveSession()}
                  className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg cursor-pointer"
                  title={activeSession.isPaused ? "Resume Workout" : "Pause Workout"}
                >
                  {activeSession.isPaused ? <Play className="h-3.5 w-3.5 fill-current text-emerald-400" /> : <Pause className="h-3.5 w-3.5 text-amber-400" />}
                </button>
                {/* Play/Pause Rest */}
                <button
                  type="button"
                  onClick={() => setRestPaused(!restPaused)}
                  className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg cursor-pointer"
                  title={restPaused ? "Resume Rest" : "Pause Rest"}
                >
                  {restPaused ? <Play className="h-3.5 w-3.5 fill-current text-blue-400" /> : <Pause className="h-3.5 w-3.5 text-blue-400" />}
                </button>
                {/* Skip Rest */}
                <button
                  type="button"
                  onClick={() => setRestRemaining(null)}
                  className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-extrabold cursor-pointer"
                >
                  Skip
                </button>
              </div>
            </div>
          </motion.div>
        ) : activeSession && workoutMinimized ? (
          /* Scenario B: Standard Minimized Workout Card */
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-16 left-4 right-4 z-40 bg-slate-950 text-white p-3 rounded-2xl shadow-2xl border border-slate-800 flex items-center justify-between gap-3 max-w-sm sm:left-auto sm:right-6 sm:bottom-6 w-[calc(100%-2rem)] sm:w-80"
            id="minimized-workout-widget"
          >
            <div className="flex items-center space-x-3 min-w-0 flex-1 cursor-pointer" onClick={() => setWorkoutMinimized(false)}>
              <div className="h-9 w-9 bg-blue-600 rounded-xl flex items-center justify-center animate-pulse shrink-0">
                <Dumbbell className="h-4.5 w-4.5 text-white" />
              </div>
              <div className="truncate">
                <span className="font-extrabold text-xs block text-slate-200 truncate">{activeSession.name}</span>
                <span className="text-[10px] text-slate-400 font-mono flex items-center space-x-1 mt-0.5">
                  <Clock className="h-3 w-3" />
                  <span>{activeSession.isPaused ? "Paused" : "Active"} • </span>
                  <AppStopwatch activeSession={activeSession} />
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => activeSession.isPaused ? resumeActiveSession() : pauseActiveSession()}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all cursor-pointer"
                title={activeSession.isPaused ? "Resume Workout" : "Pause Workout"}
              >
                {activeSession.isPaused ? <Play className="h-4 w-4 fill-current text-emerald-400" /> : <Pause className="h-4 w-4 text-amber-405" />}
              </button>
              <button
                type="button"
                onClick={() => setWorkoutMinimized(false)}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl flex items-center space-x-1 shadow transition-all cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Restore</span>
              </button>
            </div>
          </motion.div>
        ) : restRemaining !== null ? (
          /* Scenario C: Standard Rest Timer Card */
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="fixed bottom-16 left-4 right-4 z-[60] bg-slate-950 text-white p-4 rounded-3xl border border-slate-800 shadow-2xl flex flex-col gap-3 max-w-sm sm:left-auto sm:right-6 sm:bottom-6 w-[calc(100%-2rem)] sm:w-80"
            id="rest-timer-box"
          >
            <div className="flex items-center space-x-3">
              <div className="relative h-12 w-12 flex items-center justify-center shrink-0">
                <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                  <circle
                    cx="24"
                    cy="24"
                    r="20"
                    stroke="#1e293b"
                    strokeWidth="3.5"
                    fill="transparent"
                  />
                  <circle
                    cx="24"
                    cy="24"
                    r="20"
                    stroke="#3b82f6"
                    strokeWidth="3.5"
                    fill="transparent"
                    strokeDasharray="125"
                    strokeDashoffset={125 - (125 * restRemaining) / totalRestTime}
                    className="transition-all duration-1000"
                  />
                </svg>
                <span className="font-mono font-bold text-sm text-blue-400">{restRemaining}s</span>
              </div>

              <div className="min-w-0 flex-1">
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-blue-400 block">Rest Period Active</span>
                <p className="text-slate-300 text-xs font-semibold mt-0.5 truncate">Prepare for your next set.</p>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 gap-2">
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => adjustRestTime(-15)}
                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-[10px] font-bold cursor-pointer"
                >
                  -15s
                </button>
                <button
                  type="button"
                  onClick={() => adjustRestTime(15)}
                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg text-[10px] font-bold cursor-pointer"
                >
                  +15s
                </button>
              </div>
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => setRestPaused(!restPaused)}
                  className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-lg cursor-pointer"
                >
                  {restPaused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setRestRemaining(null)}
                  className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-extrabold cursor-pointer"
                >
                  Skip
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Interactive Active Live Workout Session full overlay (shows only when a workout is ongoing and not minimized) */}
      <AnimatePresence>
        {activeSession && !workoutMinimized && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50"
          >
            <LiveWorkoutView onMinimize={() => setWorkoutMinimized(true)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Achievement Celebration Popups */}
      <AchievementCelebrationModal />
    </div>
  );
};

export default function App() {
  return (
    <WorkoutProvider>
      <AppActivityProvider>
        <AppContent />
      </AppActivityProvider>
    </WorkoutProvider>
  );
}
