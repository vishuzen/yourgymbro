import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { X, Play, Pause, SkipForward, CheckCircle2, RotateCcw, ShieldCheck, Flame, HeartHandshake } from "lucide-react";
import { MobilityStretch, MOBILITY_STRETCHES } from "../data/mobilityStretches";
import { triggerHapticAlert } from "../utils/audioAnnouncerService";

interface MobilityRoutineModalProps {
  type: "warmup" | "cooldown";
  targetCategories: string[];
  onClose: () => void;
}

export const MobilityRoutineModal: React.FC<MobilityRoutineModalProps> = ({
  type,
  targetCategories,
  onClose
}) => {
  const [stretches, setStretches] = useState<MobilityStretch[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [isActive, setIsActive] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);

  useEffect(() => {
    const cleanCats = targetCategories.map(c => c.toLowerCase());
    const candidates = MOBILITY_STRETCHES.filter(s => s.type === type || s.type === "both");

    const scored = candidates.map(s => {
      let score = 0;
      s.targetMuscles.forEach(m => {
        if (cleanCats.some(c => c.includes(m.toLowerCase()) || m.toLowerCase().includes(c))) {
          score += 2;
        }
      });
      return { stretch: s, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const selected = scored.slice(0, 4).map(item => item.stretch);
    setStretches(selected.length > 0 ? selected : candidates.slice(0, 4));
    setSecondsLeft(selected[0]?.durationSeconds || 45);
  }, [type, targetCategories]);

  const currentStretch = stretches[currentIndex];

  useEffect(() => {
    let timer: any = null;
    if (isActive && secondsLeft > 0 && !isCompleted) {
      timer = setInterval(() => {
        setSecondsLeft(prev => {
          if (prev === 1) {
            triggerHapticAlert("success");
            // Auto advance
            if (currentIndex < stretches.length - 1) {
              const nextIdx = currentIndex + 1;
              setCurrentIndex(nextIdx);
              return stretches[nextIdx]?.durationSeconds || 45;
            } else {
              setIsCompleted(true);
              setIsActive(false);
              return 0;
            }
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isActive, secondsLeft, currentIndex, stretches, isCompleted]);

  const handleSkipNext = () => {
    if (currentIndex < stretches.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setSecondsLeft(stretches[nextIdx]?.durationSeconds || 45);
    } else {
      setIsCompleted(true);
      setIsActive(false);
    }
  };

  const handleRestartCurrent = () => {
    setSecondsLeft(currentStretch?.durationSeconds || 45);
    setIsActive(true);
  };

  if (!currentStretch && !isCompleted) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-6 relative overflow-hidden border border-slate-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            {type === "warmup" ? (
              <Flame className="h-5 w-5 text-amber-500" />
            ) : (
              <HeartHandshake className="h-5 w-5 text-emerald-500" />
            )}
            <h3 className="font-extrabold text-base text-slate-800 tracking-tight">
              {type === "warmup" ? "5-Min Dynamic Warm-Up" : "5-Min Recovery Cooldown"}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Completed Screen */}
        {isCompleted ? (
          <div className="text-center py-8 space-y-4">
            <div className="h-16 w-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-md">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h4 className="text-lg font-black text-slate-900">
                {type === "warmup" ? "Warm-Up Complete! 🔥" : "Recovery Cooldown Complete! 🧊"}
              </h4>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                {type === "warmup"
                  ? "Your joint mobility and core temperature are optimized for lifting."
                  : "Great work! Blood flow restored for faster recovery and reduced soreness."}
              </p>
            </div>
            <button
              onClick={onClose}
              className="px-6 py-3 bg-slate-900 text-white font-extrabold text-xs rounded-xl shadow-md transition-all active:scale-95"
            >
              Back to Workout
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Step & Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-extrabold text-slate-500">
                <span>Stretch {currentIndex + 1} of {stretches.length}</span>
                <span className="text-blue-600">{currentStretch.focusArea}</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-300"
                  style={{ width: `${((currentIndex + 1) / stretches.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Stretch Card Visual */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 text-center space-y-3">
              <h4 className="text-lg font-black text-slate-800 tracking-tight">
                {currentStretch.name}
              </h4>
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                {currentStretch.instructions}
              </p>

              <div className="flex items-center justify-center space-x-2 pt-2">
                {currentStretch.targetMuscles.map((m, idx) => (
                  <span key={idx} className="text-[10px] font-extrabold px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full">
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* Countdown Circle */}
            <div className="text-center py-2">
              <div className="text-5xl font-black font-mono tracking-tight text-slate-900">
                {secondsLeft}s
              </div>
              <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider mt-1">
                {isActive ? "Hold & Move Dynamically" : "Paused"}
              </p>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center space-x-3 pt-2 border-t border-slate-100">
              <button
                onClick={handleRestartCurrent}
                title="Restart Stretch"
                className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl transition-all"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={() => setIsActive(!isActive)}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-extrabold text-xs rounded-2xl shadow-md flex items-center space-x-2 transition-all active:scale-95"
              >
                {isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{isActive ? "Pause" : "Resume"}</span>
              </button>
              <button
                onClick={handleSkipNext}
                title="Skip to Next"
                className="p-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl transition-all"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
