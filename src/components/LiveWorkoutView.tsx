import React, { useState, useEffect, useRef } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { useAppActivity } from "../context/AppActivityContext";
import { WorkoutSession, WorkoutSessionExercise, WorkoutSessionSet, Exercise } from "../types";
import {
  Clock,
  CheckCircle,
  Plus,
  Trash,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  PlusCircle,
  XCircle,
  Save,
  Dumbbell,
  BrainCircuit,
  History,
  Camera,
  Minus,
  GripVertical,
  Mic,
  Volume2,
  VolumeX,
  X,
  Search,
  Flame,
  HeartHandshake
} from "lucide-react";
import { PoseCoachModal } from "./PoseCoachModal";
import { ExerciseFormViewer } from "./ExerciseFormViewer";
import { MobilityRoutineModal } from "./MobilityRoutineModal";
import { motion, AnimatePresence } from "motion/react";
import { getLastExerciseSession, getExerciseSuggestion, getAdaptiveSuggestion, formatWeight } from "../utils/progressiveOverload";
import { SpeechRecognition as NativeSpeechRecognition } from "@capacitor-community/speech-recognition";
import { Capacitor } from "@capacitor/core";
import { speakText } from "../utils/gymLocationService";
import { aiApi } from "../services/api";

export const LiveWorkoutView: React.FC<{ onMinimize?: () => void }> = ({ onMinimize }) => {
  const {
    activeSession,
    exercises,
    history,
    profile,
    updateActiveSession,
    finishActiveSession,
    discardActiveSession,
    pauseActiveSession,
    resumeActiveSession,
    startRestTimer
  } = useWorkout();

  const { logEvent } = useAppActivity();

  if (!activeSession) return null;

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem("workout_enable_live_voice") !== "false";
    }
    return true;
  });

  // AI Camera set context state
  const [cameraSetContext, setCameraSetContext] = useState<{
    exerciseId: string | number;
    exerciseName: string;
    setIdx: number;
    exIdx: number;
    targetWeight: number;
  } | null>(null);

  // Elapsed stopwatch timer state
  const [elapsed, setElapsed] = useState(0);

  // Modals / Dialogs
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [mobilityModalType, setMobilityModalType] = useState<"warmup" | "cooldown" | null>(null);
  const [notes, setNotes] = useState("");
  const [liveCoachTip, setLiveCoachTip] = useState<{ title: string; message: string; type: "weight_drop" | "set_finish" | "tip" } | null>(null);

  // Select exercise on the fly modal state
  const [showAddExModal, setShowAddExModal] = useState(false);
  const [exerciseSearchQuery, setExerciseSearchQuery] = useState("");
  const [selectedMuscleCategory, setSelectedMuscleCategory] = useState("All");
  const [previewAnimExercise, setPreviewAnimExercise] = useState<Exercise | null>(null);

  // Voice Logger States
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<"idle" | "listening" | "parsing" | "success" | "error">("idle");
  const [voiceMsg, setVoiceMsg] = useState("");
  const [transcriptText, setTranscriptText] = useState("");

  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const recognitionRef = useRef<any>(null);

  const getActiveExerciseContext = () => {
    const incompleteEx = activeSession.exercises.find(se => se.sets.some(s => !s.completed));
    const targetEx = incompleteEx || activeSession.exercises[0];
    if (!targetEx) return null;
    const exObj = exercises.find(e => String(e.id) === String(targetEx.exerciseId));
    return exObj ? { name: exObj.name, exerciseId: targetEx.exerciseId } : null;
  };

  const startVoiceLogging = async () => {
    setVoiceStatus("listening");
    setVoiceMsg("Requesting microphone permission...");

    // 1. Native Capacitor Android/iOS Speech Recognition Engine
    if (Capacitor.isNativePlatform()) {
      try {
        const permResult = await NativeSpeechRecognition.checkPermissions();
        if (permResult.speechRecognition !== "granted") {
          const reqResult = await NativeSpeechRecognition.requestPermissions();
          if (reqResult.speechRecognition !== "granted") {
            setIsListening(false);
            setVoiceStatus("error");
            setVoiceMsg("Microphone permission denied.");
            return;
          }
        }

        setIsListening(true);
        setVoiceStatus("listening");
        setVoiceMsg("Listening... Speak now!");
        setTranscriptText("");

        const result = await NativeSpeechRecognition.start({
          language: "en-US",
          maxResults: 1,
          prompt: "Say your workout command (e.g. Bench press 3 sets 10 reps)",
          partialResults: false,
          popup: true,
        });

        setIsListening(false);
        if (result && result.matches && result.matches.length > 0) {
          const transcript = result.matches[0];
          setTranscriptText(transcript);
          setVoiceStatus("parsing");
          setVoiceMsg(`Parsing: "${transcript}"...`);
          await handleVoiceParse(transcript);
        } else {
          setVoiceStatus("error");
          setVoiceMsg("Didn't catch that. Please try speaking again.");
        }
        return;
      } catch (err: any) {
        console.warn("Capacitor Native Speech Recognition error, falling back to Web API:", err);
        setIsListening(false);
      }
    }

    // 2. Web Browser Speech API Fallback
    if (!SpeechRecognition) {
      setVoiceStatus("error");
      setVoiceMsg("Speech recognition is not supported in this browser/device.");
      return;
    }

    // Request microphone permission explicitly
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach(track => track.stop());

        try {
          const rec = new SpeechRecognition();
          rec.lang = "en-US";
          rec.interimResults = false;
          rec.maxAlternatives = 1;

          rec.onstart = () => {
            setIsListening(true);
            setVoiceStatus("listening");
            setVoiceMsg("Listening... Speak now!");
            setTranscriptText("");
          };

          rec.onerror = (e: any) => {
            console.error("Speech recognition error:", e);
            setIsListening(false);
            setVoiceStatus("error");
            setVoiceMsg(`Failed to hear you: ${e.error}`);
          };

          rec.onend = () => {
            setIsListening(false);
          };

          rec.onresult = async (event: any) => {
            const transcript = event.results[0][0].transcript;
            setTranscriptText(transcript);
            setVoiceStatus("parsing");
            setVoiceMsg(`Parsing: "${transcript}"...`);

            await handleVoiceParse(transcript);
          };

          recognitionRef.current = rec;
          rec.start();
        } catch (e: any) {
          console.error(e);
          setVoiceStatus("error");
          setVoiceMsg("Failed to start speech recognition.");
        }
      })
      .catch((err) => {
        console.error("Microphone permission denied:", err);
        setIsListening(false);
        setVoiceStatus("error");
        setVoiceMsg("Microphone permission is required for voice logging.");
      });
  };

  const handleVoiceParse = async (transcript: string) => {
    try {
      const activeCtx = getActiveExerciseContext();
      const activeName = activeCtx ? activeCtx.name : "";

      const exercisesContext = activeSession.exercises.map(se => {
        const exObj = exercises.find(e => String(e.id) === String(se.exerciseId));
        return {
          exerciseId: se.exerciseId,
          name: exObj ? exObj.name : "Custom"
        };
      });

      const parseResult = await aiApi.parseSpeech({
        transcript,
        activeExerciseName: activeName,
        exercises: exercisesContext,
        weightUnit: profile.weightUnit
      });

      if (parseResult && parseResult.success && parseResult.exerciseId !== null) {
        const matchedExId = parseResult.exerciseId;
        const weightVal = parseResult.weight || 0;
        const repsVal = parseResult.reps || 0;

        const exIdx = activeSession.exercises.findIndex(se => String(se.exerciseId) === String(matchedExId));
        if (exIdx !== -1) {
          const targetExObj = activeSession.exercises[exIdx];
          const setIdx = targetExObj.sets.findIndex(s => !s.completed);

          if (setIdx !== -1) {
            handleUpdateSetDetails(exIdx, setIdx, "weight", weightVal);
            handleUpdateSetDetails(exIdx, setIdx, "reps", repsVal);
            
            const confirmationMsg = `Logged ${parseResult.exerciseName}: ${weightVal} ${profile.weightUnit} for ${repsVal} reps.`;
            setVoiceStatus("success");
            setVoiceMsg(confirmationMsg);

            setTimeout(() => {
              handleToggleSetComplete(exIdx, setIdx, confirmationMsg);
            }, 300);
          } else {
            const lastSet = targetExObj.sets[targetExObj.sets.length - 1];
            const newSet: WorkoutSessionSet = {
              id: "live-set-" + Math.random().toString(36).substring(2, 9),
              reps: repsVal,
              weight: weightVal,
              completed: true,
              restSeconds: lastSet && lastSet.restSeconds ? lastSet.restSeconds : 90
            };

            const updatedExercises = [...activeSession.exercises];
            updatedExercises[exIdx].sets = [...targetExObj.sets, newSet];
            updateActiveSession({
              ...activeSession,
              exercises: updatedExercises
            });

            let restSecs = newSet.restSeconds || 90;
            startRestTimer(restSecs);

            setVoiceStatus("success");
            const confirmationMsg = `Added new set for ${parseResult.exerciseName}: ${weightVal} ${profile.weightUnit} for ${repsVal} reps.`;
            setVoiceMsg(confirmationMsg);
            
            // Speak confirmation message along with adaptive advice suggestion
            try {
              const prev = getLastExerciseSession(matchedExId, history, activeSession.id);
              const suggestion = prev ? getExerciseSuggestion(matchedExId, "", history, activeSession.id, profile.weightUnit) : null;
              const baselineWeight = suggestion ? suggestion.suggestedWeight : (prev ? prev.weight : newSet.weight);
              const baselineRepsRange = suggestion ? suggestion.suggestedReps : (prev ? prev.repsLabel : "10");

              const adaptiveAdvice = getAdaptiveSuggestion(
                newSet.weight,
                newSet.reps,
                targetExObj.sets.length,
                baselineWeight,
                baselineRepsRange,
                profile.weightUnit,
                matchedExId,
                history,
                targetExObj.sets,
                activeSession.id
              );

              if (adaptiveAdvice && adaptiveAdvice.reason) {
                speakText(`${confirmationMsg}. Adaptive tip: ${adaptiveAdvice.reason}`);
              } else {
                speakText(confirmationMsg);
              }
            } catch (err) {
              console.error("Error speaking adaptive suggestion:", err);
              speakText(confirmationMsg);
            }
          }
        } else {
          throw new Error(`Exercise not found in current workout session.`);
        }
      } else {
        throw new Error(parseResult?.error || "AI could not recognize weight/reps in the command.");
      }
    } catch (err: any) {
      console.error(err);
      setVoiceStatus("error");
      setVoiceMsg(err.message || "Failed to parse spoken command. Please try again.");
      speakText("Sorry, I could not parse that command.");
    }
  };

  // Log workout_started once when the live workout screen opens
  useEffect(() => {
    if (activeSession) {
      logEvent(
        "workout_started",
        { name: activeSession.name, exerciseCount: activeSession.exercises.length },
        `Started workout: ${activeSession.name} (${activeSession.exercises.length} exercises)`
      );
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update elapsed stopwatch with pause support
  useEffect(() => {
    const calcElapsed = () => {
      if (!activeSession) return 0;
      const base = activeSession.durationSeconds || 0;
      if (activeSession.isPaused) return base;
      const started = new Date(activeSession.startedAt).getTime();
      return base + Math.floor((Date.now() - started) / 1000);
    };

    setElapsed(calcElapsed());

    if (activeSession && !activeSession.isPaused) {
      const interval = setInterval(() => {
        setElapsed(calcElapsed());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [activeSession?.isPaused, activeSession?.startedAt]);

  // Format seconds to MM:SS or HH:MM:SS
  const formatStopwatch = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const pad = (num: number) => num.toString().padStart(2, "0");

    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  // Toggle set completed checkbox
  const handleToggleSetComplete = (exIdx: number, setIdx: number, prefixSpeech?: string) => {
    const updatedExercises = [...activeSession.exercises];
    const set = { ...updatedExercises[exIdx].sets[setIdx] };
    const isNowCompleted = !set.completed;
    
    set.completed = isNowCompleted;
    updatedExercises[exIdx].sets[setIdx] = set;

    const updatedSession = {
      ...activeSession,
      exercises: updatedExercises
    };

    updateActiveSession(updatedSession);

    // Trigger Global Rest Timer if completed
    if (isNowCompleted) {
      let restSecs = set.restSeconds || 90; // Default to 90 seconds rest fallback
      if (restSecs > 300 || restSecs <= 0) {
        restSecs = 90;
      }
      startRestTimer(restSecs);

      // Check for weight drop (Set 1 vs current set)
      const firstSet = updatedExercises[exIdx].sets[0];
      if (firstSet && setIdx > 0 && firstSet.weight > 0 && set.weight > 0) {
        const dropAmt = firstSet.weight - set.weight;
        if (dropAmt >= firstSet.weight * 0.1) {
          setLiveCoachTip({
            title: "💡 Fatigue Detected",
            message: `Weight dropped by ${dropAmt} ${profile.weightUnit} from Set 1. Keep form strict & focus on controlled reps!`,
            type: "weight_drop"
          });
        }
      }

      // Speak live adaptive advice
      try {
        const exerciseId = updatedExercises[exIdx].exerciseId;
        const prev = getLastExerciseSession(exerciseId, history, activeSession.id);
        const suggestion = prev ? getExerciseSuggestion(exerciseId, "", history, activeSession.id, profile.weightUnit) : null;
        const baselineWeight = suggestion ? suggestion.suggestedWeight : (prev ? prev.weight : set.weight);
        const baselineRepsRange = suggestion ? suggestion.suggestedReps : (prev ? prev.repsLabel : "10");

        const adaptiveAdvice = getAdaptiveSuggestion(
          set.weight,
          set.reps,
          setIdx,
          baselineWeight,
          baselineRepsRange,
          profile.weightUnit,
          exerciseId,
          history,
          updatedExercises[exIdx].sets,
          activeSession.id
        );

        if (adaptiveAdvice && adaptiveAdvice.reason) {
          const speechText = prefixSpeech 
            ? `${prefixSpeech}. Adaptive tip: ${adaptiveAdvice.reason}`
            : adaptiveAdvice.reason;
          speakText(speechText);
        } else if (prefixSpeech) {
          speakText(prefixSpeech);
        }
      } catch (err) {
        console.error("Error speaking adaptive advice:", err);
        if (prefixSpeech) {
          speakText(prefixSpeech);
        }
      }
    }
  };

  // Modify active set details directly
  const handleUpdateSetDetails = (exIdx: number, setIdx: number, field: keyof WorkoutSessionSet, val: number) => {
    if (val < 0) return;
    const updatedExercises = [...activeSession.exercises];
    updatedExercises[exIdx].sets[setIdx] = {
      ...updatedExercises[exIdx].sets[setIdx],
      [field]: val
    };

    updateActiveSession({
      ...activeSession,
      exercises: updatedExercises
    });
  };

  // Remove set in active session
  const handleRemoveSet = (exIdx: number, setIdx: number) => {
    const updatedExercises = [...activeSession.exercises];
    const sets = updatedExercises[exIdx].sets;
    if (sets.length <= 1) {
      // Remove entire exercise
      handleRemoveExercise(exIdx);
      return;
    }

    updatedExercises[exIdx].sets = sets.filter((_, i) => i !== setIdx);
    updateActiveSession({ ...activeSession, exercises: updatedExercises });
  };

  // Add set in active session
  const handleAddSet = (exIdx: number) => {
    const updatedExercises = [...activeSession.exercises];
    const sets = updatedExercises[exIdx].sets;
    const lastSet = sets[sets.length - 1];

    const newSet: WorkoutSessionSet = {
      id: "live-set-" + Math.random().toString(36).substring(2, 9),
      reps: lastSet ? lastSet.reps : 10,
      weight: lastSet ? lastSet.weight : 0,
      completed: false,
      restSeconds: lastSet && lastSet.restSeconds ? lastSet.restSeconds : 90
    };

    updatedExercises[exIdx].sets = [...sets, newSet];
    updateActiveSession({ ...activeSession, exercises: updatedExercises });
  };

  // Remove entire exercise from live session
  const handleRemoveExercise = (exIdx: number) => {
    const updatedExercises = activeSession.exercises.filter((_, i) => i !== exIdx);
    updateActiveSession({ ...activeSession, exercises: updatedExercises });
  };

  // Add new exercise during live session
  const handleAddExerciseOnTheFly = (targetId: string | number) => {
    if (!targetId) return;

    // Normalize string representation of number to a real number, or keep string
    const parsedExId = isNaN(Number(targetId)) ? targetId : Number(targetId);

    // Check if duplicate
    if (activeSession.exercises.some(e => String(e.exerciseId) === String(parsedExId))) {
      setShowAddExModal(false);
      return;
    }

    // Look for previous history of this exercise
    const prevSession = history
      .filter(s =>
        s.isCompleted &&
        s.exercises.some(e => String(e.exerciseId) === String(parsedExId) && e.sets.some(st => st.completed))
      )
      .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())[0];

    const prevEx = prevSession?.exercises.find(e => String(e.exerciseId) === String(parsedExId));
    const prevCompletedSets = prevEx ? prevEx.sets.filter(st => st.completed) : [];

    let initialSets: WorkoutSessionSet[] = [];

    if (prevCompletedSets.length > 0) {
      initialSets = prevCompletedSets.map(st => ({
        id: "live-set-" + Math.random().toString(36).substring(2, 9),
        reps: st.reps,
        weight: st.weight,
        completed: false,
        restSeconds: (st as any).restSeconds || 90
      }));
    } else {
      initialSets = [{
        id: "live-set-" + Math.random().toString(36).substring(2, 9),
        reps: 10,
        weight: 0,
        completed: false,
        restSeconds: 90
      }];
    }

    const newEx: WorkoutSessionExercise = {
      exerciseId: parsedExId,
      sets: initialSets
    };

    updateActiveSession({
      ...activeSession,
      exercises: [...activeSession.exercises, newEx]
    });

    setShowAddExModal(false);
    setExerciseSearchQuery("");
  };

  const handleFinishSave = (e: React.FormEvent) => {
    e.preventDefault();
    const totalSets = activeSession.exercises.reduce((acc, ex) => acc + ex.sets.filter(s => s.completed).length, 0);
    logEvent(
      "workout_completed",
      { name: activeSession.name, durationMins: Math.round(elapsed / 60), totalSets },
      `Completed workout: ${activeSession.name} (${Math.round(elapsed / 60)} mins, ${totalSets} sets)`
    );
    finishActiveSession(notes, elapsed);
    setShowFinishModal(false);
  };

  return (
    <div className="fixed inset-0 bg-slate-50 z-[100] overflow-y-auto flex flex-col" id="live-workout-workspace">
      {/* Top sticky action header */}
      <div className="bg-slate-900 text-white px-4 md:px-8 py-3.5 md:py-4 sticky top-0 flex items-center justify-between gap-3 shadow-lg z-[101] w-full min-h-[64px]">
        {/* Left title & timer info */}
        <div className="flex items-center space-x-3 min-w-0 flex-1">
          <div className="h-10 w-10 bg-blue-600 rounded-xl flex items-center justify-center animate-pulse shrink-0">
            <Dumbbell className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-extrabold text-sm md:text-base leading-tight tracking-tight text-white truncate">
              {activeSession.name}
            </h1>
            <div className="flex items-center space-x-1.5 text-slate-400 text-[11px] sm:text-xs mt-0.5 truncate">
              <Clock className="h-3 w-3 shrink-0" />
              <span className="font-mono font-semibold">{formatStopwatch(elapsed)}</span>
              <span className="text-[10px] text-slate-500 font-bold">•</span>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                {activeSession.isPaused ? "Paused" : "Active"}
              </span>
            </div>
          </div>
        </div>

        {/* Right action controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 shrink-0">
          {/* AI Voice Mute / Unmute 1-Tap Toggle */}
          <button
            onClick={() => {
              const nextVal = !soundEnabled;
              setSoundEnabled(nextVal);
              localStorage.setItem("workout_enable_live_voice", String(nextVal));
              if (nextVal) {
                speakText("AI Voice enabled");
              }
            }}
            className={`p-1.5 sm:p-2 rounded-lg transition-all ${
              soundEnabled ? "bg-slate-800 text-blue-400 hover:bg-slate-700" : "bg-slate-800/80 text-slate-500 hover:bg-slate-700"
            }`}
            title={soundEnabled ? "Mute AI Voice Speech" : "Unmute AI Voice Speech"}
            id="live-voice-sound-toggle"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Pause Button */}
          <button
            onClick={() => (activeSession.isPaused ? resumeActiveSession() : pauseActiveSession())}
            className="p-1.5 sm:p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-all"
            title={activeSession.isPaused ? "Resume Workout" : "Pause Workout"}
            id="live-pause-btn"
          >
            {activeSession.isPaused ? (
              <Play className="h-4 w-4 text-emerald-400 fill-current" />
            ) : (
              <Pause className="h-4 w-4 text-amber-400" />
            )}
          </button>

          {/* Minimize Button */}
          {onMinimize && (
            <button
              onClick={onMinimize}
              className="p-1.5 sm:p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-all"
              title="Minimize Workout"
              id="live-minimize-btn"
            >
              <Minus className="h-4 w-4" />
            </button>
          )}

          {/* Discard Button */}
          <button
            onClick={() => setShowDiscardConfirm(true)}
            className="p-1.5 sm:p-2 bg-slate-800 hover:bg-rose-950 hover:text-rose-300 text-slate-400 font-bold text-xs rounded-lg transition-all flex items-center justify-center"
            id="live-discard-btn"
            title="Discard Workout"
          >
            <XCircle className="h-4 w-4 text-rose-400 sm:text-slate-400" />
            <span className="hidden md:inline ml-1">Discard</span>
          </button>

          {/* Finish Button */}
          <button
            onClick={() => setShowFinishModal(true)}
            className="p-1.5 sm:py-2 sm:px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow transition-all flex items-center justify-center"
            id="live-finish-btn"
            title="Finish Workout"
          >
            <CheckCircle className="h-4 w-4" />
            <span className="hidden sm:inline ml-1">Finish</span>
          </button>
        </div>
      </div>

      {/* Main workout arena */}
      <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 pb-28 sm:pb-32 space-y-4 relative">
        
        {/* Live Mid-Workout Coach Tip Banner */}
        <AnimatePresence>
          {liveCoachTip && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-gradient-to-r from-slate-900 via-slate-850 to-blue-950 text-white border border-blue-500/30 rounded-2xl p-3.5 shadow-lg flex items-center justify-between gap-3"
              id="live-coach-tip-banner"
            >
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl shrink-0">
                  <BrainCircuit className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-extrabold text-xs text-white">{liveCoachTip.title}</h4>
                  <p className="text-[11px] text-slate-300 font-medium leading-relaxed">{liveCoachTip.message}</p>
                </div>
              </div>
              <button
                onClick={() => setLiveCoachTip(null)}
                className="p-1 text-slate-400 hover:text-white transition-colors shrink-0"
                title="Dismiss Tip"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobility Warm-Up & Recovery Cooldown Action Bar */}
        <div className="flex items-center justify-between gap-2 bg-white border border-slate-100 p-2.5 rounded-2xl shadow-xs">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setMobilityModalType("warmup")}
              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all active:scale-95"
            >
              <Flame className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
              <span>5-Min Dynamic Warm-Up</span>
            </button>
            <button
              onClick={() => setMobilityModalType("cooldown")}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all active:scale-95"
            >
              <HeartHandshake className="h-3.5 w-3.5 text-emerald-500" />
              <span>Recovery Cooldown</span>
            </button>
          </div>
          <span className="text-[10px] text-slate-400 font-medium hidden md:inline">
            Injury prevention & mobility
          </span>
        </div>

        {/* Mobility Modal Dialog */}
        {mobilityModalType && (
          <MobilityRoutineModal
            type={mobilityModalType}
            targetCategories={activeSession.exercises.map(se => {
              const exObj = exercises.find(e => String(e.id) === String(se.exerciseId));
              return exObj ? String(exObj.category) : "Other";
            })}
            onClose={() => setMobilityModalType(null)}
          />
        )}
        
        {/* Workout Pause Overlay */}
        {activeSession.isPaused && (
          <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[70] flex flex-col items-center justify-center p-6 text-center space-y-4" id="workout-paused-overlay">
            <div className="h-16 w-16 bg-amber-500/10 border border-amber-500/30 rounded-full flex items-center justify-center text-amber-500 animate-pulse">
              <Pause className="h-8 w-8" />
            </div>
            <h2 className="font-extrabold text-xl text-white">Workout Paused</h2>
            <p className="text-slate-400 text-xs max-w-xs">
              Your workout stopwatch has been paused. Take a breath, hydrate, and click below to resume your session.
            </p>
            <button
              onClick={resumeActiveSession}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-lg flex items-center space-x-2 transition-all active:scale-95"
              id="pause-overlay-resume-btn"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Resume Workout</span>
            </button>
          </div>
        )}

        {/* Exercises Loop */}
        {activeSession.exercises.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-2xl p-12 text-center" id="live-empty-exercises">
            <Dumbbell className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-slate-600 text-sm font-semibold">No exercises in this session</p>
            <p className="text-slate-400 text-xs mt-0.5">Click "Add Exercise" below to start configuring your workout routine on-the-fly!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {activeSession.exercises.map((se, exIdx) => {
              const ex = exercises.find(e => String(e.id) === String(se.exerciseId));
              const allSetsCompleted = se.sets.length > 0 && se.sets.every(s => s.completed);
              return (
                <div
                  key={se.exerciseId}
                  draggable
                  onDragStart={() => setDraggedIndex(exIdx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedIndex !== null && draggedIndex !== exIdx) {
                      const updatedExercises = [...activeSession.exercises];
                      const [draggedItem] = updatedExercises.splice(draggedIndex, 1);
                      updatedExercises.splice(exIdx, 0, draggedItem);
                      updateActiveSession({
                        ...activeSession,
                        exercises: updatedExercises
                      });
                    }
                    setDraggedIndex(null);
                  }}
                  className={`bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm transition-all duration-200 ${
                    draggedIndex === exIdx
                      ? "opacity-45 border-blue-200 scale-95"
                      : allSetsCompleted
                      ? "opacity-60 border-slate-200"
                      : ""
                  }`}
                  id={`live-exercise-card-${se.exerciseId}`}
                >
                  {/* Card Header */}
                  <div className="bg-slate-50 px-4 py-3 flex flex-col border-b border-slate-100 gap-2">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center space-x-2">
                        <div className="cursor-grab active:cursor-grabbing p-1 text-slate-400 hover:text-slate-600">
                          <GripVertical className="h-4 w-4" />
                        </div>
                        <span className="font-extrabold text-slate-800 text-sm md:text-base">{ex ? ex.name : "Custom Exercise"}</span>
                        <span className="text-[10px] font-semibold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                          {ex ? (ex.subcategory ? `${ex.category} • ${Array.isArray(ex.subcategory) ? ex.subcategory.join(", ") : ex.subcategory}` : ex.category) : "Gym"}
                        </span>
                        {allSetsCompleted && (
                          <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full shrink-0">
                            ✓ Completed
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        {ex?.gifUrl && (
                          <button
                            onClick={() => setPreviewAnimExercise(ex)}
                            className="px-2 py-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-600 rounded-lg text-[10px] font-extrabold flex items-center space-x-1 transition-all"
                            title="Watch Form Demonstration GIF"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Form GIF</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleRemoveExercise(exIdx)}
                          className="text-slate-400 hover:text-red-500 p-1.5 rounded-lg"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Previous session hint + AI target */}
                    {(() => {
                      const prev = getLastExerciseSession(se.exerciseId, history, activeSession.id);
                      const suggestion = prev ? getExerciseSuggestion(se.exerciseId, "", history, activeSession.id, profile.weightUnit) : null;
                      if (!prev) return null;
                      return (
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center space-x-1 text-[10px] font-semibold text-slate-500 bg-white border border-slate-100 rounded-lg px-2 py-1">
                            <History className="h-3 w-3 text-slate-400" />
                            <span>Prev: {formatWeight(prev.weight)} {profile.weightUnit} × {prev.repsLabel}</span>
                          </div>
                          {suggestion && (
                            <div className={`flex items-center space-x-1 text-[10px] font-extrabold rounded-lg px-2 py-1 ${
                              suggestion.action === "increase_weight"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : suggestion.action === "deload"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-slate-50 text-slate-600 border border-slate-200"
                            }`}>
                              <BrainCircuit className="h-3 w-3" />
                              <span>Target: {formatWeight(suggestion.suggestedWeight)} {profile.weightUnit} × {suggestion.suggestedReps}</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Sets sub-table */}
                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-12 gap-2 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest text-center border-b border-slate-50 pb-1">
                      <div className="col-span-2">Set</div>
                      <div className="col-span-3 text-left">Weight ({exercises[0] ? "kg/lbs" : ""})</div>
                      <div className="col-span-3 text-left">Reps</div>
                      <div className="col-span-4">Complete</div>
                    </div>

                    <div className="space-y-2">
                      {se.sets.map((set, setIdx) => (
                        <div
                          key={set.id}
                          className="relative overflow-hidden rounded-xl mb-1.5"
                          id={`live-set-row-container-${se.exerciseId}-${setIdx}`}
                        >
                          {/* Underlay Swipe Delete Action */}
                          <div className="absolute inset-0 bg-red-650 flex items-center justify-end rounded-xl text-white pointer-events-none">
                            <button
                              onClick={() => handleRemoveSet(exIdx, setIdx)}
                              className={`h-full w-20 flex items-center justify-center bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-r-xl pointer-events-auto cursor-pointer ${
                                set.completed ? "opacity-30 pointer-events-none" : ""
                              }`}
                            >
                              <Trash className="h-4 w-4" />
                            </button>
                          </div>

                          {/* Foreground Swipable Row */}
                          <motion.div
                            drag={set.completed ? false : "x"}
                            dragConstraints={{ left: -75, right: 0 }}
                            dragElastic={{ left: 0.15, right: 0 }}
                            className={`relative bg-white grid grid-cols-12 gap-2 items-center text-center py-1.5 rounded-xl border border-slate-100/50 shadow-sm z-10 transition-all ${
                              set.completed ? "bg-emerald-50/40" : ""
                            }`}
                            id={`live-set-row-${se.exerciseId}-${setIdx}`}
                          >
                            {/* Set number */}
                            <div className="col-span-2 font-bold text-xs text-slate-500">
                              {setIdx + 1}
                            </div>

                            {/* Weight Log input */}
                            <div className="col-span-3">
                              <input
                                type="number"
                                disabled={set.completed}
                                placeholder="0"
                                value={set.weight === 0 ? "" : (set.weight || "")}
                                onChange={(e) => handleUpdateSetDetails(exIdx, setIdx, "weight", parseFloat(e.target.value) || 0)}
                                className="w-full px-2 py-1 bg-slate-50 border border-slate-200 disabled:opacity-50 disabled:bg-slate-100 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 text-center"
                                min="0"
                                step="0.5"
                              />
                            </div>

                            {/* Reps Log input */}
                            <div className="col-span-3">
                              <input
                                type="number"
                                disabled={set.completed}
                                placeholder="0"
                                value={set.reps === 0 ? "" : (set.reps || "")}
                                onChange={(e) => handleUpdateSetDetails(exIdx, setIdx, "reps", parseInt(e.target.value) || 0)}
                                className="w-full px-2 py-1 bg-slate-50 border border-slate-200 disabled:opacity-50 disabled:bg-slate-100 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 text-center"
                                min="0"
                              />
                            </div>

                            {/* Completion trigger */}
                            <div className="col-span-4 flex items-center justify-center space-x-1 sm:space-x-2">
                              {/* AI Camera Auto-Count Trigger */}
                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                onClick={() => setCameraSetContext({
                                  exerciseId: se.exerciseId,
                                  exerciseName: ex ? ex.name : "Exercise",
                                  setIdx,
                                  exIdx,
                                  targetWeight: set.weight || 0
                                })}
                                className="h-7 w-7 rounded-lg border flex items-center justify-center transition-all bg-indigo-50 border-indigo-200 hover:bg-indigo-100 text-indigo-600 shrink-0"
                                title="Start AI Camera Coach"
                                id={`ai-camera-btn-${se.exerciseId}-${setIdx}`}
                              >
                                <Camera className="h-4 w-4" />
                              </motion.button>

                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                onClick={() => handleToggleSetComplete(exIdx, setIdx)}
                                className={`h-7 w-7 rounded-lg border flex items-center justify-center transition-all ${
                                  set.completed
                                    ? "bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-500/10"
                                    : "border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 hover:text-blue-600 text-transparent"
                                }`}
                                id={`toggle-complete-btn-${se.exerciseId}-${setIdx}`}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </motion.button>
                              
                              {!set.completed && (
                                <span className="text-[9px] text-slate-350 font-bold select-none hidden xs:inline" title="Swipe left to delete">
                                  ◀ drag
                                </span>
                              )}
                            </div>
                          </motion.div>
                        </div>
                      ))}
                    </div>

                    {/* Real-time Adaptive Suggestion Banner */}
                    {(() => {
                      const completedSets = se.sets.filter(s => s.completed);
                      if (completedSets.length === 0) return null;

                      const lastCompletedSet = completedSets[completedSets.length - 1];
                      const lastCompletedSetIdx = se.sets.lastIndexOf(lastCompletedSet);
                      
                      // Don't show recommendation if all sets are completed (workout complete)
                      const allSetsCompleted = se.sets.every(s => s.completed);
                      if (allSetsCompleted) return null;

                      const prev = getLastExerciseSession(se.exerciseId, history, activeSession.id);
                      const suggestion = prev ? getExerciseSuggestion(se.exerciseId, "", history, activeSession.id, profile.weightUnit) : null;

                      const baselineWeight = suggestion ? suggestion.suggestedWeight : (prev ? prev.weight : lastCompletedSet.weight);
                      const baselineRepsRange = suggestion ? suggestion.suggestedReps : (prev ? prev.repsLabel : "10");

                      const adaptiveAdvice = getAdaptiveSuggestion(
                        lastCompletedSet.weight,
                        lastCompletedSet.reps,
                        lastCompletedSetIdx,
                        baselineWeight,
                        baselineRepsRange,
                        profile.weightUnit,
                        se.exerciseId,
                        history,
                        se.sets,
                        activeSession.id
                      );

                      const schemeBadgeColor =
                        adaptiveAdvice.scheme === "pyramid"
                          ? "bg-purple-100 text-purple-700 border-purple-200"
                          : adaptiveAdvice.scheme === "reverse_pyramid"
                          ? "bg-amber-100 text-amber-800 border-amber-200"
                          : "bg-blue-100 text-blue-700 border-blue-200";

                      const schemeBadgeIcon =
                        adaptiveAdvice.scheme === "pyramid" ? "🔺" :
                        adaptiveAdvice.scheme === "reverse_pyramid" ? "🔻" : "⚖️";

                      return (
                        <div className={`mt-3 p-3 rounded-xl border flex flex-col space-y-1.5 transition-all relative ${
                          adaptiveAdvice.action === "increase_weight"
                            ? "bg-emerald-50/70 border-emerald-100 text-emerald-800"
                            : adaptiveAdvice.action === "adjust_reps"
                            ? "bg-amber-50/70 border-amber-100 text-amber-800"
                            : "bg-slate-50/80 border-slate-100 text-slate-700"
                        }`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-1.5 text-xs font-bold">
                              <BrainCircuit className="h-4 w-4 text-blue-600 animate-pulse" />
                              <span>GymBro Live Adaptive Advice</span>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${schemeBadgeColor}`}>
                                {schemeBadgeIcon} {adaptiveAdvice.schemeLabel}
                              </span>
                            </div>
                            <button
                              onClick={() => speakText(adaptiveAdvice.reason)}
                              className="p-1 rounded-md hover:bg-black/5 active:bg-black/10 transition-colors text-slate-500 hover:text-slate-700"
                              title="Speak advice"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] font-semibold leading-relaxed pr-6">
                            {adaptiveAdvice.reason}
                          </p>
                        </div>
                      );
                    })()}

                    <button
                      onClick={() => handleAddSet(exIdx)}
                      className="mt-2 text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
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

        {/* Dynamic exercise adder */}
        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm">
          <button
            onClick={() => setShowAddExModal(true)}
            className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center justify-center space-x-2 transition-all active:scale-[0.99]"
            id="live-trigger-add-ex-btn"
          >
            <PlusCircle className="h-4.5 w-4.5" />
            <span>Add Exercise to Live Workout</span>
          </button>
        </div>

      </div>

      {/* Accidental Discard confirmation */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl border border-slate-100 space-y-4 text-center"
          >
            <div className="inline-flex h-12 w-12 bg-red-50 text-red-600 rounded-full items-center justify-center">
              <XCircle className="h-6 w-6" />
            </div>
            <h3 className="font-extrabold text-slate-800 text-lg leading-tight">Discard Workout Session?</h3>
            <p className="text-slate-500 text-xs">
              Are you sure? This will delete all sets you have logged during this active workout session. This action cannot be undone.
            </p>

            <div className="flex space-x-3 pt-2">
              <button
                onClick={() => setShowDiscardConfirm(false)}
                className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl hover:bg-slate-50"
                id="discard-no"
              >
                Keep Lifting
              </button>
              <button
                onClick={() => {
                  discardActiveSession();
                  setShowDiscardConfirm(false);
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow"
                id="discard-yes"
              >
                Yes, Discard
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Workout completion finish dialog with Notes input */}
      {showFinishModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl border border-slate-100 space-y-4"
          >
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-800 text-lg flex items-center space-x-2">
                <CheckCircle className="h-5 w-5 text-emerald-500" />
                <span>Workout Summary</span>
              </h3>
              <button
                onClick={() => setShowFinishModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFinishSave} className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-xl text-center space-y-1">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block">Total Duration</span>
                <span className="text-2xl font-black text-slate-800 font-mono">{formatStopwatch(elapsed)}</span>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Add Training Notes (Optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Felt highly energetic, broke my squat rep goals! Slightly sore shoulders."
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 text-xs text-slate-700"
                  id="live-notes-textarea"
                />
              </div>

              <div className="flex space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFinishModal(false)}
                  className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold text-xs rounded-xl hover:bg-slate-50"
                  id="finish-cancel-btn"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow flex items-center justify-center space-x-1.5"
                  id="finish-confirm-btn"
                >
                  <Save className="h-4 w-4" />
                  <span>Log to History</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {/* AI Pose Coach Camera Modal */}
      {cameraSetContext && (
        <PoseCoachModal
          exerciseId={cameraSetContext.exerciseId}
          exerciseName={cameraSetContext.exerciseName}
          targetWeight={cameraSetContext.targetWeight}
          weightUnit={profile.weightUnit}
          onClose={() => setCameraSetContext(null)}
          onSaveSet={(reps, weight) => {
            // Update stats
            handleUpdateSetDetails(cameraSetContext.exIdx, cameraSetContext.setIdx, "reps", reps);
            handleUpdateSetDetails(cameraSetContext.exIdx, cameraSetContext.setIdx, "weight", weight);
            
            const exIdx = cameraSetContext.exIdx;
            const setIdx = cameraSetContext.setIdx;
            
            setCameraSetContext(null);
            
            // Mark completed and play adaptive advice via handleToggleSetComplete
            setTimeout(() => {
              handleToggleSetComplete(exIdx, setIdx);
            }, 100);
          }}
        />
      )}

      {/* Floating Hands-Free Voice Logger FAB */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end space-y-2">
        <AnimatePresence>
          {voiceStatus !== "idle" && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="bg-slate-900 text-white rounded-2xl p-4 shadow-xl border border-slate-800 max-w-xs text-xs space-y-1.5 mr-2"
            >
              <div className="flex items-center justify-between font-bold text-[10px] uppercase tracking-wider text-slate-400">
                <span>GymBro Voice Assistant</span>
                <button onClick={() => setVoiceStatus("idle")} className="text-slate-500 hover:text-white">✕</button>
              </div>
              <p className={`font-semibold ${
                voiceStatus === "success" ? "text-emerald-400" : voiceStatus === "error" ? "text-red-400" : "text-white"
              }`}>
                {voiceMsg}
              </p>
              {transcriptText && (
                <p className="text-slate-400 italic">"{transcriptText}"</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={isListening ? () => recognitionRef.current?.stop() : startVoiceLogging}
          className={`h-14 w-14 rounded-full flex items-center justify-center shadow-lg transition-all border ${
            isListening
              ? "bg-red-500 border-red-400 text-white"
              : voiceStatus === "parsing"
              ? "bg-amber-500 border-amber-400 text-white animate-pulse"
              : "bg-blue-600 border-blue-500 hover:bg-blue-700 text-white"
          }`}
          title="Hands-Free Voice Logger"
          id="voice-logger-fab"
        >
          {isListening ? (
            <div className="flex space-x-1 items-center">
              <span className="w-1.5 h-3 bg-white rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
              <span className="w-1.5 h-3 bg-white rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
              <span className="w-1.5 h-3 bg-white rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
            </div>
          ) : (
            <Mic className="h-5.5 w-5.5" />
          )}
        </motion.button>
      </div>

      {/* Live Form Demonstration GIF Modal */}
      {previewAnimExercise && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[90] flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 text-white rounded-3xl p-6 max-w-md w-full shadow-2xl relative flex flex-col space-y-4">
            <button
              onClick={() => setPreviewAnimExercise(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white bg-slate-800 rounded-full transition-all"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-400 block mb-1">
                ExerciseDB Form Demonstration
              </span>
              <h3 className="text-xl font-extrabold text-white leading-tight">
                {previewAnimExercise.name}
              </h3>
            </div>

            <ExerciseFormViewer
              gifUrl={previewAnimExercise.gifUrl}
              name={previewAnimExercise.name}
              maxHeightClass="max-h-56"
            />

            {previewAnimExercise.instructions && previewAnimExercise.instructions.length > 0 && (
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">Execution Instructions:</span>
                <ol className="list-decimal list-inside text-xs text-slate-300 space-y-1.5 font-medium">
                  {previewAnimExercise.instructions.map((step, idx) => (
                    <li key={idx} className="leading-relaxed">{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Exercise Selection Modal for Adding Exercises on the fly */}
      {showAddExModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-50">
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-lg shadow-2xl border border-slate-100 flex flex-col max-h-[85vh] overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-blue-600/30 rounded-xl border border-blue-500/30">
                  <Dumbbell className="h-5 w-5 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base leading-tight">Add Exercise</h3>
                  <span className="text-[10px] text-slate-400 font-semibold block">Select from exercise database</span>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowAddExModal(false);
                  setExerciseSearchQuery("");
                }}
                className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                id="add-ex-modal-close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search Input & Category Filters */}
            <div className="p-4 border-b border-slate-100 bg-slate-50/70 space-y-3">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={exerciseSearchQuery}
                  onChange={(e) => setExerciseSearchQuery(e.target.value)}
                  placeholder="Search exercise by name or muscle (e.g. Bench, Squat, Biceps)..."
                  className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 shadow-sm"
                  id="live-ex-search-input"
                  autoFocus
                />
                {exerciseSearchQuery && (
                  <button
                    onClick={() => setExerciseSearchQuery("")}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Muscle Category Filter Chips */}
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-xs">
                {["All", "Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio"].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedMuscleCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition-all ${
                      selectedMuscleCategory === cat
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Exercise List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 max-h-[50vh]">
              {(() => {
                const query = exerciseSearchQuery.toLowerCase().trim();
                const filtered = exercises.filter((ex) => {
                  const catStr = String(ex.category || "").toLowerCase();
                  const primaryMuscles = (ex as any).primaryMuscles as string[] | undefined;
                  const nameMatch = ex.name.toLowerCase().includes(query);
                  const catMatch = catStr.includes(query);
                  const muscleMatch = primaryMuscles?.some(m => String(m).toLowerCase().includes(query));

                  const searchMatches = !query || nameMatch || catMatch || muscleMatch;

                  const categoryMatches =
                    selectedMuscleCategory === "All" ||
                    catStr.includes(selectedMuscleCategory.toLowerCase()) ||
                    (selectedMuscleCategory === "Arms" && (
                      catStr.includes("biceps") ||
                      catStr.includes("triceps") ||
                      catStr.includes("forearms")
                    )) ||
                    primaryMuscles?.some(m => String(m).toLowerCase().includes(selectedMuscleCategory.toLowerCase()));

                  return searchMatches && categoryMatches;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="text-center py-10 space-y-2">
                      <p className="text-slate-500 font-bold text-xs">No matching exercises found</p>
                      <button
                        onClick={() => {
                          setExerciseSearchQuery("");
                          setSelectedMuscleCategory("All");
                        }}
                        className="text-blue-600 text-xs font-bold underline"
                      >
                        Reset search & filters
                      </button>
                    </div>
                  );
                }

                return filtered.map((ex) => {
                  const isAlreadyInSession = activeSession.exercises.some(
                    (se) => String(se.exerciseId) === String(ex.id)
                  );

                  return (
                    <div
                      key={ex.id}
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                        isAlreadyInSession
                          ? "bg-slate-50 border-slate-200 opacity-60"
                          : "bg-white border-slate-200 hover:border-blue-300 hover:shadow-sm"
                      }`}
                    >
                      <div className="flex-1 min-w-0 pr-3">
                        <h4 className="font-extrabold text-slate-800 text-xs truncate">{ex.name}</h4>
                        <div className="flex items-center space-x-2 mt-1">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-bold text-[10px] rounded-md uppercase tracking-wider">
                            {ex.category}
                          </span>
                          {ex.equipment && (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-600 font-semibold text-[10px] rounded-md capitalize">
                              {ex.equipment}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => handleAddExerciseOnTheFly(ex.id)}
                        disabled={isAlreadyInSession}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1 ${
                          isAlreadyInSession
                            ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                            : "bg-slate-900 hover:bg-slate-800 text-white shadow-sm active:scale-95 transition-all"
                        }`}
                      >
                        {isAlreadyInSession ? (
                          <span>Added</span>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                });
              })()}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
