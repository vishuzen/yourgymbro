import React from "react";
import { useWorkout } from "../context/WorkoutContext";
import { MASTER_ACHIEVEMENTS } from "../data/achievements";
import { motion, AnimatePresence } from "motion/react";
import { Flame, Dumbbell, Award, Target, Scale, Camera, Sparkles, Footprints } from "lucide-react";

export const AchievementCelebrationModal: React.FC = () => {
  const { achievementCelebrationQueue, dismissAchievementCelebration } = useWorkout();

  if (achievementCelebrationQueue.length === 0) return null;

  const currentId = achievementCelebrationQueue[0];
  const achievement = MASTER_ACHIEVEMENTS.find(a => a.id === currentId);

  if (!achievement) return null;

  const getIcon = () => {
    switch (achievement.iconName) {
      case "Flame": return Flame;
      case "Dumbbell": return Dumbbell;
      case "Award": return Award;
      case "Target": return Target;
      case "Scale": return Scale;
      case "Camera": return Camera;
      case "Footprints": return Footprints;
      default: return Award;
    }
  };

  const IconComp = getIcon();

  const tierColors: Record<string, { bg: string; text: string; border: string; glow: string }> = {
    Bronze: {
      bg: "bg-amber-500/10",
      text: "text-amber-600",
      border: "border-amber-500/30",
      glow: "shadow-amber-500/20"
    },
    Silver: {
      bg: "bg-slate-300/20",
      text: "text-slate-600",
      border: "border-slate-300/40",
      glow: "shadow-slate-400/20"
    },
    Gold: {
      bg: "bg-yellow-500/10",
      text: "text-yellow-600",
      border: "border-yellow-500/30",
      glow: "shadow-yellow-500/30"
    },
    Platinum: {
      bg: "bg-teal-500/10",
      text: "text-teal-600",
      border: "border-teal-500/30",
      glow: "shadow-teal-500/20"
    },
    Diamond: {
      bg: "bg-indigo-500/10",
      text: "text-indigo-600",
      border: "border-indigo-500/30",
      glow: "shadow-indigo-500/30"
    }
  };

  const colors = tierColors[achievement.tier] || tierColors.Bronze;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: "spring", damping: 20, stiffness: 200 }}
          className="relative max-w-md w-full bg-white rounded-3xl p-8 text-center shadow-2xl border border-slate-100 overflow-hidden"
        >
          {/* Sparkles / Glowing background */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl" />
          </div>

          {/* Sparkles Icon floating */}
          <div className="flex justify-center mb-6">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.1, 0.95, 1] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
              className={`h-24 w-24 rounded-full ${colors.bg} ${colors.glow} border-2 ${colors.border} flex items-center justify-center shadow-lg relative`}
            >
              <IconComp className={`h-12 w-12 ${colors.text}`} />
              <motion.div
                animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="absolute -top-1 -right-1 bg-yellow-400 p-1 rounded-full shadow-md"
              >
                <Sparkles className="h-4.5 w-4.5 text-white" />
              </motion.div>
            </motion.div>
          </div>

          <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-extrabold tracking-wider uppercase mb-2 ${colors.bg} ${colors.text} border ${colors.border}`}>
            {achievement.tier} Badge
          </span>

          <h3 className="font-display font-black text-2xl text-slate-800 tracking-tight mb-2">
            Congratulations!
          </h3>

          <h4 className="font-sans font-bold text-slate-600 text-sm mb-4 px-4 leading-relaxed">
            You've unlocked the <span className="text-slate-800 font-extrabold">"{achievement.title}"</span> badge.
          </h4>

          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 mb-6">
            <p className="text-xs text-slate-500 font-medium leading-relaxed mb-3">
              {achievement.description}
            </p>
            <div className="flex items-center justify-center space-x-1.5 text-xs font-bold text-green-600">
              <span className="bg-green-500/10 px-2 py-0.5 rounded-md">+{achievement.points} Points</span>
            </div>
          </div>

          <button
            onClick={dismissAchievementCelebration}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-3.5 px-6 rounded-2xl shadow-lg shadow-blue-500/20 active:scale-98 transition-all"
          >
            {achievementCelebrationQueue.length > 1 ? "Next Unlock!" : "Awesome, Thanks!"}
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
