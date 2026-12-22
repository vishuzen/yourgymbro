import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { ArrowLeft, Sparkles, Scale, Info, Plus, Calendar, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { BodyFatModal } from "./BodyFatModal";

interface BodyFatScreenProps {
  onNavigate: (tab: "dashboard" | "exercises" | "workouts" | "goals" | "progress" | "ai" | "settings") => void;
}

const MALE_PATH = "M 100 75 C 92 75, 90 85, 80 90 C 70 95, 60 110, 55 130 C 50 150, 48 180, 48 210 C 48 220, 52 225, 55 220 C 58 210, 62 170, 68 150 C 72 165, 74 185, 75 210 C 76 240, 70 290, 68 330 C 66 360, 70 380, 75 380 C 80 380, 83 370, 86 330 C 90 280, 95 250, 100 240 C 105 250, 110 280, 114 330 C 117 370, 120 380, 125 380 C 130 380, 134 360, 132 330 C 130 290, 124 240, 125 210 C 126 185, 128 165, 132 150 C 138 170, 142 210, 145 220 C 148 225, 152 220, 152 210 C 152 180, 150 150, 145 130 C 140 110, 130 95, 120 90 C 110 85, 108 75, 100 75 Z";

const FEMALE_PATH = "M 100 75 C 93 75, 91 85, 82 90 C 73 95, 63 110, 58 130 C 53 150, 50 180, 50 210 C 50 220, 54 225, 57 220 C 60 210, 64 170, 69 150 C 73 162, 75 178, 77 195 C 80 215, 65 235, 63 260 C 60 290, 65 330, 68 375 C 69 385, 73 385, 75 380 C 78 370, 81 350, 85 320 C 90 280, 95 255, 100 245 C 105 255, 110 280, 115 320 C 119 350, 122 370, 125 380 C 127 385, 131 385, 132 375 C 135 330, 140 290, 137 260 C 135 235, 120 215, 123 195 C 125 178, 127 162, 131 150 C 136 170, 140 210, 143 220 C 146 225, 150 220, 150 210 C 150 180, 147 150, 142 130 C 137 110, 127 95, 118 90 C 109 85, 107 75, 100 75 Z";

export const BodyFatScreen: React.FC<BodyFatScreenProps> = ({ onNavigate }) => {
  const { profile, deleteMeasurementLog, measurementLogs } = useWorkout();
  const [showLogModal, setShowLogModal] = useState(false);

  // Helper to calculate body fat from measurements (if profile height and latest logs exist)
  const calculateCalculatedBodyFat = (): number | null => {
    if (measurementLogs.length === 0) return null;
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

  const getCalculatedHistory = () => {
    return measurementLogs
      .map(log => {
        if (!log.neck || !log.waist) return null;
        if (profile.gender === "Female" && !log.hips) return null;

        const scale = profile.heightUnit === "inch" ? 2.54 : 1;
        const hCm = profile.height * (profile.heightUnit === "inch" ? 2.54 : 1);
        const nCm = log.neck * scale;
        const wCm = log.waist * scale;

        let bf: number | null = null;
        if (profile.gender === "Male") {
          if (wCm > nCm) {
            const density = 1.0324 - 0.19077 * Math.log10(wCm - nCm) + 0.15456 * Math.log10(hCm);
            bf = 495 / density - 450;
          }
        } else {
          const hpCm = (log.hips || 0) * scale;
          if (wCm + hpCm > nCm) {
            const density = 1.29579 - 0.35004 * Math.log10(wCm + hpCm - nCm) + 0.22100 * Math.log10(hCm);
            bf = 495 / density - 450;
          }
        }

        if (bf === null || isNaN(bf) || bf < 2 || bf > 80) return null;

        return {
          id: log.id,
          date: log.date,
          bodyFat: parseFloat(bf.toFixed(1)),
          details: `Neck: ${log.neck}${profile.heightUnit === "inch" ? "in" : "cm"}, Waist: ${log.waist}${profile.heightUnit === "inch" ? "in" : "cm"}${profile.gender === "Female" ? `, Hips: ${log.hips}${profile.heightUnit === "inch" ? "in" : "cm"}` : ""}`
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  };

  const calculatedBF = calculateCalculatedBodyFat();
  const activeBF = calculatedBF !== null ? calculatedBF : 15;
  const calculatedHistory = getCalculatedHistory();

  // Preview body fat slider value (defaults to current active body fat value)
  const [previewBF, setPreviewBF] = useState<number>(activeBF);

  // Sync preview with active body fat when it changes
  React.useEffect(() => {
    setPreviewBF(activeBF);
  }, [activeBF]);

  // Color interpolation for visualizer
  const getBodyFatColor = (bf: number) => {
    const leanMax = profile.gender === "Male" ? 12 : 20;
    const modMax = profile.gender === "Male" ? 20 : 28;

    if (bf < leanMax) {
      const pct = bf / leanMax;
      const r = Math.round(34 + (234 - 34) * pct);
      const g = Math.round(197 + (179 - 197) * pct);
      const b = Math.round(94 + (8 - 94) * pct);
      return `rgb(${r}, ${g}, ${b})`;
    } else if (bf < modMax) {
      const pct = (bf - leanMax) / (modMax - leanMax);
      const r = Math.round(234 + (239 - 234) * pct);
      const g = Math.round(179 + (68 - 179) * pct);
      const b = Math.round(8 + (68 - 8) * pct);
      return `rgb(${r}, ${g}, ${b})`;
    } else {
      return "rgb(239, 68, 68)";
    }
  };

  // Get body fat category label
  const getBodyFatCategory = (bf: number) => {
    if (profile.gender === "Male") {
      if (bf < 6) return { label: "Essential Fat", desc: "Extremely lean. Often seen in competitive athletes.", color: "text-sky-500", bg: "bg-sky-50" };
      if (bf < 14) return { label: "Athletic / Fit", desc: "Low body fat, highly defined musculature.", color: "text-emerald-500", bg: "bg-emerald-50" };
      if (bf < 18) return { label: "Fitness", desc: "Good definition, healthy body fat percentage.", color: "text-teal-500", bg: "bg-teal-50" };
      if (bf < 25) return { label: "Average", desc: "Standard level of body composition.", color: "text-amber-500", bg: "bg-amber-50" };
      return { label: "Above Average", desc: "Higher fat levels. Consider incorporating structured routines.", color: "text-rose-500", bg: "bg-rose-50" };
    } else {
      if (bf < 14) return { label: "Essential Fat", desc: "Extremely lean, potential athletic levels.", color: "text-sky-500", bg: "bg-sky-50" };
      if (bf < 21) return { label: "Athletic / Fit", desc: "Toned physique with distinct lean composition.", color: "text-emerald-500", bg: "bg-emerald-50" };
      if (bf < 25) return { label: "Fitness", desc: "Healthy muscle and fat ratio, general definition.", color: "text-teal-500", bg: "bg-teal-50" };
      if (bf < 32) return { label: "Average", desc: "Normal balanced body composition.", color: "text-amber-500", bg: "bg-amber-50" };
      return { label: "Above Average", desc: "Higher subcutaneous fat. Consider tracking calories & workouts.", color: "text-rose-500", bg: "bg-rose-50" };
    }
  };

  const bodyPath = profile.gender === "Male" ? MALE_PATH : FEMALE_PATH;
  const currentColor = getBodyFatColor(previewBF);
  const categoryInfo = getBodyFatCategory(previewBF);

  // SVG scaling logic based on the user's selected formula:
  // scaleX = 1 + (bodyFat / 100) (using a normalized scale centered around lean value)
  // We can scale the width by mapping: 0% BF -> scale 0.85, 40% BF -> scale 1.45
  const baseScale = 0.85;
  const scaleX = baseScale * (1 + previewBF / 100);

  // Muscle definition visibility based on fat percentage
  // Lower body fat = higher definition (opacity closer to 1, no blur)
  // Higher body fat = muscles smoothed out/covered (opacity fades, blur increases)
  const muscleOpacity = Math.max(0.05, 1 - (previewBF - 6) / 20);
  const muscleBlur = Math.max(0, (previewBF - 10) / 7);

  return (
    <div className="space-y-6" id="body-fat-screen-container">
      {/* Header and Back navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => onNavigate("dashboard")}
          className="flex items-center space-x-2 text-slate-500 hover:text-slate-800 font-bold text-xs"
          id="back-to-dashboard-btn"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </button>

        <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center space-x-2">
          <Scale className="h-5 w-5 text-blue-600" />
          <span>Body Composition Analyzer</span>
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Visualizer Panel (Cols 5) */}
        <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col items-center justify-between space-y-6">
          <div className="w-full text-center space-y-1">
            <h2 className="text-sm font-extrabold text-slate-800">Visual Fat Layer Visualizer</h2>
            <p className="text-[10px] text-slate-400">
              Drag the preview slider to see how fat layer thickness adapts.
            </p>
          </div>

          {/* SVG Silhouette Visualizer */}
          <div className="relative w-full max-w-[240px] aspect-[2/3] bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center justify-center p-4">
            <svg
              viewBox="0 0 200 400"
              className="w-full h-full drop-shadow-lg"
              id="silhouette-svg"
            >
              {/* Outer Glow / Fat Layer (Scales dynamically) */}
              <g
                style={{
                  transform: `scale(${scaleX}, 1)`,
                  transformOrigin: "100px 220px",
                  transition: "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              >
                <path
                  d={bodyPath}
                  fill={currentColor}
                  fillOpacity={0.15}
                  stroke={currentColor}
                  strokeWidth={3 + previewBF / 10}
                  className="transition-colors duration-500"
                />
                <circle
                  cx="100"
                  cy="45"
                  r={18}
                  fill={currentColor}
                  fillOpacity={0.15}
                  stroke={currentColor}
                  strokeWidth={3 + previewBF / 10}
                  className="transition-colors duration-500"
                />
              </g>

              {/* Inner Lean Skeletal Core (Fixed base scale) */}
              <g
                style={{
                  transform: `scale(${baseScale}, 1)`,
                  transformOrigin: "100px 220px",
                }}
              >
                <path
                  d={bodyPath}
                  fill="rgb(241, 245, 249)"
                  stroke="rgb(203, 213, 225)"
                  strokeWidth={1.5}
                />
                <circle
                  cx="100"
                  cy="45"
                  r={18}
                  fill="rgb(241, 245, 249)"
                  stroke="rgb(203, 213, 225)"
                  strokeWidth={1.5}
                />

                {/* MUSCLE ANATOMY DEFINITIONS */}
                <g 
                  stroke="rgba(71, 85, 105, 0.55)" 
                  strokeWidth={1.2} 
                  fill="none" 
                  strokeLinecap="round"
                  style={{
                    opacity: muscleOpacity,
                    filter: muscleBlur > 0.1 ? `blur(${muscleBlur}px)` : 'none',
                    transition: "opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1), filter 0.4s cubic-bezier(0.16, 1, 0.3, 1)"
                  }}
                >
                  {/* Chest (Pectorals) */}
                  <path d="M 100 112 C 92 112, 82 114, 73 120 C 70 122, 69 135, 76 139 C 83 143, 95 143, 100 139" />
                  <path d="M 100 112 C 108 112, 118 114, 127 120 C 130 122, 131 135, 124 139 C 117 143, 105 143, 100 139" />
                  
                  {/* Abs Center Line (Linea Alba) */}
                  <line x1="100" y1="140" x2="100" y2="215" strokeWidth={1.5} />
                  
                  {/* Six Pack Abdominal Packs */}
                  {/* Row 1 */}
                  <path d="M 84 148 H 96 V 158 H 84 Z" fill="rgba(71, 85, 105, 0.03)" />
                  <path d="M 104 148 H 116 V 158 H 104 Z" fill="rgba(71, 85, 105, 0.03)" />
                  {/* Row 2 */}
                  <path d="M 82 163 H 96 V 175 H 82 Z" fill="rgba(71, 85, 105, 0.03)" />
                  <path d="M 104 163 H 118 V 175 H 104 Z" fill="rgba(71, 85, 105, 0.03)" />
                  {/* Row 3 */}
                  <path d="M 83 180 H 96 V 192 H 83 Z" fill="rgba(71, 85, 105, 0.03)" />
                  <path d="M 104 180 H 117 V 192 H 104 Z" fill="rgba(71, 85, 105, 0.03)" />
                  {/* Lower Abs / Obliques */}
                  <path d="M 84 197 C 88 202, 94 207, 97 209" />
                  <path d="M 116 197 C 112 202, 106 207, 103 209" />
                  <path d="M 78 202 C 84 212, 92 216, 98 217" />
                  <path d="M 122 202 C 116 212, 108 216, 102 217" />

                  {/* Shoulders (Deltoids) */}
                  <path d="M 80 92 C 73 95, 66 104, 64 114 C 63 120, 74 118, 78 110" />
                  <path d="M 120 92 C 127 95, 134 104, 136 114 C 137 120, 126 118, 122 110" />

                  {/* Arm definitions (Bicep/Tricep insert lines) */}
                  <path d="M 66 128 C 61 138, 62 152, 64 162" />
                  <path d="M 134 128 C 139 138, 138 152, 136 162" />

                  {/* Collar Bones (Clavicles) */}
                  <path d="M 100 88 C 94 88, 86 86, 78 92" />
                  <path d="M 100 88 C 106 88, 114 86, 122 92" />

                  {/* Quadriceps (Thigh Muscles) */}
                  {/* Left Leg */}
                  <path d="M 86 248 C 76 268, 72 295, 84 316" />
                  <path d="M 97 248 C 93 275, 88 305, 93 322" />
                  {/* Right Leg */}
                  <path d="M 114 248 C 124 268, 128 295, 116 316" />
                  <path d="M 103 248 C 107 275, 112 305, 107 322" />
                  
                  {/* Knees */}
                  <path d="M 86 332 A 4 4 0 0 0 94 332" />
                  <path d="M 106 332 A 4 4 0 0 0 114 332" />
                </g>
              </g>
            </svg>

            {/* Float badge */}
            <div className="absolute top-4 right-4 bg-white/95 px-2.5 py-1.5 rounded-xl border border-slate-100 shadow-sm text-center">
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block">Preview</span>
              <span className="text-sm font-black text-slate-800">{previewBF}%</span>
            </div>
          </div>

          {/* Slider controller */}
          <div className="w-full space-y-2 pt-2 border-t border-slate-50">
            <div className="flex justify-between items-center text-xs">
              <span className="font-extrabold text-slate-500">Preview: {previewBF}%</span>
              <button
                onClick={() => setPreviewBF(activeBF)}
                className="text-[10px] font-bold text-blue-600 hover:text-blue-700"
                id="reset-preview-btn"
              >
                Reset to Current
              </button>
            </div>
            <input
              type="range"
              min="2"
              max="50"
              step="0.5"
              value={previewBF}
              onChange={(e) => setPreviewBF(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
              id="preview-bf-slider"
            />
          </div>
        </div>

        {/* Right Info and History Panels (Cols 7) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Status Metric Card */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Active Body Fat Percentage</span>
                <div className="flex items-baseline space-x-2">
                  <span className="text-4xl font-black text-slate-800 tracking-tight">{activeBF}%</span>
                  <span className="text-xs font-semibold text-slate-400">
                    {calculatedBF !== null ? "Calculated from measurements" : "Default baseline"}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setShowLogModal(true)}
                className="flex items-center space-x-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/10 active:scale-95 transition-all"
                id="log-bf-screen-btn"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log Fat %</span>
              </button>
            </div>

            {/* Custom Range Category Info Box */}
            <div className={`p-4 rounded-2xl border flex items-start space-x-3.5 transition-all ${categoryInfo.bg} border-slate-100`}>
              <div className="p-2 bg-white rounded-xl shadow-sm text-slate-500 shrink-0">
                <Info className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className={`text-sm font-black ${categoryInfo.color}`}>{categoryInfo.label} Range</h3>
                <p className="text-xs text-slate-600 leading-normal font-medium">
                  {categoryInfo.desc} A balanced ratio of healthy subcutaneous fat is essential for hormonal functions and energy storage.
                </p>
              </div>
            </div>

            {/* Formula Status Alert */}
            {calculatedBF !== null ? (
              <div className="text-[11px] text-slate-500 flex items-center space-x-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <Sparkles className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                <span>
                  Navy Formula calculates your body fat as <strong>{calculatedBF}%</strong> using latest measurements (Neck: {measurementLogs[0].neck}{profile.heightUnit === "inch" ? "in" : "cm"}, Waist: {measurementLogs[0].waist}{profile.heightUnit === "inch" ? "in" : "cm"}{profile.gender === "Female" ? `, Hips: ${measurementLogs[0].hips}${profile.heightUnit === "inch" ? "in" : "cm"}` : ""}).
                </span>
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 bg-slate-50 p-2.5 rounded-xl border border-dashed border-slate-200">
                Tip: Log Neck and Waist circumferences under Analytics → Measurements to auto-calculate your Body Fat % using the US Navy Formula.
              </div>
            )}
          </div>

          {/* History Log List */}
          <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4 max-h-[300px] overflow-y-auto" id="body-fat-history-list">
            <h3 className="font-extrabold text-slate-800 text-sm">Body Fat History Logs</h3>

            {calculatedHistory.length === 0 ? (
              <p className="text-slate-400 text-xs italic">No calculated logs recorded. Click the button above to calculate your body fat by entering circumferences.</p>
            ) : (
              <div className="divide-y divide-slate-100 space-y-2.5">
                {calculatedHistory.map((log) => {
                  const logCategory = getBodyFatCategory(log.bodyFat);
                  return (
                    <div
                      key={log.id}
                      className="flex justify-between items-center pt-3 first:pt-0"
                      id={`bf-log-item-${log.id}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 text-xs">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          <span className="font-semibold text-slate-600">{log.date}</span>
                        </div>
                        <div className="flex flex-col space-y-0.5">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md self-start ${logCategory.bg} ${logCategory.color}`}>
                            {logCategory.label}
                          </span>
                          <span className="text-[9px] text-slate-400 font-medium">
                            {log.details}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-4">
                        <span className="text-base font-black text-slate-800">{log.bodyFat}%</span>
                        <button
                          onClick={() => deleteMeasurementLog(log.id)}
                          className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete measurement entry"
                          id={`delete-bf-log-${log.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Log Modal overlay */}
      <AnimatePresence>
        {showLogModal && (
          <BodyFatModal onClose={() => setShowLogModal(false)} />
        )}
      </AnimatePresence>
    </div>
  );
};
