import React, { useState, useMemo, useEffect } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { useAppActivity } from "../context/AppActivityContext";
import { ProactiveCoachAlert } from "./ProactiveCoachAlert";
import { BehavioralPatternCard } from "./BehavioralPatternCard";
import {
  Sparkles, Send, BrainCircuit, Dumbbell, Award, HelpCircle, Save, CheckCircle,
  Calendar, BarChart3, RefreshCw, TrendingUp, TrendingDown, Target, Zap, Clock, Activity, Trash2,
  Bell, BellOff, Settings2, Play, Utensils, AlertTriangle, Lightbulb, ShieldAlert, ArrowRight, Compass
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { EquipmentId } from "../data/equipmentIds";
import { calculatePerformanceScore } from "../utils/progressiveOverload";
import { aiApi } from "../services/api";
import {
  requestNotificationPermission,
  checkAndAlertInactivity,
  checkAndAlertLowProtein,
  sendLocalNotification
} from "../utils/aiNotificationService";

async function callGeminiApiForAICoach(payload: any): Promise<any> {
  return aiApi.generate(payload);
}

export interface ChatActionPayload {
  type: "START_WORKOUT" | "LOG_NUTRITION" | "SWAP_EXERCISE" | "SCENARIO_CARD";
  routine?: {
    name: string;
    description?: string;
    exercises: Array<{ name: string; sets: number; reps: string; targetWeight?: string; rest?: string }>;
  };
  nutrition?: {
    foodName: string;
    calories: number;
    protein: number;
    carbs?: number;
    fat?: number;
  };
  scenario?: {
    title: string;
    description: string;
    timelineWeeks: number;
    weeklyImpact: string;
  };
}

export interface UserCoachPreferences {
  dislikedExercises: string[];
  equipmentAccess: string;
  maxDurationMins: number;
}

interface ChatMessage {
  id: string;
  sender: "user" | "coach";
  text: string;
  timestamp: string;
  actionPayload?: ChatActionPayload;
  recommendedRoutines?: Array<{
    name: string;
    description: string;
    exercises: Array<{
      name: string;
      category?: string;
      sets: number;
      reps: string;
      targetWeight: string;
      rest: string;
    }>;
  }>;
}

interface WeeklyReviewData {
  headline: string;
  overallVerdict: string;
  topAchievement: string;
  muscleGroupAnalysis: Array<{ group: string; setsThisWeek: number; assessment: string }>;
  nextWeekRecommendations: string[];
  motivationalMessage: string;
}

interface MonthlyReviewData {
  headline: string;
  monthlySummary: string;
  strengthsCard: string;
  improvementsCard: string;
  volumeTrendAnalysis: string;
  bodyStatsVerdict: string;
  goalsMilestones: string[];
  nextMonthBlueprint: string[];
  motivationalQuote: string;
}

export const AICoachView: React.FC = () => {
  const {
    profile,
    history,
    personalRecords,
    goals,
    weeklyPlanner,
    saveTemplate,
    templates,
    exercises,
    addCustomExercise,
    startNewSession,
    logFoodItem,
    todayCalorieLog
  } = useWorkout();

  const { buildActivitySummary, previousScreen } = useAppActivity();

  // Screen-aware dynamic preset chips
  const contextPresets = useMemo(() => {
    switch (previousScreen) {
      case "calories":
        return {
          sourceLabel: "Calorie Tracker Focus",
          chips: [
            { label: "🥗 How to hit protein goal?", prompt: "How can I hit my daily protein target today with simple food options?" },
            { label: "📊 Analyze my food log", prompt: "Can you analyze my current calorie and macro intake for today?" },
            { label: "💡 High-protein dinner ideas", prompt: "Suggest 3 quick high-protein dinner ideas based on my goal." }
          ]
        };
      case "progress":
        return {
          sourceLabel: "Progress & History Focus",
          chips: [
            { label: "📉 Analyze weight trend", prompt: "Can you analyze my recent body weight log and tell me if I'm on track?" },
            { label: "⚡ Break PR plateau", prompt: "I checked my PRs in progress. How do I break through a strength plateau?" },
            { label: "💪 Review muscle volume", prompt: "Review my monthly muscle volume progress and tell me which area needs focus." }
          ]
        };
      case "steps":
        return {
          sourceLabel: "Step Counter Focus",
          chips: [
            { label: "👣 Step calorie burn", prompt: "How many calories did my step count burn today and how does it help my goal?" },
            { label: "🚶 Best fat-loss walk pace", prompt: "What walking pace and timing should I use to maximize fat burn?" }
          ]
        };
      case "recovery":
      case "muscle_map":
        return {
          sourceLabel: "Muscle Recovery Focus",
          chips: [
            { label: "🔋 What muscles to train?", prompt: "Based on my muscle recovery status, which muscle group should I train today?" },
            { label: "🧊 Speed up chest recovery", prompt: "How can I speed up recovery for my fatigued muscle groups?" }
          ]
        };
      case "live_workout":
      case "workouts":
        return {
          sourceLabel: "Workout Focus",
          chips: [
            { label: "🏋️ Review recent workout", prompt: "Can you review my recent workout session and suggest progressive overload for next time?" },
            { label: "⏱️ Set rest times", prompt: "What are the optimal rest times between sets for muscle hypertrophy?" }
          ]
        };
      case "goals":
        return {
          sourceLabel: "Goals Focus",
          chips: [
            { label: "🎯 Goal deadline check", prompt: "Am I on track to hit my primary fitness goal on schedule?" },
            { label: "🚀 Next milestone action", prompt: "What is the single most important action I should take this week for my goal?" }
          ]
        };
      default:
        return {
          sourceLabel: "Quick Focus",
          chips: [
            { label: "⚡ Analyze PRs & suggest targets", prompt: "Analyze my recent personal records and suggest my next target weights." },
            { label: "🔥 Plateau-breaker routine", prompt: "Suggest a plateau-breaker routine for my training split." },
            { label: "📈 Progressive overload tweaks", prompt: "Recommend progressive overload adjustments for my current plan." },
            { label: "🏋️ 3-Day hypertrophy split", prompt: "Design a 3-day muscle hypertrophy split for me." }
          ]
        };
    }
  }, [previousScreen]);

  const [activeTab, setActiveTab] = useState<"chat" | "weekly" | "monthly">("chat");

  const [userPreferences, setUserPreferences] = useState<UserCoachPreferences>(() => {
    const saved = localStorage.getItem("workout_ai_coach_preferences");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          return {
            dislikedExercises: Array.isArray(parsed.dislikedExercises) ? parsed.dislikedExercises : [],
            equipmentAccess: parsed.equipmentAccess || "Full Gym",
            maxDurationMins: typeof parsed.maxDurationMins === "number" ? parsed.maxDurationMins : 60
          };
        }
      } catch {}
    }
    return {
      dislikedExercises: [],
      equipmentAccess: "Full Gym",
      maxDurationMins: 60
    };
  });
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const [dislikedInput, setDislikedInput] = useState("");
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    return "Notification" in window && Notification.permission === "granted";
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem("workout_ai_chat_history");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {}
    }
    return [
      {
        id: "init-1",
        sender: "coach",
        text: `Hey ${profile?.name || "there"}! I'm your AI Personal Coach (${profile?.coachName || "GymBro AI"}). I have full visibility into your workout logs, sets, reps, and nutrition. How can I help you reach your goals today?`,
        timestamp: "Just now"
      }
    ];
  });

  const [inputMessage, setInputMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [importedIndices, setImportedIndices] = useState<Record<string, boolean>>({});
  const [loggedMealIndices, setLoggedMealIndices] = useState<Record<string, boolean>>({});
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  const [weeklyLoading, setWeeklyLoading] = useState(false);
  const [weeklyError, setWeeklyError] = useState("");
  const [weeklyReview, setWeeklyReview] = useState<WeeklyReviewData | null>(() => {
    const saved = localStorage.getItem("workout_weekly_review");
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === "object" && parsed.data ? parsed.data : null;
    } catch { return null; }
  });
  const [weeklyReviewDate, setWeeklyReviewDate] = useState<string | null>(() => {
    const saved = localStorage.getItem("workout_weekly_review");
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === "object" && parsed.generatedAt ? parsed.generatedAt : null;
    } catch { return null; }
  });

  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlyError, setMonthlyError] = useState("");
  const [monthlyReview, setMonthlyReview] = useState<MonthlyReviewData | null>(() => {
    const saved = localStorage.getItem("workout_monthly_review");
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === "object" && parsed.data ? parsed.data : null;
    } catch { return null; }
  });
  const [monthlyReviewDate, setMonthlyReviewDate] = useState<string | null>(() => {
    const saved = localStorage.getItem("workout_monthly_review");
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === "object" && parsed.generatedAt ? parsed.generatedAt : null;
    } catch { return null; }
  });

  // Background notifications check on mount
  useEffect(() => {
    checkAndAlertInactivity(history);
    checkAndAlertLowProtein((todayCalorieLog as any)?.totalProtein || 0, (profile as any)?.targetProtein || 160);
  }, [history, todayCalorieLog, (profile as any)?.targetProtein]);

  const handleToggleNotifications = async () => {
    const granted = await requestNotificationPermission();
    setNotificationsEnabled(granted);
    if (granted) {
      sendLocalNotification(
        "🔔 AI Coach Notifications Active",
        "You will now receive proactive alerts for missed workouts, protein targets, and exercise plateaus!"
      );
    }
  };

  const saveUserPreferences = (newPrefs: UserCoachPreferences) => {
    setUserPreferences(newPrefs);
    localStorage.setItem("workout_ai_coach_preferences", JSON.stringify(newPrefs));
  };

  React.useEffect(() => {
    if (activeTab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, loading, activeTab]);

  const saveChatHistory = (messages: ChatMessage[]) => {
    setChatMessages(messages);
    localStorage.setItem("workout_ai_chat_history", JSON.stringify(messages));
  };

  const handleClearChat = () => {
    const resetList: ChatMessage[] = [
      {
        id: "init-" + Date.now(),
        sender: "coach",
        text: `Conversation reset! Fresh consultation ready. How can I help your training today, ${profile.name || "friend"}?`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      }
    ];
    saveChatHistory(resetList);
  };

  const weeklyStats = useMemo(() => {
    const now = new Date();
    const day = now.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() + diff);
    weekStart.setHours(0, 0, 0, 0);

    const safeHistory = Array.isArray(history) ? history : [];
    const safeExercises = Array.isArray(exercises) ? exercises : [];
    const safePRs = Array.isArray(personalRecords) ? personalRecords : [];
    const safeGoals = Array.isArray(goals) ? goals : [];

    const thisWeek = safeHistory.filter(s => s && s.isCompleted && s.endedAt && new Date(s.endedAt) >= weekStart);
    const totalVolume = thisWeek.reduce((t, s) =>
      t + (Array.isArray(s?.exercises) ? s.exercises : []).reduce((et, ex) =>
        et + (Array.isArray(ex?.sets) ? ex.sets : []).reduce((st, set) => st + ((set?.weight || 0) * (set?.reps || 0)), 0), 0), 0);
    const totalMins = Math.round(thisWeek.reduce((t, s) => t + (s?.durationSeconds || 0), 0) / 60);
    const weekPRs = safePRs.filter(pr => pr && pr.date && new Date(pr.date) >= weekStart);
    const muscleMap: Record<string, number> = {};
    const subMuscleMap: Record<string, number> = {};
    thisWeek.forEach(s => {
      (Array.isArray(s?.exercises) ? s.exercises : []).forEach(se => {
        if (!se) return;
        const ex = safeExercises.find(e => e && String(e.id) === String(se.exerciseId));
        const cat = ex ? String(ex.category || "Other") : "Other";
        const sub = ex?.subcategory || "General";
        const subKey = Array.isArray(sub) ? sub.join(", ") : String(sub);
        const setLen = Array.isArray(se.sets) ? se.sets.length : 0;
        muscleMap[cat] = (muscleMap[cat] || 0) + setLen;
        subMuscleMap[subKey] = (subMuscleMap[subKey] || 0) + setLen;
      });
    });
    let score: any = { score: 75, grade: "B+", gradeColor: "text-blue-600" };
    try {
      if (typeof calculatePerformanceScore === "function") {
        const calculated = calculatePerformanceScore(safeHistory, safeGoals, (weeklyPlanner || {}) as any);
        if (calculated) score = calculated;
      }
    } catch (e) {
      console.error("Score error:", e);
    }
    const endOfWeek = new Date(weekStart);
    endOfWeek.setDate(weekStart.getDate() + 6);
    const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const weekLabel = `${fmt(weekStart)} – ${fmt(endOfWeek)}`;
    return { thisWeek, totalVolume: Math.round(totalVolume), totalMins, weekPRs, muscleMap, subMuscleMap, score, weekLabel };
  }, [history, exercises, personalRecords, goals, weeklyPlanner]);

  const monthlyStats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now);
    monthStart.setDate(now.getDate() - 30);
    monthStart.setHours(0, 0, 0, 0);

    const safeHistory = Array.isArray(history) ? history : [];
    const safeExercises = Array.isArray(exercises) ? exercises : [];
    const safePRs = Array.isArray(personalRecords) ? personalRecords : [];
    const safeGoals = Array.isArray(goals) ? goals : [];

    const thisMonth = safeHistory.filter(s => s && s.isCompleted && s.endedAt && new Date(s.endedAt) >= monthStart);
    const totalVolume = thisMonth.reduce((t, s) =>
      t + (Array.isArray(s?.exercises) ? s.exercises : []).reduce((et, ex) =>
        et + (Array.isArray(ex?.sets) ? ex.sets : []).reduce((st, set) => st + ((set?.weight || 0) * (set?.reps || 0)), 0), 0), 0);
    const totalMins = Math.round(thisMonth.reduce((t, s) => t + (s?.durationSeconds || 0), 0) / 60);
    const monthPRs = safePRs.filter(pr => pr && pr.date && new Date(pr.date) >= monthStart);
    const muscleMap: Record<string, number> = {};
    const subMuscleMap: Record<string, number> = {};
    thisMonth.forEach(s => {
      (Array.isArray(s?.exercises) ? s.exercises : []).forEach(se => {
        if (!se) return;
        const ex = safeExercises.find(e => e && String(e.id) === String(se.exerciseId));
        const cat = ex ? String(ex.category || "Other") : "Other";
        const sub = ex?.subcategory || "General";
        const subKey = Array.isArray(sub) ? sub.join(", ") : String(sub);
        const setLen = Array.isArray(se.sets) ? se.sets.length : 0;
        muscleMap[cat] = (muscleMap[cat] || 0) + setLen;
        subMuscleMap[subKey] = (subMuscleMap[subKey] || 0) + setLen;
      });
    });
    let score: any = { score: 75, grade: "B+", gradeColor: "text-blue-600" };
    try {
      if (typeof calculatePerformanceScore === "function") {
        const calculated = calculatePerformanceScore(safeHistory, safeGoals, (weeklyPlanner || {}) as any);
        if (calculated) score = calculated;
      }
    } catch (e) {
      console.error("Score error:", e);
    }
    const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const monthLabel = `${fmt(monthStart)} – ${fmt(now)}`;
    return { thisMonth, totalVolume: Math.round(totalVolume), totalMins, monthPRs, muscleMap, subMuscleMap, score, monthLabel };
  }, [history, exercises, personalRecords, goals, weeklyPlanner]);

  const fullWorkoutContext = useMemo(() => {
    const safeProfile = profile || { name: "", height: 175, weight: 70, heightUnit: "cm", weightUnit: "kg", fitnessGoal: "General", gender: "Male", isCompleted: false };
    const safeHistory = Array.isArray(history) ? history : [];
    const safeExercises = Array.isArray(exercises) ? exercises : [];
    const safePRs = Array.isArray(personalRecords) ? personalRecords : [];
    const safeGoals = Array.isArray(goals) ? goals : [];
    const safeDisliked = Array.isArray(userPreferences?.dislikedExercises) ? userPreferences.dislikedExercises : [];

    const profSummary = `- Name: ${safeProfile.name || "User"}
- Weight: ${safeProfile.weight || "N/A"} ${safeProfile.weightUnit || "kg"}
- Primary Goal: ${safeProfile.fitnessGoal || "Muscle Gain"}`;

    const prefsSummary = `- Disliked Exercises: ${safeDisliked.length > 0 ? safeDisliked.join(", ") : "None (User hasn't marked any)"}
- Available Equipment: ${userPreferences?.equipmentAccess || "Full Gym"}
- Max Session Duration Limit: ${userPreferences?.maxDurationMins || 60} minutes`;

    const muscleBreakdown = Object.entries(weeklyStats.muscleMap || {})
      .map(([cat, count]) => `${cat}: ${count} sets`)
      .join(", ");
    const weeklySummary = `- Completed Sessions This Week: ${weeklyStats.thisWeek?.length || 0}
- Total Weekly Volume: ${weeklyStats.totalVolume || 0} ${safeProfile.weightUnit || "kg"}
- Total Weekly Time: ${weeklyStats.totalMins || 0} mins
- Muscle Group Sets (This Week): ${muscleBreakdown || "No sets logged yet"}
- New PRs This Week: ${(weeklyStats.weekPRs && weeklyStats.weekPRs.length > 0) ? weeklyStats.weekPRs.map(p => `${p?.exerciseName}: ${p?.weight}${safeProfile.weightUnit || "kg"}`).join(", ") : "None"}`;

    const monthlySummary = `- Completed Sessions (Last 30 Days): ${monthlyStats.thisMonth?.length || 0}
- Total Monthly Volume: ${monthlyStats.totalVolume || 0} ${safeProfile.weightUnit || "kg"}
- Total Monthly Time: ${monthlyStats.totalMins || 0} mins
- Monthly PRs: ${(monthlyStats.monthPRs && monthlyStats.monthPRs.length > 0) ? monthlyStats.monthPRs.map(p => `${p?.exerciseName}: ${p?.weight}${safeProfile.weightUnit || "kg"}`).join(", ") : "None"}`;

    const recentCompletedSessions = safeHistory
      .filter(s => s && s.isCompleted && s.endedAt)
      .slice(-8)
      .reverse();

    const formattedSessions = recentCompletedSessions.map(session => {
      const dateStr = session.endedAt ? new Date(session.endedAt).toLocaleDateString([], { month: "short", day: "numeric" }) : "Recent";
      const durationMins = Math.round((session.durationSeconds || 0) / 60);
      const exList = (Array.isArray(session.exercises) ? session.exercises : []).map(se => {
        if (!se) return "";
        const exObj = safeExercises.find(e => e && String(e.id) === String(se.exerciseId));
        const exName = exObj ? exObj.name : `Exercise #${se.exerciseId}`;
        const setDetails = (Array.isArray(se.sets) ? se.sets : []).map((st: any, i) => 
          `Set ${i + 1}: ${st?.weight || 0}${safeProfile.weightUnit || "kg"} x ${st?.reps || 0} reps${st?.isPR ? " (PR!)" : ""}`
        ).join("; ");
        return `    * ${exName}: [${setDetails}]`;
      }).filter(Boolean).join("\n");
      return `  • ${dateStr} - "${session.name || "Workout"}" (${durationMins} mins):\n${exList || "    * No exercises logged"}`;
    }).join("\n");

    const prLeaderboard = safePRs.length > 0
      ? safePRs.map(p => `- ${p?.exerciseName || "PR"}: ${p?.weight || 0}${safeProfile.weightUnit || "kg"} (${p?.reps || 0} reps)`).join("\n")
      : "- No personal records logged yet";

    const goalsSummary = safeGoals.length > 0
      ? safeGoals.map(g => `- ${g?.type || "Goal"} (${g?.currentValue || 0}/${g?.targetValue || 0})`).join("\n")
      : "- No active goals set";

    return `=== USER FITNESS CONTEXT & WORKOUT HISTORY ===
[Profile]
${profSummary}

[Persistent Coach Preferences & Exclusions]
${prefsSummary}

[Weekly Aggregates]
${weeklySummary}

[30-Day Monthly Aggregates]
${monthlySummary}

[Recent Workout Sessions (Detailed Sets & Reps)]
${formattedSessions || "No completed workout sessions logged yet."}

[Personal Records Leaderboard]
${prLeaderboard}

[Active Goals]
${goalsSummary}`;
  }, [profile, history, exercises, personalRecords, goals, weeklyStats, monthlyStats, userPreferences]);

  const handleSendMessage = async (textOverride?: string) => {
    const promptText = (textOverride || inputMessage).trim();
    if (!promptText || loading) return;
    const timeNow = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatMessage = { id: "msg-" + Date.now(), sender: "user", text: promptText, timestamp: timeNow };
    const updatedHistory = [...chatMessages, userMsg];
    saveChatHistory(updatedHistory);
    if (!textOverride) setInputMessage("");
    setLoading(true);
    setError("");
    try {
      const cName = profile.coachName || "GymBro AI";
      const cPers = profile.coachPersonality || "Casual";
      let personalityInstruction = "";
      switch (cPers) {
        case "Encouraging": personalityInstruction = "You are a warm, encouraging, and empathetic fitness coach. Celebrate wins and build confidence."; break;
        case "Tough Love": personalityInstruction = "You are a high-energy, tough-love Gym Bro coach. Use gym slang, demand consistency, and push hard!"; break;
        case "Scientific": personalityInstruction = "You are an evidence-based sports science coach. Use technical hypertrophy and biomechanics principles."; break;
        case "Casual": default: personalityInstruction = "You are a relaxed, friendly gym buddy. Give down-to-earth, practical gym advice."; break;
      }
      const systemInstructionText = `Your name is ${cName}. You are an elite personal trainer and gym coach.
${personalityInstruction}

${fullWorkoutContext}

You have full visibility into the user's logged workouts, detailed sets/reps, PRs, and persistent preferences (disliked exercises & equipment limits). NEVER recommend exercises listed under Disliked Exercises or unavailable equipment.

Answer the user's questions clearly, naturally, and conversationally.
If you recommend a workout routine, format the message text clearly AND include a JSON block inside \`\`\`json markdown containing recommendedRoutines with array of routine objects (name, description, exercises: [{ name, category, sets, reps, targetWeight, rest }]).

If the user asks to start a workout, log a meal (e.g. "I ate 3 rotis and dal"), simulate a scenario ("what if I walk 10k steps?"), or swap an exercise, ALSO include an actionPayload inside the \`\`\`json block:
- For starting workout: {"actionPayload": {"type": "START_WORKOUT", "routine": {"name": "...", "exercises": [...]}}}
- For food/nutrition: {"actionPayload": {"type": "LOG_NUTRITION", "nutrition": {"foodName": "...", "calories": 450, "protein": 30, "carbs": 50, "fat": 12}}}
- For scenario calculation ("what if"): {"actionPayload": {"type": "SCENARIO_CARD", "scenario": {"title": "...", "description": "...", "timelineWeeks": 14, "weeklyImpact": "..."}}}

${buildActivitySummary()}`;

      const contentsPayload = updatedHistory.slice(-12).map((msg) => ({
        role: msg.sender === "user" ? "user" : "model",
        parts: [{ text: msg.text }]
      }));
      const data = await callGeminiApiForAICoach(
        { contents: contentsPayload, systemInstruction: { parts: [{ text: systemInstructionText }] } }
      );
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("Empty response from AI Coach.");
      let cleanText = rawText;
      let parsedRoutines: ChatMessage["recommendedRoutines"] = undefined;
      let parsedAction: ChatActionPayload | undefined = undefined;

      const jsonMatch = rawText.match(/```json\s*([\s\S]*?)\s*```/i);
      if (jsonMatch && jsonMatch[1]) {
        try {
          const parsedData = JSON.parse(jsonMatch[1].trim());
          if (parsedData.recommendedRoutines && Array.isArray(parsedData.recommendedRoutines)) {
            parsedRoutines = parsedData.recommendedRoutines;
          } else if (parsedData.recommendedRoutine) {
            parsedRoutines = [parsedData.recommendedRoutine];
          }
          if (parsedData.actionPayload) {
            parsedAction = parsedData.actionPayload;
          }
          cleanText = rawText.replace(/```json\s*[\s\S]*?\s*```/gi, "").trim();
        } catch (e) {}
      }
      const coachMsg: ChatMessage = {
        id: "msg-" + (Date.now() + 1),
        sender: "coach",
        text: cleanText || "Here is your guidance!",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        recommendedRoutines: parsedRoutines,
        actionPayload: parsedAction
      };
      saveChatHistory([...updatedHistory, coachMsg]);
    } catch (err: any) {
      setError(err.message || "Failed to reach AI Coach.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateWeeklyReview = async () => {
    setWeeklyLoading(true);
    setWeeklyError("");
    try {
      const prompt = `Analyze the user's real training data below and generate a weekly training review in this exact JSON format:

${fullWorkoutContext}

JSON output requirements:
{
  "headline": "One punchy sentence summarizing this week based on logged data",
  "overallVerdict": "2-3 sentences of honest assessment based on actual volume and completed workouts",
  "topAchievement": "Biggest win this week",
  "muscleGroupAnalysis": [{ "group": "Chest", "setsThisWeek": 12, "assessment": "Good volume" }],
  "nextWeekRecommendations": ["3 specific tips"],
  "motivationalMessage": "Personalized closing message"
}`;
      const data = await callGeminiApiForAICoach(
        { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } }
      );
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("Empty response from Gemini.");
      let cleaned = rawText.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(json)?\s*/i, "").replace(/\s*```$/, "");
      }
      const parsed: WeeklyReviewData = JSON.parse(cleaned.trim());
      const now = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
      setWeeklyReview(parsed);
      setWeeklyReviewDate(now);
      localStorage.setItem("workout_weekly_review", JSON.stringify({ data: parsed, generatedAt: now }));
    } catch (err: any) {
      setWeeklyError(err.message || "Failed to generate weekly review.");
    } finally {
      setWeeklyLoading(false);
    }
  };

  const handleGenerateMonthlyReview = async () => {
    setMonthlyLoading(true);
    setMonthlyError("");
    try {
      const prompt = `Analyze the user's 30-day training data below and generate a monthly training review in this exact JSON format:

${fullWorkoutContext}

JSON output requirements:
{
  "headline": "Punchy summary of monthly performance",
  "monthlySummary": "3-4 sentences of deep technical analysis based on logged workouts & volume",
  "strengthsCard": "1-2 sentences on strengths",
  "improvementsCard": "1-2 sentences on areas to improve",
  "volumeTrendAnalysis": "1-2 sentences on volume trends",
  "bodyStatsVerdict": "Brief body stats verdict",
  "goalsMilestones": ["3 specific goals achieved"],
  "nextMonthBlueprint": ["4 high-level strategy points"],
  "motivationalQuote": "Motivational quote"
}`;
      const data = await callGeminiApiForAICoach(
        { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } }
      );
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("Empty response from Gemini.");
      let cleaned = rawText.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(json)?\s*/i, "").replace(/\s*```$/, "");
      }
      const parsed: MonthlyReviewData = JSON.parse(cleaned.trim());
      const nowStr = new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" });
      setMonthlyReview(parsed);
      setMonthlyReviewDate(nowStr);
      localStorage.setItem("workout_monthly_review", JSON.stringify({ data: parsed, generatedAt: nowStr }));
    } catch (err: any) {
      setMonthlyError(err.message || "Failed to generate monthly review.");
    } finally {
      setMonthlyLoading(false);
    }
  };

  // Import AI Routine to custom templates
  const handleImportRoutine = (routine: any, importKey: string) => {
    if (!routine) return;

    // Convert exercises into proper template structures
    const exercisesList = Array.isArray(routine.exercises) ? routine.exercises : [];
    const templateExercises = exercisesList.map(ex => {
      const cleanExName = (ex.name || "").toLowerCase();
      let matchedEx = exercises.find(
        e => e.name.toLowerCase() === cleanExName || 
             cleanExName.includes(e.name.toLowerCase()) ||
             e.name.toLowerCase().includes(cleanExName)
      );

      let exerciseId: number | string;
      if (matchedEx) {
        exerciseId = matchedEx.id;
      } else {
        const existingCustom = exercises.find(e => e.name.toLowerCase() === cleanExName);
        if (existingCustom) {
          exerciseId = existingCustom.id;
        } else {
          let category: any = "Other";
          const aiCat = ex.category ? String(ex.category).trim() : "";
          const validCategories = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio", "Other"];
          const matchedCategory = validCategories.find(c => c.toLowerCase() === aiCat.toLowerCase());
          if (matchedCategory) {
            category = matchedCategory;
          } else if (cleanExName.includes("chest") || cleanExName.includes("bench") || cleanExName.includes("pushup") || cleanExName.includes("fly")) {
            category = "Chest";
          } else if (cleanExName.includes("row") || cleanExName.includes("pull") || cleanExName.includes("deadlift") || cleanExName.includes("back")) {
            category = "Back";
          } else if (cleanExName.includes("squat") || cleanExName.includes("leg") || cleanExName.includes("calf") || cleanExName.includes("quad") || cleanExName.includes("hamstring") || cleanExName.includes("lunge")) {
            category = "Legs";
          } else if (cleanExName.includes("press") && (cleanExName.includes("shoulder") || cleanExName.includes("military") || cleanExName.includes("overhead"))) {
            category = "Shoulders";
          } else if (cleanExName.includes("curl") || cleanExName.includes("tricep") || cleanExName.includes("bicep") || cleanExName.includes("extension") || cleanExName.includes("dip")) {
            category = "Arms";
          } else if (cleanExName.includes("crunch") || cleanExName.includes("plank") || cleanExName.includes("abs") || cleanExName.includes("core")) {
            category = "Core";
          } else if (cleanExName.includes("run") || cleanExName.includes("cardio") || cleanExName.includes("cycle") || cleanExName.includes("bike") || cleanExName.includes("treadmill")) {
            category = "Cardio";
          }

          let equipment: any = EquipmentId.Other;
          if (cleanExName.includes("barbell")) {
            equipment = EquipmentId.Barbell;
          } else if (cleanExName.includes("dumbbell")) {
            equipment = EquipmentId.Dumbbell;
          } else if (cleanExName.includes("cable")) {
            equipment = EquipmentId.Cable;
          } else if (cleanExName.includes("machine")) {
            equipment = EquipmentId.Machine;
          } else if (cleanExName.includes("bodyweight") || cleanExName.includes("pushup") || cleanExName.includes("pullup") || (cleanExName.includes("squat") && !cleanExName.includes("barbell"))) {
            equipment = EquipmentId.Bodyweight;
          }

          exerciseId = addCustomExercise({
            name: ex.name || "Custom Exercise",
            category,
            equipment,
            difficulty: "Intermediate",
            instructions: ["AI generated exercise. Follow guidance for proper form."]
          } as any);
        }
      }

      let restSecs = 90;
      const restStr = String(ex.rest || "").toLowerCase();
      if (restStr.includes("ms") || parseInt(restStr) > 1000) {
        const val = parseInt(restStr);
        restSecs = isNaN(val) ? 90 : Math.round(val / 1000);
      } else if (restStr.includes("min")) {
        const val = parseFloat(restStr);
        restSecs = isNaN(val) ? 120 : Math.round(val * 60);
      } else {
        const val = parseInt(restStr);
        restSecs = isNaN(val) ? 90 : val;
      }

      if (restSecs > 300 || restSecs <= 0) {
        restSecs = 90;
      }

      const repsNum = parseInt(ex.reps) || 10;
      const weightNum = parseFloat(ex.targetWeight) || 0;

      const setsArray = Array.from({ length: Math.max(1, parseInt(ex.sets) || 3) }).map(() => ({
        id: "set-" + Math.random().toString(36).substring(2, 9),
        reps: repsNum,
        weight: weightNum,
        restSeconds: restSecs
      }));

      return {
        exerciseId,
        sets: setsArray
      };
    });

    saveTemplate({
      id: "template-ai-" + Date.now().toString(),
      name: routine.name || "AI Routine",
      description: routine.description || "Routine imported from AI Coach consultation",
      exercises: templateExercises,
      createdAt: new Date().toISOString()
    });

    setImportedIndices(prev => ({ ...prev, [importKey]: true }));
  };

  const renderSafeText = (val: any): string => {
    if (val === null || val === undefined) return "";
    if (typeof val === "string") return val;
    if (typeof val === "object") {
      if (Array.isArray(val)) {
        return val.map(item => typeof item === "object" ? JSON.stringify(item) : String(item)).join("\n");
      }
      if (val.text) return String(val.text);
      if (val.message) return String(val.message);
      if (val.quote) return String(val.quote);
      return JSON.stringify(val);
    }
    return String(val);
  };

  return (
    <div className="space-y-6" id="ai-coach-container">
      {/* Sticky Top Options Bar (No screen overflow) */}
      <div className="sticky top-0 bg-white/95 backdrop-blur-md pb-2 pt-1 border-b border-slate-100 z-30 w-full overflow-x-auto scrollbar-none" id="ai-coach-top-options-bar">
        <div className="flex items-center bg-slate-100/90 rounded-xl p-1 w-max sm:w-fit shrink-0" id="ai-coach-tab-switcher">
          <button
            onClick={() => setActiveTab("chat")}
            className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all whitespace-nowrap ${
              activeTab === "chat"
                ? "bg-white text-slate-800 shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
            id="ai-chat-tab-btn"
          >
            AI Chat
          </button>
          <button
            onClick={() => setActiveTab("weekly")}
            className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all flex items-center space-x-1 whitespace-nowrap ${
              activeTab === "weekly"
                ? "bg-white text-slate-800 shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
            id="ai-weekly-tab-btn"
          >
            <Calendar className="h-3 w-3" />
            <span>Weekly Review</span>
          </button>
          <button
            onClick={() => setActiveTab("monthly")}
            className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-all flex items-center space-x-1 whitespace-nowrap ${
              activeTab === "monthly"
                ? "bg-white text-slate-800 shadow-xs"
                : "text-slate-500 hover:text-slate-700"
            }`}
            id="ai-monthly-tab-btn"
          >
            <Award className="h-3 w-3" />
            <span>Monthly Review</span>
          </button>
        </div>
      </div>

      {/* ── WEEKLY REVIEW TAB ── */}
      {activeTab === "weekly" && (
        <motion.div
          key="weekly-tab"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
          id="weekly-review-panel"
        >
          {/* Stats Overview Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Workouts",   value: weeklyStats.thisWeek.length,                                         icon: Activity,  color: "text-blue-600",    bg: "bg-blue-50" },
              { label: "Volume",     value: `${weeklyStats.totalVolume.toLocaleString()} ${profile.weightUnit}`, icon: BarChart3, color: "text-violet-600",  bg: "bg-violet-50" },
              { label: "Train Time", value: `${weeklyStats.totalMins} min`,                                      icon: Clock,     color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "New PRs",    value: weeklyStats.weekPRs.length,                                          icon: Zap,       color: "text-amber-600",   bg: "bg-amber-50" },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className="bg-white border border-slate-100 rounded-xl p-3 shadow-sm text-center">
                <div className={`inline-flex p-1.5 ${bg} rounded-lg mb-1.5`}>
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
                <div className="font-black text-slate-800 text-sm">{value}</div>
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{label}</div>
              </div>
            ))}
          </div>

          {/* Performance Score Mini row */}
          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Week Performance</span>
              <span className="text-xs font-semibold text-slate-500 mt-0.5 block">{weeklyStats.weekLabel}</span>
            </div>
            <div className="flex items-center space-x-3">
              {Object.entries(weeklyStats.muscleMap).slice(0, 4).map(([group, sets]) => (
                <div key={group} className="text-center hidden sm:block">
                  <div className="text-xs font-black text-slate-700">{sets}</div>
                  <div className="text-[9px] text-slate-400 font-semibold">{String(group).slice(0, 4)}</div>
                </div>
              ))}
              <div className={`text-2xl font-black ${weeklyStats.score.gradeColor}`}>
                {weeklyStats.score.grade}
              </div>
            </div>
          </div>

          {/* Algorithmic Behavioral Pattern Cards */}
          <BehavioralPatternCard />

          {/* Generate Button */}
          {!weeklyReview && !weeklyLoading && (
            <div className="bg-gradient-to-br from-indigo-900 to-slate-900 rounded-2xl p-6 text-white text-center space-y-4 border border-indigo-500/20">
              <div className="inline-flex p-3 bg-indigo-500/20 rounded-2xl border border-indigo-500/30">
                <BrainCircuit className="h-8 w-8 text-indigo-300" />
              </div>
              <div>
                <h3 className="font-extrabold text-base tracking-tight">Generate This Week's AI Review</h3>
                <p className="text-indigo-300 text-xs mt-1 leading-relaxed max-w-xs mx-auto">
                  AI will analyze your {weeklyStats.thisWeek.length} workout{weeklyStats.thisWeek.length !== 1 ? "s" : ""}, {weeklyStats.totalVolume.toLocaleString()} {profile.weightUnit} volume, and muscle group balance to write a personalized coaching review.
                </p>
              </div>
              <button
                onClick={handleGenerateWeeklyReview}
                disabled={weeklyStats.thisWeek.length === 0}
                className="px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white font-extrabold text-xs rounded-xl shadow transition-all active:scale-95 inline-flex items-center space-x-2"
                id="generate-weekly-review-btn"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{weeklyStats.thisWeek.length === 0 ? "No Workouts This Week" : "Generate Weekly Review"}</span>
              </button>
            </div>
          )}

          {/* Loading state */}
          {weeklyLoading && (
            <div className="bg-white border border-slate-100 rounded-2xl p-12 text-center space-y-4">
              <motion.div
                className="inline-flex h-12 w-12 bg-gradient-to-tr from-indigo-500 to-violet-600 rounded-2xl items-center justify-center"
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              >
                <RefreshCw className="h-6 w-6 text-white" />
              </motion.div>
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Generating Your Weekly Review...</h3>
                <p className="text-slate-400 text-xs mt-1">AI is reviewing your training data and writing your report.</p>
              </div>
            </div>
          )}

          {/* Error state */}
          {weeklyError && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-5 text-center space-y-2">
              <HelpCircle className="h-6 w-6 text-red-500 mx-auto" />
              <p className="text-red-800 text-xs font-semibold">{weeklyError}</p>
            </div>
          )}

          {/* Weekly Review Report */}
          {weeklyReview && !weeklyLoading && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4"
              id="weekly-review-report"
            >
              {/* Headline card */}
              <div className="relative bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 overflow-hidden border border-indigo-500/20">
                <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-indigo-500/15 blur-2xl" />
                <div className="absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-violet-500/15 blur-2xl" />
                <div className="relative z-10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-indigo-300 uppercase tracking-widest">
                      Week of {weeklyStats.weekLabel}
                    </span>
                    {weeklyReviewDate && (
                      <span className="text-[9px] text-slate-500 font-medium">Generated {weeklyReviewDate}</span>
                    )}
                  </div>
                  <h2 className="text-xl font-black tracking-tight text-white">{weeklyReview.headline}</h2>
                  <p className="text-indigo-200 text-xs leading-relaxed font-medium">{weeklyReview.overallVerdict}</p>
                </div>
              </div>

              {/* Top Achievement */}
              <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-start space-x-3">
                <div className="p-2 bg-amber-50 rounded-xl shrink-0">
                  <Zap className="h-4 w-4 text-amber-500 fill-amber-400" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Top Achievement</span>
                  <p className="text-sm font-bold text-slate-800 mt-1 leading-snug">{weeklyReview.topAchievement}</p>
                </div>
              </div>

              {/* Muscle Group Analysis */}
              {weeklyReview.muscleGroupAnalysis && weeklyReview.muscleGroupAnalysis.length > 0 && (
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Muscle Group Breakdown</span>
                  <div className="space-y-2.5">
                    {weeklyReview.muscleGroupAnalysis.map((item, idx) => (
                      <div key={idx} className="flex items-start space-x-3">
                        <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${item.setsThisWeek > 0 ? "bg-emerald-500" : "bg-rose-400"}`} />
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-extrabold text-slate-800">{item.group}</span>
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              item.setsThisWeek > 0
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                                : "bg-rose-50 text-rose-700 border border-rose-100"
                            }`}>
                              {item.setsThisWeek > 0 ? `${item.setsThisWeek} sets` : "Skipped"}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 font-medium mt-0.5 leading-snug">{item.assessment}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next Week Recommendations */}
              {weeklyReview.nextWeekRecommendations && weeklyReview.nextWeekRecommendations.length > 0 && (
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Next Week's Game Plan</span>
                  <ul className="space-y-2">
                    {weeklyReview.nextWeekRecommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start space-x-2 text-xs text-slate-700 font-medium">
                        <CheckCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Motivational closing */}
              <div className="bg-slate-900 text-white rounded-2xl p-4 text-center italic text-xs font-semibold leading-relaxed border border-slate-800">
                "{weeklyReview.motivationalMessage}"
              </div>

              {/* Regenerate button */}
              <button
                onClick={handleGenerateWeeklyReview}
                disabled={weeklyLoading}
                className="w-full py-2.5 flex items-center justify-center space-x-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-all"
                id="regenerate-weekly-review-btn"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate Review</span>
              </button>
            </motion.div>
          )}
        </motion.div>
      )}

      {/* ── MONTHLY REVIEW TAB ── */}
      {activeTab === "monthly" && (
        <motion.div
          key="monthly-tab"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
          id="monthly-review-panel"
        >
          {/* Monthly Stats Overview Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Month Workouts", value: monthlyStats.thisMonth.length,                                         icon: Activity,  color: "text-indigo-600",  bg: "bg-indigo-50" },
              { label: "Month Volume",   value: `${monthlyStats.totalVolume.toLocaleString()} ${profile.weightUnit}`, icon: BarChart3, color: "text-purple-600",  bg: "bg-purple-50" },
              { label: "Total Mins",     value: `${monthlyStats.totalMins} min`,                                       icon: Clock,     color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "New PRs",        value: monthlyStats.monthPRs.length,                                          icon: Zap,       color: "text-amber-600",   bg: "bg-amber-50" },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className="bg-white border border-slate-100 rounded-xl p-3 shadow-sm text-center">
                <div className={`inline-flex p-1.5 ${bg} rounded-lg mb-1.5`}>
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
                <div className="font-black text-slate-800 text-sm">{value}</div>
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{label}</div>
              </div>
            ))}
          </div>

          {/* Muscle distribution summary */}
          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Month Muscle Focus</span>
              <span className="text-xs font-semibold text-slate-500 mt-0.5 block">{monthlyStats.monthLabel}</span>
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              {Object.entries(monthlyStats.muscleMap).map(([group, sets]) => (
                <div key={group} className="text-center bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                  <div className="text-xs font-black text-slate-800">{sets} sets</div>
                  <div className="text-[9px] text-slate-400 font-bold uppercase">{group}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          {!monthlyReview && !monthlyLoading && (
            <div className="bg-gradient-to-br from-slate-900 to-indigo-950 rounded-2xl p-6 text-white text-center space-y-4 border border-indigo-500/20">
              <div className="inline-flex p-3 bg-indigo-500/20 rounded-2xl border border-indigo-500/30">
                <Award className="h-8 w-8 text-indigo-300 animate-pulse" />
              </div>
              <div>
                <h3 className="font-extrabold text-base tracking-tight">Generate 30-Day Training Review</h3>
                <p className="text-indigo-300 text-xs mt-1 leading-relaxed max-w-xs mx-auto">
                  Analyze long-term progressive overload cycles, volume trends, and muscle symmetry over the past 30 days to build a custom macro report.
                </p>
              </div>
              <button
                onClick={handleGenerateMonthlyReview}
                disabled={monthlyStats.thisMonth.length === 0}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-extrabold text-xs rounded-xl shadow transition-all active:scale-95 inline-flex items-center space-x-2"
                id="generate-monthly-review-btn"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{monthlyStats.thisMonth.length === 0 ? "No Workouts This Month" : "Generate Monthly Review"}</span>
              </button>
            </div>
          )}

          {/* Loading state */}
          {monthlyLoading && (
            <div className="bg-white border border-slate-100 rounded-2xl p-12 text-center space-y-4">
              <motion.div
                className="inline-block h-12 w-12 bg-gradient-to-tr from-indigo-500 to-violet-600 rounded-2xl flex items-center justify-center shadow"
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              >
                <RefreshCw className="h-6 w-6 text-white" />
              </motion.div>
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Analyzing 30-Day Training Volume...</h3>
                <p className="text-slate-400 text-xs mt-1">AI Coach is compiling your monthly highlights and progressive overload charts.</p>
              </div>
            </div>
          )}

          {/* Error state */}
          {monthlyError && (
            <div className="bg-red-50 border border-red-100 rounded-2xl p-5 text-center space-y-2">
              <HelpCircle className="h-6 w-6 text-red-500 mx-auto" />
              <p className="text-red-800 text-xs font-semibold">{monthlyError}</p>
            </div>
          )}

          {/* Monthly Review Report */}
          {monthlyReview && !monthlyLoading && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-4"
              id="monthly-review-report"
            >
              {/* Headline card */}
              <div className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-6 overflow-hidden border border-indigo-500/20">
                <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-indigo-500/15 blur-2xl" />
                <div className="absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-violet-500/15 blur-2xl" />
                <div className="relative z-10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-indigo-300 uppercase tracking-widest bg-white/5 border border-white/10 px-2 py-0.5 rounded">
                      30-Day Macro Review
                    </span>
                    {monthlyReviewDate && (
                      <span className="text-[9px] text-slate-500 font-medium">Month: {monthlyReviewDate}</span>
                    )}
                  </div>
                  <h2 className="text-xl font-black tracking-tight text-white leading-tight">
                    {monthlyReview.headline}
                  </h2>
                  <p className="text-indigo-200 text-xs leading-relaxed font-medium">
                    {monthlyReview.monthlySummary}
                  </p>
                </div>
              </div>

              {/* Strengths & Improvements Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-start space-x-3">
                  <div className="p-2 bg-emerald-50 rounded-xl shrink-0">
                    <Zap className="h-4 w-4 text-emerald-500 fill-emerald-400" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Month Strength</span>
                    <p className="text-xs font-bold text-slate-700 mt-1 leading-relaxed">{monthlyReview.strengthsCard}</p>
                  </div>
                </div>

                <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-start space-x-3">
                  <div className="p-2 bg-rose-50 rounded-xl shrink-0">
                    <TrendingDown className="h-4 w-4 text-rose-500" />
                  </div>
                  <div>
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Area of Improvement</span>
                    <p className="text-xs font-bold text-slate-700 mt-1 leading-relaxed">{monthlyReview.improvementsCard}</p>
                  </div>
                </div>
              </div>

              {/* Volume trend + body stats Verdict */}
              <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4">
                <div>
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Overload & Volume Trend</span>
                  <p className="text-xs text-slate-600 font-semibold mt-1 leading-relaxed">{monthlyReview.volumeTrendAnalysis}</p>
                </div>

                <div className="pt-4 border-t border-slate-50">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Weight & Bio Stats Assessment</span>
                  <p className="text-xs text-slate-600 font-semibold mt-1 leading-relaxed">{monthlyReview.bodyStatsVerdict}</p>
                </div>
              </div>

              {/* Goals Milestones */}
              {monthlyReview.goalsMilestones && monthlyReview.goalsMilestones.length > 0 && (
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Milestones & Goal Progress</span>
                  <ul className="space-y-2">
                    {monthlyReview.goalsMilestones.map((milestone, idx) => (
                      <li key={idx} className="flex items-start space-x-2 text-xs text-slate-700 font-semibold">
                        <Award className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                        <span>{milestone}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Next Month Blueprint */}
              {monthlyReview.nextMonthBlueprint && monthlyReview.nextMonthBlueprint.length > 0 && (
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-3">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Next Month's Macro Blueprint</span>
                  <ul className="space-y-2.5">
                    {monthlyReview.nextMonthBlueprint.map((step, idx) => (
                      <li key={idx} className="flex items-start space-x-3 text-xs text-slate-700 font-medium">
                        <span className="h-5 w-5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="mt-0.5">{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Motivational Quote closing */}
              <div className="bg-slate-900 text-white rounded-2xl p-4 text-center italic text-xs font-semibold leading-relaxed border border-slate-800">
                "{monthlyReview.motivationalQuote}"
              </div>

              {/* Regenerate button */}
              <button
                onClick={handleGenerateMonthlyReview}
                disabled={monthlyLoading}
                className="w-full py-2.5 flex items-center justify-center space-x-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-all"
                id="regenerate-monthly-review-btn"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate Monthly Review</span>
              </button>
            </motion.div>
          )}
        </motion.div>
      )}

      {/* ── AI CHAT TAB ── */}
      {activeTab === "chat" && (
        <motion.div
          key="chat-tab"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full flex flex-col flex-1 h-[calc(100vh-140px)] min-h-[500px] relative"
          id="ai-chat-panel"
        >
          {/* Fixed/Sticky Chat Header Bar */}
          <div className="sticky top-[45px] flex items-center justify-between pb-2.5 pt-1 px-1 border-b border-slate-100 bg-white/95 backdrop-blur-md shrink-0 z-20" id="ai-chat-header">
            <div className="flex items-center space-x-3">
              <div className="relative">
                <div className="h-9 w-9 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                  <BrainCircuit className="h-5 w-5" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 bg-emerald-500 border-2 border-white rounded-full" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-extrabold text-sm text-slate-800 tracking-tight">{profile.coachName || "GymBro AI"}</h3>
                  <span className="text-[9px] font-extrabold px-2 py-0.5 bg-blue-50 text-blue-600 border border-blue-100 rounded-full uppercase tracking-wider">
                    {profile.coachPersonality || "Casual"}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 font-medium">
                  On-Device Personal Trainer & Routine Specialist
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-1.5">
              <button
                onClick={handleToggleNotifications}
                title={notificationsEnabled ? "Notifications Enabled" : "Enable AI Background Notifications"}
                className={`p-2 rounded-xl transition-all border text-xs font-bold shrink-0 ${
                  notificationsEnabled
                    ? "bg-blue-50 text-blue-600 border-blue-200"
                    : "bg-slate-100 text-slate-400 border-slate-200/60 hover:text-slate-600"
                }`}
                id="ai-notifications-toggle-btn"
              >
                {notificationsEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
              </button>

              <button
                onClick={() => setShowPreferencesModal(true)}
                title="Coach Memory & Preferences"
                className="flex items-center space-x-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200/70 text-slate-600 rounded-xl transition-all border border-slate-200/60 text-xs font-bold shrink-0"
                id="ai-preferences-btn"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Memory</span>
              </button>

              <button
                onClick={handleClearChat}
                title="Clear Chat History"
                className="flex items-center space-x-1 px-2.5 py-1.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 rounded-xl transition-all border border-slate-200/60 text-xs font-bold shrink-0"
                id="ai-clear-chat-btn"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </div>
          </div>



          {/* Scrollable Messages Stream Area ONLY */}
          <div className="flex-1 p-2 sm:p-4 overflow-y-auto space-y-5" id="ai-chat-messages-container">
            {/* Proactive Coach Alert Banner */}
            <ProactiveCoachAlert
              onAskCoach={(prompt) => handleSendMessage(prompt)}
              onStartWorkout={(tId) => startNewSession(tId)}
            />

            {(Array.isArray(chatMessages) ? chatMessages : []).map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.sender === "user" ? (
                  <div className="max-w-[85%] sm:max-w-[70%] space-y-1">
                    <div className="flex items-center justify-end space-x-2 text-[10px] text-slate-400 font-bold uppercase tracking-wider px-1">
                      <span>{msg.timestamp}</span>
                      <span>• You</span>
                    </div>
                    <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white rounded-2xl rounded-tr-xs px-5 py-3.5 shadow-md shadow-blue-500/10 text-xs font-medium leading-relaxed">
                      <p className="whitespace-pre-wrap">{renderSafeText(msg.text)}</p>
                    </div>
                  </div>
                ) : (
                  <div className="max-w-[95%] sm:max-w-[85%] space-y-2">
                    <div className="flex items-center space-x-2 text-[10px] text-slate-500 font-extrabold uppercase tracking-wider px-1">
                      <span className="text-blue-600">{profile.coachName || "GymBro AI"}</span>
                      <span>• {msg.timestamp}</span>
                    </div>
                    <div className="bg-white border border-slate-200/90 rounded-2xl rounded-tl-xs p-5 shadow-xs text-slate-800 text-xs font-medium leading-relaxed space-y-4">
                      <p className="whitespace-pre-wrap text-slate-700 font-normal leading-relaxed">{renderSafeText(msg.text)}</p>

                      {/* Action Payload Renderers */}
                      {msg.actionPayload && (
                        <div className="pt-2">
                          {msg.actionPayload.type === "LOG_NUTRITION" && msg.actionPayload.nutrition && (
                            <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider flex items-center space-x-1">
                                  <Utensils className="h-3.5 w-3.5 text-amber-600" />
                                  <span>AI Food Log Suggestion</span>
                                </span>
                                <span className="text-xs font-extrabold text-amber-900">
                                  ~{msg.actionPayload.nutrition.calories} kcal | {msg.actionPayload.nutrition.protein}g Protein
                                </span>
                              </div>
                              <p className="text-xs font-bold text-slate-800">
                                {msg.actionPayload.nutrition.foodName}
                              </p>
                              {loggedMealIndices[msg.id] ? (
                                <span className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl w-fit">
                                  <CheckCircle className="h-4 w-4 text-emerald-600" />
                                  <span>Logged to Nutrition</span>
                                </span>
                              ) : (
                                <button
                                  onClick={() => {
                                    const today = new Date().toISOString().split("T")[0];
                                    logFoodItem(today, {
                                      name: msg.actionPayload!.nutrition!.foodName,
                                      calories: msg.actionPayload!.nutrition!.calories,
                                      protein: msg.actionPayload!.nutrition!.protein,
                                      carbs: msg.actionPayload!.nutrition!.carbs || 0,
                                      fat: msg.actionPayload!.nutrition!.fat || 0,
                                      mealType: "Snack"
                                    });
                                    setLoggedMealIndices(prev => ({ ...prev, [msg.id]: true }));
                                  }}
                                  className="flex items-center space-x-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all active:scale-95"
                                >
                                  <Utensils className="h-3.5 w-3.5" />
                                  <span>Log to Daily Nutrition</span>
                                </button>
                              )}
                            </div>
                          )}

                          {msg.actionPayload.type === "SCENARIO_CARD" && msg.actionPayload.scenario && (
                            <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-blue-950 text-white rounded-2xl p-4 space-y-2 border border-indigo-500/30">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black text-indigo-300 uppercase tracking-widest flex items-center space-x-1">
                                  <Compass className="h-3.5 w-3.5 text-indigo-400" />
                                  <span>Scenario Projection</span>
                                </span>
                                <span className="text-xs font-black text-emerald-400">
                                  Est: ~{msg.actionPayload.scenario.timelineWeeks} Weeks
                                </span>
                              </div>
                              <h4 className="text-sm font-extrabold text-white">{msg.actionPayload.scenario.title}</h4>
                              <p className="text-xs text-indigo-200 font-medium leading-relaxed">
                                {msg.actionPayload.scenario.description}
                              </p>
                              <div className="text-[11px] font-bold text-emerald-300 pt-1">
                                💡 Impact: {msg.actionPayload.scenario.weeklyImpact}
                              </div>
                            </div>
                          )}

                          {msg.actionPayload.type === "START_WORKOUT" && msg.actionPayload.routine && (
                            <div className="bg-blue-50/90 border border-blue-200 rounded-2xl p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-black text-blue-700 uppercase tracking-wider">
                                  Action: Start Routine
                                </span>
                                <h4 className="font-extrabold text-xs text-slate-800">{msg.actionPayload.routine.name}</h4>
                              </div>
                              <button
                                onClick={() => {
                                  handleImportRoutine(msg.actionPayload!.routine, `${msg.id}-start`);
                                  startNewSession();
                                }}
                                className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95"
                              >
                                <Play className="h-4 w-4" />
                                <span>Start This Workout Now</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Recommended Routine Cards in Chat Message */}
                      {msg.recommendedRoutines && msg.recommendedRoutines.length > 0 && (
                        <div className="space-y-4 pt-2">
                          {msg.recommendedRoutines.map((routine, rIdx) => {
                            const importKey = `${msg.id}-${rIdx}`;
                            const isImported = !!importedIndices[importKey];
                            return (
                              <div key={rIdx} className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-4 md:p-5 space-y-4 shadow-2xs">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60">
                                  <div>
                                    <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest block font-display">
                                      AI Recommended Routine
                                    </span>
                                    <h4 className="font-black text-slate-900 text-sm md:text-base tracking-tight mt-0.5">
                                      {renderSafeText(routine.name)}
                                    </h4>
                                  </div>
                                  {isImported ? (
                                    <span className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 font-extrabold text-xs rounded-xl border border-emerald-200/80 shrink-0 shadow-2xs">
                                      <CheckCircle className="h-4 w-4" />
                                      <span>Imported to Templates</span>
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() => handleImportRoutine(routine, importKey)}
                                      className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all shrink-0 active:scale-95"
                                    >
                                      <Save className="h-3.5 w-3.5" />
                                      <span>Import Routine</span>
                                    </button>
                                  )}
                                </div>

                                {routine.description && (
                                  <p className="text-slate-600 italic text-xs leading-relaxed">{renderSafeText(routine.description)}</p>
                                )}

                                {routine.exercises && Array.isArray(routine.exercises) && (
                                  <div className="space-y-2">
                                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Target Exercises</span>
                                    <div className="divide-y divide-slate-200/60 border border-slate-200/80 rounded-xl overflow-hidden bg-white shadow-2xs">
                                      {routine.exercises.map((ex, exIdx) => (
                                        <div key={exIdx} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                          <div className="flex items-center space-x-2.5">
                                            <span className="h-5.5 w-5.5 bg-blue-50 text-blue-600 font-black rounded-lg flex items-center justify-center text-xs shrink-0">
                                              {exIdx + 1}
                                            </span>
                                            <span className="font-bold text-slate-800">{renderSafeText(ex.name)}</span>
                                          </div>
                                          <div className="flex flex-wrap gap-1.5 text-[10px] font-bold text-slate-600">
                                            <span className="bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/60">{ex.sets} sets</span>
                                            <span className="bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/60">{renderSafeText(ex.reps)} reps</span>
                                            {ex.targetWeight && <span className="bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/60">Load: {renderSafeText(ex.targetWeight)}</span>}
                                            {ex.rest && <span className="bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/60">Rest: {renderSafeText(ex.rest)}</span>}
                                          </div>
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
                  </div>
                )}
              </div>
            ))}

            {/* 3 Dots Thinking Animation Loading Indicator */}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-100/90 border border-slate-200/70 rounded-2xl rounded-tl-xs px-4 py-3 flex items-center space-x-1.5 shadow-2xs">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="h-2 w-2 bg-blue-600 rounded-full inline-block"
                      animate={{ y: ["0%", "-50%", "0%"] }}
                      transition={{ duration: 0.6, repeat: Infinity, delay: dot * 0.15, ease: "easeInOut" }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Error Alert */}
            {error && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 font-semibold flex items-center space-x-3 shadow-2xs">
                <HelpCircle className="h-5 w-5 text-rose-500 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Fixed/Sticky Bottom Reply Dock (No dead space underneath) */}
          <div className="sticky bottom-0 bg-white pt-2 pb-1 space-y-2 border-t border-slate-100 shrink-0 z-20" id="ai-chat-reply-dock">
            {/* Floating Focus / Presets Bar */}
            <div className="flex items-center space-x-2 overflow-x-auto scrollbar-none" id="ai-coach-floating-presets">
              <span className="text-[10px] font-extrabold text-blue-600 uppercase tracking-widest shrink-0 mr-1 flex items-center space-x-1 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                <Sparkles className="h-3 w-3 text-blue-500" />
                <span>{contextPresets.sourceLabel}:</span>
              </span>
              {contextPresets.chips.map((chip, idx) => (
                <button
                  key={idx}
                  disabled={loading}
                  onClick={() => handleSendMessage(chip.prompt)}
                  className="shrink-0 px-3.5 py-1.5 bg-white border border-slate-200/90 hover:border-blue-400 hover:bg-blue-50/90 text-slate-700 hover:text-blue-700 rounded-full text-[11px] font-bold transition-all shadow-2xs flex items-center space-x-1.5 active:scale-95 disabled:opacity-50"
                >
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>

            {/* Input Dock */}
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={inputMessage}
                disabled={loading}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={`Ask ${profile.coachName || "AI Coach"} anything about your workout, PRs, or routine...`}
                className="flex-1 px-4 py-3 bg-white border border-slate-200/90 rounded-2xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all shadow-2xs"
                id="ai-chat-input"
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={loading || !inputMessage.trim()}
                className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white font-extrabold text-xs rounded-2xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center space-x-1.5 disabled:opacity-40 shrink-0"
                id="ai-chat-send-btn"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Coach Memory & User Preferences Modal */}
      {showPreferencesModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 border border-slate-100"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <Settings2 className="h-5 w-5 text-blue-600" />
                <h3 className="font-extrabold text-base text-slate-800 tracking-tight">Coach Memory & Preferences</h3>
              </div>
              <button
                onClick={() => setShowPreferencesModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-bold px-2 py-1 bg-slate-100 rounded-lg"
              >
                Close
              </button>
            </div>

            {/* Disliked Exercises */}
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">
                Excluded / Disliked Exercises
              </label>
              <p className="text-[11px] text-slate-400 font-medium">
                The AI Coach will never recommend exercises added to this list.
              </p>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={dislikedInput}
                  onChange={(e) => setDislikedInput(e.target.value)}
                  placeholder="e.g. Bulgarian Split Squats..."
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && dislikedInput.trim()) {
                      e.preventDefault();
                      const updated = [...userPreferences.dislikedExercises, dislikedInput.trim()];
                      saveUserPreferences({ ...userPreferences, dislikedExercises: updated });
                      setDislikedInput("");
                    }
                  }}
                />
                <button
                  onClick={() => {
                    if (dislikedInput.trim()) {
                      const updated = [...userPreferences.dislikedExercises, dislikedInput.trim()];
                      saveUserPreferences({ ...userPreferences, dislikedExercises: updated });
                      setDislikedInput("");
                    }
                  }}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-all"
                >
                  Add
                </button>
              </div>

              {userPreferences.dislikedExercises.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {userPreferences.dislikedExercises.map((ex, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 bg-rose-50 border border-rose-100 text-rose-700 font-bold text-[11px] rounded-lg flex items-center space-x-1"
                    >
                      <span>{ex}</span>
                      <button
                        onClick={() => {
                          const updated = userPreferences.dislikedExercises.filter((_, i) => i !== idx);
                          saveUserPreferences({ ...userPreferences, dislikedExercises: updated });
                        }}
                        className="text-rose-400 hover:text-rose-700 ml-1 text-xs"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Equipment Access */}
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">
                Available Equipment
              </label>
              <select
                value={userPreferences.equipmentAccess}
                onChange={(e) => saveUserPreferences({ ...userPreferences, equipmentAccess: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
              >
                <option value="Full Commercial Gym">Full Commercial Gym (Barbells, Cables, Machines)</option>
                <option value="Home Gym - Dumbbells & Bench">Home Gym - Dumbbells & Bench</option>
                <option value="Bodyweight & Resistance Bands">Bodyweight & Resistance Bands</option>
                <option value="Hotel / Travel Setup">Hotel / Travel Setup</option>
              </select>
            </div>

            {/* Max Duration Limit */}
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider block">
                Preferred Max Workout Duration
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[30, 45, 60, 90].map((mins) => (
                  <button
                    key={mins}
                    onClick={() => saveUserPreferences({ ...userPreferences, maxDurationMins: mins })}
                    className={`py-2 rounded-xl text-xs font-extrabold border transition-all ${
                      userPreferences.maxDurationMins === mins
                        ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {mins} mins
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => setShowPreferencesModal(false)}
              className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-md transition-all"
            >
              Save Memory & Close
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
};

