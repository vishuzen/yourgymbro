# YourGymBro - Future Implementation Roadmap

This document logs planned features deferred for future architecture phases (e.g., when server-side backend infrastructure is introduced).

---

## 🔮 Future Server-Side Features

### 📸 AI 3D Body Scanning & Avatar Reconstruction (SMPL / SMPL-X)
- **Target Section**: Body Fat & Physique Progress Tracker (`BodyFatScreen.tsx`).
- **Feature Overview**:
  - Allow users to take front and side progress photos.
  - Generate a personalized 3D human body avatar mesh (SMPL / SMPL-X model) representing their actual body shape.
  - Provide automated body circumference estimations (waist, hips, chest, arms, thighs) and body fat percentage tracking.
  - Render 3D visual "Before vs. After" body transformation morphing.
- **Architectural Requirements**:
  - **Mobile / Client**: Captures front & side photos with alignment overlays; renders the 3D vertex mesh using Three.js.
  - **Backend API (Server-Side Required)**: Python (FastAPI / PyTorch) running MediaPipe Pose keypoint extraction + SMPL-X / HMR 2.0 3D body fitting inference.
- **Status**: **Deferred** — Currently, `YourGymBroApp` operates 100% client-side (offline-first local state). This feature will be implemented when backend cloud inference services are integrated.

---

## 🏋️ Current Client-Side Architecture (Active)
- **Workout Muscle Fatigue & Heatmap**: Operates 100% client-side with pre-built 3D WebGL Three.js model (`ThreeMuscleVisualizer.tsx`) and 2D SVG map (`Anatomy2DVisualizer.tsx`).
- **Body Fat & Progress Tracking**: US Navy Body Fat Calculator, body circumference manual logging, and progress photo gallery (`BodyFatScreen.tsx`).
