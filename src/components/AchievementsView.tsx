import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { MASTER_ACHIEVEMENTS } from "../data/achievements";
import { Flame, Dumbbell, Award, Target, Scale, Camera, ShieldCheck, Lock, Award as PointsIcon } from "lucide-react";
import { motion } from "motion/react";

export const AchievementsView: React.FC = () => {
  const { unlockedAchievements, achievementPoints } = useWorkout();
  const [activeCategory, setActiveCategory] = useState<string>("All");

  const categories = ["All", "Streak", "Workouts", "PRs", "Goals", "Weight", "Photos"];

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "Streak": return Flame;
      case "Workouts": return Dumbbell;
      case "PRs": return Award;
      case "Goals": return Target;
      case "Weight": return Scale;
      case "Photos": return Camera;
      default: return ShieldCheck;
    }
  };

  // Build unlocked achievements map for quick lookup
  const unlockedMap = new Map<string, string>(); // ID -> Unlock Date
  unlockedAchievements.forEach(ua => {
    unlockedMap.set(ua.achievementId, ua.unlockedAt);
  });

  const filteredAchievements = MASTER_ACHIEVEMENTS.filter(a => {
    if (activeCategory === "All") return true;
    return a.category === activeCategory;
  });

  const totalBadges = MASTER_ACHIEVEMENTS.length;
  const unlockedCount = unlockedAchievements.length;
  const progressPercent = Math.round((unlockedCount / totalBadges) * 100);

  const getTierStyles = (tier: string, isUnlocked: boolean) => {
    if (!isUnlocked) {
      return {
        card: "bg-white border-slate-200 opacity-60",
        badgeBg: "bg-slate-100",
        badgeText: "text-slate-400",
        borderGlow: ""
      };
    }

    switch (tier) {
      case "Bronze":
        return {
          card: "bg-amber-50/50 border-amber-200 hover:border-amber-300 shadow-sm",
          badgeBg: "bg-amber-500/10",
          badgeText: "text-amber-700",
          borderGlow: "hover:shadow-amber-500/5"
        };
      case "Silver":
        return {
          card: "bg-slate-50/70 border-slate-300 hover:border-slate-400 shadow-sm",
          badgeBg: "bg-slate-300/20",
          badgeText: "text-slate-700",
          borderGlow: "hover:shadow-slate-400/5"
        };
      case "Gold":
        return {
          card: "bg-yellow-50/40 border-yellow-200 hover:border-yellow-300 shadow-sm",
          badgeBg: "bg-yellow-500/10",
          badgeText: "text-yellow-700",
          borderGlow: "hover:shadow-yellow-500/10"
        };
      case "Platinum":
        return {
          card: "bg-teal-50/40 border-teal-200 hover:border-teal-300 shadow-sm",
          badgeBg: "bg-teal-500/10",
          badgeText: "text-teal-700",
          borderGlow: "hover:shadow-teal-500/10"
        };
      case "Diamond":
        return {
          card: "bg-indigo-50/40 border-indigo-200 hover:border-indigo-300 shadow-sm",
          badgeBg: "bg-indigo-500/10",
          badgeText: "text-indigo-700",
          borderGlow: "hover:shadow-indigo-500/15"
        };
      default:
        return {
          card: "bg-white border-slate-200",
          badgeBg: "bg-slate-100",
          badgeText: "text-slate-600",
          borderGlow: ""
        };
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6" id="achievements-scroll-container">
      {/* Header Summary Dashboard Widget */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-6 md:p-8 text-white shadow-xl shadow-blue-500/10 relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-full blur-3xl -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-blue-400/10 rounded-full blur-3xl -ml-20 -mb-20" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h1 className="font-display font-black text-2xl md:text-3xl tracking-tight leading-none">Your Achievements</h1>
            <p className="text-blue-100 font-medium text-xs">Unlock badges by maintaining workout consistency and hitting goals.</p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-6 w-full sm:w-auto">
            {/* Total Points */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 border border-white/10 flex items-center space-x-2 sm:space-x-3 shadow-md shadow-black/5 w-full">
              <div className="h-9 w-9 sm:h-10 sm:w-10 bg-yellow-400 rounded-xl flex items-center justify-center shadow-lg shadow-yellow-500/20 shrink-0">
                <PointsIcon className="h-5 w-5 sm:h-5.5 sm:w-5.5 text-slate-900" />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] sm:text-[10px] uppercase font-extrabold tracking-wider text-blue-200 block leading-tight">Total Points</span>
                <span className="font-display font-black text-base sm:text-xl leading-none block mt-0.5">{achievementPoints}</span>
              </div>
            </div>

            {/* Badges Count */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 border border-white/10 flex items-center space-x-2 sm:space-x-3 shadow-md shadow-black/5 w-full">
              <div className="h-9 w-9 sm:h-10 sm:w-10 bg-blue-400 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20 shrink-0">
                <Award className="h-5 w-5 sm:h-5.5 sm:w-5.5 text-white" />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] sm:text-[10px] uppercase font-extrabold tracking-wider text-blue-200 block leading-tight">Badges Unlocked</span>
                <span className="font-display font-black text-base sm:text-xl leading-none block mt-0.5">{unlockedCount} <span className="text-xs text-blue-300 font-bold">/ {totalBadges}</span></span>
              </div>
            </div>
          </div>
        </div>

        {/* Global Progress Bar */}
        <div className="mt-8 relative pt-1">
          <div className="flex mb-2 items-center justify-between text-xs font-bold text-blue-100">
            <span>Overall Progress</span>
            <span>{progressPercent}% Complete</span>
          </div>
          <div className="overflow-hidden h-2.5 text-xs flex rounded-full bg-white/20">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-yellow-400 rounded-full"
            />
          </div>
        </div>
      </div>

      {/* Filter Categories Tabs */}
      <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 select-none scrollbar-none">
        {categories.map(cat => {
          const CatIcon = getCategoryIcon(cat);
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`flex items-center space-x-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                isActive
                  ? "bg-slate-900 text-white shadow-md shadow-slate-900/10"
                  : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-100 hover:text-slate-800"
              }`}
            >
              <CatIcon className="h-4 w-4" />
              <span>{cat}</span>
            </button>
          );
        })}
      </div>

      {/* Badges Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4" id="badges-catalog-grid">
        {filteredAchievements.map(ach => {
          const isUnlocked = unlockedMap.has(ach.id);
          const unlockDate = unlockedMap.get(ach.id);
          const style = getTierStyles(ach.tier, isUnlocked);
          const BadgeIcon = getCategoryIcon(ach.category);

          return (
            <div
              key={ach.id}
              className={`relative border rounded-2xl p-5 transition-all duration-300 flex flex-col justify-between ${style.card} ${style.borderGlow}`}
            >
              <div>
                <div className="flex items-start justify-between mb-4">
                  <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${style.badgeBg} border border-transparent`}>
                    <BadgeIcon className={`h-5 w-5 ${style.badgeText}`} />
                  </div>

                  {isUnlocked ? (
                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wide bg-green-500/10 text-green-700`}>
                      Unlocked
                    </span>
                  ) : (
                    <div className="flex items-center space-x-1 text-slate-400 bg-slate-50 border border-slate-100 rounded-md px-1.5 py-0.5">
                      <Lock className="h-3 w-3" />
                      <span className="text-[9px] font-bold">Locked</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="font-display font-extrabold text-slate-800 text-sm tracking-tight leading-tight">
                    {ach.title}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    {ach.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-400">
                <span className={`px-1.5 py-0.5 rounded-md ${style.badgeBg} ${style.badgeText} text-[9px] uppercase tracking-wider`}>
                  {ach.tier}
                </span>

                {isUnlocked && unlockDate ? (
                  <span className="text-[10px] text-slate-400">
                    {new Date(unlockDate).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric"
                    })}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500 bg-slate-100/50 rounded-md px-1.5 py-0.5">
                    +{ach.points} Pts
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
