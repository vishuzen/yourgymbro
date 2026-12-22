import React, { useState } from "react";
import { Dumbbell, Mail, Lock, User, Eye, EyeOff, Sparkles, ArrowRight, ShieldCheck, AlertCircle, Loader2, Globe, Server, Check } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { setCustomApiBaseUrl, getApiBaseUrl } from "../services/api";
import { useWorkout } from "../context/WorkoutContext";
import { Profile } from "../types";

interface AuthScreenProps {
  onAuthSuccess?: () => void;
  isModal?: boolean;
  onClose?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthSuccess,
  isModal = false,
  onClose
}) => {
  const { loginUser, registerUser } = useWorkout();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [fitnessGoal, setFitnessGoal] = useState<Profile["fitnessGoal"]>("General");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Server URL settings expander
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(() => getApiBaseUrl());
  const [serverSavedSuccess, setServerSavedSuccess] = useState(false);

  const handleSaveServerUrl = () => {
    setCustomApiBaseUrl(serverUrlInput);
    setServerSavedSuccess(true);
    setTimeout(() => setServerSavedSuccess(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Basic Validation
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (mode === "register") {
      if (!name.trim()) {
        setError("Please enter your name.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === "login") {
        await loginUser(email.trim(), password);
      } else {
        await registerUser(email.trim(), password, name.trim(), fitnessGoal);
      }
      if (onAuthSuccess) onAuthSuccess();
      if (onClose) onClose();
    } catch (err: any) {
      console.error("Auth error:", err);
      setError(err.message || "Failed to authenticate. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const fitnessGoals: Array<{ id: Profile["fitnessGoal"]; label: string; desc: string }> = [
    { id: "Strength", label: "Strength", desc: "Heavy progressive lifting" },
    { id: "Hypertrophy", label: "Muscle Growth", desc: "Volume & aesthetics" },
    { id: "Weight Loss", label: "Fat Loss", desc: "Calorie burn & conditioning" },
    { id: "General", label: "General Fitness", desc: "Overall health & vitality" },
  ];

  const content = (
    <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden relative">
      {/* Brand Header */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-blue-950 p-6 text-white text-center relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-blue-600/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-indigo-600/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="h-14 w-14 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/30 mb-3">
            <Dumbbell className="h-7 w-7 text-white" />
          </div>
          <h1 className="font-display font-black text-2xl tracking-tight">YourGymBro</h1>
          <p className="text-slate-300 text-xs mt-1 font-medium">
            {mode === "login" ? "Welcome back! Access your workouts & data." : "Create your account & unlock cloud sync."}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-800/80 p-1 rounded-2xl mt-5 border border-slate-700/60 relative z-10">
          <button
            type="button"
            onClick={() => { setMode("login"); setError(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              mode === "login"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode("register"); setError(null); }}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              mode === "register"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>
      </div>

      {/* Main Form Body */}
      <div className="p-6 space-y-4">
        {/* Error Alert */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-semibold flex items-start space-x-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Name Field (Sign Up Only) */}
          {mode === "register" && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                Full Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex Hunter"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
              </div>
            </div>
          )}

          {/* Email Field */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
              Email Address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="h-4 w-4" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Password Field */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-4 w-4" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Confirm Password (Sign Up Only) */}
          {mode === "register" && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                Confirm Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
              </div>
            </div>
          )}

          {/* Primary Fitness Goal (Sign Up Only) */}
          {mode === "register" && (
            <div className="space-y-1.5 pt-1">
              <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                Primary Goal
              </label>
              <div className="grid grid-cols-2 gap-2">
                {fitnessGoals.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setFitnessGoal(g.id)}
                    className={`p-2 rounded-xl text-left border transition-all ${
                      fitnessGoal === g.id
                        ? "bg-blue-50 border-blue-500 text-blue-800 shadow-xs"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span className="font-extrabold text-[11px] block">{g.label}</span>
                    <span className="text-[9px] text-slate-400 block truncate">{g.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center space-x-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{mode === "login" ? "Signing In..." : "Creating Account..."}</span>
              </>
            ) : (
              <>
                <span>{mode === "login" ? "Sign In to YourGymBro" : "Create My Account"}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Server Endpoint Config Accordion */}
        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowServerConfig(!showServerConfig)}
            className="w-full flex items-center justify-between text-[10px] font-bold text-slate-400 hover:text-slate-600 py-1"
          >
            <span className="flex items-center space-x-1">
              <Server className="h-3 w-3" />
              <span>Backend Server Address</span>
            </span>
            <span>{showServerConfig ? "▲ Hide" : "▼ Configure"}</span>
          </button>

          {showServerConfig && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="mt-2 p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2"
            >
              <span className="text-[10px] font-semibold text-slate-500 block leading-tight">
                Point this app to your local or hosted backend server:
              </span>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={serverUrlInput}
                  onChange={(e) => setServerUrlInput(e.target.value)}
                  placeholder="http://localhost:3000"
                  className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800"
                />
                <button
                  type="button"
                  onClick={handleSaveServerUrl}
                  className="px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
                >
                  Save
                </button>
              </div>
              {serverSavedSuccess && (
                <span className="text-[10px] text-emerald-600 font-bold flex items-center space-x-1">
                  <Check className="h-3 w-3" />
                  <span>Server URL saved!</span>
                </span>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        {content}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/80 flex items-center justify-center p-4">
      {content}
    </div>
  );
};

