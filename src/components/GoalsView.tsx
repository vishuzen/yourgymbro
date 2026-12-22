import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { Goal, Exercise } from "../types";
import { Plus, Trash, CheckCircle, Target, Trophy, Flame, Scale, Award, Search, Dumbbell } from "lucide-react";
import { getPrimaryMuscleGroup } from "../data/exercises";
import { motion } from "motion/react";

export const GoalsView: React.FC = () => {
  const { goals, addGoal, deleteGoal, exercises, profile } = useWorkout();

  // Create Goal state
  const [showAddForm, setShowAddForm] = useState(false);
  const [goalType, setGoalType] = useState<Goal["type"]>("BodyWeight");
  const [targetValue, setTargetValue] = useState("");
  const [selectedExId, setSelectedExId] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [error, setError] = useState("");

  // Exercise PR Category & Search Filter
  const [exCategoryFilter, setExCategoryFilter] = useState("All");
  const [exSearchQuery, setExSearchQuery] = useState("");

  const bodyPartCategories = ["All", "Chest", "Back", "Legs", "Shoulders", "Biceps", "Triceps", "Forearms", "Core", "Other"];

  const filteredPRExercises = exercises.filter((ex) => {
    const matchesSearch = exSearchQuery.trim() === "" ||
      ex.name.toLowerCase().includes(exSearchQuery.toLowerCase());

    if (!matchesSearch) return false;
    if (exCategoryFilter === "All") return true;

    const targetText = [
      ex.category,
      ...(ex.bodyParts || []),
      ...(ex.targetMuscles || []),
      ...(Array.isArray(ex.subcategory) ? ex.subcategory : [ex.subcategory || ""]),
      ex.name
    ].map((s) => String(s).toLowerCase()).join(" ");

    if (exCategoryFilter === "Biceps") return targetText.includes("bicep") || targetText.includes("brachialis");
    if (exCategoryFilter === "Triceps") return targetText.includes("tricep");
    if (exCategoryFilter === "Forearms") return targetText.includes("forearm") || targetText.includes("wrist") || targetText.includes("brachioradialis");

    const muscleGroup = getPrimaryMuscleGroup(ex);
    return muscleGroup === exCategoryFilter;
  });

  const calculateGoalPacing = (g: Goal) => {
    if (g.isCompleted) {
      return { badge: "🏆 Goal Completed!", color: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    }

    if (!g.targetDate || !g.startDate) {
      const pct = Math.min(100, Math.round((g.currentValue / (g.targetValue || 1)) * 100));
      if (pct >= 60) return { badge: "📈 Strong Progress", color: "bg-blue-50 text-blue-700 border-blue-200" };
      return { badge: "⚡ In Progress", color: "bg-slate-100 text-slate-700 border-slate-200" };
    }

    const start = new Date(g.startDate).getTime();
    const target = new Date(g.targetDate).getTime();
    const now = Date.now();

    if (isNaN(start) || isNaN(target) || target <= start) {
      return { badge: "⚡ In Progress", color: "bg-slate-100 text-slate-700 border-slate-200" };
    }

    const totalDays = Math.max(1, (target - start) / (1000 * 3600 * 24));
    const elapsedDays = Math.max(0, (now - start) / (1000 * 3600 * 24));
    const expectedPct = Math.min(100, (elapsedDays / totalDays) * 100);
    const actualPct = Math.min(100, (g.currentValue / (g.targetValue || 1)) * 100);

    const diff = actualPct - expectedPct;

    if (diff >= 5) {
      return { badge: "🟢 Ahead of Pace", color: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    }
    if (diff >= -10) {
      return { badge: "📈 On Track", color: "bg-blue-50 text-blue-700 border-blue-200" };
    }
    return { badge: "🟡 Behind Pace (Action Needed)", color: "bg-amber-50 text-amber-700 border-amber-200" };
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const targetNum = parseFloat(targetValue);
    if (isNaN(targetNum) || targetNum <= 0) {
      setError("Target value must be a positive number.");
      return;
    }

    if (goalType === "ExercisePR" && !selectedExId) {
      setError("Please select which exercise you want to set a PR milestone for.");
      return;
    }

    const parsedExId = selectedExId ? String(selectedExId) : undefined;

    addGoal({
      type: goalType,
      targetValue: targetNum,
      exerciseId: goalType === "ExercisePR" ? parsedExId : undefined,
      startDate: new Date().toISOString().split("T")[0],
      targetDate: targetDate || undefined
    });

    setTargetValue("");
    setSelectedExId("");
    setTargetDate("");
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6" id="goals-container">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="goals-title">
            Fitness Goals & Milestones
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Define specific fitness targets and track on-device milestones for motivation.
          </p>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center space-x-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all shadow-md active:scale-95 self-start md:self-auto"
          id="toggle-add-goal-btn"
        >
          <Plus className="h-4 w-4" />
          <span>{showAddForm ? "View Active Goals" : "Set New Goal"}</span>
        </button>
      </div>

      {showAddForm ? (
        /* Create New Goal form overlay */
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm max-w-md mx-auto space-y-4"
          id="add-goal-form-card"
        >
          <h2 className="text-lg font-bold text-slate-800">Set a New Milestone Goal</h2>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleCreateGoal} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                Goal Type
              </label>
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as Goal["type"])}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500 text-slate-700"
                id="goal-type-select"
              >
                <option value="BodyWeight">Body Weight Target</option>
                <option value="ExercisePR">Exercise PR Milestone (1RM)</option>
                <option value="WeeklyWorkouts">Weekly Workout Count</option>
                <option value="Streak">Workout Consecutive Streak</option>
              </select>
            </div>

            {goalType === "ExercisePR" && (
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Select Target Exercise
                </label>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search exercise by name..."
                    value={exSearchQuery}
                    onChange={(e) => setExSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>

                {/* Body Part Category Pills */}
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {bodyPartCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setExCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                        exCategoryFilter === cat
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Exercise Selection Dropdown */}
                <div className="relative">
                  <select
                    value={selectedExId}
                    onChange={(e) => setSelectedExId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500 text-slate-800"
                    id="goal-exercise-select"
                  >
                    <option value="">-- Choose target exercise ({filteredPRExercises.length} available) --</option>
                    {filteredPRExercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({getPrimaryMuscleGroup(ex)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Target Value
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    required
                    placeholder={`e.g. ${goalType === "BodyWeight" ? "68" : "5"}`}
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    className="w-full pl-3 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                    id="goal-target-val-input"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                    {goalType === "BodyWeight" && profile.weightUnit}
                    {goalType === "ExercisePR" && profile.weightUnit}
                    {goalType === "WeeklyWorkouts" && "sessions"}
                    {goalType === "Streak" && "days"}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Target Date
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                />
              </div>
            </div>

            <div className="flex space-x-3 pt-3">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/10"
                id="save-goal-btn"
              >
                Create Target
              </button>
            </div>
          </form>
        </motion.div>
      ) : (
        /* Goals Directory grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.length === 0 ? (
            <div className="col-span-full bg-white border border-slate-100 rounded-2xl p-12 text-center text-slate-400 shadow-sm" id="empty-goals-placeholder">
              <Trophy className="h-10 w-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600">No active goals configured</p>
              <p className="text-xs text-slate-400 mt-0.5">Click the "Set New Goal" button above to establish your personal health and performance targets!</p>
            </div>
          ) : (
            goals.map((g) => {
              const matchedEx = exercises.find(e => String(e.id) === String(g.exerciseId));
              const progressPct = Math.min(
                100,
                Math.max(0, Math.round((g.currentValue / (g.targetValue || 1)) * 100))
              );
              const pacing = calculateGoalPacing(g);

              return (
                <div
                  key={g.id}
                  className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between"
                  id={`goal-tile-${g.id}`}
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-center space-x-2">
                        <div className={`p-2 rounded-xl shrink-0 ${g.isCompleted
                            ? "bg-emerald-50 text-emerald-600 animate-bounce"
                            : "bg-blue-50 text-blue-500"
                          }`}>
                          {g.type === "BodyWeight" && <Scale className="h-5 w-5" />}
                          {g.type === "ExercisePR" && <Award className="h-5 w-5" />}
                          {g.type === "WeeklyWorkouts" && <Target className="h-5 w-5" />}
                          {g.type === "Streak" && <Flame className="h-5 w-5" />}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-slate-800 text-sm md:text-base leading-tight">
                            {g.type === "BodyWeight" && "Body Weight Target"}
                            {g.type === "ExercisePR" && `1RM Target: ${matchedEx ? matchedEx.name : "Exercise"}`}
                            {g.type === "WeeklyWorkouts" && "Weekly Routine Count"}
                            {g.type === "Streak" && "Workout Consecutive Streak"}
                          </h4>
                          {g.targetDate && (
                            <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">
                              Due by: {g.targetDate}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => deleteGoal(g.id)}
                        className="text-slate-400 hover:text-red-500 p-1 rounded-lg"
                        id={`delete-goal-${g.id}`}
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex justify-between text-xs items-baseline font-bold text-slate-700">
                      <span>Current: {g.currentValue}</span>
                      <span className="text-slate-400 text-[10px] font-normal font-sans">vs</span>
                      <span>Target: {g.targetValue}</span>
                    </div>

                    <div className="relative w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${g.isCompleted ? "bg-emerald-500" : "bg-blue-500"
                          }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-50 mt-4 flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                      {progressPct}% Completed
                    </span>
                    <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${pacing.color}`}>
                      {pacing.badge}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
