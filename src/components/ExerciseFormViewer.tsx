import React, { useState, useEffect } from "react";
import { Dumbbell } from "lucide-react";
import { resolveExerciseImageOrGifUrl } from "../data/exerciseDbMapper";

interface ExerciseFormViewerProps {
  gifUrl?: string;
  name: string;
  className?: string;
  maxHeightClass?: string;
}

export const ExerciseFormViewer: React.FC<ExerciseFormViewerProps> = ({
  gifUrl,
  name,
  className = "",
  maxHeightClass = "max-h-52"
}) => {
  const [frameIndex, setFrameIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [fallbackStep, setFallbackStep] = useState(0);

  // Initial resolved URL
  const initialUrl = resolveExerciseImageOrGifUrl(name, gifUrl);
  const cleanGifUrl = initialUrl ? (initialUrl.startsWith("assets/") ? `/${initialUrl}` : initialUrl) : "";

  const isMultiFrameJpg = cleanGifUrl.includes("/0.jpg") || cleanGifUrl.includes("/1.jpg");
  const isGifFile = cleanGifUrl.endsWith(".gif") || cleanGifUrl.includes(".gif");

  // Determine current active URL to attempt loading
  const getCurrentUrl = (): string => {
    if (!cleanGifUrl) return "";

    if (fallbackStep === 1) {
      const cdnUrl = resolveExerciseImageOrGifUrl(name);
      if (cdnUrl && cdnUrl !== cleanGifUrl) {
        return cdnUrl;
      }
    }

    if (isMultiFrameJpg) {
      const base = cleanGifUrl.replace(/\/[01]\.jpg$/, "");
      const path = `${base}/${frameIndex}.jpg`;
      if (fallbackStep === 2) {
        return path.replace("https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/", "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/");
      }
      return path;
    }

    return cleanGifUrl;
  };

  const activeUrl = getCurrentUrl();

  const activeIsMultiFrame = activeUrl.includes("/0.jpg") || activeUrl.includes("/1.jpg");

  // Toggle frame 0 <-> frame 1 every 750ms for live form motion animation on multi-frame JPEGs
  useEffect(() => {
    if (!activeIsMultiFrame || hasError) return;

    const interval = setInterval(() => {
      setFrameIndex(prev => (prev === 0 ? 1 : 0));
    }, 750);

    return () => clearInterval(interval);
  }, [activeIsMultiFrame, hasError]);

  if (!activeUrl || hasError) {
    return (
      <div className={`w-full bg-slate-900 border border-slate-800 rounded-2xl flex flex-col items-center justify-center p-6 text-slate-400 gap-2 ${className}`}>
        <Dumbbell className="h-8 w-8 text-slate-500 animate-pulse" />
        <span className="text-[11px] font-bold text-slate-400">Form Demonstration Visualizer</span>
      </div>
    );
  }

  return (
    <div className={`w-full bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col items-center justify-center p-3 relative min-h-[190px] ${className}`}>
      {/* Live Badge */}
      <div className="absolute top-2 left-2 bg-blue-600/90 backdrop-blur px-2.5 py-1 rounded-full text-[9px] font-extrabold uppercase tracking-widest text-white shadow z-10 flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
        <span>{isGifFile ? "Animated Form GIF" : "Live Form Motion"}</span>
      </div>

      {/* Frame Counter Indicator for 2-frame sequences */}
      {activeIsMultiFrame && (
        <div className="absolute top-2 right-2 bg-slate-900/80 backdrop-blur px-2 py-0.5 rounded-md text-[9px] font-mono font-bold text-slate-300 z-10">
          Frame {frameIndex + 1}/2
        </div>
      )}

      <img
        key={`${activeUrl}_step_${fallbackStep}`}
        src={activeUrl}
        alt={`${name} Form Guide`}
        className={`${maxHeightClass} object-contain rounded-xl shadow-md my-auto transition-opacity duration-300`}
        onError={() => {
          if (fallbackStep === 0) {
            setFallbackStep(1);
          } else if (fallbackStep === 1) {
            setFallbackStep(2);
          } else {
            setHasError(true);
          }
        }}
      />
    </div>
  );
};
