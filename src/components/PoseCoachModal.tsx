import React, { useEffect, useRef, useState } from "react";
import { X, Camera, Volume2, VolumeX, CheckCircle, BrainCircuit, RefreshCw, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Landmark, PoseRepCounter, ExerciseType, FormFeedback } from "../utils/poseEngine";
import { speakText } from "../utils/gymLocationService";

interface PoseCoachModalProps {
  exerciseId: string | number;
  exerciseName: string;
  targetWeight: number;
  weightUnit: string;
  onClose: () => void;
  onSaveSet: (reps: number, weight: number) => void;
}

export const PoseCoachModal: React.FC<PoseCoachModalProps> = ({
  exerciseId,
  exerciseName,
  targetWeight,
  weightUnit,
  onClose,
  onSaveSet
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [modelLoaded, setModelLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [countingStarted, setCountingStarted] = useState(false);
  
  const [repsCount, setRepsCount] = useState(0);
  const [feedback, setFeedback] = useState<FormFeedback>({
    reps: 0,
    tempo: "0-0-0",
    backVerdict: "Good",
    depthPercent: 0,
    symmetryScore: 100
  });

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showConfirm, setShowConfirm] = useState(false);
  const [finalReps, setFinalReps] = useState(0);
  const [finalWeight, setFinalWeight] = useState(targetWeight);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");

  // References to active pose tracking variables
  const repCounterRef = useRef<PoseRepCounter | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const getExerciseType = (name: string): ExerciseType => {
    const n = name.toLowerCase();
    
    // Leg Bend category
    if (n.includes("squat") || n.includes("lunge") || n.includes("leg press") || n.includes("calf")) {
      return "squat";
    }
    // Hinge category
    if (n.includes("deadlift") || n.includes("hinge") || n.includes("good morning")) {
      return "hinge";
    }
    // Push category (elbow extension)
    if (n.includes("press") || n.includes("pushup") || n.includes("dip")) {
      return "push";
    }
    // Pull category (elbow retraction)
    if (n.includes("row") || n.includes("pullup") || n.includes("chinup") || n.includes("lat pull") || n.includes("pulldown")) {
      return "pull";
    }
    // Flexion category (elbow curls/extension movements)
    if (n.includes("curl") || n.includes("extension") || n.includes("kickback") || n.includes("raising")) {
      return "flexion";
    }
    
    return "flexion"; // Default fallback
  };

  // Text-To-Speech speaker
  const speakCue = (text: string) => {
    if (!soundEnabled) return;
    speakText(text);
  };

  // Dynamically load external scripts
  const loadScript = (src: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.crossOrigin = "anonymous";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Failed to load script ${src}`));
      document.head.appendChild(script);
    });
  };

  useEffect(() => {
    let active = true;
    setLoadError(null);
    setModelLoaded(false);
    const exType = getExerciseType(exerciseName);
    repCounterRef.current = new PoseRepCounter(exType);

    const initPoseTracking = async () => {
      try {
        // Load MediaPipe scripts from Google CDN
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js");
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js");

        if (!active) return;

        // Fetch pose objects
        const MP = window as any;
        if (!MP.Pose || !MP.Camera) {
          throw new Error("MediaPipe libraries did not bind correctly.");
        }

        const pose = new MP.Pose({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
        });

        pose.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        pose.onResults((results: any) => {
          if (!active || !results.poseLandmarks || !canvasRef.current || !videoRef.current) return;

          const canvas = canvasRef.current;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;

          // Clear and mirror render canvas ONLY if user-facing
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.save();
          if (facingMode === "user") {
            ctx.scale(-1, 1);
            ctx.translate(-canvas.width, 0);
          }

          // Draw the live video frame onto the canvas as background
          if (results.image) {
            ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
          }

          // Draw skeleton keypoints overlay
          drawSkeleton(ctx, results.poseLandmarks, canvas.width, canvas.height);
          ctx.restore();

          // Feed into our progressive rep counter state machine
          if (repCounterRef.current) {
            const feed = repCounterRef.current.processFrame(results.poseLandmarks);
            setFeedback(feed);
            setRepsCount(feed.reps);

            if (feed.speechCue) {
              speakCue(feed.speechCue);
            }
          }
        });

        // Introduce a small 200ms delay to allow hardware lens release
        await new Promise(resolve => setTimeout(resolve, 200));
        if (!active) return;

        // Initialize Camera Stream with facingMode
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
        
        activeStreamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          setCameraActive(true);
        }

        // Custom requestAnimationFrame loop to feed video frames into MediaPipe
        const processFrameLoop = async () => {
          if (!active) return;
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              await pose.send({ image: videoRef.current });
            } catch (e) {
              // Suppress frame skip errors
            }
          }
          animationFrameRef.current = requestAnimationFrame(processFrameLoop);
        };

        processFrameLoop();
        setModelLoaded(true);
        speakCue("AI Camera Active. Get in frame to begin.");
      } catch (err: any) {
        console.error("Camera pose load failure:", err);
        if (!active) return;
        const msg = String(err?.message || err?.name || "");
        if (err?.name === "NotAllowedError" || msg.toLowerCase().includes("permission")) {
          setLoadError("Camera permission denied. Please allow camera access in your browser/device settings and retry.");
        } else if (err?.name === "NotFoundError") {
          setLoadError("No camera device found on this device.");
        } else if (msg.toLowerCase().includes("failed to load script")) {
          setLoadError("Could not load AI Pose models. An internet connection is required to initialize MediaPipe Pose.");
        } else {
          setLoadError(msg || "Failed to initialize AI Pose Coach camera.");
        }
      }
    };

    initPoseTracking();

    return () => {
      active = false;
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      if (videoRef.current) {
        try {
          videoRef.current.pause();
          videoRef.current.srcObject = null;
        } catch (e) {}
      }
      if (activeStreamRef.current) {
        activeStreamRef.current.getTracks().forEach(track => {
          try { track.stop(); } catch(e) {}
        });
        activeStreamRef.current = null;
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [facingMode, retryCounter]);

  // Helper to draw landmarks on canvas
  const drawSkeleton = (ctx: CanvasRenderingContext2D, landmarks: Landmark[], w: number, h: number) => {
    // Draw connections
    const connections = [
      [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], // Upper body
      [11, 23], [12, 24], [23, 24], // Torso
      [23, 25], [25, 27], [24, 26], [26, 28] // Lower body
    ];

    ctx.strokeStyle = "#818cf8"; // indigo skeleton line
    ctx.lineWidth = 4;

    connections.forEach(([i1, i2]) => {
      const p1 = landmarks[i1];
      const p2 = landmarks[i2];
      if (p1 && p2 && (p1.visibility || 0) > 0.4 && (p2.visibility || 0) > 0.4) {
        ctx.beginPath();
        ctx.moveTo(p1.x * w, p1.y * h);
        ctx.lineTo(p2.x * w, p2.y * h);
        ctx.stroke();
      }
    });

    // Draw coordinate dots
    landmarks.forEach((p, idx) => {
      if ((p.visibility || 0) < 0.4 || idx < 11) return; // skip face keypoints to avoid UI clutter
      ctx.fillStyle = idx % 2 === 0 ? "#10b981" : "#3b82f6"; // emerald or blue dots
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, 6, 0, 2 * Math.PI);
      ctx.fill();
    });
  };

  const handleFinishSet = () => {
    setFinalReps(repsCount);
    // Stop camera stream immediately
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach(track => track.stop());
    }
    setShowConfirm(true);
  };

  const handleConfirmSave = () => {
    onSaveSet(finalReps, finalWeight);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 overflow-hidden">
      {/* Off-screen video feed for tracking */}
      <video ref={videoRef} className="hidden" playsInline muted width="640" height="480" />

      {/* Main Camera UI Frame */}
      <div className="relative w-full h-full max-w-lg bg-slate-900 flex flex-col justify-between p-4">
        
        {/* Top bar controls */}
        <div className="flex items-center justify-between text-white relative z-10">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 bg-indigo-500/20 text-indigo-400 rounded-lg">
              <BrainCircuit className="h-4 w-4 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400">AI Pose Tracker</span>
              <h4 className="text-xs font-extrabold text-white truncate max-w-[180px]">{exerciseName}</h4>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                setModelLoaded(false); // Display loading spinner while camera restarts
                if (animationFrameRef.current !== null) {
                  cancelAnimationFrame(animationFrameRef.current);
                  animationFrameRef.current = null;
                }
                if (activeStreamRef.current) {
                  activeStreamRef.current.getTracks().forEach(track => track.stop());
                  activeStreamRef.current = null;
                }
                setFacingMode(prev => prev === "user" ? "environment" : "user");
              }}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 transition-colors"
              title="Flip Camera"
            >
              <RefreshCw className="h-4 w-4 text-indigo-400" />
            </button>
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 transition-colors"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-emerald-400" /> : <VolumeX className="h-4 w-4 text-rose-400" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Camera Feed Screen container */}
        <div className="relative flex-1 rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 my-4 flex items-center justify-center">
          {/* Skeleton Overlay Canvas */}
          <canvas
            ref={canvasRef}
            width="640"
            height="480"
            className="absolute inset-0 w-full h-full object-cover z-10"
          />

          {!modelLoaded && loadError && (
            <div className="text-center space-y-3 p-6 text-slate-300 relative z-20 max-w-xs mx-auto">
              <div className="h-12 w-12 rounded-2xl bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h5 className="font-bold text-sm text-white">Unable to Start AI Pose Coach</h5>
              <p className="text-xs text-slate-400 leading-relaxed">{loadError}</p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRetryCounter(c => c + 1)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {!modelLoaded && !loadError && (
            <div className="text-center space-y-3 p-6 text-slate-400 relative z-20">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-indigo-500 mx-auto" />
              <h5 className="font-bold text-sm text-slate-200">Initializing MediaPipe WASM Engine...</h5>
              <p className="text-[10px] text-slate-500 max-w-[220px] mx-auto leading-relaxed">
                Loading joint-tracking models locally. Please enable camera access when prompted.
              </p>
            </div>
          )}

          {modelLoaded && (
            <div className="absolute top-4 left-4 z-20 bg-slate-900/80 backdrop-blur border border-slate-700/50 rounded-xl px-3 py-2 text-white">
              <span className="text-[9px] font-black uppercase text-indigo-400 block tracking-widest">Rep Counter</span>
              <span className="text-3xl font-black">{repsCount}</span>
            </div>
          )}

          {modelLoaded && getExerciseType(exerciseName) === "squat" && (
            <div className="absolute top-4 right-4 z-20 bg-slate-900/80 backdrop-blur border border-slate-700/50 rounded-xl px-3 py-2 text-white">
              <span className="text-[9px] font-black uppercase text-amber-400 block tracking-widest">Squat Depth</span>
              <span className="text-sm font-black">{feedback.depthPercent}%</span>
            </div>
          )}

          {modelLoaded && feedback.backVerdict !== "Good" && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-rose-600/90 border border-rose-500 rounded-xl px-4 py-2 text-white text-xs font-black uppercase tracking-wider animate-bounce">
              ⚠️ Watch Back Posture!
            </div>
          )}
        </div>

        {/* Action Panel Footer */}
        <div className="relative z-10">
          <button
            onClick={handleFinishSet}
            disabled={!modelLoaded}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-extrabold text-sm rounded-xl transition-all shadow-lg shadow-indigo-500/25 flex items-center justify-center space-x-2"
          >
            <CheckCircle className="h-5 w-5" />
            <span>Finish Set & Save</span>
          </button>
        </div>

        {/* Post-Set Confirmation Overlay */}
        <AnimatePresence>
          {showConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/95 z-50 flex items-center justify-center p-6"
            >
              <motion.div
                initial={{ scale: 0.9, y: 15 }}
                animate={{ scale: 1, y: 0 }}
                className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm text-center text-white space-y-6"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-widest">Set Completed!</span>
                  <h3 className="text-xl font-black leading-tight text-white">Review & Confirm Set Stats</h3>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Reps edit box */}
                  <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-4 text-center">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Reps Counted</span>
                    <div className="flex items-center justify-center space-x-2 mt-2">
                      <button 
                        onClick={() => setFinalReps(Math.max(0, finalReps - 1))}
                        className="h-6 w-6 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-black"
                      >
                        -
                      </button>
                      <span className="text-lg font-black">{finalReps}</span>
                      <button 
                        onClick={() => setFinalReps(finalReps + 1)}
                        className="h-6 w-6 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-black"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Weight edit box */}
                  <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-4 text-center">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Weight Used</span>
                    <div className="flex items-center justify-center space-x-1.5 mt-2">
                      <input
                        type="number"
                        step="0.5"
                        value={finalWeight}
                        onChange={(e) => setFinalWeight(parseFloat(e.target.value) || 0)}
                        className="w-16 bg-slate-750 border border-slate-650 rounded px-1.5 py-0.5 text-center text-sm font-black text-white focus:outline-none"
                      />
                      <span className="text-xs font-bold text-slate-400">{weightUnit}</span>
                    </div>
                  </div>
                </div>

                {/* Info line */}
                <p className="text-[10px] text-slate-400 leading-relaxed font-medium">
                  We detected a pace of **{feedback.tempo}**. Keeping target details correct helps progressive overload calculations!
                </p>

                <div className="flex space-x-3">
                  <button
                    onClick={() => {
                      setShowConfirm(false);
                      // Re-request camera stream logic could be added here, or let them restart onClose
                      onClose();
                    }}
                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl"
                  >
                    Discard
                  </button>
                  <button
                    onClick={handleConfirmSave}
                    className="flex-1 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs rounded-xl shadow-md"
                  >
                    Confirm & Save
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
};
