import React, { useState, useMemo } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { 
  Scale, 
  Info,
  BrainCircuit,
  CalendarDays,
  Target,
  Box,
  Layers
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ThreeMuscleVisualizer } from "./ThreeMuscleVisualizer";
import { Anatomy2DVisualizer } from "./Anatomy2DVisualizer";

type TimeFilter = "today" | "week" | "month" | "lifetime";

interface MuscleData {
  id: string;
  name: string;
  category: "Chest" | "Back" | "Shoulders" | "Arms" | "Legs" | "Core";
  subcategories: string[];
}

const MUSCLES_LIST: MuscleData[] = [
  // Front View
  { id: "chest", name: "Chest", category: "Chest", subcategories: ["Pectoralis Major", "Upper Pectoralis Major", "Lower Pectoralis Major", "Inner Pectoralis Major"] },
  { id: "front_delts", name: "Front Shoulders", category: "Shoulders", subcategories: ["Anterior Deltoid"] },
  { id: "side_delts", name: "Side Shoulders", category: "Shoulders", subcategories: ["Lateral Deltoid"] },
  { id: "biceps", name: "Biceps", category: "Arms", subcategories: ["Biceps Brachii", "Biceps Brachii Long Head", "Biceps Brachii Short Head", "Brachialis"] },
  { id: "forearms", name: "Forearms", category: "Arms", subcategories: ["Brachioradialis", "Wrist Flexors", "Wrist Extensors", "Forearms"] },
  { id: "abs", name: "Abs", category: "Core", subcategories: ["Rectus Abdominis", "Lower Rectus Abdominis", "Transverse Abdominis"] },
  { id: "obliques", name: "Obliques", category: "Core", subcategories: ["Obliques"] },
  { id: "quads", name: "Quads", category: "Legs", subcategories: ["Quadriceps"] },
  
  // Back View
  { id: "traps", name: "Traps", category: "Back", subcategories: ["Trapezius"] },
  { id: "upper_back", name: "Upper Back", category: "Back", subcategories: ["Rhomboids"] },
  { id: "lats", name: "Lats", category: "Back", subcategories: ["Latissimus Dorsi"] },
  { id: "rear_delts", name: "Rear Shoulders", category: "Shoulders", subcategories: ["Rear Deltoid"] },
  { id: "triceps", name: "Triceps", category: "Arms", subcategories: ["Triceps Brachii", "Triceps Brachii Long Head", "Triceps Brachii Lateral Head"] },
  { id: "lower_back", name: "Lower Back", category: "Core", subcategories: ["Erectors", "Lower Back", "Spinal Extensors"] },
  { id: "glutes", name: "Glutes", category: "Legs", subcategories: ["Glutes"] },
  { id: "hamstrings", name: "Hamstrings", category: "Legs", subcategories: ["Hamstrings"] },
  { id: "calves", name: "Calves", category: "Legs", subcategories: ["Calves", "Gastrocnemius", "Soleus"] }
];

export const MuscleHeatmapView: React.FC = () => {
  const { history, exercises } = useWorkout();
  
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("week");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleData | null>(null);
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");

  // Calculate time threshold
  const getTimeThreshold = (): Date => {
    const d = new Date();
    if (timeFilter === "today") {
      d.setHours(0, 0, 0, 0);
    } else if (timeFilter === "week") {
      const day = d.getDay();
      const distToMonday = day === 0 ? -6 : 1 - day;
      d.setDate(d.getDate() + distToMonday);
      d.setHours(0, 0, 0, 0);
    } else if (timeFilter === "month") {
      d.setDate(d.getDate() - 30);
    } else {
      d.setFullYear(2020);
    }
    return d;
  };

  const threshold = getTimeThreshold();
  const completedSessions = history.filter(s => s.isCompleted && new Date(s.endedAt) >= threshold);

  // Map subcategory -> weighted sets count
  const subcategoryWeightedSets: { [sub: string]: number } = {};
  const subcategoryExercises: { [sub: string]: Set<string> } = {};

  completedSessions.forEach(session => {
    session.exercises.forEach(sessionEx => {
      const dbEx = exercises.find(e => String(e.id) === String(sessionEx.exerciseId));
      if (!dbEx) return;

      const completedSets = sessionEx.sets.filter(s => s.completed).length;
      if (completedSets === 0) return;

      const targetMuscles = dbEx.targetMuscles || [];
      const secondaryMuscles = dbEx.secondaryMuscles || [];

      targetMuscles.forEach(muscle => {
        subcategoryWeightedSets[muscle] = (subcategoryWeightedSets[muscle] || 0) + (completedSets * 1.0);
        if (!subcategoryExercises[muscle]) subcategoryExercises[muscle] = new Set();
        subcategoryExercises[muscle].add(dbEx.name);
      });

      secondaryMuscles.forEach(muscle => {
        subcategoryWeightedSets[muscle] = (subcategoryWeightedSets[muscle] || 0) + (completedSets * 0.5);
        if (!subcategoryExercises[muscle]) subcategoryExercises[muscle] = new Set();
        subcategoryExercises[muscle].add(dbEx.name);
      });
    });
  });

  const getMuscleSets = (muscle: MuscleData): number => {
    let sum = 0;
    muscle.subcategories.forEach(sub => {
      sum += subcategoryWeightedSets[sub] || 0;
    });
    return Math.round(sum * 10) / 10;
  };

  const muscleDataMap = useMemo(() => {
    const map: { [id: string]: { name: string; category: string; sets: number } } = {};
    MUSCLES_LIST.forEach(m => {
      map[m.id] = {
        name: m.name,
        category: m.category,
        sets: getMuscleSets(m)
      };
    });
    return map;
  }, [completedSessions]);

  // Color Mapping function (matching the clean blue color scale from your image)
  const getHeatFillColor = (sets: number): string => {
    if (sets === 0) return "fill-slate-200 stroke-white"; // Light clean grey background (inactive)
    if (sets <= 4) return "fill-blue-300 stroke-white hover:fill-blue-400"; // Light active blue
    return "fill-blue-600 stroke-white hover:fill-blue-700"; // Rich Blue (active, matching the image)
  };

  const getHeatTextColor = (sets: number): string => {
    if (sets === 0) return "text-slate-400 bg-slate-50 border-slate-200";
    if (sets <= 4) return "text-blue-500 bg-blue-50 border-blue-100";
    return "text-blue-700 bg-blue-100 border-blue-200 font-bold";
  };

  const getChainVolume = (muscleIds: string[]): number => {
    return muscleIds.reduce((sum, id) => {
      const match = MUSCLES_LIST.find(m => m.id === id);
      return sum + (match ? getMuscleSets(match) : 0);
    }, 0);
  };

  const pushVolume = getChainVolume(["chest", "front_delts", "side_delts", "triceps"]);
  const pullVolume = getChainVolume(["traps", "upper_back", "lats", "rear_delts", "biceps", "forearms"]);
  const upperVolume = getChainVolume(["chest", "front_delts", "side_delts", "rear_delts", "biceps", "triceps", "forearms", "traps", "upper_back", "lats"]);
  const lowerVolume = getChainVolume(["quads", "glutes", "hamstrings", "calves"]);

  const pushPercentage = (pushVolume + pullVolume) > 0 ? Math.round((pushVolume / (pushVolume + pullVolume)) * 100) : 50;
  const upperPercentage = (upperVolume + lowerVolume) > 0 ? Math.round((upperVolume / (upperVolume + lowerVolume)) * 100) : 50;

  const getAIInsight = () => {
    const undertrained: string[] = [];
    MUSCLES_LIST.forEach(m => {
      const sets = getMuscleSets(m);
      if (sets < 3 && sets > 0) undertrained.push(m.name);
    });

    let text = "Your volume distribution is balanced. Keep up the consistent work!";
    if (undertrained.length > 0) {
      text = `AI Coach: Your ${undertrained.slice(0, 2).join(" & ")} could use some extra focus this cycle. They received less than 3 sets, while your primary chains are highly loaded.`;
    }
    if (Math.abs(pushPercentage - 50) > 15) {
      text += ` There is a ${pushPercentage > 50 ? "Push" : "Pull"}-dominant volume asymmetry of ${Math.abs(pushPercentage - 50) * 2}%. Consider adding exercises to restore balance.`;
    }
    return text;
  };

  return (
    <div className="space-y-6" id="muscle-heatmap-container">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="muscle-heatmap-title">
            Muscle Volume Map
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Interactive front and back visualizer representing sets tracked across primary and secondary chains.
          </p>
        </div>

        {/* View Mode & Time Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* 2D vs 3D View Switcher */}
          <div className="flex bg-slate-100 p-1 rounded-xl shadow-sm">
            <button
              onClick={() => setViewMode("3d")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                viewMode === "3d"
                  ? "bg-slate-900 text-cyan-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>3D Model</span>
            </button>
            <button
              onClick={() => setViewMode("2d")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                viewMode === "2d"
                  ? "bg-white text-slate-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>2D Map</span>
            </button>
          </div>

          {/* Time Filters */}
          <div className="flex bg-slate-100 p-1 rounded-xl shadow-sm">
            {(["today", "week", "month", "lifetime"] as TimeFilter[]).map((filter) => (
              <button
                key={filter}
                onClick={() => {
                  setTimeFilter(filter);
                  setSelectedMuscle(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                  timeFilter === filter
                    ? "bg-white text-slate-800 shadow"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {filter === "week" ? "This Week" : filter === "month" ? "Last 30 Days" : filter}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Visualizer Panel (3D Interactive Model or 2D SVG Map) */}
        <div className="lg:col-span-8 bg-white border border-slate-100 rounded-3xl p-4 sm:p-6 shadow-sm flex flex-col justify-between min-h-[490px]">
          {viewMode === "3d" ? (
            <div className="w-full flex-1 flex flex-col justify-center">
              <ThreeMuscleVisualizer
                muscleDataMap={muscleDataMap}
                onSelectMuscle={(id) => {
                  const item = MUSCLES_LIST.find((m) => m.id === id);
                  if (item) setSelectedMuscle(item);
                }}
                selectedMuscleId={selectedMuscle?.id}
              />
            </div>
          ) : (
            <>
              <div className="flex items-center space-x-2 mb-4 border-b border-slate-50 pb-3">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Heatmap Intensity:</span>
                <div className="flex items-center space-x-2 sm:space-x-4 flex-wrap gap-y-1">
                  <div className="flex items-center space-x-1">
                    <span className="w-3 h-3 rounded-full bg-slate-200 border border-slate-300" />
                    <span className="text-[9px] font-bold text-slate-500">Untrained</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="w-3 h-3 rounded-full bg-blue-400" />
                    <span className="text-[9px] font-bold text-slate-500">1-3 Sets</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="w-3 h-3 rounded-full bg-blue-600" />
                    <span className="text-[9px] font-bold text-slate-500">4-7 Sets</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="w-3 h-3 rounded-full bg-amber-500" />
                    <span className="text-[9px] font-bold text-slate-500">8-12 Sets</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="w-3 h-3 rounded-full bg-red-500" />
                    <span className="text-[9px] font-bold text-slate-500">13+ Sets</span>
                  </div>
                </div>
              </div>

              {/* Realistic Curved 2D Vector Visualizer */}
              <Anatomy2DVisualizer
                muscleDataMap={muscleDataMap}
                selectedMuscleId={selectedMuscle?.id}
                onSelectMuscle={(id) => {
                  const item = MUSCLES_LIST.find((m) => m.id === id);
                  if (item) setSelectedMuscle(item);
                }}
              />

              {/* Click Guidance Floating Badge */}
              <div className="mx-auto mt-2 bg-slate-900/85 backdrop-blur px-4 py-2 rounded-full border border-slate-800 text-[10px] font-bold text-slate-300 flex items-center space-x-1.5 shadow-md max-w-max">
                <Info className="h-3.5 w-3.5 text-blue-400" />
                <span>Tap any muscle group to inspect detailed workout logs & volume breakdowns.</span>
              </div>
            </>
          )}
        </div>

        {/* Analytics & Symmetry Panel */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* AI Coach Summary Card */}
          <div className="bg-slate-950 border border-slate-800 text-white rounded-3xl p-5 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 h-32 w-32 bg-blue-500/10 rounded-full filter blur-2xl" />
            
            <div className="flex items-center space-x-2 text-blue-400">
              <BrainCircuit className="h-5 w-5" />
              <span className="text-[11px] font-extrabold tracking-widest uppercase font-mono">AI Coach Review</span>
            </div>
            
            <p className="text-slate-300 text-xs font-medium leading-relaxed mt-3">
              {getAIInsight()}
            </p>
          </div>

          {/* Symmetry Metric Card */}
          <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center space-x-2 pb-2 border-b border-slate-50">
              <Scale className="h-4.5 w-4.5 text-slate-600" />
              <h3 className="font-bold text-xs text-slate-800">Volume Symmetry Ratios</h3>
            </div>

            {/* Push vs Pull Balance */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>Push / Pull Balance</span>
                <span className="font-mono text-blue-600">{pushPercentage}% Push / {100 - pushPercentage}% Pull</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
                <div 
                  className="bg-blue-500 h-full transition-all duration-500" 
                  style={{ width: `${pushPercentage}%` }}
                />
                <div 
                  className="bg-orange-400 h-full transition-all duration-500" 
                  style={{ width: `${100 - pushPercentage}%` }}
                />
              </div>
            </div>

            {/* Upper vs Lower Body Volume */}
            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>Upper / Lower Ratio</span>
                <span className="font-mono text-indigo-600">{upperPercentage}% Upper / {100 - upperPercentage}% Lower</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
                <div 
                  className="bg-indigo-500 h-full transition-all duration-500" 
                  style={{ width: `${upperPercentage}%` }}
                />
                <div 
                  className="bg-emerald-400 h-full transition-all duration-500" 
                  style={{ width: `${100 - upperPercentage}%` }}
                />
              </div>
            </div>
          </div>

          {/* Quick Metrics stats grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white border border-slate-100 rounded-3xl p-4 shadow-sm">
              <CalendarDays className="h-4.5 w-4.5 text-blue-600" />
              <span className="text-[10px] font-bold text-slate-400 block mt-2">Active Workouts</span>
              <span className="text-xl font-black text-slate-800 font-mono mt-0.5 block">{completedSessions.length}</span>
            </div>
            
            <div className="bg-white border border-slate-100 rounded-3xl p-4 shadow-sm">
              <Target className="h-4.5 w-4.5 text-emerald-600" />
              <span className="text-[10px] font-bold text-slate-400 block mt-2">Total Set Stimulus</span>
              <span className="text-xl font-black text-slate-800 font-mono mt-0.5 block">
                {Math.round(
                  MUSCLES_LIST.reduce((sum, m) => sum + getMuscleSets(m), 0)
                )}
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* Drill-down Detail Modal / Bottom Drawer overlay */}
      <AnimatePresence>
        {selectedMuscle && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMuscle(null)}
              className="fixed inset-0 bg-slate-900 z-50"
            />
            {/* Drawer Container */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed bottom-0 left-0 right-0 max-w-xl mx-auto bg-white rounded-t-3xl shadow-2xl border-t border-slate-100 p-6 z-55 overflow-y-auto max-h-[85vh]"
            >
              {/* Grab handle bar */}
              <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mb-4 cursor-pointer" onClick={() => setSelectedMuscle(null)} />

              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
                    <span>{selectedMuscle.name} Details</span>
                    <span className={`text-[10px] px-2 py-0.5 border rounded-full font-mono font-bold ${getHeatTextColor(getMuscleSets(selectedMuscle))}`}>
                      {getMuscleSets(selectedMuscle)} sets
                    </span>
                  </h3>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Category: {selectedMuscle.category}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedMuscle(null)}
                  className="px-3 py-1 bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold text-xs rounded-lg transition-all"
                >
                  Close
                </button>
              </div>

              {/* Sub-muscles allocation list */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Weighted Set Splits</h4>
                <div className="space-y-2">
                  {selectedMuscle.subcategories.map((sub, idx) => {
                    const subSets = subcategoryWeightedSets[sub] || 0;
                    const subExs = Array.from(subcategoryExercises[sub] || []);
                    
                    return (
                      <div key={idx} className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-700">{sub}</span>
                          <span className="font-mono text-xs font-extrabold text-blue-600">{subSets} sets</span>
                        </div>

                        {subExs.length > 0 ? (
                          <div className="space-y-1">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Logged Exercises:</span>
                            <div className="flex flex-wrap gap-1">
                              {subExs.map((name, i) => (
                                <span key={i} className="text-[10px] bg-white border border-slate-100 px-2 py-0.5 rounded-lg text-slate-600 font-medium">
                                  {name}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic block">No specific exercises logged in this window.</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
