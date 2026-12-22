import React, { useState, useEffect } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { Save, ShieldAlert, Download, Upload, Info, Bell, Trash, BrainCircuit, MapPin, Volume2, LogOut, Cloud, ShieldCheck, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { speakText, generateWelcomeMessage } from "../utils/gymLocationService";
import { ProfileAvatar, PRESET_AVATARS } from "./ProfileAvatar";
import { aiApi } from "../services/api";

export const SettingsView: React.FC = () => {
  const {
    profile,
    updateProfile,
    reminders,
    updateReminder,
    clearAllData,
    currentUser,
    logoutUser,
    syncStatus,
    lastSyncedAt,
    syncWithCloud
  } = useWorkout();

  const [name, setName] = useState(profile.name);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || "");
  const [height, setHeight] = useState(profile.height);
  const [weight, setWeight] = useState(profile.weight);
  const [fitnessGoal, setFitnessGoal] = useState(profile.fitnessGoal);
  const [heightUnit, setHeightUnit] = useState(profile.heightUnit);
  const [weightUnit, setWeightUnit] = useState(profile.weightUnit);

  const [reminderTime, setReminderTime] = useState(reminders[0]?.time || "08:00");
  const [reminderActive, setReminderActive] = useState(reminders[0]?.active ?? true);
  const [elevenLabsVoiceId, setElevenLabsVoiceId] = useState(() =>
    profile.elevenLabsVoiceId || localStorage.getItem("elevenlabs_voice_id") || localStorage.getItem("workout_elevenlabs_voice_id") || "pNInz6obpgDQGcFmaJgB"
  );
  const [aiStatus, setAiStatus] = useState<{
    geminiConfigured: boolean;
    elevenLabsConfigured: boolean;
  } | null>(null);

  useEffect(() => {
    aiApi.getStatus()
      .then(status => setAiStatus(status))
      .catch(() => {});
  }, []);
  const [gender, setGender] = useState(profile.gender || "Male");
  const [coachName, setCoachName] = useState(profile.coachName || "GymBro AI");
  const [coachPersonality, setCoachPersonality] = useState(profile.coachPersonality || "Casual");

  // Gym Geofencing & Welcome Greeting state
  const [gymName, setGymName] = useState(profile.gymName || "Gold's Gym");
  const [gymLatitude, setGymLatitude] = useState<number | undefined>(profile.gymLatitude);
  const [gymLongitude, setGymLongitude] = useState<number | undefined>(profile.gymLongitude);
  const [gymRadiusMeters, setGymRadiusMeters] = useState<number>(profile.gymRadiusMeters || 100);
  const [enableGymWelcomeVoice, setEnableGymWelcomeVoice] = useState<boolean>(profile.enableGymWelcomeVoice ?? true);
  const [enableLiveWorkoutVoice, setEnableLiveWorkoutVoice] = useState<boolean>(
    profile.enableLiveWorkoutVoice ?? (localStorage.getItem("workout_enable_live_voice") !== "false")
  );
  const [gettingLocation, setGettingLocation] = useState(false);
  const [locationError, setLocationError] = useState("");

  const [success, setSuccess] = useState("");
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Get Current Location
  const handleGetLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser or device.");
      return;
    }

    setGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGymLatitude(position.coords.latitude);
        setGymLongitude(position.coords.longitude);
        setGettingLocation(false);
      },
      (error) => {
        setGettingLocation(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError("Location permission denied. Please allow location access in your device/browser settings.");
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setLocationError("Location information is unavailable. Please check your device GPS.");
        } else if (error.code === error.TIMEOUT) {
          setLocationError("Location request timed out. Please try again.");
        } else {
          setLocationError(`Failed to get location: ${error.message}`);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  // Instant profile picture update handler
  const handleAvatarChange = (newUrl: string) => {
    const trimmedUrl = newUrl.trim();
    setAvatarUrl(trimmedUrl);
    updateProfile({
      ...profile,
      name: name.trim() || profile.name,
      avatarUrl: trimmedUrl,
      height,
      weight,
      heightUnit,
      weightUnit,
      fitnessGoal,
      gender,
      isCompleted: true,
      coachName: coachName.trim(),
      coachPersonality,
      gymName: gymName.trim(),
      gymLatitude,
      gymLongitude,
      gymRadiusMeters,
      enableGymWelcomeVoice,
      enableLiveWorkoutVoice,
      elevenLabsVoiceId: elevenLabsVoiceId.trim()
    });
  };

  // Save changes
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess("");

    updateProfile({
      name: name.trim(),
      avatarUrl: avatarUrl.trim(),
      height,
      weight,
      heightUnit,
      weightUnit,
      fitnessGoal,
      gender,
      isCompleted: true,
      coachName: coachName.trim(),
      coachPersonality,
      gymName: gymName.trim(),
      gymLatitude,
      gymLongitude,
      gymRadiusMeters,
      enableGymWelcomeVoice,
      enableLiveWorkoutVoice,
      elevenLabsVoiceId: elevenLabsVoiceId.trim()
    });

    localStorage.setItem("workout_enable_live_voice", String(enableLiveWorkoutVoice));

    if (reminders[0]) {
      updateReminder({
        ...reminders[0],
        time: reminderTime,
        active: reminderActive
      });
    }

    localStorage.removeItem("workout_api_url");

    if (elevenLabsVoiceId.trim()) {
      localStorage.setItem("elevenlabs_voice_id", elevenLabsVoiceId.trim());
      localStorage.setItem("workout_elevenlabs_voice_id", elevenLabsVoiceId.trim());
    }

    setSuccess("Settings successfully saved and persisted to local storage.");
    alert("Settings successfully saved!");
    setTimeout(() => setSuccess(""), 4000);
  };

  // Shared backup key mapping covering all workout, step, nutrition, and AI modules
  const BACKUP_KEY_MAP: Record<string, string> = {
    profile: "workout_profile",
    exercises: "workout_exercises",
    templates: "workout_templates",
    history: "workout_history",
    weightLogs: "workout_weight_logs",
    measLogs: "workout_measurement_logs",
    photos: "workout_photos",
    planner: "workout_planner",
    goals: "workout_goals",
    reminders: "workout_reminders",
    stepLogs: "workout_step_logs",
    stepTrackingMode: "workout_step_tracking_mode",
    foodLogs: "workout_food_logs",
    savedMeals: "workout_saved_meals",
    calorieGoal: "workout_calorie_goal",
    achievements: "workout_unlocked_achievements",
    poSuggestions: "workout_po_suggestions",
    aiChatHistory: "workout_ai_chat_history",
    aiCoachPrefs: "workout_ai_coach_preferences",
    weeklyReview: "workout_weekly_review",
    monthlyReview: "workout_monthly_review",
  };

  // Export data as JSON file
  const handleExportData = () => {
    const backup: Record<string, string | null> = {};
    Object.entries(BACKUP_KEY_MAP).forEach(([backupKey, storageKey]) => {
      backup[backupKey] = localStorage.getItem(storageKey);
    });

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", objectUrl);
    downloadAnchor.setAttribute("download", `workout_tracker_backup_${new Date().toISOString().split("T")[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  // Import JSON file
  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const backup = JSON.parse(event.target?.result as string);
        if (backup && typeof backup === "object") {
          Object.entries(BACKUP_KEY_MAP).forEach(([backupKey, storageKey]) => {
            const val = backup[backupKey];
            if (typeof val === "string" && val.length > 0) {
              localStorage.setItem(storageKey, val);
            }
          });

          // Full reload to bootstrap new state
          window.location.reload();
        }
      } catch (err) {
        alert("Failed to import data. Please ensure you are uploading a valid backup JSON file.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6" id="settings-container">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight" id="settings-title">
          Configuration & Backup Tool
        </h1>
        <p className="text-slate-500 text-sm mt-0.5">
          Tune reminders, export workout databases, or manage physical storage safely on-device.
        </p>
      </div>

      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold" id="settings-success-alert">
          {success}
        </div>
      )}

      {/* Account & Cloud Sync Section */}
      <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-50">
          <div className="flex items-center space-x-3">
            <div className="h-11 w-11 rounded-xl flex items-center justify-center bg-emerald-50 text-emerald-600">
              <Cloud className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm font-bold text-slate-800">Cloud Account Active</h2>
                {currentUser?.role === "ADMIN" && (
                  <span className="px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-black rounded-full uppercase tracking-wider flex items-center space-x-1">
                    <ShieldCheck className="h-3 w-3" />
                    <span>Admin</span>
                  </span>
                )}
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold rounded-full flex items-center space-x-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Connected</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {`Signed in as ${currentUser?.name || "User"} (${currentUser?.email || ""})`}
                {lastSyncedAt && (
                  <span className="text-[10px] text-slate-400 font-medium ml-1">
                    · Last synced: {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={syncStatus === "syncing"}
              onClick={() => syncWithCloud()}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5 ${syncStatus === "syncing"
                  ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                  : syncStatus === "success"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
                }`}
              title="Upload all local workouts, templates & logs to the cloud database"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`} />
              <span>
                {syncStatus === "syncing"
                  ? "Syncing..."
                  : syncStatus === "success"
                    ? "Synced!"
                    : syncStatus === "error"
                      ? "Sync Failed (Retry)"
                      : "Sync Cloud"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (confirm("Are you sure you want to log out?")) {
                  logoutUser();
                }
              }}
              className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all flex items-center space-x-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>

        {currentUser?.role === "ADMIN" && (
          <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-xl text-xs text-purple-800 flex items-start space-x-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-purple-600" />
            <div>
              <span className="font-bold">Administrator Notice:</span> You have administrative privileges. You can manage users, workouts, and system configurations via the dedicated web dashboard hosted on the server.
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Settings form (Col span 2) */}
        <div className="lg:col-span-2 bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-1.5 pb-2 border-b border-slate-50">
            <Info className="h-4 w-4 text-blue-500" />
            <span>Edit Profile Preferences</span>
          </h2>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            {/* Profile Avatar Upload Section */}
            <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl flex flex-col sm:flex-row items-center gap-4">
              <ProfileAvatar
                avatarUrl={avatarUrl}
                name={name || "User"}
                size="xl"
                editable={true}
                onAvatarChange={handleAvatarChange}
              />
              <div className="space-y-2 text-center sm:text-left flex-1">
                <span className="text-xs font-bold text-slate-800 block">Profile Picture</span>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Click the camera icon to upload a photo from your device, or choose a preset fitness avatar below.
                </p>

                {/* Preset Avatar Selection Pills */}
                <div className="flex flex-wrap gap-2 pt-1 justify-center sm:justify-start">
                  {PRESET_AVATARS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleAvatarChange(preset.url)}
                      className={`h-7 w-7 rounded-full overflow-hidden border-2 transition-transform active:scale-95 ${avatarUrl === preset.url ? "border-blue-600 scale-110 shadow-md ring-2 ring-blue-500/30" : "border-slate-200 hover:border-slate-400"
                        }`}
                      title={`Select ${preset.name}`}
                    >
                      <img src={preset.url} alt={preset.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Biological Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Fitness Goal</label>
                <select
                  value={fitnessGoal}
                  onChange={(e) => setFitnessGoal(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="Strength">Strength Focus</option>
                  <option value="Hypertrophy">Hypertrophy (Muscle Gain)</option>
                  <option value="Endurance">Endurance Training</option>
                  <option value="Weight Loss">Weight Loss Focus</option>
                  <option value="General">General Fitness</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Height</label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={height}
                  onChange={(e) => setHeight(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Height Unit</label>
                <select
                  value={heightUnit}
                  onChange={(e) => setHeightUnit(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="cm">Centimeters (cm)</option>
                  <option value="inch">Inches (in)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Weight</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={weight}
                  onChange={(e) => setWeight(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Weight Unit</label>
                <select
                  value={weightUnit}
                  onChange={(e) => setWeightUnit(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                >
                  <option value="kg">Kilograms (kg)</option>
                  <option value="lbs">Pounds (lbs)</option>
                </select>
              </div>
            </div>

            {/* Workout Reminder settings */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3 mt-4">
              <h3 className="font-bold text-slate-800 text-xs flex items-center space-x-1.5">
                <Bell className="h-4 w-4 text-blue-500" />
                <span>Workout Reminder Notifications</span>
              </h3>

              <div className="flex items-center space-x-4">
                <label className="flex items-center space-x-2 text-xs text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminderActive}
                    onChange={(e) => setReminderActive(e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-slate-300 rounded"
                  />
                  <span>Activate Daily Reminder</span>
                </label>

                {reminderActive && (
                  <input
                    type="time"
                    value={reminderTime}
                    onChange={(e) => setReminderTime(e.target.value)}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* Gym Geofencing & AI Welcome Greeting Settings */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3 mt-4" id="gym-geofencing-settings">
              <h3 className="font-bold text-slate-800 text-xs flex items-center space-x-1.5">
                <MapPin className="h-4 w-4 text-emerald-500" />
                <span>Gym Location & AI Arrival Welcome Greeting</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Gym Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Gold's Gym / Home Gym"
                    value={gymName}
                    onChange={(e) => setGymName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Detection Radius (Meters)</label>
                  <select
                    value={gymRadiusMeters}
                    onChange={(e) => setGymRadiusMeters(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                  >
                    <option value={50}>50 meters (Precise)</option>
                    <option value={100}>100 meters (Recommended)</option>
                    <option value={200}>200 meters (Broad)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-700 block">Saved Location Coordinates</span>
                  <span className="text-[10px] text-slate-500 font-medium block">
                    {gymLatitude && gymLongitude
                      ? `Lat: ${gymLatitude.toFixed(5)}, Lon: ${gymLongitude.toFixed(5)}`
                      : "No gym location set yet."}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleGetLocation}
                  disabled={gettingLocation}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-all flex items-center space-x-1.5 shrink-0 self-start sm:self-auto cursor-pointer"
                  id="set-gym-location-btn"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{gettingLocation ? "Detecting GPS..." : "Set Current Location as My Gym"}</span>
                </button>
              </div>

              {locationError && (
                <p className="text-xs text-rose-500 font-medium pt-1">{locationError}</p>
              )}

              <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2 flex-wrap">
                <label className="flex items-center space-x-2 text-xs text-slate-700 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableGymWelcomeVoice}
                    onChange={(e) => setEnableGymWelcomeVoice(e.target.checked)}
                    className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-slate-300 rounded"
                  />
                  <span>Speak AI Welcome Note on Gym Arrival (4-hour cooldown lock)</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const testMsg = generateWelcomeMessage(name || "Champion", gymName || "the gym", null, coachPersonality);
                    speakText(testMsg);
                  }}
                  className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Test AI Voice</span>
                </button>
              </div>
            </div>

            {/* AI Coach Personality configurations */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3 mt-4">
              <h3 className="font-bold text-slate-800 text-xs flex items-center space-x-1.5">
                <BrainCircuit className="h-4 w-4 text-blue-500" />
                <span>AI Coach Personality</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Coach Name</label>
                  <input
                    type="text"
                    required
                    value={coachName}
                    onChange={(e) => setCoachName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Coach Personality</label>
                  <select
                    value={coachPersonality}
                    onChange={(e) => setCoachPersonality(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                  >
                    <option value="Casual">Casual (Friendly gym buddy)</option>
                    <option value="Encouraging">Encouraging (Warm, highly supportive)</option>
                    <option value="Tough Love">Tough Love (High intensity, direct)</option>
                    <option value="Scientific">Scientific (Evidence-based sports science)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* AI Coach Server Status */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2 mt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-xs flex items-center space-x-1.5">
                  <BrainCircuit className="h-4 w-4 text-blue-500" />
                  <span>AI Coach & Smart Nutrition Engine</span>
                </h3>
                <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-md ${
                  aiStatus?.geminiConfigured
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}>
                  {aiStatus === null ? "Checking..." : aiStatus.geminiConfigured ? "Active (Managed by Admin)" : "Pending Admin Key"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                AI features (Coach chat, meal photo scanning, weekly/monthly reviews, and voice set logging) are centrally powered by the server — no personal API key required.
              </p>
            </div>

            {/* Coach Voice Character Selection */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3 mt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-xs flex items-center space-x-1.5">
                  <Volume2 className="h-4 w-4 text-emerald-500" />
                  <span>AI Coach Voice Character</span>
                </h3>
                {aiStatus?.elevenLabsConfigured && (
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold rounded-md">
                    Human AI Voice Active
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Voice Character</label>
                  <select
                    value={elevenLabsVoiceId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setElevenLabsVoiceId(val);
                      localStorage.setItem("elevenlabs_voice_id", val);
                      localStorage.setItem("workout_elevenlabs_voice_id", val);
                    }}
                    className="w-full px-3 py-2 bg-white border border-slate-200 focus:border-emerald-500 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none"
                    id="elevenlabs-voice-select"
                  >
                    <option value="pNInz6obpgDQGcFmaJgB">Adam (Motivational Coach - Deep Male)</option>
                    <option value="21m00Tcm4TlvDq8ikWAM">Rachel (Energetic Trainer - Female)</option>
                    <option value="ErXwobaYiN019PkySvjV">Antoni (Professional Trainer - Male)</option>
                    <option value="EXAVITQu4vr4xnSDxMaL">Bella (Friendly Gym Buddy - Female)</option>
                    <option value="TxGEqnHWrfWFTfGW9XjX">Josh (Deep Energetic Bro - Male)</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    speakText("Hey champion! This is your AI coach ready to crush your workout session!");
                  }}
                  className="mt-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow-sm flex items-center space-x-1"
                  id="test-elevenlabs-voice-btn"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Test Coach Voice</span>
                </button>
              </div>
            </div>

            {/* Live Workout Voice Guidance Toggle */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center justify-between mt-4">
              <div>
                <span className="font-bold text-xs text-slate-800 block">Live Workout Voice Feedback</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 max-w-sm">
                  Speak adaptive tips and set completion prompts during live workouts. Disable if you prefer listening to music without speech interruptions.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                <input
                  type="checkbox"
                  checked={enableLiveWorkoutVoice}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setEnableLiveWorkoutVoice(val);
                    localStorage.setItem("workout_enable_live_voice", String(val));
                  }}
                  className="sr-only peer"
                  id="enable-live-workout-voice-toggle"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow transition-all flex items-center space-x-1"
              id="save-settings-submit"
            >
              <Save className="h-4 w-4" />
              <span>Save Configurations</span>
            </button>
          </form>
        </div>

        {/* Export / Danger Zones (Col span 1) */}
        <div className="space-y-5">
          {/* Backups & Transfers card */}
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3.5">
            <h3 className="font-bold text-slate-800 text-sm">Backup & Transfers</h3>
            <p className="text-slate-400 text-[10px] leading-relaxed">
              Export your workout logs, photos, and configurations to keep a safe copy or move it to another browser.
            </p>

            <button
              onClick={handleExportData}
              className="w-full py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl transition-all border border-blue-100 flex items-center justify-center space-x-1.5"
              id="export-backup-btn"
            >
              <Download className="h-4 w-4" />
              <span>Export On-Device Database</span>
            </button>

            <label className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl transition-all border border-slate-200 flex items-center justify-center space-x-1.5 cursor-pointer text-center">
              <Upload className="h-4 w-4" />
              <span>Import Database JSON</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportData}
                className="hidden"
              />
            </label>
          </div>

          {/* Danger Zone */}
          <div className="bg-red-50/40 border border-red-100 rounded-2xl p-5 shadow-sm space-y-3.5">
            <h3 className="font-bold text-red-800 text-sm flex items-center space-x-1.5">
              <ShieldAlert className="h-4 w-4" />
              <span>Danger Zone</span>
            </h3>
            <p className="text-red-900/60 text-[10px] leading-relaxed">
              Wiping your local storage is irreversible. You will lose all completed workout logs, progress photos, and templates!
            </p>

            {showClearConfirm ? (
              <div className="space-y-2">
                <p className="text-[10px] text-red-700 font-extrabold">ARE YOU ABSOLUTELY SURE? This cannot be undone!</p>
                <div className="flex space-x-2">
                  <button
                    onClick={() => clearAllData()}
                    className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow"
                    id="confirm-full-wipe-btn"
                  >
                    Yes, Wipe!
                  </button>
                  <button
                    onClick={() => setShowClearConfirm(false)}
                    className="flex-1 py-2 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl hover:bg-slate-100 bg-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowClearConfirm(true)}
                className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl transition-all shadow flex items-center justify-center space-x-1.5"
                id="trigger-full-wipe-btn"
              >
                <Trash className="h-4 w-4" />
                <span>Fully Wipe All Data</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
