import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { WorkoutTemplate, WorkoutTemplateExercise, WorkoutTemplateSet, Exercise, DayOfWeek } from "../types";
import {
  Plus,
  Trash,
  Play,
  Calendar,
  Save,
  ChevronRight,
  Dumbbell,
  Settings,
  ChevronDown,
  ChevronUp,
  Edit2,
  GripVertical,
  Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { AdaptivePlannerSuggestion } from "./AdaptivePlannerSuggestion";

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

export const WorkoutTemplatesView: React.FC = () => {
  const {
    templates,
    exercises,
    weeklyPlanner,
    saveTemplate,
    deleteTemplate,
    updatePlannerDay,
    startNewSession
  } = useWorkout();

  // Collapsible card state
  const [expandedTemplateIds, setExpandedTemplateIds] = useState<Set<string>>(new Set());

  const toggleExpandTemplate = (id: string) => {
    setExpandedTemplateIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };
  const [showBuilder, setShowBuilder] = useState(false);
  const [builderId, setBuilderId] = useState<string | null>(null);
  const [builderName, setBuilderName] = useState("");
  const [builderDescription, setBuilderDescription] = useState("");
  const [builderExercises, setBuilderExercises] = useState<WorkoutTemplateExercise[]>([]);
  const [builderError, setBuilderError] = useState("");
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Auto-complete & Quick filter states
  const [builderSearch, setBuilderSearch] = useState("");
  const [builderCategoryFilter, setBuilderCategoryFilter] = useState("All");

  const weekdays: DayOfWeek[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  // Open builder for new template
  const handleNewTemplate = () => {
    setBuilderId(null);
    setBuilderName("");
    setBuilderDescription("");
    setBuilderExercises([]);
    setBuilderError("");
    setBuilderSearch("");
    setBuilderCategoryFilter("All");
    setShowBuilder(true);
  };

  // Open builder to edit existing template
  const handleEditTemplate = (template: WorkoutTemplate) => {
    setBuilderId(template.id);
    setBuilderName(template.name);
    setBuilderDescription(template.description || "");
    setBuilderExercises(JSON.parse(JSON.stringify(template.exercises))); // deep copy
    setBuilderError("");
    setBuilderSearch("");
    setBuilderCategoryFilter("All");
    setShowBuilder(true);
  };

  // Add exercise to builder by ID (directly called on click/tap)
  const handleAddExerciseById = (exerciseId: string | number) => {
    const parsedExId = isNaN(Number(exerciseId)) ? exerciseId : Number(exerciseId);

    if (builderExercises.some(be => String(be.exerciseId) === String(parsedExId))) {
      return;
    }

    const defaultSet: WorkoutTemplateSet = {
      id: "set-" + Math.random().toString(36).substring(2, 9),
      reps: 10,
      weight: 0,
      restSeconds: 90
    };

    const newEx: WorkoutTemplateExercise = {
      exerciseId: parsedExId,
      sets: [defaultSet]
    };

    setBuilderExercises([...builderExercises, newEx]);
    setBuilderError("");
  };

  // Filter exercises based on search query and category filter
  const filteredBuilderExercises = exercises.filter(ex => {
    const nameMatches = ex.name.toLowerCase().includes(builderSearch.toLowerCase());
    if (!nameMatches) return false;

    if (builderCategoryFilter === "All") return true;

    const catName = getCategoryName(ex.category);
    const exTargets = [
      ex.category,
      ...(ex.bodyParts || []),
      ...(ex.targetMuscles || []),
      ...(Array.isArray(ex.subcategory) ? ex.subcategory : [ex.subcategory || ""]),
      ex.name
    ].map(s => String(s).toLowerCase()).join(" ");

    if (builderCategoryFilter === "Biceps") {
      return exTargets.includes("bicep") || exTargets.includes("brachialis");
    }
    if (builderCategoryFilter === "Triceps") {
      return exTargets.includes("tricep");
    }
    if (builderCategoryFilter === "Forearms") {
      return exTargets.includes("forearm") || exTargets.includes("wrist") || exTargets.includes("brachioradialis");
    }

    return catName === builderCategoryFilter;
  });

  // Calculate dynamic recommendations based on current selection
  const getRecommendedBuilderExercises = () => {
    if (builderExercises.length === 0) {
      const popularStarters = ["Barbell Bench Press", "Barbell Back Squat", "Conventional Deadlift", "Overhead Press"];
      return exercises.filter(e => popularStarters.includes(e.name) && !builderExercises.some(be => String(be.exerciseId) === String(e.id))).slice(0, 3);
    }
    const counts: Record<string, number> = {};
    builderExercises.forEach(be => {
      const ex = exercises.find(e => String(e.id) === String(be.exerciseId));
      if (ex) {
        const cat = getCategoryName(ex.category);
        counts[cat] = (counts[cat] || 0) + 1;
      }
    });
    let topCategory = "Chest";
    let maxCount = 0;
    Object.entries(counts).forEach(([cat, count]) => {
      if (count > maxCount) {
        maxCount = count;
        topCategory = cat;
      }
    });
    return exercises
      .filter(e => {
        const catName = getCategoryName(e.category);
        return catName === topCategory && !builderExercises.some(be => String(be.exerciseId) === String(e.id));
      })
      .slice(0, 3);
  };

  const recommendedBuilderExercises = getRecommendedBuilderExercises();

  // Remove exercise from builder
  const handleRemoveExerciseFromBuilder = (idx: number) => {
    setBuilderExercises(builderExercises.filter((_, i) => i !== idx));
  };

  // Add set to an exercise in builder
  const handleAddSetToExercise = (exIdx: number) => {
    const sets = [...builderExercises[exIdx].sets];
    const lastSet = sets[sets.length - 1];

    const newSet: WorkoutTemplateSet = {
      id: "set-" + Math.random().toString(36).substring(2, 9),
      reps: lastSet ? lastSet.reps : 10,
      weight: lastSet ? lastSet.weight : 0,
      restSeconds: lastSet ? lastSet.restSeconds : 90
    };

    const updated = [...builderExercises];
    updated[exIdx].sets = [...sets, newSet];
    setBuilderExercises(updated);
  };

  // Remove set from exercise in builder
  const handleRemoveSetFromExercise = (exIdx: number, setIdx: number) => {
    const sets = [...builderExercises[exIdx].sets];
    if (sets.length <= 1) {
      setBuilderError("An exercise must contain at least one set.");
      return;
    }
    const updated = [...builderExercises];
    updated[exIdx].sets = sets.filter((_, i) => i !== setIdx);
    setBuilderExercises(updated);
  };

  // Edit set value in builder
  const handleUpdateSetField = (exIdx: number, setIdx: number, field: keyof WorkoutTemplateSet, value: number) => {
    if (value < 0) return; // non-negative validation
    const updated = [...builderExercises];
    updated[exIdx].sets[setIdx] = {
      ...updated[exIdx].sets[setIdx],
      [field]: value
    };
    setBuilderExercises(updated);
  };

  // Save full template
  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    setBuilderError("");

    if (!builderName.trim()) {
      setBuilderError("Routine name is required");
      return;
    }
    if (builderExercises.length === 0) {
      setBuilderError("At least one exercise must be added to the routine");
      return;
    }

    // Validation checks for each exercise and set
    for (let ex of builderExercises) {
      if (ex.sets.length === 0) {
        setBuilderError("Each exercise must contain at least one set");
        return;
      }
      for (let s of ex.sets) {
        if (s.reps <= 0) {
          setBuilderError("Reps must be a positive number of repetitions");
          return;
        }
        if (s.weight < 0 || s.restSeconds < 0) {
          setBuilderError("Weight and rest timer cannot be negative values");
          return;
        }
      }
    }

    const template: WorkoutTemplate = {
      id: builderId || "template-" + Date.now().toString(),
      name: builderName.trim(),
      description: builderDescription.trim() || undefined,
      exercises: builderExercises,
      createdAt: new Date().toISOString()
    };

    saveTemplate(template);
    setShowBuilder(false);
  };

  return (
    <div className="space-y-6" id="workout-templates-container">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="templates-title">
            Workout Planner & Builder
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Construct your perfect physical routines and assign them to your weekly schedule.
          </p>
        </div>

        {!showBuilder && (
          <button
            onClick={handleNewTemplate}
            className="flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all shadow-md active:scale-95 self-start md:self-auto"
            id="create-template-btn"
          >
            <Plus className="h-4 w-4" />
            <span>Create New Routine</span>
          </button>
        )}
      </div>

      {showBuilder ? (
        /* --- WORKOUT BUILDER MODE --- */
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm"
          id="workout-builder-workspace"
        >
          <div className="flex justify-between items-center pb-4 border-b border-slate-100 mb-6">
            <h2 className="text-lg font-bold text-slate-800">
              {builderId ? "Edit Workout Routine" : "Build New Workout Routine"}
            </h2>
            <button
              onClick={() => setShowBuilder(false)}
              className="text-sm font-semibold text-slate-500 hover:text-slate-700"
              id="exit-builder-btn"
            >
              Exit Builder
            </button>
          </div>

          {builderError && (
            <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
              {builderError}
            </div>
          )}

          <form onSubmit={handleSaveTemplate} className="space-y-6">
            {/* Meta Detail inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Routine Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Upper Body Push Strength"
                  value={builderName}
                  onChange={(e) => setBuilderName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl text-sm font-medium text-slate-800 focus:outline-none"
                  id="builder-name-input"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Short Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Hypertrophy focus on Chest, Shoulders, Triceps"
                  value={builderDescription}
                  onChange={(e) => setBuilderDescription(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl text-sm font-medium text-slate-800 focus:outline-none"
                  id="builder-desc-input"
                />
              </div>
            </div>

            {/* Exercise selection workspace */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                  Search & Add Exercises
                </h3>
              </div>

              {/* Autocomplete Search input */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Type to search exercises (e.g. Squat, Bench)..."
                  value={builderSearch}
                  onChange={(e) => setBuilderSearch(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-sm font-medium text-slate-800 focus:outline-none shadow-sm"
                  id="builder-exercise-search-input"
                />
              </div>

              {/* Category Filter Pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {["All", "Chest", "Back", "Legs", "Shoulders", "Biceps", "Triceps", "Forearms", "Core", "Other"].map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setBuilderCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${builderCategoryFilter === cat
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-white text-slate-500 hover:text-slate-700 border border-slate-100"
                      }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Filtered Exercises List */}
              <div className="bg-white border border-slate-150 rounded-xl p-2 max-h-48 overflow-y-auto space-y-1">
                {filteredBuilderExercises.length === 0 ? (
                  <p className="text-slate-400 text-xs italic p-3 text-center">No matching exercises found.</p>
                ) : (
                  filteredBuilderExercises.map(ex => {
                    const isAdded = builderExercises.some(be => String(be.exerciseId) === String(ex.id));
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleAddExerciseById(ex.id)}
                        disabled={isAdded}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs font-semibold transition-all ${isAdded
                            ? "bg-slate-50 text-slate-400 cursor-not-allowed"
                            : "hover:bg-blue-50/50 text-slate-700 hover:text-blue-700 cursor-pointer"
                          }`}
                      >
                        <span>{ex.name}</span>
                        <div className="flex items-center space-x-1.5">
                          <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                            {typeof ex.category === "number" ? getCategoryName(ex.category) : ex.category}
                          </span>
                          {isAdded ? (
                            <span className="text-[10px] text-emerald-600 font-bold">✓ Added</span>
                          ) : (
                            <span className="text-[10px] text-blue-600 font-bold">+ Add</span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* GymBro Smart Recommendations */}
              {recommendedBuilderExercises.length > 0 && (
                <div className="border-t border-slate-200/60 pt-3 space-y-2">
                  <div className="flex items-center space-x-1 text-xs font-bold text-blue-600">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>GymBro Smart Recommendations</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recommendedBuilderExercises.map(ex => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleAddExerciseById(ex.id)}
                        className="flex items-center space-x-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs px-2.5 py-1.5 rounded-lg font-bold border border-blue-100 transition-all cursor-pointer"
                      >
                        <span>+ {ex.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Added exercises list */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Workout Exercise List & Sets ({builderExercises.length})
              </h3>

              {builderExercises.length === 0 ? (
                <div className="border-2 border-dashed border-slate-100 rounded-2xl p-8 text-center text-slate-400">
                  <Dumbbell className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-semibold text-slate-600">No exercises added yet</p>
                  <p className="text-xs text-slate-400 mt-0.5">Choose an exercise from the menu above to configure its target sets and load weights.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {builderExercises.map((be, exIdx) => {
                    const ex = exercises.find(e => String(e.id) === String(be.exerciseId));
                    return (
                      <div
                        key={be.exerciseId}
                        draggable
                        onDragStart={() => setDraggedIndex(exIdx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedIndex !== null && draggedIndex !== exIdx) {
                            const updated = [...builderExercises];
                            const [draggedItem] = updated.splice(draggedIndex, 1);
                            updated.splice(exIdx, 0, draggedItem);
                            setBuilderExercises(updated);
                          }
                          setDraggedIndex(null);
                        }}
                        className={`border border-slate-100 bg-white rounded-xl overflow-hidden shadow-sm transition-all duration-200 ${draggedIndex === exIdx ? "opacity-45 border-blue-200 scale-95" : ""
                          }`}
                        id={`builder-exercise-block-${be.exerciseId}`}
                      >
                        {/* Header of exercise card */}
                        <div className="bg-slate-50 px-4 py-3 flex items-center justify-between border-b border-slate-100">
                          <div className="flex items-center space-x-2">
                            <div className="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-slate-600">
                              <GripVertical className="h-4 w-4" />
                            </div>
                            <span className="font-bold text-slate-800 text-sm">{ex ? ex.name : "Custom Exercise"}</span>
                            <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">
                              {ex ? ex.category : "Workout"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveExerciseFromBuilder(exIdx)}
                            className="text-red-500 hover:text-red-700 p-1.5 bg-red-50 hover:bg-red-100 rounded-lg transition-all"
                            id={`builder-remove-ex-${be.exerciseId}`}
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Sets sub-table */}
                        <div className="p-4 space-y-3">
                          <div className="grid grid-cols-12 gap-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-400 pb-1 border-b border-slate-50">
                            <div className="col-span-2 text-center">Set</div>
                            <div className="col-span-3">Reps</div>
                            <div className="col-span-3">Target Weight</div>
                            <div className="col-span-3">Rest (Seconds)</div>
                            <div className="col-span-1"></div>
                          </div>

                          <div className="space-y-2">
                            {be.sets.map((set, setIdx) => (
                              <div key={set.id} className="grid grid-cols-12 gap-2 items-center text-slate-700">
                                <div className="col-span-2 text-center font-bold text-xs bg-slate-100 py-2 rounded-lg text-slate-600">
                                  {setIdx + 1}
                                </div>
                                <div className="col-span-3">
                                  <input
                                    type="number"
                                    required
                                    min="1"
                                    value={set.reps || ""}
                                    onChange={(e) => handleUpdateSetField(exIdx, setIdx, "reps", parseInt(e.target.value) || 0)}
                                    className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                                    placeholder="Reps"
                                  />
                                </div>
                                <div className="col-span-3 relative">
                                  <input
                                    type="number"
                                    required
                                    min="0"
                                    step="0.5"
                                    value={set.weight === 0 ? "" : (set.weight || "")}
                                    onChange={(e) => handleUpdateSetField(exIdx, setIdx, "weight", parseFloat(e.target.value) || 0)}
                                    className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500 pr-5"
                                    placeholder="0"
                                  />
                                </div>
                                <div className="col-span-3">
                                  <input
                                    type="number"
                                    required
                                    min="0"
                                    value={set.restSeconds || ""}
                                    onChange={(e) => handleUpdateSetField(exIdx, setIdx, "restSeconds", parseInt(e.target.value) || 0)}
                                    className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-blue-500"
                                    placeholder="Rest"
                                  />
                                </div>
                                <div className="col-span-1 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSetFromExercise(exIdx, setIdx)}
                                    className="text-slate-400 hover:text-red-500 font-bold text-xs"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleAddSetToExercise(exIdx)}
                            className="mt-2 text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                            id={`builder-add-set-${be.exerciseId}`}
                          >
                            <Plus className="h-3 w-3" />
                            <span>Add Set</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex space-x-3 pt-4 border-t border-slate-50">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-semibold text-sm rounded-xl hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-500/15 flex items-center justify-center space-x-1.5"
                id="builder-save-btn"
              >
                <Save className="h-4 w-4" />
                <span>Save Routine Routine</span>
              </button>
            </div>
          </form>
        </motion.div>
      ) : (
        /* --- WORKOUT TEMPLATES & WEEKLY PLANNER VIEW --- */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Templates Lists (Col span 2) */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-slate-800 tracking-tight">Your Custom Routines</h2>

            {templates.length === 0 ? (
              <div className="bg-white border border-slate-100 rounded-2xl p-10 text-center shadow-sm" id="empty-templates-widget">
                <Dumbbell className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-600 text-sm font-semibold">No custom workout routines yet</p>
                <p className="text-slate-400 text-xs mt-1 max-w-xs mx-auto mb-4">
                  Set up routine templates to quickly execute them in the gym without having to log workouts from scratch.
                </p>
                <button
                  onClick={handleNewTemplate}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow"
                >
                  Build Your First Routine
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {templates.map((template) => {
                  const isExpanded = expandedTemplateIds.has(template.id);
                  const totalSets = template.exercises.reduce((sum, te) => sum + te.sets.length, 0);

                  return (
                    <div
                      key={template.id}
                      className="bg-white border border-slate-100 hover:border-slate-200 transition-all rounded-2xl shadow-sm overflow-hidden"
                      id={`template-card-${template.id}`}
                    >
                      {/* Collapsible Card Header (Clicking anywhere toggles expansion) */}
                      <div
                        onClick={() => toggleExpandTemplate(template.id)}
                        className="p-5 cursor-pointer flex items-center justify-between gap-3 select-none hover:bg-slate-50/50 transition-all"
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                            <h3 className="font-extrabold text-slate-800 text-base leading-tight truncate">
                              {template.name}
                            </h3>
                            {template.isGlobalPreset && (
                              <span className="text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-full shrink-0 flex items-center space-x-1">
                                <Sparkles className="h-2.5 w-2.5" />
                                <span>Official Preset</span>
                              </span>
                            )}
                            <span className="text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100 px-2 py-0.5 rounded-full shrink-0">
                              {template.exercises.length} Exercises ({totalSets} Sets)
                            </span>
                          </div>
                          {template.description && (
                            <p className="text-slate-500 text-xs line-clamp-1 leading-snug">
                              {template.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center space-x-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => startNewSession(template.id)}
                            className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm active:scale-95 cursor-pointer"
                            id={`start-workout-template-${template.id}`}
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span className="hidden sm:inline">Start</span>
                          </button>
                          {!template.isGlobalPreset && (
                            <>
                              <button
                                onClick={() => handleEditTemplate(template)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
                                id={`edit-template-${template.id}`}
                                title="Edit Routine"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => deleteTemplate(template.id)}
                                className="p-1.5 text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-all cursor-pointer"
                                id={`delete-template-${template.id}`}
                                title="Delete Routine"
                              >
                                <Trash className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleExpandTemplate(template.id)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-blue-600 font-bold" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Collapsed Summary */}
                      {!isExpanded && (
                        <div
                          onClick={() => toggleExpandTemplate(template.id)}
                          className="px-5 pb-4 pt-0 cursor-pointer flex items-center justify-between border-t border-slate-50 mt-1"
                        >
                          <div className="flex flex-wrap gap-1.5 pt-2">
                            {template.exercises.map((te) => {
                              const ex = exercises.find((e) => String(e.id) === String(te.exerciseId) || String(e.exerciseId) === String(te.exerciseId));
                              return (
                                <span
                                  key={te.exerciseId}
                                  className="text-[10px] font-semibold bg-slate-50 text-slate-600 border border-slate-100 px-2 py-0.5 rounded-md"
                                >
                                  {ex ? ex.name : (te.exerciseName || "Custom")} ({te.sets.length} sets)
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Expanded Full Details */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="px-5 pb-5 pt-3 border-t border-slate-100 bg-slate-50/40 space-y-4"
                          >
                            {template.description && (
                              <div className="bg-white p-3 rounded-xl border border-slate-100 text-xs text-slate-600 font-medium">
                                <span className="font-bold text-slate-800 block mb-0.5">Description:</span>
                                {template.description}
                              </div>
                            )}

                            <div className="space-y-3">
                              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">
                                Complete Routine Exercise Breakdown ({template.exercises.length} Exercises)
                              </span>

                              <div className="space-y-2">
                                {template.exercises.map((te, idx) => {
                                  const ex = exercises.find((e) => String(e.id) === String(te.exerciseId) || String(e.exerciseId) === String(te.exerciseId));
                                  return (
                                    <div
                                      key={te.exerciseId}
                                      className="bg-white p-3.5 rounded-xl border border-slate-200/70 shadow-2xs space-y-2"
                                    >
                                      <div className="flex items-center justify-between">
                                        <div className="flex items-center space-x-2">
                                          <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-extrabold text-[10px] flex items-center justify-center">
                                            {idx + 1}
                                          </span>
                                          <span className="font-bold text-slate-800 text-xs">
                                            {ex ? ex.name : (te.exerciseName || "Custom Exercise")}
                                          </span>
                                        </div>
                                        <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                                          {te.sets.length} Target Sets
                                        </span>
                                      </div>

                                      {/* Set details grid */}
                                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                                        {te.sets.map((set, setIdx) => (
                                          <div
                                            key={set.id}
                                            className="bg-slate-50 p-2 rounded-lg border border-slate-100 text-[11px] font-semibold text-slate-700 flex justify-between items-center"
                                          >
                                            <span className="text-slate-400 text-[10px]">Set {setIdx + 1}</span>
                                            <span className="font-bold text-slate-800">
                                              {set.reps} reps {set.weight > 0 ? `@ ${set.weight}kg` : ""}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Bottom Actions */}
                            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                              <button
                                onClick={() => toggleExpandTemplate(template.id)}
                                className="text-xs font-bold text-slate-500 hover:text-slate-700 flex items-center space-x-1 cursor-pointer"
                              >
                                <ChevronUp className="h-4 w-4 text-blue-600" />
                                <span>Collapse Routine</span>
                              </button>

                              <button
                                onClick={() => startNewSession(template.id)}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                              >
                                <Play className="h-3.5 w-3.5 fill-current" />
                                <span>Start This Routine Now</span>
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Weekly Planner sidebar */}
          <div className="space-y-4">
            <AdaptivePlannerSuggestion />

            <h2 className="text-lg font-bold text-slate-800 tracking-tight flex items-center space-x-2">
              <Calendar className="h-5 w-5 text-slate-700" />
              <span>Weekly Planner</span>
            </h2>

            <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm divide-y divide-slate-100">
              {weekdays.map((day) => {
                const assignedId = weeklyPlanner[day];
                const assignedTemplate = templates.find(t => t.id === assignedId);

                return (
                  <div key={day} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 min-w-0">
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">{day}</span>
                      <span className={`text-xs font-semibold block leading-tight truncate max-w-[130px] sm:max-w-[200px] ${assignedTemplate ? "text-slate-800" : "text-slate-400 italic"
                        }`}>
                        {assignedTemplate ? assignedTemplate.name : "Rest / Recovery"}
                      </span>
                    </div>

                    <div className="relative shrink-0 max-w-[130px] sm:max-w-none">
                      <select
                        value={assignedId || ""}
                        onChange={(e) => updatePlannerDay(day, e.target.value || null)}
                        className="appearance-none bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 font-semibold text-xs px-2 py-1 pr-6 rounded-lg focus:outline-none transition-all cursor-pointer w-full truncate"
                        id={`planner-day-select-${day.toLowerCase()}`}
                      >
                        <option value="">Rest Day</option>
                        {templates.map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                      <ChevronDown className="h-3 w-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
