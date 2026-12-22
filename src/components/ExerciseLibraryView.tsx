import React, { useState, useEffect, useMemo } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { Exercise } from "../types";
import { Search, Filter, Plus, Info, Dumbbell, Check, Trash, Edit, X } from "lucide-react";
import { motion } from "motion/react";
import { EquipmentId, equipmentNameById } from "../data/equipmentIds";
import { SUBCATEGORIES_MAP, getCommonMuscleName } from "../data/exercises";
import { ExerciseFormViewer } from "./ExerciseFormViewer";

// Helpers to get user-friendly names from IDs (numeric or string representation)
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

const getEquipmentName = (equip: any): string => {
  if (typeof equip === "number") {
    return equipmentNameById(equip);
  }
  const parsed = parseInt(equip, 10);
  if (!isNaN(parsed)) {
    return equipmentNameById(parsed);
  }
  return equip || "Other";
};

export const ExerciseLibraryView: React.FC = () => {
  const { exercises, addCustomExercise, editCustomExercise } = useWorkout();
  
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>("All");
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentId | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("All");
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [displayLimit, setDisplayLimit] = useState(40);

  // Custom Exercise Form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<string>("Chest");
  const [newSubcategories, setNewSubcategories] = useState<string[]>(["Middle chest"]);
  const [newEquipment, setNewEquipment] = useState<EquipmentId>(EquipmentId.Dumbbell);
  const [newDifficulty, setNewDifficulty] = useState<Exercise["difficulty"]>("Beginner");
  const [newInstruction, setNewInstruction] = useState("");
  const [newInstructions, setNewInstructions] = useState<string[]>([]);
  const [error, setError] = useState("");

  const categories = ["All", "Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio", "Other"];
  const equipmentOptions: { id: EquipmentId; name: string }[] = Object.values(EquipmentId)
    .filter(v => typeof v === "number")
    .map(v => ({ id: v as EquipmentId, name: equipmentNameById(v as EquipmentId) }));
  const difficulties = ["All", "Beginner", "Intermediate", "Advanced"];

  // Reset pagination on filter change
  useEffect(() => {
    setDisplayLimit(40);
  }, [search, selectedCategory, selectedSubcategory, selectedEquipment, selectedDifficulty]);

  // Prepopulate form if in editing mode
  useEffect(() => {
    if (editingExercise) {
      setNewName(editingExercise.name);
      setNewCategory(String(editingExercise.category));
      const sub = editingExercise.subcategory || "General";
      setNewSubcategories(Array.isArray(sub) ? sub : [sub]);
      
      // Try to find equipment option ID from name
      const equipName = getEquipmentName(editingExercise.equipment);
      const foundEquip = equipmentOptions.find(o => o.name === equipName);
      setNewEquipment(foundEquip ? foundEquip.id : EquipmentId.Dumbbell);
      
      setNewDifficulty(editingExercise.difficulty);
      setNewInstructions(editingExercise.instructions);
    } else {
      // Reset
      setNewName("");
      setNewCategory("Chest");
      setNewSubcategories(["Middle chest"]);
      setNewEquipment(EquipmentId.Dumbbell);
      setNewDifficulty("Beginner");
      setNewInstructions([]);
    }
    setError("");
  }, [editingExercise, showAddForm]);

  const filteredExercises = useMemo(() => {
    const query = search.toLowerCase().trim();
    return exercises.filter((ex) => {
      const matchesSearch = !query || ex.name.toLowerCase().includes(query);
      const matchesCategory = selectedCategory === "All" || getCategoryName(ex.category) === selectedCategory;
      const matchesSubcategory = selectedSubcategory === "All" || (
        ex.subcategory ? (
          Array.isArray(ex.subcategory)
            ? ex.subcategory.includes(selectedSubcategory)
            : ex.subcategory === selectedSubcategory
        ) : false
      );
      const matchesEquipment = selectedEquipment === null || getEquipmentName(ex.equipment) === equipmentNameById(selectedEquipment);
      const matchesDifficulty = selectedDifficulty === "All" || ex.difficulty === selectedDifficulty;
      return matchesSearch && matchesCategory && matchesSubcategory && matchesEquipment && matchesDifficulty;
    });
  }, [exercises, search, selectedCategory, selectedSubcategory, selectedEquipment, selectedDifficulty]);

  const visibleExercises = useMemo(() => {
    return filteredExercises.slice(0, displayLimit);
  }, [filteredExercises, displayLimit]);

  const handleAddInstruction = () => {
    if (newInstruction.trim()) {
      setNewInstructions([...newInstructions, newInstruction.trim()]);
      setNewInstruction("");
    }
  };

  const handleRemoveInstruction = (index: number) => {
    setNewInstructions(newInstructions.filter((_, i) => i !== index));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setError("Exercise name is required");
      return;
    }
    
    // Check for duplicate name (excluding currently edited exercise)
    const exists = exercises.some(ex => 
      ex.name.toLowerCase() === newName.trim().toLowerCase() && 
      (!editingExercise || ex.id !== editingExercise.id)
    );
    
    if (exists) {
      setError("An exercise with this name already exists");
      return;
    }

    const payload = {
      name: newName.trim(),
      category: newCategory,
      subcategory: newSubcategories,
      equipment: equipmentNameById(newEquipment),
      difficulty: newDifficulty,
      instructions: newInstructions.length > 0 ? newInstructions : ["No specific instructions provided."],
    };

    if (editingExercise) {
      // Save Edits
      editCustomExercise({
        ...editingExercise,
        ...payload
      });
      // Update selected detail panel
      if (selectedExercise?.id === editingExercise.id) {
        setSelectedExercise({ ...editingExercise, ...payload });
      }
    } else {
      // Create new
      addCustomExercise(payload);
    }

    // Reset Form
    setEditingExercise(null);
    setShowAddForm(false);
    setError("");
  };

  return (
    <div className="space-y-6" id="exercise-library-container">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="exercise-library-title">
            Exercise Library
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Search, filter, and view proper form execution for various lift templates.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingExercise(null);
            setShowAddForm(!showAddForm);
          }}
          className="flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all shadow-md active:scale-95 self-start md:self-auto"
          id="toggle-add-exercise-btn"
        >
          <Plus className="h-4 w-4" />
          <span>{showAddForm ? "View Exercises" : "Create Custom Exercise"}</span>
        </button>
      </div>

      {showAddForm ? (
        /* Create/Edit Custom Exercise Form */
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm max-w-2xl mx-auto"
          id="custom-exercise-form-card"
        >
          <h2 className="text-lg font-bold text-slate-800 mb-4">
            {editingExercise ? "Edit Custom Exercise" : "Add New Exercise"}
          </h2>
          
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Exercise Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Incline Bench Cable Fly"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-sm"
                id="new-exercise-name-input"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => {
                    const cat = e.target.value;
                    setNewCategory(cat);
                    // Automatically pre-select first subcategory option
                    const subs = SUBCATEGORIES_MAP[cat] || [];
                    setNewSubcategories(subs[0] ? [subs[0]] : ["General"]);
                  }}
                  className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-sm"
                  id="new-exercise-category-select"
                >
                  {categories.filter(c => c !== "All").map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Equipment
                </label>
                <select
                  value={newEquipment}
                  onChange={(e) => setNewEquipment(parseInt(e.target.value) as EquipmentId)}
                  className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-sm"
                  id="new-exercise-equipment-select"
                >
                  {equipmentOptions.map(opt => (
                    <option key={opt.id} value={opt.id}>{opt.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Difficulty
                </label>
                <select
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value as Exercise["difficulty"])}
                  className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-sm"
                  id="new-exercise-difficulty-select"
                >
                  {difficulties.filter(d => d !== "All").map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Target Subcategories (Select one or more)
              </label>
              <div className="flex flex-wrap gap-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                {(SUBCATEGORIES_MAP[newCategory] || ["General"]).map(sub => {
                  const isChecked = newSubcategories.includes(sub);
                  return (
                    <label
                      key={sub}
                      className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer select-none ${
                        isChecked
                          ? "bg-blue-50 border-blue-200 text-blue-600 shadow-sm"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setNewSubcategories([...newSubcategories, sub]);
                          } else {
                            if (newSubcategories.length > 1) {
                              setNewSubcategories(newSubcategories.filter(s => s !== sub));
                            }
                          }
                        }}
                        className="hidden"
                      />
                      <span>{sub}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Instructions list manager */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Step-by-Step Instructions (Optional)
              </label>
              
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={newInstruction}
                  onChange={(e) => setNewInstruction(e.target.value)}
                  placeholder="e.g. Set pulleys to chest-height and grab d-handles."
                  className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-sm"
                  id="new-exercise-instruction-input"
                />
                <button
                  type="button"
                  onClick={handleAddInstruction}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                  id="add-instruction-step-btn"
                >
                  Add Step
                </button>
              </div>

              {newInstructions.length > 0 && (
                <ul className="space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-100 divide-y divide-slate-100 max-h-40 overflow-y-auto">
                  {newInstructions.map((step, idx) => (
                    <li key={idx} className="flex justify-between items-center text-xs text-slate-600 py-1.5 first:pt-0 last:pb-0">
                      <span className="pr-3 font-medium">{idx + 1}. {step}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveInstruction(idx)}
                        className="text-red-500 hover:text-red-700 text-[10px] font-bold shrink-0"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex space-x-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  setEditingExercise(null);
                  setShowAddForm(false);
                }}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-semibold text-sm rounded-xl hover:bg-slate-50"
                id="cancel-custom-exercise-btn"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-500/15"
                id="save-custom-exercise-btn"
              >
                {editingExercise ? "Save Changes" : "Save Exercise"}
              </button>
            </div>
          </form>
        </motion.div>
      ) : (
        /* Exercises Listing & Search View */
        <div className="space-y-5">
          {/* Filters and Search Bar */}
          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm space-y-4">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Search className="h-5 w-5" />
              </span>
              <input
                type="text"
                placeholder="Search exercises by name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white text-slate-800 text-sm"
                id="exercise-search-input"
              />
            </div>

            {/* Quick Badges Filters */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2 pb-4 lg:pb-0 lg:border-r lg:border-slate-100 lg:pr-4">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Muscle Category
                </label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setSelectedSubcategory("All");
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        selectedCategory === cat
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Difficulty
                </label>
                <div className="flex flex-wrap gap-2">
                  {difficulties.map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setSelectedDifficulty(diff)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        selectedDifficulty === diff
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Subcategory Filter Pills */}
            {selectedCategory !== "All" && SUBCATEGORIES_MAP[selectedCategory] && (
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Target Muscle ({selectedCategory})
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSubcategory("All")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                      selectedSubcategory === "All"
                        ? "bg-blue-100 text-blue-700 shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    All {selectedCategory}
                  </button>
                  {SUBCATEGORIES_MAP[selectedCategory].map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSelectedSubcategory(sub)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                        selectedSubcategory === sub
                          ? "bg-blue-100 text-blue-700 shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Exercise list layout (Full-Width) */}
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {filteredExercises.length === 0 ? (
              <div className="bg-white border border-slate-100 rounded-2xl p-8 text-center">
                <Dumbbell className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                <p className="text-slate-600 text-sm font-medium">No exercises found</p>
                <p className="text-slate-400 text-xs mt-0.5">Try adjusting your filters or search keywords.</p>
              </div>
            ) : (
              <>
                {visibleExercises.map((ex) => (
                  <div
                    key={ex.id}
                    onClick={() => setSelectedExercise(ex)}
                    className={`bg-white border rounded-xl p-4 flex items-center justify-between cursor-pointer transition-all hover:shadow-sm ${
                      selectedExercise?.id === ex.id
                        ? "border-blue-500 bg-blue-50/10 shadow-sm"
                        : "border-slate-100 hover:border-slate-200"
                    }`}
                    id={`exercise-tile-${ex.id}`}
                  >
                    <div className="flex items-center space-x-3">
                      {ex.gifUrl && (
                        <div className="w-12 h-12 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shrink-0 flex items-center justify-center relative shadow-sm">
                          <img
                            src={ex.gifUrl.startsWith("assets/") ? `/${ex.gifUrl}` : ex.gifUrl}
                            alt={ex.name}
                            loading="lazy"
                            className="w-full h-full object-contain p-0.5"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-800 text-sm md:text-base">{ex.name}</span>
                          {ex.isCustom && (
                            <span className="text-[9px] font-semibold bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">
                              Custom
                            </span>
                          )}
                        </div>
                      <div className="flex flex-wrap gap-2">
                        <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                          {getCategoryName(ex.category)}
                        </span>
                        {ex.subcategory && (
                          Array.isArray(ex.subcategory) ? (
                            ex.subcategory.map(sub => (
                              <span key={sub} className="text-[10px] font-semibold bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md">
                                {getCommonMuscleName(sub)}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] font-semibold bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md">
                              {getCommonMuscleName(ex.subcategory)}
                            </span>
                          )
                        )}
                        <span className="text-[10px] font-semibold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md">
                          {getEquipmentName(ex.equipment)}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                          ex.difficulty === "Beginner" && "bg-emerald-50 text-emerald-700" ||
                          ex.difficulty === "Intermediate" && "bg-amber-50 text-amber-700" ||
                          "bg-red-50 text-red-700"
                        }`}>
                          {ex.difficulty}
                        </span>
                      </div>
                    </div>
                  </div>

                    <div className="flex items-center space-x-1.5">
                      {ex.isCustom && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingExercise(ex);
                            setShowAddForm(true);
                          }}
                          className="p-2 bg-slate-50 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition-all cursor-pointer"
                          title="Edit Custom Exercise"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <div className="p-2 bg-slate-50 rounded-xl text-slate-400 hover:bg-slate-100 transition-all">
                        <Info className="h-4 w-4" />
                      </div>
                    </div>
                  </div>
                ))}

                {displayLimit < filteredExercises.length && (
                  <div className="text-center pt-2 pb-2">
                    <button
                      type="button"
                      onClick={() => setDisplayLimit((prev) => prev + 40)}
                      className="px-6 py-2.5 bg-slate-900 hover:bg-slate-850 text-white font-bold text-xs rounded-xl shadow transition-all active:scale-95 cursor-pointer"
                      id="load-more-exercises-btn"
                    >
                      Show More Exercises ({filteredExercises.length - displayLimit} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Exercise Instructions Details Modal Overlay */}
          {selectedExercise && (
            <div 
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
              onClick={() => setSelectedExercise(null)}
            >
              <div 
                className="bg-white rounded-2xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl relative space-y-4 animate-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Close Button */}
                <button 
                  onClick={() => setSelectedExercise(null)}
                  className="absolute top-4 right-4 p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-xl transition-all cursor-pointer"
                  title="Close popup"
                >
                  <X className="h-5 w-5" />
                </button>

                <div className="space-y-1 pr-8">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600 block">
                    Exercise Details
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight leading-tight">
                    {selectedExercise.name}
                  </h2>
                </div>

                {/* Live Form Motion Visualizer */}
                {selectedExercise.gifUrl && (
                  <ExerciseFormViewer
                    gifUrl={selectedExercise.gifUrl}
                    name={selectedExercise.name}
                  />
                )}

                {/* Anatomical Details Badges */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-100">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Muscle</span>
                    <span className="text-xs font-bold text-slate-700 block mt-0.5 truncate" title={selectedExercise.bodyParts?.join(", ") || String(selectedExercise.category)}>
                      {selectedExercise.bodyParts?.join(", ") || getCategoryName(selectedExercise.category)}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-100">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Target</span>
                    <span className="text-[10px] font-bold text-blue-600 block mt-0.5 truncate" title={selectedExercise.targetMuscles?.join(", ") || String(selectedExercise.subcategory)}>
                      {selectedExercise.targetMuscles?.map(getCommonMuscleName).join(", ") || (Array.isArray(selectedExercise.subcategory) ? selectedExercise.subcategory.map(getCommonMuscleName).join(", ") : getCommonMuscleName(selectedExercise.subcategory || "General"))}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-xl text-center border border-slate-100">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Level</span>
                    <span className="text-xs font-bold text-slate-700 block mt-0.5 truncate">{selectedExercise.difficulty}</span>
                  </div>
                </div>

                {/* Biomechanics Spec Sheet */}
                <div className="bg-slate-50/50 rounded-xl p-3 border border-slate-100/50 space-y-2">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Specifications</h3>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
                    <div>
                      <span className="text-slate-400">Type:</span> <span className="font-semibold text-slate-700">{selectedExercise.exerciseType || "Strength"}</span>
                    </div>
                    {selectedExercise.movementPattern && (
                      <div>
                        <span className="text-slate-400">Pattern:</span> <span className="font-semibold text-slate-700">{selectedExercise.movementPattern}</span>
                      </div>
                    )}
                    {selectedExercise.forceType && (
                      <div>
                        <span className="text-slate-400">Force:</span> <span className="font-semibold text-slate-700">{selectedExercise.forceType}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-slate-400">Unilateral:</span> <span className="font-semibold text-slate-700">{selectedExercise.isUnilateral ? "Yes" : "No"}</span>
                    </div>
                    {selectedExercise.secondaryMuscles && selectedExercise.secondaryMuscles.length > 0 && (
                      <div className="col-span-2">
                        <span className="text-slate-400">Secondary:</span> <span className="font-semibold text-slate-600">{selectedExercise.secondaryMuscles.join(", ")}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* AI Metadata Coach Details */}
                {selectedExercise.ai && (
                  <div className="bg-blue-50/20 border border-blue-100/30 rounded-xl p-3 space-y-2">
                    <div className="flex items-center space-x-1.5 text-blue-600">
                      <span className="text-xs font-extrabold uppercase tracking-wider">AI Training Insights</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-600">
                      <div className="bg-white/80 p-1.5 rounded-lg border border-slate-100 text-center">
                        <span className="text-slate-400 block">Fatigue</span>
                        <span className="font-bold text-slate-800">{selectedExercise.ai.fatigueScore}/10</span>
                      </div>
                      <div className="bg-white/80 p-1.5 rounded-lg border border-slate-100 text-center">
                        <span className="text-slate-400 block">Recovery</span>
                        <span className="font-bold text-slate-800">{selectedExercise.ai.recoveryHours}h</span>
                      </div>
                      <div className="bg-white/80 p-1.5 rounded-lg border border-slate-100 text-center">
                        <span className="text-slate-400 block">Rest Time</span>
                        <span className="font-bold text-slate-800">{selectedExercise.ai.recommendedRest}s</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Instructions */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">How to perform</h3>
                  <ol className="space-y-2">
                    {selectedExercise.instructions.map((step, idx) => (
                      <li key={idx} className="flex space-x-2 text-xs text-slate-600 leading-relaxed">
                        <span className="flex items-center justify-center h-4.5 w-4.5 bg-blue-50 text-blue-600 font-extrabold rounded-full shrink-0 text-[10px]">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Tips & Form Mistakes */}
                {selectedExercise.tips && selectedExercise.tips.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Form Tips</h3>
                    <ul className="list-disc pl-4 text-xs text-slate-600 space-y-1">
                      {selectedExercise.tips.map((tip, i) => <li key={i}>{tip}</li>)}
                    </ul>
                  </div>
                )}

                {selectedExercise.commonMistakes && selectedExercise.commonMistakes.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <h3 className="text-xs font-bold text-red-500 uppercase tracking-wider">Common Mistakes</h3>
                    <ul className="list-disc pl-4 text-xs text-red-600/80 space-y-1">
                      {selectedExercise.commonMistakes.map((mistake, i) => <li key={i}>{mistake}</li>)}
                    </ul>
                  </div>
                )}

                {/* Alternatives Lookup */}
                {selectedExercise.alternatives && selectedExercise.alternatives.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Alternative Exercises</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedExercise.alternatives.map((altId) => {
                        const altEx = exercises.find(e => e.exerciseId === altId || e.id === altId);
                        if (!altEx) return null;
                        return (
                          <button
                            key={altId}
                            type="button"
                            onClick={() => setSelectedExercise(altEx)}
                            className="px-2.5 py-1.5 bg-slate-50 hover:bg-blue-50 hover:text-blue-700 text-slate-600 text-xs font-semibold rounded-lg border border-slate-100 hover:border-blue-100 transition-all cursor-pointer"
                          >
                            {altEx.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
