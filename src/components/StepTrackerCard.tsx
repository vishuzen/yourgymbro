import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { Footprints, Flame, MapPin, Clock, ChevronRight, Target, ShieldAlert, Navigation, Compass, Activity, CheckCircle2 } from "lucide-react";
import { motion } from "motion/react";
import { OutdoorWalkMapModal } from "./OutdoorWalkMapModal";

interface StepTrackerCardProps {
  onOpenFullView?: () => void;
}

export const StepTrackerCard: React.FC<StepTrackerCardProps> = ({ onOpenFullView }) => {
  const {
    todayStepLog,
    dailyStepGoal,
    stepSensorPermission,
    requestStepPermission,
    stepTrackingMode,
    updateStepTrackingMode,
    gpsTrackingState
  } = useWorkout();

  const [isMapModalOpen, setIsMapModalOpen] = useState(false);

  const steps = todayStepLog.steps || 0;
  const progressPct = Math.min(100, Math.round((steps / (dailyStepGoal || 10000)) * 100));

  // SVG ring calculations
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * progressPct) / 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-3xl p-5 border border-slate-100 shadow-xl shadow-slate-100/50 hover:shadow-2xl hover:shadow-blue-500/5 transition-all relative overflow-hidden group"
      id="step-tracker-card"
    >
      {/* Background Subtle Gradient Accents */}
      <div className="absolute -top-12 -right-12 w-36 h-36 bg-blue-500/5 rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform" />
      <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />

      {/* Card Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2.5">
          <div className="h-10 w-10 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-2xl flex items-center justify-center shadow-md shadow-blue-500/20 text-white">
            <Footprints className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="font-display font-extrabold text-sm text-slate-800 tracking-tight">Step Counter</h3>
              <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-extrabold text-[10px] rounded-full border border-blue-100/80">
                Today
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              {stepTrackingMode === "outdoor_gps" ? "GPS Lat/Lng Physical Distance" : "Mobile Hardware Pedometer"}
            </p>
          </div>
        </div>

        {onOpenFullView && (
          <button
            onClick={onOpenFullView}
            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all flex items-center space-x-1 text-xs font-bold cursor-pointer"
            id="open-step-details-btn"
          >
            <span className="hidden sm:inline">Analytics</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>



      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
        {/* Progress Circular Gauge */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center p-3 bg-gradient-to-b from-slate-50/80 to-blue-50/20 rounded-2xl border border-slate-100 relative">
          <div className="relative h-28 w-28 flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="56"
                cy="56"
                r={radius}
                stroke="#e2e8f0"
                strokeWidth="7"
                fill="transparent"
              />
              <motion.circle
                cx="56"
                cy="56"
                r={radius}
                stroke="url(#stepGradient)"
                strokeWidth="7"
                fill="transparent"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 1, ease: "easeOut" }}
                strokeLinecap="round"
              />
              <defs>
                <linearGradient id="stepGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#2563eb" />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
              </defs>
            </svg>

            {/* Inner Ring Text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display font-extrabold text-xl text-slate-900 leading-none">
                {steps.toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-400 font-bold mt-1">/ {dailyStepGoal.toLocaleString()}</span>
              <span className="text-[10px] font-extrabold text-blue-600 mt-0.5">{progressPct}%</span>
            </div>
          </div>
        </div>

        {/* Right Stats Pills Grid */}
        <div className="sm:col-span-7 space-y-2.5">
          {/* Distance */}
          <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-blue-100 text-blue-600 rounded-lg">
                <MapPin className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold text-slate-600">
                {stepTrackingMode === "outdoor_gps" ? "GPS Distance" : "Est. Distance"}
              </span>
            </div>
            <span className="font-display font-extrabold text-sm text-slate-900">
              {todayStepLog.distanceKm} <span className="text-[10px] text-slate-400">km</span>
            </span>
          </div>

          {/* Active Calories */}
          <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-amber-100 text-amber-600 rounded-lg">
                <Flame className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold text-slate-600">Calories</span>
            </div>
            <span className="font-display font-extrabold text-sm text-slate-900">
              {todayStepLog.caloriesBurned} <span className="text-[10px] text-slate-400">kcal</span>
            </span>
          </div>

          {/* Active Time */}
          <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg">
                <Clock className="h-4 w-4" />
              </div>
              <span className="text-xs font-bold text-slate-600">Active Walk</span>
            </div>
            <span className="font-display font-extrabold text-sm text-slate-900">
              {todayStepLog.activeMinutes} <span className="text-[10px] text-slate-400">mins</span>
            </span>
          </div>
        </div>
      </div>

    </motion.div>
  );
};
