import React, { useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { Profile } from "../types";
import { Dumbbell, User, Sparkles, Scale, Ruler } from "lucide-react";
import { motion } from "motion/react";
import { ProfileAvatar, PRESET_AVATARS } from "./ProfileAvatar";

export const ProfileSetup: React.FC = () => {
  const { updateProfile } = useWorkout();
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [height, setHeight] = useState(175);
  const [weight, setWeight] = useState(70);
  const [heightUnit, setHeightUnit] = useState<"cm" | "inch">("cm");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">("kg");
  const [fitnessGoal, setFitnessGoal] = useState<Profile["fitnessGoal"]>("General");
  const [gender, setGender] = useState<"Male" | "Female">("Male");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    if (height <= 0 || weight <= 0) {
      setError("Height and Weight must be positive values");
      return;
    }

    const newProfile: Profile = {
      name: name.trim(),
      avatarUrl: avatarUrl.trim(),
      height,
      weight,
      heightUnit,
      weightUnit,
      fitnessGoal,
      gender,
      isCompleted: true,
    };
    updateProfile(newProfile);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-8"
        id="profile-setup-card"
      >
        <div className="flex flex-col items-center mb-6">
          <div className="h-16 w-16 bg-blue-500 rounded-2xl flex items-center justify-center text-white mb-4 shadow-lg shadow-blue-500/30">
            <Dumbbell className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">YourGymBro</h1>
          <p className="text-slate-500 text-sm mt-1 text-center">
            Set up your on-device fitness profile to get personalized goals and metrics.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Avatar Upload */}
          <div className="flex flex-col items-center justify-center p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-2">
            <ProfileAvatar
              avatarUrl={avatarUrl}
              name={name || "You"}
              size="xl"
              editable={true}
              onAvatarChange={(url) => setAvatarUrl(url)}
            />
            <p className="text-[11px] text-slate-400 font-semibold">Tap icon to upload profile photo</p>
          </div>

          {/* Name */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Your Name
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <User className="h-5 w-5" />
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Doe"
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-slate-800"
                id="profile-name-input"
              />
            </div>
          </div>

          {/* Units Selection */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Weight Unit
              </label>
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setWeightUnit("kg")}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${weightUnit === "kg"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                    }`}
                  id="weight-unit-kg-btn"
                >
                  kg
                </button>
                <button
                  type="button"
                  onClick={() => setWeightUnit("lbs")}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${weightUnit === "lbs"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                    }`}
                  id="weight-unit-lbs-btn"
                >
                  lbs
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Height Unit
              </label>
              <div className="flex bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setHeightUnit("cm")}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${heightUnit === "cm"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                    }`}
                  id="height-unit-cm-btn"
                >
                  cm
                </button>
                <button
                  type="button"
                  onClick={() => setHeightUnit("inch")}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${heightUnit === "inch"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                    }`}
                  id="height-unit-inch-btn"
                >
                  inches
                </button>
              </div>
            </div>
          </div>

          {/* Height & Weight Inputs */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Current Weight ({weightUnit})
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Scale className="h-4 w-4" />
                </span>
                <input
                  type="number"
                  step="0.1"
                  value={weight || ""}
                  onChange={(e) => setWeight(parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-slate-800"
                  id="profile-weight-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Height ({heightUnit})
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Ruler className="h-4 w-4" />
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={height || ""}
                  onChange={(e) => setHeight(parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-slate-800"
                  id="profile-height-input"
                />
              </div>
            </div>
          </div>

          {/* Fitness Goal */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Primary Fitness Goal
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["Strength", "Hypertrophy", "Endurance", "Weight Loss", "General"] as Profile["fitnessGoal"][]).map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => setFitnessGoal(goal)}
                  className={`py-2.5 px-3 rounded-xl text-left border transition-all text-xs sm:text-sm font-medium ${fitnessGoal === goal
                    ? "border-blue-500 bg-blue-50/50 text-blue-700 font-semibold"
                    : "border-slate-200 hover:border-slate-300 text-slate-600 bg-white"
                    }`}
                  id={`goal-option-${goal.toLowerCase().replace(" ", "-")}`}
                >
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                    <span className="truncate">{goal}</span>
                  </div>
                </button>
              ))}
            </div>
            {/* Gender Selection */}
            <div className="mt-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Gender
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["Male", "Female"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`py-2 px-4 rounded-xl border transition-all text-sm font-medium ${gender === g ? "border-blue-500 bg-blue-50/50 text-blue-700 font-semibold" : "border-slate-200 hover:border-slate-300 text-slate-600 bg-white"}`}
                    id={`gender-option-${g.toLowerCase()}`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl mt-4 shadow-lg shadow-blue-500/25 active:scale-95 transition-all flex items-center justify-center space-x-2"
            id="profile-submit-btn"
          >
            <span>Let's Get Liftin'</span>
            <Sparkles className="h-4 w-4" />
          </button>

        </form>
      </motion.div>
    </div>
  );
};
