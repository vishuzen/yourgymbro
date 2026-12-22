import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import {
  Activity,
  BatteryCharging,
  Info,
  Zap,
  Sparkles,
  RefreshCw,
  Flame,
  ShieldCheck,
  AlertCircle,
  LayoutGrid,
  ListCollapse
} from "lucide-react";
import { motion } from "motion/react";
import { SUBCATEGORIES_MAP, getCommonMuscleName } from "../data/exercises";

export const MuscleRecoveryTracker: React.FC = () => {
  const { history, exercises } = useWorkout();

  // Local state to store manual recovery boosts (+15% per boost, e.g. from massage/stretching)
  const [boosts, setBoosts] = useState<{ [subcategory: string]: number }>({});
  
  // View mode toggle: grouped (under parent categories) or detailed (flat list of subcategories)
  const [viewMode, setViewMode] = useState<"grouped" | "detailed">("grouped");

  const targetCategories = ["Chest", "Legs", "Arms", "Back", "Shoulders"];
  
  // Flatten all subcategories we track
  const allSubcategories = targetCategories.flatMap(cat => SUBCATEGORIES_MAP[cat] || []);

  const calculateRecovery = (subcategory: string) => {
    // 1. Get completed sets for this subcategory in the last 72 hours
    const now = new Date();
    const threeDaysAgo = new Date(now.getTime() - 72 * 60 * 60 * 1000);
    
    let totalSetsIn72Hours = 0;
    let lastSessionTime: string | null = null;
    let lastSessionSetsCount = 0;

    // Filter history for completed sessions in last 72 hours, sorted descending by date
    const sortedCompletedHistory = history
      .filter(s => s.isCompleted)
      .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime());

    sortedCompletedHistory.forEach(session => {
      const sessionDate = new Date(session.endedAt);
      const isWithin72Hours = sessionDate >= threeDaysAgo;

      let subcategorySetsInSession = 0;

      session.exercises.forEach(se => {
        const ex = exercises.find(e => String(e.id) === String(se.exerciseId));
        if (ex && ex.subcategory) {
          let subcats: string[] = [];
          if (Array.isArray(ex.subcategory)) {
            subcats = ex.subcategory;
          } else if (typeof ex.subcategory === "string") {
            subcats = ex.subcategory.split(",").map(s => s.trim());
          }
          
          const normalizeSubcat = (name: string): string => {
            const n = name.toLowerCase().trim();
            if (n === "quad" || n === "quads") return "quadriceps";
            if (n === "lats") return "latissimus dorsi";
            if (n === "abs") return "rectus abdominis";
            if (n === "obliques") return "obliques";
            if (n === "biceps") return "biceps brachii";
            if (n === "triceps") return "triceps brachii";
            if (n === "forearms") return "forearms";
            if (n === "hamstrings") return "hamstrings";
            if (n === "glutes") return "glutes";
            if (n === "calves") return "calves";
            return n;
          };

          if (subcats.some(s => normalizeSubcat(s) === normalizeSubcat(subcategory))) {
            const completedSets = se.sets.filter(s => s.completed).length;
            subcategorySetsInSession += completedSets;
          }
        }
      });

      if (subcategorySetsInSession > 0) {
        if (isWithin72Hours) {
          totalSetsIn72Hours += subcategorySetsInSession;
        }
        if (!lastSessionTime) {
          lastSessionTime = session.endedAt;
          lastSessionSetsCount = subcategorySetsInSession;
        }
      }
    });

    // 2. Compute hours elapsed
    let hoursElapsed = 72; // default if never trained
    if (lastSessionTime) {
      hoursElapsed = (now.getTime() - new Date(lastSessionTime).getTime()) / (1000 * 60 * 60);
    }

    // 3. Compute required recovery hours based on set volume (minimum 24h, maximum 72h)
    // Formula: 24h base + 6h per additional set after the first one, capped at 72h.
    let requiredHours = 24;
    if (totalSetsIn72Hours > 0) {
      requiredHours = Math.min(72, 24 + (totalSetsIn72Hours - 1) * 6);
    }

    // 4. Calculate raw percentage
    let rawPercentage = 100;
    if (totalSetsIn72Hours > 0) {
      rawPercentage = Math.min(100, Math.max(0, (hoursElapsed / requiredHours) * 100));
    }

    // 5. Add manual boost
    const boostValue = boosts[subcategory] || 0;
    const finalPercentage = Math.min(100, Math.round(rawPercentage + boostValue));

    // Determine status
    let status: "Fresh" | "Recovering" | "Fatigued" = "Fresh";
    let statusColor = "text-emerald-500 bg-emerald-50 border-emerald-100";
    let barColor = "bg-emerald-500";
    
    if (finalPercentage < 40) {
      status = "Fatigued";
      statusColor = "text-rose-500 bg-rose-50 border-rose-100";
      barColor = "bg-rose-500";
    } else if (finalPercentage < 90) {
      status = "Recovering";
      statusColor = "text-blue-500 bg-blue-50 border-blue-100";
      barColor = "bg-blue-500";
    }

    return {
      subcategory,
      percentage: finalPercentage,
      totalSetsIn72Hours,
      lastSessionTime,
      lastSessionSetsCount,
      requiredHours: Math.round(requiredHours),
      hoursElapsed: Math.round(hoursElapsed),
      status,
      statusColor,
      barColor,
    };
  };

  const subcategoryRecoveryData = allSubcategories.map(sub => calculateRecovery(sub));

  const handleApplyBoost = (subcategory: string) => {
    setBoosts(prev => ({
      ...prev,
      [subcategory]: Math.min(100, (prev[subcategory] || 0) + 15)
    }));
  };

  const handleResetBoosts = () => {
    setBoosts({});
  };

  // Determine top recovered and most fatigued muscle groups to provide dynamic AI recommendations
  const sortedByRecovery = [...subcategoryRecoveryData].sort((a, b) => b.percentage - a.percentage);
  const bestRecovered = sortedByRecovery[0];
  const mostFatigued = sortedByRecovery[sortedByRecovery.length - 1];

  // Helper to find the parent category of a subcategory
  const getParentCategory = (sub: string) => {
    return targetCategories.find(cat => (SUBCATEGORIES_MAP[cat] || []).includes(sub)) || "Other";
  };

  return (
    <div className="space-y-6" id="muscle-recovery-tracker-view">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            <BatteryCharging className="h-6 w-6 text-blue-600 animate-pulse" />
            <span>Muscle Recovery Tracker</span>
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Dynamic recovery state calculations based on sets logged per body part subcategory.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Toggle */}
          <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              onClick={() => setViewMode("grouped")}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "grouped"
                  ? "bg-white text-slate-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <ListCollapse className="h-3.5 w-3.5" />
              <span>Grouped View</span>
            </button>
            <button
              onClick={() => setViewMode("detailed")}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "detailed"
                  ? "bg-white text-slate-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Detailed View</span>
            </button>
          </div>

          <button
            onClick={handleResetBoosts}
            className="flex items-center space-x-2 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition-all shadow-sm active:scale-95 h-[38px]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
            <span>Reset All Boosts</span>
          </button>
        </div>
      </div>

      {/* AI Recovery Recommendation Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-md border border-indigo-500/10 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 h-full w-1/3 bg-gradient-to-l from-indigo-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <div className="flex items-center space-x-2">
            <div className="p-1 bg-indigo-500/20 rounded-lg">
              <Sparkles className="h-4 w-4 text-indigo-300 fill-indigo-300/20" />
            </div>
            <span className="font-extrabold tracking-tight text-[10px] uppercase text-indigo-300">AI Coach Advice</span>
          </div>

          <h3 className="text-sm font-bold tracking-tight">Today's Smart Training Recommendation</h3>
          <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
            {bestRecovered && bestRecovered.percentage >= 90 ? (
              <span>
                Your <strong>{getCommonMuscleName(bestRecovered.subcategory)}</strong> ({getParentCategory(bestRecovered.subcategory)}) is fully recovered ({bestRecovered.percentage}%). This is an excellent opportunity to focus on them or push for progressive overload.
              </span>
            ) : (
              <span>Your muscles are in active recovery. Keep workouts controlled to prevent overtraining.</span>
            )}
            {" "}
            {mostFatigued && mostFatigued.percentage < 50 && (
              <span>
                Caution: Your <strong>{getCommonMuscleName(mostFatigued.subcategory)}</strong> ({getParentCategory(mostFatigued.subcategory)}) is heavily fatigued ({mostFatigued.percentage}%). Consider allocating extra rest, foam rolling, or avoiding heavy sets targeting them today.
              </span>
            )}
          </p>
        </div>
      </motion.div>

      {/* Muscle Focus Grid */}
      {viewMode === "grouped" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {targetCategories.map(category => {
            const subs = SUBCATEGORIES_MAP[category] || [];
            const categorySubsData = subcategoryRecoveryData.filter(d => subs.includes(d.subcategory));
            
            // Calculate overall average recovery for the parent category
            const averagePercentage = categorySubsData.length > 0 
              ? Math.round(categorySubsData.reduce((sum, item) => sum + item.percentage, 0) / categorySubsData.length)
              : 100;
            
            let overallStatus: "Fresh" | "Recovering" | "Fatigued" = "Fresh";
            let overallStatusColor = "text-emerald-500 bg-emerald-50 border-emerald-100";
            if (averagePercentage < 40) {
              overallStatus = "Fatigued";
              overallStatusColor = "text-rose-500 bg-rose-50 border-rose-100";
            } else if (averagePercentage < 90) {
              overallStatus = "Recovering";
              overallStatusColor = "text-blue-500 bg-blue-50 border-blue-100";
            }

            return (
              <motion.div
                key={category}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                {/* Top Row: Category Title and status badge */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-extrabold text-sm text-slate-800 uppercase tracking-wider">{category}</span>
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded-lg border uppercase tracking-wider ${overallStatusColor}`}>
                    {averagePercentage}% {overallStatus}
                  </span>
                </div>

                {/* Subcategories Breakdown list */}
                <div className="space-y-4 my-2">
                  {categorySubsData.map(subItem => (
                    <div key={subItem.subcategory} className="space-y-1.5 pb-3 border-b border-slate-100/50 last:border-0 last:pb-0">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-slate-700">{getCommonMuscleName(subItem.subcategory)}</span>
                        <div className="flex items-center space-x-2">
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide ${subItem.statusColor}`}>
                            {subItem.status}
                          </span>
                          <span className="text-xs font-black text-slate-800">{subItem.percentage}%</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full rounded-full ${subItem.barColor}`}
                            initial={{ width: 0 }}
                            animate={{ width: `${subItem.percentage}%` }}
                            transition={{ duration: 0.8, ease: "easeOut" }}
                          />
                        </div>
                        <button
                          disabled={subItem.percentage >= 100}
                          onClick={() => handleApplyBoost(subItem.subcategory)}
                          className={`p-1 rounded-lg transition-all active:scale-95 ${
                            subItem.percentage >= 100
                              ? "bg-slate-50 text-slate-300 cursor-not-allowed border border-slate-100"
                              : "bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-100"
                          }`}
                          title="Apply Recovery Boost (+15%)"
                        >
                          <Zap className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex justify-between text-[9px] text-slate-400 font-medium">
                        <span>Last trained: {subItem.lastSessionTime ? `${subItem.hoursElapsed}h ago` : "Never"}</span>
                        <span>Sets (72h): {subItem.totalSetsIn72Hours}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {subcategoryRecoveryData.map(item => {
            return (
              <motion.div
                key={item.subcategory}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                {/* Top Row: Title and status badge */}
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-sm text-slate-800">{getCommonMuscleName(item.subcategory)}</span>
                    <span className="block text-[8px] text-slate-400 font-bold uppercase tracking-wider">
                      {getParentCategory(item.subcategory)}
                    </span>
                  </div>
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg border uppercase tracking-wider ${item.statusColor}`}>
                    {item.status}
                  </span>
                </div>

                {/* Progress and numbers */}
                <div className="space-y-2">
                  <div className="flex justify-between items-baseline">
                    <span className="text-3xl font-black text-slate-800">
                      {item.percentage}%
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">
                      Recovered
                    </span>
                  </div>

                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${item.barColor}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${item.percentage}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </div>
                </div>

                {/* Stats & Metadata breakdown */}
                <div className="bg-slate-50 rounded-xl p-3 text-[10px] text-slate-500 space-y-1.5 font-medium">
                  <div className="flex justify-between">
                    <span>Sets logged (last 72h):</span>
                    <span className="font-bold text-slate-700">{item.totalSetsIn72Hours} sets</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last training volume:</span>
                    <span className="font-bold text-slate-700">
                      {item.lastSessionTime ? `${item.lastSessionSetsCount} sets` : "None"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last session ended:</span>
                    <span className="font-bold text-slate-700">
                      {item.lastSessionTime
                        ? `${item.hoursElapsed}h ago`
                        : "Never tracked"}
                    </span>
                  </div>
                  {item.totalSetsIn72Hours > 0 && (
                    <div className="flex justify-between border-t border-slate-200/50 pt-1.5 text-slate-400">
                      <span>Target Recovery Cycle:</span>
                      <span className="font-bold text-slate-500">{item.requiredHours} hours</span>
                    </div>
                  )}
                </div>

                {/* Action Boost button */}
                <button
                  disabled={item.percentage >= 100}
                  onClick={() => handleApplyBoost(item.subcategory)}
                  className={`w-full py-2.5 px-3 rounded-xl font-extrabold text-[11px] flex items-center justify-center space-x-1.5 transition-all shadow-sm active:scale-98 ${
                    item.percentage >= 100
                      ? "bg-slate-50 text-slate-300 border border-slate-100 cursor-not-allowed"
                      : "bg-blue-50 border border-blue-100 hover:bg-blue-100 text-blue-600 hover:text-blue-700"
                  }`}
                >
                  <Zap className={`h-3.5 w-3.5 ${item.percentage < 100 ? "text-blue-500 animate-bounce" : ""}`} />
                  <span>Apply Recovery Boost (+15%)</span>
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Info Legend Card */}
      <div className="bg-blue-50/40 border border-blue-100/50 rounded-2xl p-4 flex gap-3 text-xs text-blue-800">
        <Info className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">How is my recovery status computed?</p>
          <p className="text-[11px] text-blue-700/90 leading-relaxed">
            The tracker continuously analyzes your completed workout logs. When you perform sets targeting a specific subcategory muscle group (such as Biceps or Triceps), it scales the expected recovery time (from 24 hours for minor sets up to 72 hours for heavy volume sets). The recovery bar updates dynamically as hours pass. 
            <br />
            Applying a <strong>Recovery Boost</strong> models standard active recovery sessions (massage, light yoga, or foam rolling) to accelerate recovery for that specific subcategory.
          </p>
        </div>
      </div>
    </div>
  );
};
