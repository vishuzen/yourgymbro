import React, { useState, useEffect, useRef, useMemo } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { useAppActivity } from "../context/AppActivityContext";
import { MealType, FoodItem } from "../types";
import {
  analyzeFoodImageWithGemini,
  analyzeFoodTextWithGemini,
  DetailedFoodAnalysisResult,
  AnalyzedFoodItem
} from "../utils/geminiFoodScanner";
import {
  Utensils,
  Camera,
  Plus,
  Sparkles,
  Flame,
  PieChart,
  Calendar,
  Trash2,
  X,
  Upload,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Beef,
  Wheat,
  Droplet,
  Edit2,
  Image as ImageIcon,
  Bookmark,
  Star,
  BookmarkCheck,
  Search
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

/**
 * Downscales an image base64 string to a lightweight thumbnail (~5-15 KB)
 * to avoid exceeding localStorage quota limits when logging meal photos.
 */
function compressImageThumbnail(
  base64Data: string,
  maxWidth = 200,
  maxHeight = 200,
  quality = 0.5
): Promise<string> {
  return new Promise((resolve) => {
    if (!base64Data || typeof window === "undefined") {
      return resolve(base64Data);
    }
    const img = new Image();
    img.onload = () => {
      let width = img.width;
      let height = img.height;

      if (width > maxWidth || height > maxHeight) {
        if (width > height) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      } else {
        resolve(base64Data);
      }
    };
    img.onerror = () => resolve(base64Data);
    img.src = base64Data.startsWith("data:") ? base64Data : `data:image/jpeg;base64,${base64Data}`;
  });
}

export const CalorieTrackerView: React.FC = () => {
  const {
    foodLogs,
    todayCalorieLog,
    dailyCalorieGoal,
    updateCalorieGoal,
    logFoodItem,
    deleteFoodItem,
    savedMeals,
    saveCustomMeal,
    deleteSavedMeal
  } = useWorkout();

  const { logEvent } = useAppActivity();

  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);
  const [selectedDateStr, setSelectedDateStr] = useState<string>(todayStr);

  const weekDays = useMemo(() => {
    const today = new Date();
    const days = [];
    const dayLabels = ["S", "M", "T", "W", "T", "F", "S"];
    for (let i = -7; i <= 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const dateStr = d.toISOString().split("T")[0];
      days.push({
        dayName: dayLabels[d.getDay()],
        dayNum: d.getDate(),
        dateStr,
        isToday: i === 0
      });
    }
    return days;
  }, []);

  const activeCalorieLog = useMemo(() => {
    if (selectedDateStr === todayCalorieLog.date) return todayCalorieLog;
    if (foodLogs && foodLogs[selectedDateStr]) return foodLogs[selectedDateStr];
    return {
      date: selectedDateStr,
      items: [],
      targetCalories: dailyCalorieGoal,
      targetProtein: Math.round((dailyCalorieGoal * 0.30) / 4),
      targetCarbs: Math.round((dailyCalorieGoal * 0.40) / 4),
      targetFat: Math.round((dailyCalorieGoal * 0.30) / 9)
    };
  }, [selectedDateStr, todayCalorieLog, foodLogs, dailyCalorieGoal]);

  // Modals state
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showTextModal, setShowTextModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showSavedMealsModal, setShowSavedMealsModal] = useState(false);

  // Saved Meals search & preset toggle
  const [savedMealsSearch, setSavedMealsSearch] = useState("");
  const [saveToPresets, setSaveToPresets] = useState(false);

  // Live Camera state
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);

  // Photo scanner state
  const [selectedImageBase64, setSelectedImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [recognizedResult, setRecognizedResult] = useState<DetailedFoodAnalysisResult | null>(null);

  // Text AI scanner state
  const [textInput, setTextInput] = useState("");
  const [isTextAnalyzing, setIsTextAnalyzing] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);

  // Manual entry state
  const [manualName, setManualName] = useState("");
  const [manualMealType, setManualMealType] = useState<MealType>("Lunch");
  const [manualCalories, setManualCalories] = useState("350");
  const [manualProtein, setManualProtein] = useState("15");
  const [manualCarbs, setManualCarbs] = useState("45");
  const [manualFat, setManualFat] = useState("10");
  const [manualPortion, setManualPortion] = useState("1 serving");

  // Goal modal state
  const [customCalorieGoal, setCustomCalorieGoal] = useState(dailyCalorieGoal.toString());

  // Meal Log Filter tab state
  const [activeMealFilter, setActiveMealFilter] = useState<string>("All");

  // Calculated totals
  const totalCalories = activeCalorieLog.items.reduce((sum, i) => sum + i.calories, 0);
  const totalProtein = activeCalorieLog.items.reduce((sum, i) => sum + i.protein, 0);
  const totalCarbs = activeCalorieLog.items.reduce((sum, i) => sum + i.carbs, 0);
  const totalFat = activeCalorieLog.items.reduce((sum, i) => sum + i.fat, 0);

  const remainingCalories = Math.max(0, dailyCalorieGoal - totalCalories);
  const caloriePercent = Math.min(100, Math.round((totalCalories / dailyCalorieGoal) * 100));

  const proteinPercent = Math.min(100, Math.round((totalProtein / activeCalorieLog.targetProtein) * 100));
  const carbsPercent = Math.min(100, Math.round((totalCarbs / activeCalorieLog.targetCarbs) * 100));
  const fatPercent = Math.min(100, Math.round((totalFat / activeCalorieLog.targetFat) * 100));

  // Start live WebCam viewfinder
  const startCamera = async () => {
    setScanError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" }
      });
      setMediaStream(stream);
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn("WebCam access error:", err);
      // Fallback: trigger native hidden camera input
      const nativeInput = document.getElementById("food-camera-capture-input") as HTMLInputElement;
      if (nativeInput) {
        nativeInput.click();
      } else {
        setScanError("Could not access camera. Please allow camera permissions or upload a food photo.");
      }
    }
  };

  // Stop camera media stream
  const stopCamera = () => {
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      setMediaStream(null);
    }
    setIsCameraActive(false);
  };

  // Capture frame snapshot from video element
  const takeSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setSelectedImageBase64(dataUrl);
      setImageMimeType("image/jpeg");
      stopCamera();
    }
  };

  // Sync mediaStream to videoRef
  useEffect(() => {
    if (isCameraActive && videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
    }
  }, [isCameraActive, mediaStream]);

  // Clean up camera on modal close
  useEffect(() => {
    if (!showPhotoModal) {
      stopCamera();
    }
  }, [showPhotoModal]);

  // Handle Image Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    stopCamera();
    const file = e.target.files?.[0];
    if (!file) return;

    setImageMimeType(file.type || "image/jpeg");
    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImageBase64(reader.result as string);
      setScanError(null);
      setRecognizedResult(null);
    };
    reader.readAsDataURL(file);
  };

  // Run AI Vision Scanner
  const runPhotoScanner = async () => {
    if (!selectedImageBase64) return;

    setIsScanning(true);
    setScanError(null);

    try {
      const result = await analyzeFoodImageWithGemini(selectedImageBase64, imageMimeType);
      setRecognizedResult(result);
    } catch (err: any) {
      setScanError(err.message || "Failed to scan food image.");
    } finally {
      setIsScanning(false);
    }
  };

  // Run AI Text Scanner
  const runTextScanner = async () => {
    if (!textInput.trim()) return;

    setIsTextAnalyzing(true);
    setTextError(null);

    try {
      const result = await analyzeFoodTextWithGemini(textInput);
      setRecognizedResult(result);
      setShowTextModal(false);
      setShowPhotoModal(true); // show confirmation preview modal
    } catch (err: any) {
      setTextError(err.message || "Failed to analyze meal text.");
    } finally {
      setIsTextAnalyzing(false);
    }
  };

  // Confirm and save ALL food items from AI recognition result into daily log
  const handleSaveRecognizedItem = async () => {
    if (!recognizedResult || recognizedResult.items.length === 0) return;

    let thumbnail: string | undefined = undefined;
    if (selectedImageBase64) {
      try {
        thumbnail = await compressImageThumbnail(selectedImageBase64, 200, 200, 0.5);
      } catch (e) {
        console.warn("Thumbnail compression failed, logging without image:", e);
      }
    }

    recognizedResult.items.forEach((item, index) => {
      logFoodItem(todayCalorieLog.date, {
        name: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        portionSize: item.portion,
        mealType: recognizedResult.mealType,
        // Only attach lightweight thumbnail to the first logged item to conserve storage
        imageUrl: index === 0 ? thumbnail : undefined
      });
    });

    // Reset scanner state
    setSelectedImageBase64(null);
    setRecognizedResult(null);
    setShowPhotoModal(false);
  };

  // Helper to update individual item in recognized list
  const updateRecognizedItem = (itemId: string, field: keyof AnalyzedFoodItem, value: any) => {
    if (!recognizedResult) return;
    const updatedItems = recognizedResult.items.map((it) => {
      if (it.id === itemId) {
        return { ...it, [field]: value };
      }
      return it;
    });

    const newCals = updatedItems.reduce((s, i) => s + i.calories, 0);
    const newPro = updatedItems.reduce((s, i) => s + i.protein, 0);
    const newCarbs = updatedItems.reduce((s, i) => s + i.carbs, 0);
    const newFat = updatedItems.reduce((s, i) => s + i.fat, 0);

    setRecognizedResult({
      ...recognizedResult,
      items: updatedItems,
      totalCalories: newCals,
      totalProtein: newPro,
      totalCarbs: newCarbs,
      totalFat: newFat
    });
  };

  // Helper to delete an item from recognized list
  const deleteRecognizedItem = (itemId: string) => {
    if (!recognizedResult) return;
    const updatedItems = recognizedResult.items.filter((it) => it.id !== itemId);
    const newCals = updatedItems.reduce((s, i) => s + i.calories, 0);
    const newPro = updatedItems.reduce((s, i) => s + i.protein, 0);
    const newCarbs = updatedItems.reduce((s, i) => s + i.carbs, 0);
    const newFat = updatedItems.reduce((s, i) => s + i.fat, 0);

    setRecognizedResult({
      ...recognizedResult,
      items: updatedItems,
      totalCalories: newCals,
      totalProtein: newPro,
      totalCarbs: newCarbs,
      totalFat: newFat
    });
  };

  // Helper to add a custom item to recognized list
  const addRecognizedItem = () => {
    if (!recognizedResult) return;
    const newItem: AnalyzedFoodItem = {
      id: `custom_${Date.now()}`,
      name: "New Side Dish",
      portion: "1 serving",
      calories: 100,
      protein: 5,
      carbs: 15,
      fat: 3
    };
    const updatedItems = [...recognizedResult.items, newItem];
    setRecognizedResult({
      ...recognizedResult,
      items: updatedItems,
      totalCalories: updatedItems.reduce((s, i) => s + i.calories, 0),
      totalProtein: updatedItems.reduce((s, i) => s + i.protein, 0),
      totalCarbs: updatedItems.reduce((s, i) => s + i.carbs, 0),
      totalFat: updatedItems.reduce((s, i) => s + i.fat, 0)
    });
  };

  // Save manual food item
  const handleSaveManualItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;

    const itemData = {
      name: manualName.trim(),
      calories: Math.max(0, parseInt(manualCalories) || 0),
      protein: Math.max(0, parseInt(manualProtein) || 0),
      carbs: Math.max(0, parseInt(manualCarbs) || 0),
      fat: Math.max(0, parseInt(manualFat) || 0),
      portionSize: manualPortion.trim() || "1 serving",
      mealType: manualMealType
    };

    logFoodItem(selectedDateStr, itemData);
    logEvent(
      "food_logged",
      { food: itemData.name, calories: itemData.calories, protein: itemData.protein },
      `Logged food: ${itemData.name} (${itemData.calories} kcal, ${itemData.protein}g protein)`
    );

    if (saveToPresets) {
      saveCustomMeal(itemData);
    }

    setManualName("");
    setSaveToPresets(false);
    setShowManualModal(false);
  };

  // 1-Click Log a Saved Meal
  const handleLogSavedMeal = (meal: any) => {
    logFoodItem(selectedDateStr, {
      name: meal.name,
      calories: meal.calories,
      protein: meal.protein,
      carbs: meal.carbs,
      fat: meal.fat,
      portionSize: meal.portionSize || "1 serving",
      mealType: meal.mealType,
      imageUrl: meal.imageUrl
    });
  };

  // Save goal updates
  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(customCalorieGoal);
    if (val > 0) {
      updateCalorieGoal(val);
      setShowGoalModal(false);
    }
  };

  const mealTypesList: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

  return (
    <div className="space-y-6 pb-20 w-full max-w-full overflow-x-hidden">
      {/* ── 1. Top Scrollable Date Strip (Full Width, No Card Enclosure) ───────── */}
      <div className="w-full overflow-x-auto scrollbar-none py-1">
        <div className="flex items-center justify-between sm:justify-start space-x-3 sm:space-x-5 min-w-full px-1">
          {weekDays.map((day) => {
            const isSelected = day.dateStr === selectedDateStr;
            const hasLog = Boolean(foodLogs && foodLogs[day.dateStr]?.items?.length);

            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => setSelectedDateStr(day.dateStr)}
                className="flex flex-col items-center justify-center cursor-pointer group focus:outline-none py-1 shrink-0"
              >
                <div className="relative flex items-center justify-center mb-1">
                  <span className={`text-[11px] font-extrabold uppercase transition-colors ${
                    isSelected ? "text-slate-900 font-black" : "text-slate-400 group-hover:text-slate-600"
                  }`}>
                    {day.dayName}
                  </span>
                  <div className={`absolute -inset-1.5 rounded-full border border-dashed pointer-events-none transition-colors ${
                    isSelected ? "border-slate-800" : hasLog ? "border-orange-400" : "border-transparent"
                  }`} />
                </div>

                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs transition-all ${
                  isSelected
                    ? "bg-slate-900 text-white shadow-md scale-105"
                    : "text-slate-600 hover:bg-slate-100"
                }`}>
                  {day.dayNum}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 2. Action Controls Card (Enclosed & Overflow-Proof) ────────────────── */}
      <div className="w-full bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-slate-900">
              {selectedDateStr === todayStr ? "Today's Nutrition" : `Nutrition Summary`}
            </h1>
            <p className="text-slate-400 text-xs font-medium">
              Scan meal photos with AI, estimate calories, and balance macros
            </p>
          </div>
        </div>

        {/* 4 Action Buttons Grid inside Card (grid-cols-2 sm:grid-cols-4) */}
        <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            onClick={() => {
              setSelectedImageBase64(null);
              setRecognizedResult(null);
              setScanError(null);
              setShowPhotoModal(true);
            }}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-xs rounded-2xl transition-all shadow-md shadow-orange-500/20 active:scale-95 cursor-pointer w-full"
            id="scan-food-photo-btn"
          >
            <Camera className="h-4 w-4 shrink-0" />
            <span className="truncate">Scan Photo</span>
          </button>

          <button
            onClick={() => setShowTextModal(true)}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-2xl transition-all shadow-md cursor-pointer w-full"
            id="ai-text-log-btn"
          >
            <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="truncate">AI Text</span>
          </button>

          <button
            onClick={() => setShowManualModal(true)}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-2xl transition-all cursor-pointer w-full"
            id="manual-log-btn"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="truncate">Manual</span>
          </button>

          <button
            onClick={() => setShowSavedMealsModal(true)}
            className="flex items-center justify-center space-x-1.5 px-3 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200/80 font-extrabold text-xs rounded-2xl transition-all cursor-pointer w-full relative"
            id="saved-meals-btn"
          >
            <Star className="h-4 w-4 text-amber-500 fill-amber-400 shrink-0" />
            <span className="truncate">Saved Meals</span>
            {savedMeals.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 bg-amber-500 text-white rounded-full text-[10px] font-black shrink-0">
                {savedMeals.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── 3. Main Hero Nutrition Layout (Unconditional 50/50 Split Grid) ────── */}
      <div className="w-full grid grid-cols-2 gap-2.5 sm:gap-4 items-stretch">
        {/* Left Hero Card: Calorie Circle */}
        <div className="bg-white rounded-3xl p-3.5 sm:p-5 border border-slate-200/80 shadow-md h-full flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-xs sm:text-base text-slate-900 tracking-tight">Calories</h2>
            <div className="flex items-center space-x-1 sm:space-x-2">
              <button
                onClick={() => setShowGoalModal(true)}
                className="text-[10px] sm:text-xs font-extrabold text-slate-500 hover:text-orange-600 flex items-center space-x-1 bg-slate-50 hover:bg-slate-100 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-xl transition-all cursor-pointer"
              >
                <Edit2 className="h-3 w-3 shrink-0" />
                <span>{dailyCalorieGoal.toLocaleString()} goal</span>
              </button>
              <div className="p-1.5 sm:p-2 bg-orange-50 text-orange-500 rounded-xl">
                <Flame className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center py-1 my-auto w-full">
            <div className="relative w-full max-w-[140px] sm:max-w-[190px] aspect-square flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-slate-100 stroke-current"
                  strokeWidth="3"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-slate-800 stroke-current transition-all duration-1000 ease-out"
                  strokeWidth="3.5"
                  strokeDasharray={`${caloriePercent}, 100`}
                  strokeLinecap="round"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-1">
                <span className="font-display font-black text-2xl sm:text-4xl text-slate-900 tracking-tight leading-none">{totalCalories.toLocaleString()}</span>
                <span className="text-[10px] sm:text-xs font-extrabold text-slate-400 mt-0.5 sm:mt-1">{dailyCalorieGoal.toLocaleString()} kcal</span>
                <span className="text-[9px] sm:text-[11px] font-extrabold text-slate-500 mt-0.5">{remainingCalories.toLocaleString()} left</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: 3 Stacked Macro Mini Cards */}
        <div className="h-full flex flex-col justify-between space-y-2 sm:space-y-3">
          {/* Protein Card */}
          <div className="flex-1 bg-white rounded-3xl p-3 sm:p-4.5 border border-slate-200/80 shadow-md flex flex-col justify-between space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs sm:text-sm text-slate-900">Protein</span>
              <div className="p-1 sm:p-1.5 bg-rose-50 text-rose-500 rounded-xl">
                <Beef className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </div>
            </div>
            <div className="flex items-baseline space-x-1">
              <span className="font-black text-base sm:text-xl text-slate-900">{totalProtein}</span>
              <span className="font-extrabold text-[10px] sm:text-xs text-slate-400">/ {activeCalorieLog.targetProtein}g</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-500 rounded-full transition-all duration-700"
                style={{ width: `${proteinPercent}%` }}
              />
            </div>
          </div>

          {/* Carbs Card */}
          <div className="flex-1 bg-white rounded-3xl p-3 sm:p-4.5 border border-slate-200/80 shadow-md flex flex-col justify-between space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs sm:text-sm text-slate-900">Carbs</span>
              <div className="p-1 sm:p-1.5 bg-amber-50 text-amber-500 rounded-xl">
                <Wheat className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </div>
            </div>
            <div className="flex items-baseline space-x-1">
              <span className="font-black text-base sm:text-xl text-slate-900">{totalCarbs}</span>
              <span className="font-extrabold text-[10px] sm:text-xs text-slate-400">/ {activeCalorieLog.targetCarbs}g</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-700"
                style={{ width: `${carbsPercent}%` }}
              />
            </div>
          </div>

          {/* Fat Card */}
          <div className="flex-1 bg-white rounded-3xl p-3 sm:p-4.5 border border-slate-200/80 shadow-md flex flex-col justify-between space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs sm:text-sm text-slate-900">Fat</span>
              <div className="p-1 sm:p-1.5 bg-cyan-50 text-cyan-500 rounded-xl">
                <Droplet className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </div>
            </div>
            <div className="flex items-baseline space-x-1">
              <span className="font-black text-base sm:text-xl text-slate-900">{totalFat}</span>
              <span className="font-extrabold text-[10px] sm:text-xs text-slate-400">/ {activeCalorieLog.targetFat}g</span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-500 rounded-full transition-all duration-700"
                style={{ width: `${fatPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Today's Meal Log Table ─────────────────────────────────────── */}
      <div className="w-full space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-extrabold text-lg text-slate-800 tracking-tight">Today's Meal Log</h2>
            <p className="text-xs text-slate-400 font-medium">Detailed itemized table of all logged foods and macros</p>
          </div>

          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
            {["All", ...mealTypesList].map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveMealFilter(filter)}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${activeMealFilter === filter
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                  }`}
              >
                {filter === "All" && "🍽️ "}
                {filter === "Breakfast" && "🍳 "}
                {filter === "Lunch" && "🥗 "}
                {filter === "Dinner" && "🍲 "}
                {filter === "Snack" && "🍎 "}
                {filter}
              </button>
            ))}
          </div>
        </div>

  {/* Empty State OR Un-enclosed Full-Width Scrollable Table */}
  {activeCalorieLog.items.length === 0 ? (
    <div className="w-full bg-white rounded-3xl p-10 border border-slate-200/70 shadow-lg text-center space-y-3 flex flex-col items-center justify-center">
      <div className="p-4 bg-slate-50 text-slate-400 rounded-2xl border border-slate-100">
        <Utensils className="h-8 w-8" />
      </div>
      <h3 className="font-extrabold text-slate-800 text-sm">No activity yet</h3>
      <p className="text-xs text-slate-400 font-medium">Tap + or Scan Photo to start logging your meals</p>
    </div>
  ) : (
    <div className="w-full overflow-x-auto border-t border-b border-slate-200/80 py-1">
      <table className="w-full text-left text-xs min-w-[640px]">
        <thead>
          <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
            <th className="py-3.5 px-4">Food Item</th>
            <th className="py-3.5 px-3">Meal Category</th>
            <th className="py-3.5 px-3">Portion</th>
            <th className="py-3.5 px-3 text-right">Calories</th>
            <th className="py-3.5 px-3 text-right">Protein</th>
            <th className="py-3.5 px-3 text-right">Carbs</th>
            <th className="py-3.5 px-3 text-right">Fat</th>
            <th className="py-3.5 px-4 text-center">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
          {(() => {
            const filteredItems = activeMealFilter === "All"
              ? activeCalorieLog.items
              : activeCalorieLog.items.filter((i) => i.mealType === activeMealFilter);

            if (filteredItems.length === 0) {
              return (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 italic">
                    No logged items found under category "{activeMealFilter}".
                  </td>
                </tr>
              );
            }

            return filteredItems.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3 px-4">
                  <div className="flex items-center space-x-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-9 h-9 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center font-bold text-xs shrink-0">
                        {item.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span className="font-extrabold text-slate-800 text-xs">{item.name}</span>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full font-bold text-[10px] ${
                    item.mealType === "Breakfast" ? "bg-amber-50 text-amber-700 border border-amber-200/60" :
                    item.mealType === "Lunch" ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60" :
                    item.mealType === "Dinner" ? "bg-purple-50 text-purple-700 border border-purple-200/60" :
                    "bg-blue-50 text-blue-700 border border-blue-200/60"
                  }`}>
                    <span>
                      {item.mealType === "Breakfast" && "🍳"}
                      {item.mealType === "Lunch" && "🥗"}
                      {item.mealType === "Dinner" && "🍲"}
                      {item.mealType === "Snack" && "🍎"}
                    </span>
                    <span>{item.mealType}</span>
                  </span>
                </td>
                <td className="py-3 px-3 text-slate-500">{item.portionSize || "1 serving"}</td>
                <td className="py-3 px-3 text-right font-extrabold text-slate-900">{item.calories} kcal</td>
                <td className="py-3 px-3 text-right font-bold text-rose-600">{item.protein}g</td>
                <td className="py-3 px-3 text-right font-bold text-amber-600">{item.carbs}g</td>
                <td className="py-3 px-3 text-right font-bold text-cyan-600">{item.fat}g</td>
                <td className="py-3 px-4 text-center">
                  <button
                    onClick={() => deleteFoodItem(activeCalorieLog.date, item.id)}
                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                    title="Delete item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ));
          })()}
        </tbody>
        {activeCalorieLog.items.length > 0 && (
          <tfoot>
            <tr className="bg-slate-100/70 border-t border-slate-200 font-extrabold text-xs text-slate-900">
              <td colSpan={3} className="py-3.5 px-4 text-slate-700 uppercase tracking-wider text-[10px]">
                Daily Total ({activeCalorieLog.items.length} items)
              </td>
              <td className="py-3.5 px-3 text-right text-orange-600">{totalCalories} kcal</td>
              <td className="py-3.5 px-3 text-right text-rose-600">{totalProtein}g</td>
              <td className="py-3.5 px-3 text-right text-amber-600">{totalCarbs}g</td>
              <td className="py-3.5 px-3 text-right text-cyan-600">{totalFat}g</td>
              <td className="py-3.5 px-4"></td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )}
</div>

      {/* ── MODAL: AI Vision Photo Scanner ────────────────────────────────── */}
      <AnimatePresence>
        {showPhotoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <div className="p-2 bg-orange-100 text-orange-600 rounded-xl">
                    <Camera className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900">AI Food Scanner</h3>
                    <p className="text-[11px] text-slate-400 font-medium">Upload or snap a meal photo to calculate calories</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPhotoModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {!recognizedResult ? (
                <div className="space-y-4">
                  {/* Camera Viewfinder OR Selected Image Preview OR Selection Buttons */}
                  {isCameraActive ? (
                    <div className="space-y-3">
                      <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-inner">
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-56 object-cover"
                        />
                        <div className="absolute top-2 left-2 px-2.5 py-1 bg-slate-900/80 backdrop-blur-xs text-white rounded-full text-[10px] font-extrabold flex items-center space-x-1.5">
                          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                          <span>LIVE CAMERA</span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-3">
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-2xl cursor-pointer"
                        >
                          Cancel Camera
                        </button>
                        <button
                          type="button"
                          onClick={takeSnapshot}
                          className="flex-1 py-2.5 bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs rounded-2xl shadow-md flex items-center justify-center space-x-2 cursor-pointer"
                        >
                          <Camera className="h-4 w-4" />
                          <span>Snap Photo</span>
                        </button>
                      </div>
                    </div>
                  ) : selectedImageBase64 ? (
                    <div className="space-y-3 w-full border-2 border-dashed border-slate-200 rounded-2xl p-4 bg-slate-50 text-center">
                      <img
                        src={selectedImageBase64}
                        alt="Food Preview"
                        className="max-h-52 rounded-xl object-contain mx-auto border border-slate-200 shadow-sm"
                      />
                      <div className="flex items-center justify-center space-x-4">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedImageBase64(null);
                            startCamera();
                          }}
                          className="text-xs font-bold text-orange-600 hover:underline flex items-center space-x-1 cursor-pointer"
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <span>Retake with Camera</span>
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setSelectedImageBase64(null)}
                          className="text-xs font-bold text-slate-500 hover:underline"
                        >
                          Choose different file
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Option 1: Camera */}
                      <button
                        type="button"
                        onClick={startCamera}
                        className="p-5 bg-gradient-to-br from-orange-50 to-amber-50 hover:from-orange-100 hover:to-amber-100 border border-orange-200/80 rounded-2xl flex flex-col items-center justify-center space-y-2 text-center transition-all cursor-pointer group active:scale-95 shadow-sm"
                      >
                        <div className="p-3 bg-orange-500 text-white rounded-2xl group-hover:scale-110 transition-transform shadow-md shadow-orange-500/20">
                          <Camera className="h-6 w-6" />
                        </div>
                        <div>
                          <span className="font-extrabold text-xs text-orange-950 block">Snap with Camera</span>
                          <span className="text-[10px] text-orange-700 font-medium">Click food photo live</span>
                        </div>
                      </button>

                      {/* Hidden Native Camera Input Fallback for Mobile */}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFileChange}
                        className="hidden"
                        id="food-camera-capture-input"
                      />

                      {/* Option 2: Gallery / Upload */}
                      <label className="p-5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-2xl flex flex-col items-center justify-center space-y-2 text-center transition-all cursor-pointer group active:scale-95 shadow-sm">
                        <div className="p-3 bg-slate-800 text-white rounded-2xl group-hover:scale-110 transition-transform shadow-md">
                          <ImageIcon className="h-6 w-6" />
                        </div>
                        <div>
                          <span className="font-extrabold text-xs text-slate-800 block">Upload from Gallery</span>
                          <span className="text-[10px] text-slate-400 font-medium">Select existing photo file</span>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="hidden"
                          id="food-gallery-file-input"
                        />
                      </label>
                    </div>
                  )}

                  {scanError && (
                    <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl text-xs">
                      <div className="flex items-center space-x-2 font-bold text-amber-700">
                        <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                        <span>{scanError}</span>
                      </div>
                    </div>
                  )}

                  <button
                    disabled={!selectedImageBase64 || isScanning}
                    onClick={runPhotoScanner}
                    className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 text-white font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Analyzing dish textures & calories with AI...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Analyze Meal Photo</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                /* Interactive Confirmation Modal with Itemized Food Breakdown & Detailed AI Nutrition Analysis */
                <div className="flex-1 overflow-y-auto pr-1 space-y-4">
                  {/* AI Analysis Header Card */}
                  <div className="p-4 bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/80 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 text-emerald-800 font-extrabold text-xs min-w-0 flex-1">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span className="truncate">{recognizedResult.mealTitle}</span>
                      </div>
                      <span className="px-2.5 py-1 bg-emerald-600 text-white font-extrabold text-[10px] rounded-full shadow-xs shrink-0 whitespace-nowrap">
                        🌟 {recognizedResult.healthScore}/10 Health
                      </span>
                    </div>

                    {/* Detailed AI Nutritionist Analysis */}
                    <div className="bg-white/90 backdrop-blur-xs p-3 rounded-xl border border-emerald-100/80 text-xs space-y-2 text-slate-700">
                      <div>
                        <span className="text-[10px] font-extrabold text-emerald-700 uppercase block tracking-wider">AI Nutrition Analysis</span>
                        <p className="mt-0.5 leading-relaxed font-medium text-slate-700">{recognizedResult.detailedAnalysis}</p>
                      </div>

                      {recognizedResult.macroBalanceAdvice && (
                        <div className="pt-2 border-t border-slate-100 flex items-start space-x-2">
                          <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                          <p className="text-[11px] font-semibold text-slate-600 leading-snug">{recognizedResult.macroBalanceAdvice}</p>
                        </div>
                      )}
                    </div>

                    {/* Plate Macro Summary Badges */}
                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="bg-orange-50 p-2 rounded-xl border border-orange-100">
                        <span className="block text-[9px] font-bold text-orange-400 uppercase">Total Cals</span>
                        <span className="font-extrabold text-orange-600 text-sm">{recognizedResult.totalCalories}</span>
                      </div>
                      <div className="bg-emerald-50 p-2 rounded-xl border border-emerald-100">
                        <span className="block text-[9px] font-bold text-emerald-400 uppercase">Protein</span>
                        <span className="font-extrabold text-emerald-600 text-sm">{recognizedResult.totalProtein}g</span>
                      </div>
                      <div className="bg-blue-50 p-2 rounded-xl border border-blue-100">
                        <span className="block text-[9px] font-bold text-blue-400 uppercase">Carbs</span>
                        <span className="font-extrabold text-blue-600 text-sm">{recognizedResult.totalCarbs}g</span>
                      </div>
                      <div className="bg-amber-50 p-2 rounded-xl border border-amber-100">
                        <span className="block text-[9px] font-bold text-amber-400 uppercase">Fat</span>
                        <span className="font-extrabold text-amber-600 text-sm">{recognizedResult.totalFat}g</span>
                      </div>
                    </div>
                  </div>

                  {/* Meal Type Selection */}
                  <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-200/80 text-xs">
                    <label className="font-bold text-slate-700">Assign Meal Category:</label>
                    <select
                      value={recognizedResult.mealType}
                      onChange={(e) => setRecognizedResult({ ...recognizedResult, mealType: e.target.value as MealType })}
                      className="p-1.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                    >
                      {mealTypesList.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Itemized Dishes List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">
                        Detected Items on Plate ({recognizedResult.items.length})
                      </h4>
                      <button
                        type="button"
                        onClick={addRecognizedItem}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center space-x-1 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Dish</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {recognizedResult.items.map((item) => (
                        <div key={item.id} className="p-3 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateRecognizedItem(item.id, "name", e.target.value)}
                              className="font-extrabold text-slate-900 bg-white px-2 py-1 rounded-lg border border-slate-200 outline-none flex-1"
                              placeholder="Food item name"
                            />
                            <button
                              type="button"
                              onClick={() => deleteRecognizedItem(item.id)}
                              className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                              title="Remove item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="flex items-center space-x-2">
                            <span className="text-[10px] font-bold text-slate-400 shrink-0">Portion:</span>
                            <input
                              type="text"
                              value={item.portion}
                              onChange={(e) => updateRecognizedItem(item.id, "portion", e.target.value)}
                              className="font-medium text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200 outline-none w-full text-xs"
                              placeholder="e.g. 2 rotis / 1 bowl"
                            />
                          </div>

                          <div className="grid grid-cols-4 gap-1.5 text-center pt-1">
                            <div>
                              <label className="block text-[8px] font-bold text-orange-400 uppercase">Cals</label>
                              <input
                                type="number"
                                value={item.calories}
                                onChange={(e) => updateRecognizedItem(item.id, "calories", parseInt(e.target.value) || 0)}
                                className="w-full text-center font-bold text-orange-600 bg-white border border-slate-200 rounded-md py-0.5 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[8px] font-bold text-emerald-400 uppercase">Protein (g)</label>
                              <input
                                type="number"
                                value={item.protein}
                                onChange={(e) => updateRecognizedItem(item.id, "protein", parseInt(e.target.value) || 0)}
                                className="w-full text-center font-bold text-emerald-600 bg-white border border-slate-200 rounded-md py-0.5 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[8px] font-bold text-blue-400 uppercase">Carbs (g)</label>
                              <input
                                type="number"
                                value={item.carbs}
                                onChange={(e) => updateRecognizedItem(item.id, "carbs", parseInt(e.target.value) || 0)}
                                className="w-full text-center font-bold text-blue-600 bg-white border border-slate-200 rounded-md py-0.5 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[8px] font-bold text-amber-400 uppercase">Fat (g)</label>
                              <input
                                type="number"
                                value={item.fat}
                                onChange={(e) => updateRecognizedItem(item.id, "fat", parseInt(e.target.value) || 0)}
                                className="w-full text-center font-bold text-amber-600 bg-white border border-slate-200 rounded-md py-0.5 outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 pt-3 mt-2 border-t border-slate-100 bg-white sticky bottom-0 z-10">
                    <button
                      type="button"
                      onClick={() => setRecognizedResult(null)}
                      className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-2xl cursor-pointer"
                    >
                      Re-scan Photo
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveRecognizedItem}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-2xl shadow-lg transition-all cursor-pointer"
                    >
                      Log All Items ({recognizedResult.totalCalories} kcal)
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODAL: AI Text Meal Logger ────────────────────────────────────── */}
      <AnimatePresence>
        {showTextModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <div className="p-2 bg-amber-100 text-amber-600 rounded-xl">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900">AI Natural Language Meal Logger</h3>
                    <p className="text-[11px] text-slate-400 font-medium">Type whatever you ate in plain language</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowTextModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">Meal Description</label>
                  <textarea
                    rows={3}
                    placeholder="e.g. 2 butter rotis with 1 bowl paneer butter masala and 1 glass sweet lassi"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-900 focus:border-amber-500 outline-none"
                  />
                </div>

                {textError && (
                  <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl text-xs">
                    <div className="flex items-center space-x-2 font-bold text-amber-700">
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>{textError}</span>
                    </div>
                  </div>
                )}

                <button
                  disabled={!textInput.trim() || isTextAnalyzing}
                  onClick={runTextScanner}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-extrabold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center space-x-2 cursor-pointer"
                >
                  {isTextAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Estimating calories with AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Calculate & Preview Meal</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODAL: Manual Entry ───────────────────────────────────────────── */}
      <AnimatePresence>
        {showManualModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-extrabold text-base text-slate-900">Log Meal Manually</h3>
                <button
                  onClick={() => setShowManualModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveManualItem} className="space-y-4 text-xs">
                <div>
                  <label className="block font-extrabold text-slate-700 mb-1">Food Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Grilled Chicken Salad"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1">Meal Category</label>
                    <select
                      value={manualMealType}
                      onChange={(e) => setManualMealType(e.target.value as MealType)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                    >
                      {mealTypesList.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-extrabold text-slate-700 mb-1">Portion Size</label>
                    <input
                      type="text"
                      placeholder="e.g., 1 plate / 200g"
                      value={manualPortion}
                      onChange={(e) => setManualPortion(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase">Calories</label>
                    <input
                      type="number"
                      required
                      value={manualCalories}
                      onChange={(e) => setManualCalories(e.target.value)}
                      className="w-full p-2 bg-orange-50 border border-orange-200 rounded-xl text-center font-extrabold text-orange-600 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase">Protein (g)</label>
                    <input
                      type="number"
                      value={manualProtein}
                      onChange={(e) => setManualProtein(e.target.value)}
                      className="w-full p-2 bg-emerald-50 border border-emerald-200 rounded-xl text-center font-extrabold text-emerald-600 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase">Carbs (g)</label>
                    <input
                      type="number"
                      value={manualCarbs}
                      onChange={(e) => setManualCarbs(e.target.value)}
                      className="w-full p-2 bg-blue-50 border border-blue-200 rounded-xl text-center font-extrabold text-blue-600 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase">Fat (g)</label>
                    <input
                      type="number"
                      value={manualFat}
                      onChange={(e) => setManualFat(e.target.value)}
                      className="w-full p-2 bg-amber-50 border border-amber-200 rounded-xl text-center font-extrabold text-amber-600 outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <input
                    type="checkbox"
                    id="save-preset-checkbox"
                    checked={saveToPresets}
                    onChange={(e) => setSaveToPresets(e.target.checked)}
                    className="w-4 h-4 rounded text-orange-500 focus:ring-orange-400 cursor-pointer"
                  />
                  <label htmlFor="save-preset-checkbox" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                    Save to My Saved Meals library for quick re-use
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-2xl shadow-lg transition-all cursor-pointer"
                >
                  Save Food Item
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODAL: Update Calorie Target ─────────────────────────────────── */}
      <AnimatePresence>
        {showGoalModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-100 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-extrabold text-slate-900 text-sm">Set Daily Calorie Goal</h3>
                <button onClick={() => setShowGoalModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveGoal} className="space-y-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Calories (kcal)</label>
                  <input
                    type="number"
                    min="500"
                    max="10000"
                    value={customCalorieGoal}
                    onChange={(e) => setCustomCalorieGoal(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl font-black text-lg text-orange-600 outline-none text-center"
                  />
                  <p className="text-[10px] text-slate-400 font-medium mt-1 text-center">
                    Macros automatically adjust to 30% Protein, 40% Carbs, and 30% Fats.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-orange-600 hover:bg-orange-500 text-white font-extrabold rounded-2xl shadow-md transition-all cursor-pointer"
                >
                  Save Calorie Goal
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* ── MODAL: Saved Meals & Presets Library ───────────────────────── */}
      <AnimatePresence>
        {showSavedMealsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-100 space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <div className="p-2 bg-amber-100 text-amber-600 rounded-xl">
                    <Star className="h-5 w-5 fill-amber-400" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900">Saved Meals Library</h3>
                    <p className="text-[11px] text-slate-400 font-medium">1-Click log your frequent custom meals & recipes</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowSavedMealsModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-xl cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search saved meals..."
                  value={savedMealsSearch}
                  onChange={(e) => setSavedMealsSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 outline-none focus:border-amber-400"
                />
              </div>

              {/* Saved Meals List */}
              <div className="max-h-80 overflow-y-auto space-y-3 pr-1">
                {(() => {
                  const filtered = savedMeals.filter((m) =>
                    m.name.toLowerCase().includes(savedMealsSearch.toLowerCase())
                  );

                  if (filtered.length === 0) {
                    return (
                      <div className="p-8 text-center space-y-2 bg-slate-50 rounded-2xl border border-slate-100">
                        <Bookmark className="h-6 w-6 text-slate-300 mx-auto" />
                        <p className="text-xs font-extrabold text-slate-600">No saved meals found</p>
                        <p className="text-[11px] text-slate-400">
                          {savedMeals.length === 0
                            ? "Log a meal manually or via AI and check 'Save to My Saved Meals' to build your preset library."
                            : "No items match your search."}
                        </p>
                      </div>
                    );
                  }

                  return filtered.map((meal) => (
                    <div
                      key={meal.id}
                      className="p-3.5 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200/80 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-extrabold text-slate-900 text-xs">{meal.name}</span>
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full font-extrabold text-[10px]">
                            {meal.mealType}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 font-medium">
                          {meal.portionSize || "1 serving"} • <span className="font-extrabold text-orange-600">{meal.calories} kcal</span>
                        </p>
                        <div className="flex items-center space-x-3 text-[10px] font-bold text-slate-500">
                          <span className="text-rose-600">P: {meal.protein}g</span>
                          <span className="text-amber-600">C: {meal.carbs}g</span>
                          <span className="text-cyan-600">F: {meal.fat}g</span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => handleLogSavedMeal(meal)}
                          className="flex items-center space-x-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-xs cursor-pointer transition-all active:scale-95"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Log to Today</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSavedMeal(meal.id)}
                          className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                          title="Delete saved meal"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
