import React, { useState, useEffect } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { Scale, Calculator, ShieldAlert, Sparkles } from "lucide-react";
import { motion } from "motion/react";

interface BodyFatModalProps {
  onClose: () => void;
}

export const BodyFatModal: React.FC<BodyFatModalProps> = ({ onClose }) => {
  const { profile, measurementLogs, addMeasurementLog } = useWorkout();

  // Calculator State
  const [height, setHeight] = useState(profile.height.toString());
  const [neck, setNeck] = useState("");
  const [waist, setWaist] = useState("");
  const [hips, setHips] = useState("");
  const [calcResult, setCalcResult] = useState<number | null>(null);
  const [error, setError] = useState("");

  // Pre-fill latest measurement values
  useEffect(() => {
    if (measurementLogs.length > 0) {
      const latest = measurementLogs[0];
      if (latest.neck) setNeck(latest.neck.toString());
      if (latest.waist) setWaist(latest.waist.toString());
      if (latest.hips) setHips(latest.hips.toString());
    }
  }, [measurementLogs]);

  // Handle calculator body fat calculations
  const calculateResult = (): number | null => {
    const hVal = parseFloat(height);
    const nVal = parseFloat(neck);
    const wVal = parseFloat(waist);
    const hpVal = parseFloat(hips);

    if (isNaN(hVal) || isNaN(nVal) || isNaN(wVal) || (profile.gender === "Female" && isNaN(hpVal))) {
      return null;
    }

    if (hVal <= 0 || nVal <= 0 || wVal <= 0 || (profile.gender === "Female" && hpVal <= 0)) {
      return null;
    }

    // Convert measurements to cm if height unit is inch
    const scale = profile.heightUnit === "inch" ? 2.54 : 1;
    const hCm = hVal * (profile.heightUnit === "inch" ? 2.54 : 1);
    const nCm = nVal * scale;
    const wCm = wVal * scale;

    if (profile.gender === "Male") {
      if (wCm <= nCm) {
        return null;
      }
      const density = 1.0324 - 0.19077 * Math.log10(wCm - nCm) + 0.15456 * Math.log10(hCm);
      const bf = 495 / density - 450;
      return isNaN(bf) || bf < 2 || bf > 80 ? null : parseFloat(bf.toFixed(1));
    } else {
      const hpCm = hpVal * scale;
      if (wCm + hpCm <= nCm) {
        return null;
      }
      const density = 1.29579 - 0.35004 * Math.log10(wCm + hpCm - nCm) + 0.22100 * Math.log10(hCm);
      const bf = 495 / density - 450;
      return isNaN(bf) || bf < 2 || bf > 80 ? null : parseFloat(bf.toFixed(1));
    }
  };

  // Recalculate when parameters change
  useEffect(() => {
    const res = calculateResult();
    setCalcResult(res);
  }, [height, neck, waist, hips]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const bfVal = calculateResult();
    if (bfVal === null) {
      setError("Could not calculate body fat. Please check your measurements.");
      return;
    }

    addMeasurementLog({
      date: new Date().toISOString().split("T")[0],
      neck: neck ? parseFloat(neck) : undefined,
      waist: waist ? parseFloat(waist) : undefined,
      hips: hips && profile.gender === "Female" ? parseFloat(hips) : undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50" id="body-fat-modal-overlay">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100 space-y-4"
        id="body-fat-modal-card"
      >
        {/* Header */}
        <div className="flex justify-between items-center">
          <h3 className="font-extrabold text-slate-800 text-lg flex items-center space-x-2">
            <Sparkles className="h-5 w-5 text-blue-500" />
            <span>Calculate Body Fat</span>
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 font-extrabold text-lg p-1"
            id="close-body-fat-modal"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-semibold flex items-center space-x-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Height ({profile.heightUnit})
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-xs font-semibold"
                  id="calc-height-input"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Neck ({profile.heightUnit === "inch" ? "inches" : "cm"})
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  placeholder="e.g. 38"
                  value={neck}
                  onChange={(e) => setNeck(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-xs font-semibold"
                  id="calc-neck-input"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Waist ({profile.heightUnit === "inch" ? "inches" : "cm"})
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  placeholder="e.g. 84"
                  value={waist}
                  onChange={(e) => setWaist(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-xs font-semibold"
                  id="calc-waist-input"
                />
              </div>

              {profile.gender === "Female" && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    Hips ({profile.heightUnit === "inch" ? "inches" : "cm"})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    placeholder="e.g. 96"
                    value={hips}
                    onChange={(e) => setHips(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-xs font-semibold"
                    id="calc-hips-input"
                  />
                </div>
              )}
            </div>

            {/* Calculated Result Display */}
            <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col items-center justify-center space-y-1 min-h-[75px]">
              {calcResult !== null ? (
                <>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Calculated Body Fat</span>
                  <span className="text-2xl font-black text-blue-600 animate-pulse">{calcResult}%</span>
                </>
              ) : (
                <span className="text-xs text-slate-400 font-medium text-center leading-relaxed">
                  Enter neck & waist circumference to compute percentage using the U.S. Navy formula.
                </span>
              )}
            </div>
            
            <p className="text-[10px] text-slate-400 leading-normal text-center">
              The U.S. Navy formula derives body fat percentage dynamically. This entry will be saved to your measurements history log.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl hover:bg-slate-50 transition-colors"
              id="body-fat-modal-cancel"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/10 active:scale-95 transition-all"
              id="body-fat-modal-submit"
            >
              Save Measurements
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
