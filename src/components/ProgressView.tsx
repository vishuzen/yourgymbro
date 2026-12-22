import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { useAppActivity } from "../context/AppActivityContext";
import { BodyWeightLog, BodyFatLog, MeasurementLog, PersonalRecord, ProgressPhoto } from "../types";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell
} from "recharts";
import {
  TrendingUp,
  Scale,
  Award,
  Camera,
  Trash,
  Plus,
  Calendar,
  Eye,
  Activity,
  Heart,
  BarChart3,
  Dumbbell,
  TrendingDown,
  Minus,
  Zap,
  ChevronLeft,
  ChevronRight,
  X,
  Flame,
  Clock,
  CheckCircle2
} from "lucide-react";
import { motion } from "motion/react";
import { SEED_EXERCISES, getCommonMuscleName } from "../data/exercises";
import { getExerciseTrend, predictStrengthMilestones } from "../utils/progressiveOverload";
import { compressImageFile } from "../utils/imageCompression";

export const ProgressView: React.FC = () => {
  const {
    profile,
    bodyWeightLogs,
    addWeightLog,
    deleteWeightLog,
    measurementLogs,
    addMeasurementLog,
    deleteMeasurementLog,
    progressPhotos,
    addProgressPhoto,
    deleteProgressPhoto,
    personalRecords,
    history,
    deleteSession,
    exercises
  } = useWorkout();

  const { logEvent } = useAppActivity();

  const [activeTab, setActiveTab] = useState<"weight" | "measurements" | "prs" | "photos" | "history" | "volume">("weight");

  // Timeframe state for volume chart
  const [volumeTimeframe, setVolumeTimeframe] = useState<"7days" | "30days" | "all">("30days");
  const [volumeGrouping, setVolumeGrouping] = useState<"category" | "subcategory">("category");

  // Sub-tab for weight vs fat
  const [weightSubTab, setWeightSubTab] = useState<"weight" | "fat">("weight");

  // Log weight state
  const [newWeight, setNewWeight] = useState("");
  const [newWeightDate, setNewWeightDate] = useState(new Date().toISOString().split("T")[0]);

  // Log body fat state (measurements to compute body fat)
  const [newFatNeck, setNewFatNeck] = useState("");
  const [newFatWaist, setNewFatWaist] = useState("");
  const [newFatHips, setNewFatHips] = useState("");
  const [newFatDate, setNewFatDate] = useState(() => new Date().toISOString().split("T")[0]);

  // Log measurements state
  const [measDate, setMeasDate] = useState(new Date().toISOString().split("T")[0]);
  const [neck, setNeck] = useState("");
  const [shoulder, setShoulder] = useState("");
  const [chest, setChest] = useState("");
  const [waist, setWaist] = useState("");
  const [hips, setHips] = useState("");
  const [bicep, setBicep] = useState("");
  const [thigh, setThigh] = useState("");
  const [calf, setCalf] = useState("");

  // Photo state
  const [photoNote, setPhotoNote] = useState("");
  const [viewingPhoto, setViewingPhoto] = useState<ProgressPhoto | null>(null);

  // Search PR state
  const [prSearch, setPrSearch] = useState("");

  // Training History Calendar State
  const [historyCalendarDate, setHistoryCalendarDate] = useState<Date>(() => new Date());
  const [selectedHistoryDateStr, setSelectedHistoryDateStr] = useState<string | null>(null);

  // Submits
  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(newWeight);
    if (!isNaN(val) && val > 0) {
      addWeightLog(val, newWeightDate);
      logEvent(
        "bodyweight_logged",
        { weight: val, unit: profile.weightUnit },
        `Logged body weight: ${val} ${profile.weightUnit}`
      );
      setNewWeight("");
    }
  };

  const handleFatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nVal = parseFloat(newFatNeck);
    const wVal = parseFloat(newFatWaist);
    const hVal = parseFloat(newFatHips);

    if (isNaN(nVal) || isNaN(wVal) || (profile.gender === "Female" && isNaN(hVal))) {
      return;
    }

    addMeasurementLog({
      date: newFatDate,
      neck: nVal,
      waist: wVal,
      hips: profile.gender === "Female" ? hVal : undefined
    });

    // Reset fields
    setNewFatNeck("");
    setNewFatWaist("");
    setNewFatHips("");
  };

  const handleMeasSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const log: Omit<MeasurementLog, "id"> = {
      date: measDate,
      neck: neck ? parseFloat(neck) : undefined,
      shoulder: shoulder ? parseFloat(shoulder) : undefined,
      chest: chest ? parseFloat(chest) : undefined,
      waist: waist ? parseFloat(waist) : undefined,
      hips: hips ? parseFloat(hips) : undefined,
      bicep: bicep ? parseFloat(bicep) : undefined,
      thigh: thigh ? parseFloat(thigh) : undefined,
      calf: calf ? parseFloat(calf) : undefined,
    };
    addMeasurementLog(log);
    // Reset fields
    setNeck("");
    setShoulder("");
    setChest("");
    setWaist("");
    setHips("");
    setBicep("");
    setThigh("");
    setCalf("");
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedDataUrl = await compressImageFile(file, 960, 0.78);
      addProgressPhoto(compressedDataUrl, photoNote);
      setPhotoNote("");
    } catch (err) {
      console.error("Failed to process progress photo:", err);
    } finally {
      e.target.value = ""; // clear file input
    }
  };

  // Process weight logs for chart (sort chronological)
  const chartWeightData = [...bodyWeightLogs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(log => ({
      date: new Date(log.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      weight: log.weight,
    }));

  const chartFatData = measurementLogs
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
        date: new Date(log.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        dateRaw: log.date,
        fat: parseFloat(bf.toFixed(1)),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.dateRaw.localeCompare(b.dateRaw));

  const getCalculatedFatHistory = () => {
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
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.date.localeCompare(a.date));
  };

  const calculatedFatHistory = getCalculatedFatHistory();

  // Helper to translate categories (similar to ExerciseLibraryView)
  const getCategoryName = (cat: number | string): string => {
    if (typeof cat === "string") {
      const c = cat.toLowerCase();
      if (["chest"].includes(c)) return "Chest";
      if (["back"].includes(c)) return "Back";
      if (["quadriceps", "hamstrings", "glutes", "calves", "legs"].includes(c)) return "Legs";
      if (["shoulders"].includes(c)) return "Shoulders";
      if (["biceps", "triceps", "forearms", "arms"].includes(c)) return "Arms";
      if (["abs", "obliques", "lower back", "core"].includes(c)) return "Core";
      if (["cardio"].includes(c)) return "Cardio";
      return "Other";
    }

    if (typeof cat === "number") {
      switch (cat) {
        case 1: return "Chest";
        case 2: return "Back";
        case 3: return "Legs";
        case 4: return "Shoulders";
        case 5: return "Arms";
        case 6: return "Core";
        case 7: return "Cardio";
        default: return "Other";
      }
    }
    return "Other";
  };

  // Process history for volume chart
  const getVolumeData = () => {
    const now = new Date();
    const filteredSessions = history.filter(session => {
      if (!session.isCompleted) return false;
      const sessionDate = new Date(session.endedAt);
      if (volumeTimeframe === "7days") {
        const diffTime = Math.abs(now.getTime() - sessionDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays <= 7;
      } else if (volumeTimeframe === "30days") {
        const diffTime = Math.abs(now.getTime() - sessionDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays <= 30;
      }
      return true; // all time
    });

    if (volumeGrouping === "category") {
      const volumeMap: { [category: string]: { volume: number; sets: number; reps: number } } = {
        Chest: { volume: 0, sets: 0, reps: 0 },
        Back: { volume: 0, sets: 0, reps: 0 },
        Legs: { volume: 0, sets: 0, reps: 0 },
        Shoulders: { volume: 0, sets: 0, reps: 0 },
        Arms: { volume: 0, sets: 0, reps: 0 },
        Core: { volume: 0, sets: 0, reps: 0 },
        Cardio: { volume: 0, sets: 0, reps: 0 },
        Other: { volume: 0, sets: 0, reps: 0 },
      };

      filteredSessions.forEach(session => {
        session.exercises.forEach(sessionEx => {
          const exerciseDef = exercises.find(e => String(e.id) === String(sessionEx.exerciseId));
          const category = exerciseDef ? getCategoryName(exerciseDef.category) : "Other";
          const catGroup = volumeMap[category] ? category : "Other";

          sessionEx.sets.forEach(set => {
            if (set.completed) {
              const weightVal = set.weight || 0;
              const repsVal = set.reps || 0;
              const setVolume = weightVal * repsVal;

              volumeMap[catGroup].volume += setVolume;
              volumeMap[catGroup].sets += 1;
              volumeMap[catGroup].reps += repsVal;
            }
          });
        });
      });

      return Object.keys(volumeMap).map(category => ({
        label: category,
        category,
        volume: parseFloat(volumeMap[category].volume.toFixed(1)),
        sets: volumeMap[category].sets,
        reps: volumeMap[category].reps,
      }));
    } else {
      // Group by subcategory
      const volumeMap: { [subcategory: string]: { category: string; volume: number; sets: number; reps: number } } = {};

      filteredSessions.forEach(session => {
        session.exercises.forEach(sessionEx => {
          const exerciseDef = exercises.find(e => String(e.id) === String(sessionEx.exerciseId));
          const category = exerciseDef ? getCategoryName(exerciseDef.category) : "Other";

          let subcategories: string[] = ["General"];
          if (exerciseDef?.subcategory) {
            if (Array.isArray(exerciseDef.subcategory)) {
              subcategories = exerciseDef.subcategory;
            } else if (typeof exerciseDef.subcategory === "string") {
              subcategories = exerciseDef.subcategory.split(",").map(s => s.trim());
            }
          }

          const normalizeSubcat = (name: string): string => {
            const n = name.trim();
            const lower = n.toLowerCase();
            if (lower === "quad" || lower === "quads") return "Quadriceps";
            if (lower === "lats") return "Latissimus Dorsi";
            if (lower === "abs") return "Rectus Abdominis";
            if (lower === "obliques") return "Obliques";
            if (lower === "biceps") return "Biceps Brachii";
            if (lower === "triceps") return "Triceps Brachii";
            if (lower === "forearms") return "Forearms";
            if (lower === "hamstrings") return "Hamstrings";
            if (lower === "glutes") return "Glutes";
            if (lower === "calves") return "Calves";
            return n.charAt(0).toUpperCase() + n.slice(1);
          };

          subcategories.forEach(sub => {
            const subcategory = normalizeSubcat(sub);
            if (!volumeMap[subcategory]) {
              volumeMap[subcategory] = { category, volume: 0, sets: 0, reps: 0 };
            }

            sessionEx.sets.forEach(set => {
              if (set.completed) {
                const weightVal = set.weight || 0;
                const repsVal = set.reps || 0;
                const setVolume = weightVal * repsVal;

                volumeMap[subcategory].volume += setVolume;
                volumeMap[subcategory].sets += 1;
                volumeMap[subcategory].reps += repsVal;
              }
            });
          });
        });
      });

      return Object.keys(volumeMap).map(sub => ({
        label: getCommonMuscleName(sub),
        category: volumeMap[sub].category,
        volume: parseFloat(volumeMap[sub].volume.toFixed(1)),
        sets: volumeMap[sub].sets,
        reps: volumeMap[sub].reps,
      })).sort((a, b) => b.volume - a.volume);
    }
  };

  const volumeData = getVolumeData();

  const filteredPRs = personalRecords.filter(pr =>
    pr.exerciseName.toLowerCase().includes(prSearch.toLowerCase())
  );

  return (
    <div className="space-y-6" id="progress-container">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="progress-title">
          Analytics & Progress
        </h1>
        <p className="text-slate-500 text-sm mt-0.5">
          Review weight loss/gain charts, body measurements history, calculated Personal Records, and physical progression pictures.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-100 bg-white p-1 rounded-xl shadow-sm max-w-2xl overflow-x-auto">
        {[
          { id: "weight", label: "Weight & Fat", icon: Scale },
          { id: "measurements", label: "Measurements", icon: Activity },
          { id: "volume", label: "Exercise Volume", icon: BarChart3 },
          { id: "prs", label: "Records", icon: Award },
          { id: "photos", label: "Photos", icon: Camera },
          { id: "history", label: "History Logs", icon: Calendar }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 flex items-center justify-center space-x-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer ${activeTab === tab.id
                ? "bg-blue-600 text-white"
                : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              }`}
          >
            <tab.icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* --- WEIGHT TRACKER VIEW --- */}
      {activeTab === "weight" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chart & Summary */}
          <div className="lg:col-span-2 bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4" id="weight-chart-box">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-1">
                <TrendingUp className="h-4 w-4 text-blue-500" />
                <span>{weightSubTab === "weight" ? "Weight Progress Chart" : "Body Fat Progress Chart"}</span>
              </h2>

              <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setWeightSubTab("weight")}
                  className={`px-3 py-1 rounded-md font-semibold transition-all ${weightSubTab === "weight"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                    }`}
                >
                  Weight
                </button>
                <button
                  type="button"
                  onClick={() => setWeightSubTab("fat")}
                  className={`px-3 py-1 rounded-md font-semibold transition-all ${weightSubTab === "fat"
                      ? "bg-white text-slate-800 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                    }`}
                >
                  Body Fat %
                </button>
              </div>
            </div>

            {weightSubTab === "weight" ? (
              chartWeightData.length === 0 ? (
                <div className="h-64 border border-dashed border-slate-100 rounded-xl flex items-center justify-center text-slate-400 text-xs">
                  Log weight data over several days to render a historical progression line chart.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartWeightData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis domain={["dataMin - 5", "dataMax + 5"]} stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #e2e8f0" }} />
                      <Area type="monotone" dataKey="weight" name={`Weight (${profile.weightUnit})`} stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorWeight)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )
            ) : (
              chartFatData.length === 0 ? (
                <div className="h-64 border border-dashed border-slate-100 rounded-xl flex items-center justify-center text-slate-400 text-xs">
                  Log body fat data over several days to render a historical progression line chart.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartFatData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorFat" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis domain={["dataMin - 2", "dataMax + 2"]} stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #e2e8f0" }} />
                      <Area type="monotone" dataKey="fat" name="Body Fat %" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorFat)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )
            )}
          </div>

          {/* Log weight input form & logs list */}
          <div className="space-y-4">
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setWeightSubTab("weight")}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${weightSubTab === "weight"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                  }`}
              >
                Weight Logs
              </button>
              <button
                type="button"
                onClick={() => setWeightSubTab("fat")}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${weightSubTab === "fat"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                  }`}
              >
                Body Fat Logs
              </button>
            </div>

            {weightSubTab === "weight" ? (
              <>
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3" id="add-weight-log-card">
                  <h3 className="font-bold text-slate-800 text-sm">Add Weight Entry</h3>

                  <form onSubmit={handleWeightSubmit} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Weight ({profile.weightUnit})</label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          placeholder="e.g. 70"
                          value={newWeight}
                          onChange={(e) => setNewWeight(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Date</label>
                        <input
                          type="date"
                          required
                          value={newWeightDate}
                          onChange={(e) => setNewWeightDate(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500 text-slate-600"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-all"
                      id="add-weight-log-submit"
                    >
                      Log Weight
                    </button>
                  </form>
                </div>

                {/* List of past weights */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3 max-h-72 overflow-y-auto" id="weight-history-logs">
                  <h3 className="font-bold text-slate-800 text-sm">Weight Logs History</h3>
                  {bodyWeightLogs.length === 0 ? (
                    <p className="text-slate-400 text-xs italic">No logged entries found.</p>
                  ) : (
                    <div className="divide-y divide-slate-50 space-y-2">
                      {bodyWeightLogs.map((log) => (
                        <div key={log.id} className="flex justify-between items-center pt-2 first:pt-0" id={`weight-log-${log.id}`}>
                          <div className="flex items-center space-x-2 text-xs">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-medium text-slate-700">{log.date}</span>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className="font-extrabold text-sm text-slate-800">{log.weight} {profile.weightUnit}</span>
                            <button
                              type="button"
                              onClick={() => deleteWeightLog(log.id)}
                              className="text-red-400 hover:text-red-600 text-xs"
                              id={`delete-weight-log-${log.id}`}
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3" id="add-fat-log-card">
                  <h3 className="font-bold text-slate-800 text-sm">Add Body Fat Entry</h3>

                  <form onSubmit={handleFatSubmit} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Neck ({profile.heightUnit === "inch" ? "in" : "cm"})</label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          placeholder="e.g. 38"
                          value={newFatNeck}
                          onChange={(e) => setNewFatNeck(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Waist ({profile.heightUnit === "inch" ? "in" : "cm"})</label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          placeholder="e.g. 84"
                          value={newFatWaist}
                          onChange={(e) => setNewFatWaist(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      {profile.gender === "Female" && (
                        <div className="space-y-1 col-span-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Hips ({profile.heightUnit === "inch" ? "in" : "cm"})</label>
                          <input
                            type="number"
                            step="0.1"
                            required
                            placeholder="e.g. 96"
                            value={newFatHips}
                            onChange={(e) => setNewFatHips(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                          />
                        </div>
                      )}
                      <div className="space-y-1 col-span-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Date</label>
                        <input
                          type="date"
                          required
                          value={newFatDate}
                          onChange={(e) => setNewFatDate(e.target.value)}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500 text-slate-600"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-all"
                      id="add-fat-log-submit"
                    >
                      Calculate & Log
                    </button>
                  </form>
                </div>

                {/* List of past body fats */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3 max-h-72 overflow-y-auto" id="fat-history-logs">
                  <h3 className="font-bold text-slate-800 text-sm">Body Fat Logs History</h3>
                  {calculatedFatHistory.length === 0 ? (
                    <p className="text-slate-400 text-xs italic">No entries found. Log measurements to calculate body fat.</p>
                  ) : (
                    <div className="divide-y divide-slate-50 space-y-2">
                      {calculatedFatHistory.map((log) => (
                        <div key={log.id} className="flex justify-between items-center pt-2 first:pt-0" id={`fat-log-${log.id}`}>
                          <div className="flex flex-col space-y-0.5">
                            <div className="flex items-center space-x-2 text-xs">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              <span className="font-medium text-slate-700">{log.date}</span>
                            </div>
                            <span className="text-[9px] text-slate-400 font-medium">{log.details}</span>
                          </div>
                          <div className="flex items-center space-x-3">
                            <span className="font-extrabold text-sm text-slate-800">{log.bodyFat}%</span>
                            <button
                              type="button"
                              onClick={() => deleteMeasurementLog(log.id)}
                              className="text-red-400 hover:text-red-600 text-xs"
                              id={`delete-fat-log-${log.id}`}
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* --- MEASUREMENTS TRACKER VIEW --- */}
      {activeTab === "measurements" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Logger form */}
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3" id="log-measurements-card">
            <h3 className="font-bold text-slate-800 text-sm">Log Body Measurements</h3>
            <p className="text-slate-400 text-[10px] leading-relaxed">
              Keep track of shoulders, chest, biceps, waist, hips, and calves circumference in {profile.heightUnit === "inch" ? "inches" : "centimeters (cm)"}.
            </p>

            <form onSubmit={handleMeasSubmit} className="space-y-3.5 pt-2">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={measDate}
                  onChange={(e) => setMeasDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "neck", label: "Neck", state: neck, set: setNeck },
                  { id: "shoulder", label: "Shoulders", state: shoulder, set: setShoulder },
                  { id: "chest", label: "Chest", state: chest, set: setChest },
                  { id: "waist", label: "Waist", state: waist, set: setWaist },
                  { id: "hips", label: "Hips", state: hips, set: setHips },
                  { id: "bicep", label: "Biceps", state: bicep, set: setBicep },
                  { id: "thigh", label: "Thigh", state: thigh, set: setThigh },
                  { id: "calf", label: "Calf", state: calf, set: setCalf },
                ].map((item) => (
                  <div key={item.id} className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase block">{item.label} ({profile.heightUnit === "inch" ? "in" : "cm"})</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="N/A"
                      value={item.state}
                      onChange={(e) => item.set(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-all"
                id="add-measurement-submit"
              >
                Log Entry
              </button>
            </form>
          </div>

          {/* Measurements Logs History */}
          <div className="lg:col-span-2 bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4 max-h-[500px] overflow-y-auto" id="measurements-history">
            <h3 className="font-bold text-slate-800 text-sm">Measurement Log History</h3>

            {measurementLogs.length === 0 ? (
              <p className="text-slate-400 text-xs italic">No measurements logged yet.</p>
            ) : (
              <div className="space-y-4 divide-y divide-slate-100">
                {measurementLogs.map((log, idx) => (
                  <div key={log.id} className="pt-4 first:pt-0" id={`measurement-log-${log.id}`}>
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center space-x-2 text-xs font-bold text-slate-700">
                        <Calendar className="h-4 w-4 text-blue-500" />
                        <span>{log.date}</span>
                      </div>
                      <button
                        onClick={() => deleteMeasurementLog(log.id)}
                        className="p-1 text-red-500 hover:text-red-700 text-xs font-bold"
                        id={`delete-measurement-log-${log.id}`}
                      >
                        ✕ Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-slate-700">
                      {log.neck && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Neck</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.neck} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                      {log.shoulder && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Shoulders</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.shoulder} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                      {log.chest && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Chest</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.chest} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                      {log.waist && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Waist</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.waist} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                      {log.hips && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Hips</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.hips} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                      {log.bicep && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Biceps</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.bicep} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                      {log.thigh && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Thigh</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.thigh} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                      {log.calf && (
                        <div className="bg-slate-50 p-2 rounded-xl text-center">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Calf</span>
                          <span className="text-xs font-extrabold text-slate-700 block mt-0.5">{log.calf} {profile.heightUnit === "inch" ? "in" : "cm"}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- EXERCISE VOLUME VIEW --- */}
      {activeTab === "volume" && (
        <div className="space-y-6" id="volume-analytics-box">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-800 flex items-center space-x-2">
                <BarChart3 className="h-4 w-4 text-blue-600" />
                <span>Training Volume Split</span>
              </h2>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {/* Grouping Toggle */}
                <div className="flex bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setVolumeGrouping("category")}
                    className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${volumeGrouping === "category" ? "bg-white text-slate-800 shadow-xs" : "text-slate-500"
                      }`}
                  >
                    Category
                  </button>
                  <button
                    type="button"
                    onClick={() => setVolumeGrouping("subcategory")}
                    className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${volumeGrouping === "subcategory" ? "bg-white text-slate-800 shadow-xs" : "text-slate-500"
                      }`}
                  >
                    Subcategory
                  </button>
                </div>

                {/* Timeframe Filter */}
                <div className="flex bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                  {[
                    { id: "7days", label: "7 Days" },
                    { id: "30days", label: "30 Days" },
                    { id: "all", label: "All Time" }
                  ].map(time => (
                    <button
                      key={time.id}
                      type="button"
                      onClick={() => setVolumeTimeframe(time.id as any)}
                      className={`px-3 py-1 rounded-md font-semibold transition-all cursor-pointer ${volumeTimeframe === time.id
                          ? "bg-white text-slate-800 shadow-sm"
                          : "text-slate-500 hover:text-slate-800"
                        }`}
                    >
                      {time.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {volumeData.every(d => d.volume === 0) ? (
              <div className="h-72 border border-dashed border-slate-100 rounded-xl flex flex-col items-center justify-center text-slate-400 text-xs space-y-2">
                <Dumbbell className="h-8 w-8 text-slate-300 animate-bounce" />
                <span>No volume data found in completed history logs for the selected timeframe.</span>
                <span className="text-[10px] text-slate-400">Mark workout sessions as completed in history to track your volume.</span>
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={volumeData} margin={{ top: 15, right: 5, left: -15, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="label"
                      stroke="#94a3b8"
                      fontSize={8}
                      tickLine={false}
                      interval={0}
                      tick={{ fill: '#64748b', fontSize: 8 }}
                      height={40}
                      angle={-25}
                      textAnchor="end"
                    />
                    <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} unit="kg" />
                    <Tooltip
                      contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #e2e8f0" }}
                      formatter={(value: any) => [`${value} kg`, "Volume"]}
                    />
                    <Bar dataKey="volume" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                      {volumeData.map((entry, index) => {
                        const colors = {
                          Chest: "#3b82f6",     // blue
                          Back: "#10b981",      // emerald
                          Legs: "#f59e0b",      // amber
                          Shoulders: "#8b5cf6",  // violet
                          Arms: "#ec4899",      // pink
                          Core: "#06b6d4",      // cyan
                          Cardio: "#f43f5e",    // rose
                          Other: "#64748b",     // slate
                        };
                        const color = (colors as any)[entry.category] || "#3b82f6";
                        return <Cell key={`cell-${index}`} fill={color} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Detailed volume breakdown table */}
          {volumeData.some(d => d.volume > 0) && (
            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3" id="volume-breakdown-details">
              <h3 className="font-bold text-slate-800 text-sm">Muscle Group Volume Summary</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-[9px] tracking-wider">
                      <th className="py-2.5">Body Part</th>
                      <th className="py-2.5 text-center">Sets Completed</th>
                      <th className="py-2.5 text-center">Reps Completed</th>
                      <th className="py-2.5 text-right">Total Volume</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-medium">
                    {volumeData
                      .filter(d => d.volume > 0)
                      .map((d) => (
                        <tr key={d.label} className="hover:bg-slate-50/50">
                          <td className="py-3 flex items-center space-x-2">
                            <span className="h-2 w-2 rounded-full" style={{
                              backgroundColor: (
                                {
                                  Chest: "#3b82f6",
                                  Back: "#10b981",
                                  Legs: "#f59e0b",
                                  Shoulders: "#8b5cf6",
                                  Arms: "#ec4899",
                                  Core: "#06b6d4",
                                  Cardio: "#f43f5e",
                                  Other: "#64748b",
                                } as any
                              )[d.category] || "#3b82f6"
                            }} />
                            <span className="font-bold text-slate-800">{d.label}</span>
                          </td>
                          <td className="py-3 text-center">{d.sets}</td>
                          <td className="py-3 text-center">{d.reps}</td>
                          <td className="py-3 text-right font-extrabold text-slate-800">{d.volume} kg</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- PERSONAL RECORDS DATABASE VIEW --- */}
      {activeTab === "prs" && (
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4" id="prs-database-card">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h3 className="font-bold text-slate-800 text-sm">Personal Bests & 1-Rep-Max plateaus broken</h3>
            <input
              type="text"
              placeholder="Search records by exercise name..."
              value={prSearch}
              onChange={(e) => setPrSearch(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-blue-500 w-full md:max-w-xs"
              id="pr-search-input"
            />
          </div>

          {filteredPRs.length === 0 ? (
            <p className="text-slate-400 text-xs italic py-8 text-center">No personal records found matching search query.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPRs.map((pr) => {
                const trend = getExerciseTrend(pr.exerciseId, history);
                const predictions = predictStrengthMilestones(pr.exerciseId, history, pr.weight);

                return (
                  <div
                    key={pr.exerciseId}
                    className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-3"
                    id={`pr-box-${pr.exerciseId}`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="space-y-1.5">
                        <span className="font-bold text-slate-800 text-sm block">{pr.exerciseName}</span>
                        <div className="flex items-center space-x-3 text-[10px] text-slate-500 font-semibold">
                          <span className="bg-white px-2 py-0.5 border border-slate-200 rounded">
                            Best Lift: {pr.weight} {profile.weightUnit} × {pr.reps} rep{pr.reps !== 1 ? "s" : ""}
                          </span>
                        </div>
                        <span className="text-[9px] text-slate-400 block font-medium">Achieved on: {pr.date}</span>
                      </div>

                      <div className="text-right">
                        <span className="text-base font-black text-blue-600 block">{pr.estimatedOneRepMax} {profile.weightUnit}</span>
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Est. 1RM</span>
                      </div>
                    </div>

                    {/* Trend & Prediction badges */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {trend && (
                        <div className={`flex items-center space-x-1.5 text-[10px] font-bold rounded-lg px-2 py-1 ${trend.direction === "up"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : trend.direction === "down"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-slate-100 text-slate-600 border border-slate-200"
                          }`}>
                          {trend.direction === "up" && <TrendingUp className="h-3 w-3" />}
                          {trend.direction === "down" && <TrendingDown className="h-3 w-3" />}
                          {trend.direction === "stable" && <Minus className="h-3 w-3" />}
                          <span>
                            {trend.direction === "up" ? "+" : ""}{trend.percentChange}% (8wk)
                          </span>
                        </div>
                      )}

                      {predictions && predictions.progressRatePerWeek > 0 && (
                        <div className="flex items-center space-x-1 text-[10px] font-bold bg-indigo-50 border border-indigo-150 text-indigo-700 rounded-lg px-2 py-1">
                          <Zap className="h-3 w-3 text-indigo-500 fill-indigo-400 animate-pulse" />
                          <span>+{predictions.progressRatePerWeek} {profile.weightUnit}/wk</span>
                        </div>
                      )}
                    </div>

                    {/* AI Projected Milestones block */}
                    {predictions && predictions.milestones.length > 0 && (
                      <div className="pt-2 border-t border-slate-200/60 space-y-2">
                        <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider block">AI Projected Milestones (1RM)</span>
                        <div className="grid grid-cols-3 gap-2">
                          {predictions.milestones.map((m, mIdx) => (
                            <div
                              key={mIdx}
                              className={`p-2 rounded-lg border text-center ${m.status === "on_track"
                                  ? "bg-emerald-50/30 border-emerald-100/80 text-emerald-800"
                                  : m.status === "slow"
                                    ? "bg-blue-50/20 border-blue-100/50 text-blue-800"
                                    : "bg-slate-100/50 border-slate-200/50 text-slate-500"
                                }`}
                            >
                              <span className="text-xs font-black block">
                                {m.targetWeight} {profile.weightUnit}
                              </span>
                              <span className="text-[9px] font-bold block mt-0.5 text-slate-500">
                                {m.weeksRemaining === 999
                                  ? "Plateau"
                                  : m.weeksRemaining === 0
                                    ? "Next week"
                                    : `~${m.weeksRemaining} wk`}
                              </span>
                              <span className="text-[8px] font-medium text-slate-400 block mt-0.5">
                                {m.targetDate}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* --- PROGRESS PHOTOS VIEW --- */}
      {activeTab === "photos" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4" id="photo-upload-card">
            <h3 className="font-bold text-slate-800 text-sm">Add New Progress Photo</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase block">Short Session Note</label>
                <input
                  type="text"
                  placeholder="e.g. Morning flex, down 2kg, feeling vascular."
                  value={photoNote}
                  onChange={(e) => setPhotoNote(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                  id="photo-note-input"
                />
              </div>

              <div>
                <label className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl shadow cursor-pointer text-center block transition-all">
                  <span className="flex items-center justify-center space-x-2">
                    <Camera className="h-4 w-4" />
                    <span>Upload Picture Locally</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Photo Gallery Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {progressPhotos.length === 0 ? (
              <div className="col-span-full bg-white border border-slate-100 rounded-2xl p-12 text-center text-slate-400 shadow-sm">
                <Camera className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-600">No progress photos uploaded yet</p>
                <p className="text-xs text-slate-400 mt-0.5">Maintain physical milestones and motivation on-device!</p>
              </div>
            ) : (
              progressPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm group relative cursor-pointer"
                  onClick={() => setViewingPhoto(photo)}
                  id={`photo-tile-${photo.id}`}
                >
                  <img src={photo.imageBase64} alt="Progress" referrerPolicy="no-referrer" className="h-40 w-full object-cover group-hover:scale-105 transition-all" />
                  <div className="p-3 bg-white space-y-1">
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">{photo.date}</span>
                    {photo.notes && (
                      <p className="text-[10px] text-slate-600 font-medium truncate leading-tight">{photo.notes}</p>
                    )}
                  </div>
                  {/* Delete trigger inside tile */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteProgressPhoto(photo.id);
                    }}
                    className="absolute top-2 right-2 p-1.5 bg-red-600 text-white hover:bg-red-700 rounded-lg shadow opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Photo Detail Overlay Zoom modal */}
          {viewingPhoto && (
            <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setViewingPhoto(null)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-2xl overflow-hidden w-full max-w-lg shadow-2xl relative border border-slate-200"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => setViewingPhoto(null)}
                  className="absolute top-4 right-4 bg-black/60 text-white font-bold p-2 h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/80 shadow transition-all"
                >
                  ✕
                </button>
                <img src={viewingPhoto.imageBase64} alt="Zoom Progress" referrerPolicy="no-referrer" className="w-full max-h-[450px] object-contain bg-slate-900" />
                <div className="p-5 space-y-2">
                  <span className="text-xs font-bold text-slate-400 block uppercase tracking-wider">{viewingPhoto.date}</span>
                  <p className="text-slate-800 text-sm font-medium">{viewingPhoto.notes || "No session log notes provided."}</p>

                  <div className="pt-3 border-t border-slate-50 flex justify-end">
                    <button
                      onClick={() => {
                        deleteProgressPhoto(viewingPhoto.id);
                        setViewingPhoto(null);
                      }}
                      className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl flex items-center space-x-1 transition-all"
                    >
                      <Trash className="h-3.5 w-3.5" />
                      <span>Delete Photo</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </div>
      )}

      {/* --- WORKOUT HISTORY CALENDAR VIEW --- */}
      {activeTab === "history" && (
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-5" id="history-logs-card">
          {/* Header Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
            <div>
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-blue-600" />
                <h2 className="text-base font-extrabold text-slate-800">Training History Calendar</h2>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">Tap any date on the calendar to view full workout details & performance breakdown.</p>
            </div>

            <div className="flex items-center space-x-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setHistoryCalendarDate(new Date())}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-all cursor-pointer"
              >
                Today
              </button>
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setHistoryCalendarDate(new Date(historyCalendarDate.getFullYear(), historyCalendarDate.getMonth() - 1, 1))}
                  className="p-1.5 text-slate-600 hover:text-slate-900 rounded-md transition-all cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-3 text-xs font-extrabold text-slate-800 min-w-[120px] text-center">
                  {historyCalendarDate.toLocaleString("default", { month: "long", year: "numeric" })}
                </span>
                <button
                  type="button"
                  onClick={() => setHistoryCalendarDate(new Date(historyCalendarDate.getFullYear(), historyCalendarDate.getMonth() + 1, 1))}
                  className="p-1.5 text-slate-600 hover:text-slate-900 rounded-md transition-all cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Helper functions for calendar generation */}
          {(() => {
            const formatDayKey = (d: Date) => {
              const y = d.getFullYear();
              const m = String(d.getMonth() + 1).padStart(2, "0");
              const day = String(d.getDate()).padStart(2, "0");
              return `${y}-${m}-${day}`;
            };

            const sessionsByDateStr: Record<string, typeof history> = {};
            history.forEach(session => {
              const key = formatDayKey(new Date(session.endedAt));
              if (!sessionsByDateStr[key]) sessionsByDateStr[key] = [];
              sessionsByDateStr[key].push(session);
            });

            const year = historyCalendarDate.getFullYear();
            const month = historyCalendarDate.getMonth();
            const firstDay = new Date(year, month, 1);
            const lastDay = new Date(year, month + 1, 0);
            const startPad = (firstDay.getDay() + 6) % 7; // Monday = 0

            const cells: { date: Date; isCurrentMonth: boolean }[] = [];
            for (let i = startPad; i > 0; i--) {
              cells.push({ date: new Date(year, month, 1 - i), isCurrentMonth: false });
            }
            for (let i = 1; i <= lastDay.getDate(); i++) {
              cells.push({ date: new Date(year, month, i), isCurrentMonth: true });
            }
            const totalNeeded = cells.length <= 35 ? 35 : 42;
            const endPad = totalNeeded - cells.length;
            for (let i = 1; i <= endPad; i++) {
              cells.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
            }

            const todayKey = formatDayKey(new Date());

            // Selected Date Workouts list
            const selectedDateSessions = selectedHistoryDateStr ? (sessionsByDateStr[selectedHistoryDateStr] || []) : [];

            return (
              <div className="space-y-4">
                {/* 7-Column Calendar Grid */}
                <div className="border border-slate-100 rounded-2xl overflow-hidden shadow-2xs bg-white">
                  {/* Day of week headers */}
                  <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-100 text-center py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    <div>Mon</div>
                    <div>Tue</div>
                    <div>Wed</div>
                    <div>Thu</div>
                    <div>Fri</div>
                    <div>Sat</div>
                    <div>Sun</div>
                  </div>

                  {/* Days grid */}
                  <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 bg-slate-50/30">
                    {cells.map((cell, idx) => {
                      const dayKey = formatDayKey(cell.date);
                      const daySessions = sessionsByDateStr[dayKey] || [];
                      const isToday = dayKey === todayKey;
                      const hasWorkouts = daySessions.length > 0;

                      return (
                        <div
                          key={idx}
                          onClick={() => setSelectedHistoryDateStr(dayKey)}
                          className={`min-h-[85px] sm:min-h-[95px] p-1.5 transition-all cursor-pointer flex flex-col justify-between group relative ${
                            !cell.isCurrentMonth
                              ? "bg-slate-50/40 text-slate-300"
                              : isToday
                              ? "bg-blue-50/30"
                              : "bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <span
                              className={`text-xs font-extrabold h-6 w-6 rounded-full flex items-center justify-center ${
                                isToday
                                  ? "bg-blue-600 text-white shadow-xs"
                                  : cell.isCurrentMonth
                                  ? "text-slate-700 group-hover:text-blue-600"
                                  : "text-slate-300"
                              }`}
                            >
                              {cell.date.getDate()}
                            </span>

                            {hasWorkouts && (
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            )}
                          </div>

                          {/* Workouts Badge inside day cell */}
                          {hasWorkouts ? (
                            <div className="mt-1 space-y-1">
                              <div className="bg-blue-600/90 hover:bg-blue-600 text-white rounded-lg p-1.5 shadow-2xs text-[10px] font-extrabold flex items-center gap-1 leading-tight">
                                <Flame className="h-3 w-3 fill-amber-300 text-amber-300 shrink-0" />
                                <span className="truncate">
                                  {daySessions.length} Workout{daySessions.length > 1 ? "s" : ""}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="h-4" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Date Modal / History Details Sheet */}
                {selectedHistoryDateStr && (
                  <div
                    className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4"
                    onClick={() => setSelectedHistoryDateStr(null)}
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="bg-white rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto shadow-2xl p-6 space-y-5 relative border border-slate-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Modal Header */}
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center space-x-2">
                          <div className="h-8 w-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Calendar className="h-4 w-4" />
                          </div>
                          <div>
                            <span className="text-[10px] font-extrabold text-blue-600 uppercase tracking-widest block">Workout Log Details</span>
                            <h3 className="font-extrabold text-slate-800 text-base">
                              {new Date(selectedHistoryDateStr + "T00:00:00").toLocaleDateString(undefined, {
                                weekday: "long",
                                year: "numeric",
                                month: "long",
                                day: "numeric"
                              })}
                            </h3>
                          </div>
                        </div>

                        <button
                          onClick={() => setSelectedHistoryDateStr(null)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-xl transition-all cursor-pointer"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      {/* Modal Body */}
                      {selectedDateSessions.length === 0 ? (
                        <div className="text-center py-10 space-y-2">
                          <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                            <Dumbbell className="h-6 w-6" />
                          </div>
                          <p className="font-bold text-slate-700 text-sm">No Workouts Logged</p>
                          <p className="text-slate-400 text-xs">No workout sessions were recorded for this date.</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {selectedDateSessions.map((session) => (
                            <div
                              key={session.id}
                              className="border border-slate-100 bg-slate-50/50 rounded-2xl p-4 space-y-3 shadow-xs"
                            >
                              <div className="flex justify-between items-start gap-3">
                                <div>
                                  <h4 className="font-extrabold text-slate-800 text-base">{session.name}</h4>
                                  <div className="flex items-center space-x-3 text-xs font-semibold text-slate-500 mt-0.5">
                                    <span className="flex items-center space-x-1">
                                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                                      <span>Duration: {Math.floor(session.durationSeconds / 60)} mins</span>
                                    </span>
                                  </div>
                                </div>

                                <button
                                  onClick={() => deleteSession(session.id)}
                                  className="p-1.5 bg-red-50 hover:bg-red-100 text-red-500 rounded-lg transition-all text-xs font-bold shrink-0 cursor-pointer"
                                >
                                  ✕ Delete
                                </button>
                              </div>

                              {session.notes && (
                                <div className="bg-white p-3 border border-slate-100 rounded-xl text-xs text-slate-600 font-medium">
                                  <span className="font-extrabold text-[10px] text-slate-400 uppercase tracking-wider block mb-0.5">Session Note</span>
                                  "{session.notes}"
                                </div>
                              )}

                              {/* Exercises Breakdown */}
                              <div className="space-y-2">
                                {session.exercises.map((se) => {
                                  const ex = exercises.find((e) => String(e.id) === String(se.exerciseId));
                                  return (
                                    <div key={se.exerciseId} className="bg-white p-3 rounded-xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                      <div className="font-bold text-xs text-slate-800">
                                        {ex ? ex.name : "Custom Exercise"}
                                      </div>

                                      <div className="flex flex-wrap gap-1.5">
                                        {se.sets.map((set, setIdx) => (
                                          <span
                                            key={set.id}
                                            className="text-[10px] font-bold bg-slate-50 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200/60"
                                          >
                                            Set {setIdx + 1}: {set.weight} {profile.weightUnit} × {set.reps}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
