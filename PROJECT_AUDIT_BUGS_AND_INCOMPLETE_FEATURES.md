# YourGymBro - Comprehensive Codebase Audit: Bugs, Faults & Incomplete Features

> **Audit Date**: 2026-11-17  
> **Target Version**: v2.5 (`com.gymworkouttracker.app`)  
> **Scope**: Entire codebase (`src/`, `server.ts`, `android/`, configurations)

---

## Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [TypeScript & Compilation Errors](#2-typescript--compilation-errors)
3. [Runtime Bugs & Logic Flaws](#3-runtime-bugs--logic-flaws)
4. [Incomplete Features & Architectural Stubs](#4-incomplete-features--architectural-stubs)
5. [Storage, Offline & Mobile Edge Cases](#5-storage-offline--mobile-edge-cases)
6. [Summary Checklist for Next Steps](#6-summary-checklist-for-next-steps)

---

## 1. Executive Summary
The **YourGymBro** project has an impressive and ambitious feature set spanning live workout logging, AI coaching via Gemini, computer vision pose coaching via MediaPipe, nutrition photo scanning, Leaflet GPS pedometer tracking, and 3D WebGL muscle recovery heatmaps.

However, an in-depth audit reveals **5 TypeScript compilation failures**, several **critical data-loss risks in backup/clear flows**, **`localStorage` quota crash hazards**, and a few **partially stubbed features** (such as silent audio in the music widget and deferred 3D body mesh reconstruction).

---

## 2. TypeScript & Compilation Errors (`tsc --noEmit`)

These errors currently cause `npm run lint` (`tsc --noEmit`) to exit with code `1`:

| # | File & Line | Error Description | Cause & Impact |
|---|---|---|---|
| **TS-1** | `src/components/Dashboard.tsx:147` | `Argument of type 'WeeklyPlanner' is not assignable to parameter of type 'Record<string, string>'.` | `calculatePerformanceScore()` in `progressiveOverload.ts` expects `Record<string, string \| null>`, but `WeeklyPlanner` in `types.ts` is an interface with explicit day properties without an index signature. |
| **TS-2** | `src/components/Dashboard.tsx:454` | `Property 'onClick' does not exist on type 'IntrinsicAttributes & ProfileAvatarProps'.` | `<ProfileAvatar>` is called with `onClick={() => onNavigate && onNavigate("settings")}`, but `ProfileAvatarProps` does not declare `onClick?: () => void;`. |
| **TS-3** | `src/components/Dashboard.tsx:741, 768, 819` | `Type '{ hidden: ...; show: ...; }' is not assignable to type 'Variants'. Types of property 'type' are incompatible. Type 'string' is not assignable to type 'AnimationGeneratorType'.` | `itemVariants` has `transition: { type: "spring", ... }` where `type: "spring"` is inferred as a loose `string` instead of the literal `as const` / `Variants` type from `motion/react`. |
| **TS-4** | `src/components/ExerciseLibraryView.tsx:184` | `Argument of type '{ name: string; category: string; ... }' is not assignable to parameter of type 'Omit<Exercise, "id">'.` | When creating a custom exercise, `payload` only provides 6 fields (`name`, `category`, `subcategory`, `equipment`, `difficulty`, `instructions`). It lacks 10 required properties defined in `Exercise` (`exerciseId`, `bodyParts`, `targetMuscles`, `secondaryMuscles`, `equipments`, `exerciseType`, `isUnilateral`, `isBodyweight`, `gifUrl`, `tags`). |
| **TS-5** | `src/context/WorkoutContext.tsx:281` | `Type '{ isTracking: false; ... }' is missing properties from type 'GpsTrackingState': routePolyline, currentSpeedKmh, currentPaceMinPerKm.` | The initial state for `gpsTrackingState` is missing default values for `routePolyline: []`, `currentSpeedKmh: 0`, and `currentPaceMinPerKm: "0'00\""`. |

---

## 3. Runtime Bugs & Logic Flaws

### 🐛 BUG-1: Step Count Achievement Trigger Stalls (`WorkoutContext.tsx:756`)
* **Location**: `src/context/WorkoutContext.tsx`
* **Issue**: The achievements evaluation `useEffect` evaluates `STEP_COUNT` using `todayStepLog.steps` in `currentMetrics`, but `todayStepLog` is **omitted from the dependency array** (`[history, streak, personalRecords, goals, bodyWeightLogs, progressPhotos, profile.isCompleted, unlockedAchievements]`).
* **Symptom**: When a user crosses the 5,000, 10,000, or 20,000 step milestone during a walk, the achievement badge **will not unlock immediately** until an unrelated state (such as saving a workout or logging body weight) updates.

### 🐛 BUG-2: Missing "Footprints" Icon in Celebration Modal (`AchievementCelebrationModal.tsx:19`)
* **Location**: `src/components/AchievementCelebrationModal.tsx`
* **Issue**: The achievement definitions in `src/data/achievements.ts` assign `iconName: "Footprints"` for all step badges (`step_5k`, `step_10k`, etc.). However, `getIcon()` in `AchievementCelebrationModal.tsx` only matches `Flame`, `Dumbbell`, `Award`, `Target`, `Scale`, and `Camera`.
* **Symptom**: When a step achievement unlocks, it displays the fallback generic `Award` ribbon instead of the Lucide `Footprints` icon.

### 🐛 BUG-3: Schedule Shift Stores Empty String Instead of Null (`AdaptivePlannerSuggestion.tsx:72`)
* **Location**: `src/components/AdaptivePlannerSuggestion.tsx`
* **Issue**: When applying an adaptive schedule change, line 72 runs `updatePlannerDay(shiftSuggestion.fromDay, "")` with an empty string `""` instead of `null`.
* **Symptom**: In `WeeklyPlanner`, unassigned days are expected to be `null`. Setting it to `""` causes checks like `weeklyPlanner[day] !== null` to return `true` with an empty template ID, causing subtle lookup bugs in the dashboard and briefing card.

### 🐛 BUG-4: Incomplete Data Reset in `clearAllData()` (`WorkoutContext.tsx:1066`)
* **Location**: `src/context/WorkoutContext.tsx`
* **Issue**: The `clearAllData()` function clears `localStorage` and resets most workout arrays, but **fails to reset**:
  1. `foodLogs` (calorie logs remain visible in state until page reload)
  2. `savedMeals` (custom meals remain in memory)
  3. `personalRecords` (`setPersonalRecords([])` is not called)
  4. `dailyCalorieGoal` (not reset to default)
* **Symptom**: After clicking "Clear All Data" in Settings, stale nutrition logs and PR leaderboards still appear in memory until the application is fully restarted.

### 🐛 BUG-5: Backup Export Leaves Out Modern Modules (`SettingsView.tsx:176`)
* **Location**: `src/components/SettingsView.tsx`
* **Issue**: The `handleExportData()` function only serializes legacy keys (`profile`, `exercises`, `templates`, `history`, `weightLogs`, `measLogs`, `photos`, `planner`, `goals`, `reminders`). It completely omits:
  * `workout_step_logs` (all pedometer & walking records)
  * `workout_food_logs` (all logged meals, calories & macros)
  * `workout_saved_meals` (favorite saved meals)
  * `workout_unlocked_achievements` (unlocked badge history)
  * `workout_prs` (personal records)
  * `workout_calorie_goal` & `workout_step_goal`
  * `workout_ai_chat_history` & `workout_ai_coach_preferences`
* **Symptom**: If a user exports their data, clears their phone or switches devices, and restores from backup, **all step logs, food/nutrition logs, and achievements are permanently destroyed**.

### 🐛 BUG-6: Timezone & UTC Day Boundary Drift in Streak Calculation (`WorkoutContext.tsx:633`)
* **Location**: `src/context/WorkoutContext.tsx`
* **Issue**: Line 633 calculates the streak by checking `daysOfWeekNames[checkDate.getUTCDay()]` against `weeklyPlanner[dayOfWeek]`, while dates are sliced via `.toISOString().split("T")[0]`.
* **Symptom**: In timezones with large UTC offsets (e.g. UTC+5:30 in India, UTC+9 in Japan, or UTC-8 in California), early morning or late night sessions can be attributed to the wrong day of the week in `weeklyPlanner`, causing valid consecutive workouts to prematurely break streaks.

### 🐛 BUG-7: Camera Pose Coach Silent Load Failure (`PoseCoachModal.tsx:201`)
* **Location**: `src/components/PoseCoachModal.tsx`
* **Issue**: In `initPoseTracking()`, errors loading MediaPipe scripts from CDN or camera stream access exceptions are caught in a `try...catch` block that only logs `console.error("Camera pose load failure:", err)`.
* **Symptom**: If the user is offline or denies camera permissions, `modelLoaded` remains `false` forever. The modal stays stuck indefinitely showing a loading spinner without any user-facing error message or retry action.

---

## 4. Incomplete Features & Architectural Stubs

### 🔮 INC-1: 3D Body Scanning & SMPL Avatar Reconstruction (Deferred)
* **Location**: `src/components/BodyFatScreen.tsx` & `FUTURE_ROADMAP.md`
* **Status**: **Deferred to Future Server Phase**.
* **Current State**: The UI allows front/side photo uploads and calculates body fat % via the 2D US Navy tape measurement formula with a 2D morphing silhouette. True 3D mesh avatar reconstruction (SMPL/SMPL-X / HMR 2.0) requires server-side PyTorch / MediaPipe 3D inference, which is not yet built.

### 🔮 INC-2: Direct Body Fat % Manual Logging
* **Location**: `src/types.ts` & `src/context/WorkoutContext.tsx`
* **Status**: `BodyFatLog` (`id`, `bodyFat`, `date`) is declared in `types.ts`, but `WorkoutContext.tsx` has no `bodyFatLogs` state or `addBodyFatLog()` function.
* **Current State**: Users who know their exact body fat percentage (e.g., from an InBody gym scale or DEXA scan) cannot enter a direct number; they must enter neck/waist tape measurements to estimate it.

### 🔮 INC-3: Silent Audio Loop in Music Player Widget
* **Location**: `src/components/MusicPlayerWidget.tsx:60`
* **Status**: The `<audio>` element plays a silent 1-second WAV base64 string (`UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=`).
* **Current State**: The widget exists purely to bind to the browser's `navigator.mediaSession` and demonstrate volume ducking during voice announcements. It does not stream or play actual workout tracks.

### 🔮 INC-4: Rigid AI Coach Response Parser (`AICoachView.tsx:603`)
* **Location**: `src/components/AICoachView.tsx`
* **Status**: Line 603 uses `rawText.match(/```json\s*([\s\S]*?)\s*```/i)` to extract structured action payloads (`START_WORKOUT`, `LOG_NUTRITION`, `SCENARIO_CARD`).
* **Current State**: If Gemini generates valid JSON that is not tagged with ````json```` (for example, raw `{...}` or ````code````), the action parser fails silently and outputs the unparsed JSON text directly into the chat message.

### 🔮 INC-5: Mobile Fallback to `localhost:3000` Without API Key (`LiveWorkoutView.tsx:287`)
* **Location**: `src/components/LiveWorkoutView.tsx` & `server.ts`
* **Status**: When the user hasn't configured a Gemini API key in Settings, the voice logger tries to fallback to `http://localhost:3000/api/ai/parse-speech`.
* **Current State**: On native Android builds (`capacitor://localhost`), querying `http://localhost:3000` attempts to connect to the phone's internal localhost where no server exists, causing a network error.

---

## 5. Storage, Offline & Mobile Edge Cases

### ⚠️ EDGE-1: `localStorage` Quota Crash on Progress Photos (`WorkoutContext.tsx:851`)
* **Risk Level**: **High (App Crash)**
* **Details**: In `addProgressPhoto()`, camera snapshots are stored directly as uncompressed base64 strings in `localStorage.setItem("workout_photos", ...)`. Modern mobile cameras capture 5MB–15MB images. 
* **Impact**: After uploading 2 to 3 photos, `localStorage` will throw a fatal `QuotaExceededError`, blocking all future app state saves (workouts, sets, steps).

### ⚠️ EDGE-2: CDN Dependency Breaks Offline Support for Pose Coach & Exercises
* **Risk Level**: **Medium**
* **Details**: 
  1. `PoseCoachModal.tsx` loads `@mediapipe/pose` and `@mediapipe/camera_utils` from `cdn.jsdelivr.net`.
  2. `exerciseDbMapper.ts` fetches exercise form demonstration GIFs and images from `cdn.jsdelivr.net`.
* **Impact**: If the user is at an offline gym with airplane mode or no cellular connectivity, exercise demonstration images and the real-time AI camera pose coach will not function.

### ⚠️ EDGE-3: Android Webview File Download via Data URI (`SettingsView.tsx:190`)
* **Risk Level**: **Medium**
* **Details**: `handleExportData()` creates an `<a download="..." href="data:text/json;...">` anchor and clicks it.
* **Impact**: In standard web browsers this downloads a `.json` file cleanly, but inside Android WebView / Capacitor apps, `data:` URI anchor downloads are often blocked by Android security unless routed through `@capacitor/filesystem`.

---

## 6. Summary Checklist for Next Steps

| Item | Category | Priority | Recommended Action |
|---|---|---|---|
| **TS-1** | TypeScript | High | Adjust `WeeklyPlanner` type or add index signature `[key: string]: string \| null`. |
| **TS-2** | TypeScript | High | Add `onClick?: () => void;` to `ProfileAvatarProps` in `ProfileAvatar.tsx`. |
| **TS-3** | TypeScript | High | Annotate `itemVariants` with `as const` or `Variants` type. |
| **TS-4** | TypeScript | High | Fill in default fallback properties (`exerciseId`, `bodyParts`, etc.) in `addCustomExercise(payload)`. |
| **TS-5** | TypeScript | High | Supply missing default fields (`routePolyline`, `currentSpeedKmh`, `currentPaceMinPerKm`) to `GpsTrackingState` initial state. |
| **BUG-1** | Runtime Bug | High | Add `todayStepLog` to `useEffect` dependencies in `WorkoutContext.tsx`. |
| **BUG-2** | UI Bug | Low | Add `"Footprints": return Footprints;` to `AchievementCelebrationModal.tsx`. |
| **BUG-3** | Runtime Bug | Medium | Change `updatePlannerDay(..., "")` to `updatePlannerDay(..., null)` in `AdaptivePlannerSuggestion.tsx`. |
| **BUG-4** | Data Bug | High | Reset `foodLogs`, `savedMeals`, and `personalRecords` inside `clearAllData()`. |
| **BUG-5** | Data Loss | Critical | Include steps, food logs, PRs, saved meals, and goals in `handleExportData()` and `handleImportData()`. |
| **BUG-6** | Logic Bug | Medium | Standardize date formatting to local calendar dates rather than mixing UTC day offsets. |
| **BUG-7** | Error Handling | Medium | Add an error state banner and retry button in `PoseCoachModal.tsx` when MediaPipe or camera fails. |
| **EDGE-1** | Crash Hazard | Critical | Downscale / compress progress photos to lightweight thumbnails before writing to `localStorage`. |

