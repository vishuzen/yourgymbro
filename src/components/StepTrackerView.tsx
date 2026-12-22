import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { useAppActivity } from "../context/AppActivityContext";
import {
  Footprints,
  Flame,
  MapPin,
  Clock,
  Target,
  Edit2,
  Calendar,
  CheckCircle2,
  ArrowUpRight,
  TrendingUp,
  X,
  ShieldAlert,
  Activity,
  BarChart3,
  Plus,
  Zap,
  Heart,
  Sparkles,
  Award
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, Cell } from "recharts";
import {
  calculatePaceMinutesBreakdown,
  calculateWalkingHealthScore,
  getWalkingPaceCategory,
  StepTrackingMode
} from "../utils/stepTracker";
import { Navigation } from "lucide-react";
import { OutdoorWalkMapModal } from "./OutdoorWalkMapModal";

export const StepTrackerView: React.FC = () => {
  const {
    todayStepLog,
    dailyStepGoal,
    updateDailyStepGoal,
    stepLogs,
    profile,
    stepSensorPermission,
    requestStepPermission,
    addSteps,
    stepTrackingMode,
    updateStepTrackingMode
  } = useWorkout();
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  const { logEvent } = useAppActivity();
  const [manualStepsInput, setManualStepsInput] = useState("1000");
  const [customGoalInput, setCustomGoalInput] = useState(dailyStepGoal.toString());
  const [chartType, setChartType] = useState<"bar" | "line">("bar");

  const steps = todayStepLog.steps || 0;
  const progressPct = Math.min(100, Math.round((steps / (dailyStepGoal || 10000)) * 100));

  const paceBreakdown = calculatePaceMinutesBreakdown(steps);
  const healthScore = calculateWalkingHealthScore(steps, dailyStepGoal);

  // Prepare hourly bar chart data (00:00 to 23:00)
  const hourlyData = Array.from({ length: 24 }).map((_, hour) => {
    const hourLabel = `${hour.toString().padStart(2, "0")}:00`;
    const count = (todayStepLog.hourlySteps && todayStepLog.hourlySteps[hour]) || 0;
    return {
      hour: hourLabel,
      steps: count,
      shortHour: `${hour}h`
    };
  });

  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * progressPct) / 100;

  const handleSaveGoal = (goalVal: number) => {
    updateDailyStepGoal(goalVal);
    setShowGoalModal(false);
  };

  const handleAddManualSteps = (count: number) => {
    if (count > 0) {
      const prevSteps = steps;
      addSteps(count);
      const newSteps = prevSteps + count;
      // Detect goal crossing
      if (prevSteps < dailyStepGoal && newSteps >= dailyStepGoal) {
        logEvent(
          "step_goal_reached",
          { steps: newSteps, goal: dailyStepGoal },
          `Daily step goal reached! ${newSteps.toLocaleString()} / ${dailyStepGoal.toLocaleString()} steps`
        );
      } else {
        logEvent(
          "step_milestone",
          { steps: newSteps, added: count },
          `Added ${count.toLocaleString()} manual steps (total: ${newSteps.toLocaleString()})`
        );
      }
      setShowManualModal(false);
    }
  };

  const presetGoals = [5000, 8000, 10000, 12000, 15000, 20000];

  return (
    <div className="space-y-4 pb-12" id="step-tracker-view">
      {/* Sensor Permission Warning Banner */}
      {stepSensorPermission !== "granted" && stepTrackingMode === "indoor_treadmill" && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-amber-500/20 text-amber-600 rounded-xl shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-xs text-slate-900">Motion Sensor Access Needed</h3>
              <p className="text-[11px] text-slate-600 font-medium">
                Enable physical activity permission for automatic treadmill step counting.
              </p>
            </div>
          </div>
          <button
            onClick={requestStepPermission}
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md active:scale-95 shrink-0 cursor-pointer"
          >
            Grant Permission
          </button>
        </div>
      )}

      {/* Today's Step Progress Header Card & Actions */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="h-8 w-8 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-sm">
              <Footprints className="h-4 w-4" />
            </div>
            <h2 className="font-display font-extrabold text-base text-slate-800">Today's Step Progress</h2>

            {/* Small & Precise Mode Selector Pill */}
            <div className="p-0.5 bg-slate-100 rounded-xl inline-flex items-center space-x-1 border border-slate-200/80">
              <button
                onClick={() => updateStepTrackingMode("outdoor_gps")}
                className={`px-2.5 py-1 rounded-lg font-extrabold text-[11px] flex items-center space-x-1 transition-all cursor-pointer ${
                  stepTrackingMode === "outdoor_gps"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                id="header-outdoor-gps-tab"
              >
                <Navigation className="h-3 w-3" />
                <span>🌳 Outdoor GPS</span>
              </button>
              <button
                onClick={() => updateStepTrackingMode("indoor_treadmill")}
                className={`px-2.5 py-1 rounded-lg font-extrabold text-[11px] flex items-center space-x-1 transition-all cursor-pointer ${
                  stepTrackingMode === "indoor_treadmill"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                id="header-indoor-treadmill-tab"
              >
                <Activity className="h-3 w-3" />
                <span>🏃‍♂️ Treadmill</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stepTrackingMode === "outdoor_gps" && (
              <button
                onClick={() => setIsMapModalOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md shadow-blue-500/20 active:scale-95 cursor-pointer"
                id="start-outdoor-walk-main-btn"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>🚀 Start Outdoor Walk & Map</span>
              </button>
            )}

            <button
              onClick={() => setShowManualModal(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 font-extrabold text-xs rounded-xl transition-all active:scale-95 cursor-pointer"
              id="log-manual-steps-btn"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Log Steps</span>
            </button>
            <button
              onClick={() => setShowGoalModal(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl transition-all active:scale-95 cursor-pointer"
              id="edit-step-goal-btn"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Set Goal</span>
            </button>
          </div>
        </div>

        {/* Gauge & Small Stat Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Circular Gauge */}
          <div className="md:col-span-5 flex items-center justify-center p-3 bg-gradient-to-b from-slate-50 to-blue-50/20 rounded-2xl border border-slate-100">
            <div className="relative h-36 w-36 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r={48}
                  stroke="#f1f5f9"
                  strokeWidth="8"
                  fill="transparent"
                />
                <motion.circle
                  cx="72"
                  cy="72"
                  r={48}
                  stroke="url(#mainStepGradient)"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={2 * Math.PI * 48}
                  initial={{ strokeDashoffset: 2 * Math.PI * 48 }}
                  animate={{ strokeDashoffset: 2 * Math.PI * 48 - ((2 * Math.PI * 48) * progressPct) / 100 }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  strokeLinecap="round"
                />
                <defs>
                  <linearGradient id="mainStepGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#06b6d4" />
                  </linearGradient>
                </defs>
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display font-extrabold text-2xl text-slate-900 tracking-tight">
                  {steps.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 font-bold">/ {dailyStepGoal.toLocaleString()}</span>
                <span className="text-[10px] font-extrabold text-blue-600 mt-0.5">{progressPct}%</span>
              </div>
            </div>
          </div>

          {/* 3 Small Precise Stat Cards */}
          <div className="md:col-span-7 grid grid-cols-3 gap-2.5">
            {/* Distance */}
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center flex flex-col justify-between">
              <div className="p-1.5 bg-blue-100 text-blue-600 rounded-lg mx-auto mb-1">
                <MapPin className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold text-slate-400 block uppercase">Distance</span>
              <span className="font-display font-extrabold text-base text-slate-900 mt-0.5">
                {todayStepLog.distanceKm} <span className="text-[10px] text-slate-400 font-normal">km</span>
              </span>
            </div>

            {/* Calories */}
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center flex flex-col justify-between">
              <div className="p-1.5 bg-amber-100 text-amber-600 rounded-lg mx-auto mb-1">
                <Flame className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold text-slate-400 block uppercase">Burned</span>
              <span className="font-display font-extrabold text-base text-slate-900 mt-0.5">
                {todayStepLog.caloriesBurned} <span className="text-[10px] text-slate-400 font-normal">kcal</span>
              </span>
            </div>

            {/* Active Time */}
            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center flex flex-col justify-between">
              <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg mx-auto mb-1">
                <Clock className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold text-slate-400 block uppercase">Active Time</span>
              <span className="font-display font-extrabold text-base text-slate-900 mt-0.5">
                {todayStepLog.activeMinutes} <span className="text-[10px] text-slate-400 font-normal">mins</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 24-Hour Step Distribution Chart (Using Weight Progress Style Area Chart Gradient) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-xl space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-extrabold text-base text-slate-800">24-Hour Step Distribution</h2>
            <p className="text-xs text-slate-400 font-medium">Hourly movement breakdown throughout the day</p>
          </div>
          
          <div className="flex items-center space-x-2">
            {/* Chart Type Switcher */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80" id="step-chart-toggle">
              <button
                type="button"
                onClick={() => setChartType("bar")}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  chartType === "bar"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                id="bar-chart-tab"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Bar</span>
              </button>
              <button
                type="button"
                onClick={() => setChartType("line")}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  chartType === "line"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
                id="line-chart-tab"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                <span>Line Area</span>
              </button>
            </div>
          </div>
        </div>

        <div className="h-56 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === "bar" ? (
              <BarChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="shortHour" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderRadius: "12px", border: "none", color: "#fff", fontSize: "12px" }}
                  formatter={(value: any) => [`${value} steps`, "Steps"]}
                  labelFormatter={(label: string) => `Hour: ${label}`}
                />
                <Bar dataKey="steps" radius={[6, 6, 0, 0]}>
                  {hourlyData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.steps > 500 ? "#2563eb" : entry.steps > 0 ? "#60a5fa" : "#e2e8f0"}
                    />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <AreaChart data={hourlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSteps" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="shortHour" stroke="#94a3b8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#0f172a", borderRadius: "12px", border: "none", color: "#fff", fontSize: "12px" }}
                  formatter={(value: any) => [`${value} steps`, "Steps"]}
                  labelFormatter={(label: string) => `Hour: ${label}`}
                />
                <Area
                  type="monotone"
                  dataKey="steps"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorSteps)"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Daily Logs Table (Scrollable Container) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-xl space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Calendar className="h-4 w-4 text-blue-600" />
            <h2 className="font-display font-extrabold text-sm text-slate-800">Step Logs History</h2>
          </div>
          <span className="text-xs text-slate-400 font-semibold">{stepLogs.length} total logs</span>
        </div>

        {stepLogs.length === 0 ? (
          <div className="text-center py-6 bg-slate-50 rounded-2xl border border-slate-100">
            <Footprints className="h-7 w-7 text-slate-300 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-slate-600">No previous daily step logs yet.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Your daily step counts will be saved automatically here!</p>
          </div>
        ) : (
          <div className="max-h-60 overflow-y-auto pr-1 divide-y divide-slate-100 border border-slate-100 rounded-2xl p-2 bg-slate-50/50">
            {stepLogs.map((log) => {
              const isGoalMet = log.steps >= log.goal;
              return (
                <div key={log.date} className="py-2.5 px-2 flex items-center justify-between gap-3 text-xs hover:bg-white rounded-xl transition-all">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div className={`p-1.5 rounded-lg shrink-0 ${isGoalMet ? "bg-emerald-100 text-emerald-600" : "bg-slate-200/70 text-slate-500"}`}>
                      {isGoalMet ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Footprints className="h-3.5 w-3.5" />}
                    </div>
                    <div>
                      <span className="font-extrabold text-slate-800 block">{log.date}</span>
                      <span className="text-[10px] text-slate-400 font-semibold">Goal: {log.goal.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4 text-right shrink-0">
                    <div>
                      <span className="font-extrabold text-slate-900 block">{log.steps.toLocaleString()} steps</span>
                      <span className="text-[10px] text-slate-400 font-semibold">{log.distanceKm} km</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${isGoalMet ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-slate-100 text-slate-600"}`}>
                      {Math.min(100, Math.round((log.steps / log.goal) * 100))}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Goal Customization Modal */}
      <AnimatePresence>
        {showGoalModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowGoalModal(false)}
              className="fixed inset-0 bg-slate-950 z-50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-6"
              id="step-goal-modal"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
                    <Target className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base text-slate-900">Set Daily Step Goal</h3>
                    <p className="text-xs text-slate-400 font-medium">Choose a step target to reach every day</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGoalModal(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Preset Goal Badges */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Recommended Goals</label>
                <div className="grid grid-cols-3 gap-2">
                  {presetGoals.map((val) => (
                    <button
                      key={val}
                      onClick={() => {
                        setCustomGoalInput(val.toString());
                        handleSaveGoal(val);
                      }}
                      className={`py-2.5 px-3 rounded-2xl text-xs font-extrabold transition-all border ${
                        dailyStepGoal === val
                          ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20"
                          : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {val.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Goal Input */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Or Enter Custom Goal</label>
                <div className="flex items-center space-x-2">
                  <input
                    type="number"
                    value={customGoalInput}
                    onChange={(e) => setCustomGoalInput(e.target.value)}
                    placeholder="e.g. 10000"
                    className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={() => {
                      const parsed = parseInt(customGoalInput, 10);
                      if (parsed > 0) {
                        handleSaveGoal(parsed);
                      }
                    }}
                    className="px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-2xl transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}

        {/* Manual Step Log Modal */}
        {showManualModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowManualModal(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-3xl p-6 shadow-2xl z-50 max-w-md w-full border border-slate-100 space-y-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-emerald-100 text-emerald-600 rounded-xl">
                    <Footprints className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base text-slate-900">Log Manual Walking Steps</h3>
                    <p className="text-xs text-slate-400 font-medium">Add steps manually or log outdoor walks</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowManualModal(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Quick Add Preset Chips */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Quick Add Steps</label>
                <div className="grid grid-cols-4 gap-2">
                  {[500, 1000, 2500, 5000].map((val) => (
                    <button
                      key={val}
                      onClick={() => handleAddManualSteps(val)}
                      className="py-2.5 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-extrabold text-xs rounded-2xl border border-emerald-200/80 transition-all cursor-pointer"
                    >
                      +{val.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Input */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Custom Step Count</label>
                <div className="flex items-center space-x-2">
                  <input
                    type="number"
                    value={manualStepsInput}
                    onChange={(e) => setManualStepsInput(e.target.value)}
                    placeholder="e.g. 1500"
                    className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    onClick={() => {
                      const parsed = parseInt(manualStepsInput, 10);
                      if (parsed > 0) {
                        handleAddManualSteps(parsed);
                      }
                    }}
                    className="px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-2xl transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Add Steps
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      {/* Outdoor Walk Interactive Map Modal */}
      <OutdoorWalkMapModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
      />
    </div>
  );
};
