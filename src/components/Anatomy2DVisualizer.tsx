import React from "react";

export interface MuscleDataMap {
  [id: string]: {
    name: string;
    category: string;
    sets: number;
  };
}

interface Anatomy2DVisualizerProps {
  muscleDataMap: MuscleDataMap;
  selectedMuscleId?: string | null;
  onSelectMuscle: (muscleId: string) => void;
}

export const Anatomy2DVisualizer: React.FC<Anatomy2DVisualizerProps> = ({
  muscleDataMap,
  selectedMuscleId,
  onSelectMuscle,
}) => {
  // Returns fill color based on workout sets & selection state
  const getMuscleStyle = (muscleId: string) => {
    const isSelected = selectedMuscleId === muscleId;
    const sets = muscleDataMap[muscleId]?.sets || 0;

    if (isSelected) {
      return {
        fill: "#38bdf8", // Glowing cyan when selected
        stroke: "#0284c7",
        strokeWidth: 1.5,
        filter: "drop-shadow(0px 0px 6px rgba(56, 189, 248, 0.7))",
      };
    }

    if (sets === 0) {
      return {
        fill: "#e2e8f0", // Sleek neutral slate for untrained
        stroke: "#cbd5e1",
        strokeWidth: 1,
      };
    }

    if (sets <= 3) {
      return {
        fill: "#60a5fa", // Light Blue
        stroke: "#2563eb",
        strokeWidth: 1,
      };
    }

    if (sets <= 7) {
      return {
        fill: "#3b82f6", // Royal Blue
        stroke: "#1d4ed8",
        strokeWidth: 1,
      };
    }

    if (sets <= 12) {
      return {
        fill: "#f59e0b", // Warm Amber/Orange
        stroke: "#d97706",
        strokeWidth: 1,
      };
    }

    return {
      fill: "#ef4444", // High Intensity Red
      stroke: "#b91c1c",
      strokeWidth: 1,
    };
  };

  return (
    <div className="w-full flex flex-col md:flex-row items-center justify-center gap-8 lg:gap-16 py-4 select-none">
      {/* ==================== FRONT VIEW ANATOMY ==================== */}
      <div className="relative w-full max-w-[260px] flex flex-col items-center">
        <div className="mb-3 px-3 py-1 bg-slate-100 rounded-full text-[11px] font-extrabold uppercase tracking-widest text-slate-500 border border-slate-200/60 shadow-sm">
          Front View Anatomy
        </div>

        <div className="relative w-full aspect-[200/340]">
          <svg
            viewBox="0 0 200 340"
            className="w-full h-full drop-shadow-md overflow-visible"
          >
            <defs>
              {/* Subtle metallic linear gradients for base body frame */}
              <linearGradient id="bodyFrame" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>
            </defs>

            {/* ----- BODY BASE SILHOUETTE FRAME ----- */}
            {/* Head & Neck */}
            <path
              d="M 100 12 C 92 12 84 20 84 32 C 84 44 92 52 100 52 C 108 52 116 44 116 32 C 116 20 108 12 100 12 Z"
              fill="url(#bodyFrame)"
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />
            <path
              d="M 91 48 C 91 58 80 64 68 68 L 132 68 C 120 64 109 58 109 48 Z"
              fill="url(#bodyFrame)"
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />

            {/* Ribcage & Spine Core Alignment Line */}
            <line x1="100" y1="52" x2="100" y2="175" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 3" />

            {/* Pelvis & Joint Guides */}
            <path
              d="M 72 170 C 80 185 120 185 128 170 C 135 190 125 210 100 210 C 75 210 65 190 72 170 Z"
              fill="url(#bodyFrame)"
              stroke="#cbd5e1"
              strokeWidth="1"
            />

            {/* Bones/Limbs Guides */}
            {/* Forearm & Hand Bones */}
            <path d="M 40 140 Q 32 170 25 195 L 18 190 Q 26 168 36 138 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />
            <path d="M 160 140 Q 168 170 175 195 L 182 190 Q 174 168 164 138 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />

            {/* Lower Leg / Feet Base */}
            <path d="M 73 245 Q 70 285 68 315 L 60 320 Q 62 285 65 245 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />
            <path d="M 127 245 Q 130 285 132 315 L 140 320 Q 138 285 135 245 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />

            {/* ----- FRONT MUSCLE GROUPS (REALISTIC CURVED PATHS) ----- */}

            {/* 1. FRONT DELTOIDS (Shoulders Left & Right) */}
            <g
              onClick={() => onSelectMuscle("front_delts")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Front Delt */}
              <path
                d="M 67 68 C 55 70 47 78 44 92 C 43 100 48 106 53 106 C 58 102 62 94 66 84 C 68 78 68 72 67 68 Z"
                {...getMuscleStyle("front_delts")}
              />
              {/* Right Front Delt */}
              <path
                d="M 133 68 C 145 70 153 78 156 92 C 157 100 152 106 147 106 C 142 102 138 94 134 84 C 132 78 132 72 133 68 Z"
                {...getMuscleStyle("front_delts")}
              />
            </g>

            {/* 2. SIDE DELTOIDS */}
            <g
              onClick={() => onSelectMuscle("side_delts")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Side Delt */}
              <path
                d="M 44 92 C 40 85 48 72 63 68 C 53 74 46 84 44 92 Z"
                {...getMuscleStyle("side_delts")}
              />
              {/* Right Side Delt */}
              <path
                d="M 156 92 C 160 85 152 72 137 68 C 147 74 154 84 156 92 Z"
                {...getMuscleStyle("side_delts")}
              />
            </g>

            {/* 3. CHEST (Pectoralis Major Left & Right) */}
            <g
              onClick={() => onSelectMuscle("chest")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Pectoral */}
              <path
                d="M 99 72 C 86 72 70 74 65 85 C 60 98 64 112 82 115 C 92 116 99 110 99 96 Z"
                {...getMuscleStyle("chest")}
              />
              {/* Right Pectoral */}
              <path
                d="M 101 72 C 114 72 130 74 135 85 C 140 98 136 112 118 115 C 108 116 101 110 101 96 Z"
                {...getMuscleStyle("chest")}
              />
            </g>

            {/* 4. BICEPS BRACHII (Left & Right) */}
            <g
              onClick={() => onSelectMuscle("biceps")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Bicep */}
              <path
                d="M 52 105 C 44 108 38 120 39 134 C 42 142 49 143 55 136 C 60 126 62 114 55 106 Z"
                {...getMuscleStyle("biceps")}
              />
              {/* Right Bicep */}
              <path
                d="M 148 105 C 156 108 162 120 161 134 C 158 142 151 143 145 136 C 140 126 138 114 145 106 Z"
                {...getMuscleStyle("biceps")}
              />
            </g>

            {/* 5. FOREARMS (Brachioradialis / Flexors Left & Right) */}
            <g
              onClick={() => onSelectMuscle("forearms")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Forearm */}
              <path
                d="M 40 138 C 30 144 24 162 25 180 C 27 186 32 186 37 176 C 44 162 47 148 40 138 Z"
                {...getMuscleStyle("forearms")}
              />
              {/* Right Forearm */}
              <path
                d="M 160 138 C 170 144 176 162 175 180 C 173 186 168 186 163 176 C 156 162 153 148 160 138 Z"
                {...getMuscleStyle("forearms")}
              />
            </g>

            {/* 6. ABS (Rectus Abdominis Curved 6-Pack Grid) */}
            <g
              onClick={() => onSelectMuscle("abs")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Upper Abs Left */}
              <path
                d="M 98 118 C 90 118 84 120 84 130 C 84 134 90 135 98 135 Z"
                {...getMuscleStyle("abs")}
              />
              {/* Upper Abs Right */}
              <path
                d="M 102 118 C 110 118 116 120 116 130 C 116 134 110 135 102 135 Z"
                {...getMuscleStyle("abs")}
              />
              {/* Mid Abs Left */}
              <path
                d="M 98 138 C 89 138 83 140 83 150 C 83 154 89 155 98 155 Z"
                {...getMuscleStyle("abs")}
              />
              {/* Mid Abs Right */}
              <path
                d="M 102 138 C 111 138 117 140 117 150 C 117 154 111 155 102 155 Z"
                {...getMuscleStyle("abs")}
              />
              {/* Lower Abs Left & Right combined */}
              <path
                d="M 98 158 C 88 158 82 160 82 172 C 90 178 98 178 98 172 Z"
                {...getMuscleStyle("abs")}
              />
              <path
                d="M 102 158 C 112 158 118 160 118 172 C 110 178 102 178 102 172 Z"
                {...getMuscleStyle("abs")}
              />
            </g>

            {/* 7. OBLIQUES (Left & Right) */}
            <g
              onClick={() => onSelectMuscle("obliques")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Oblique */}
              <path
                d="M 80 118 C 68 125 66 148 70 170 C 76 172 80 162 80 145 Z"
                {...getMuscleStyle("obliques")}
              />
              {/* Right Oblique */}
              <path
                d="M 120 118 C 132 125 134 148 130 170 C 124 172 120 162 120 145 Z"
                {...getMuscleStyle("obliques")}
              />
            </g>

            {/* 8. QUADRICEPS (Vastus Lateralis/Medialis Left & Right) */}
            <g
              onClick={() => onSelectMuscle("quads")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Quad */}
              <path
                d="M 72 174 C 64 186 60 215 67 242 C 77 248 88 245 92 230 C 95 210 94 185 86 174 Z"
                {...getMuscleStyle("quads")}
              />
              {/* Right Quad */}
              <path
                d="M 128 174 C 136 186 140 215 133 242 C 123 248 112 245 108 230 C 105 210 106 185 114 174 Z"
                {...getMuscleStyle("quads")}
              />
            </g>
          </svg>
        </div>
      </div>

      {/* ==================== BACK VIEW ANATOMY ==================== */}
      <div className="relative w-full max-w-[260px] flex flex-col items-center">
        <div className="mb-3 px-3 py-1 bg-slate-100 rounded-full text-[11px] font-extrabold uppercase tracking-widest text-slate-500 border border-slate-200/60 shadow-sm">
          Back View Anatomy
        </div>

        <div className="relative w-full aspect-[200/340]">
          <svg
            viewBox="0 0 200 340"
            className="w-full h-full drop-shadow-md overflow-visible"
          >
            <defs>
              <linearGradient id="bodyFrameBack" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#e2e8f0" />
              </linearGradient>
            </defs>

            {/* ----- BODY BASE SILHOUETTE FRAME (BACK) ----- */}
            {/* Head & Neck Back */}
            <path
              d="M 100 12 C 92 12 84 20 84 32 C 84 44 92 52 100 52 C 108 52 116 44 116 32 C 116 20 108 12 100 12 Z"
              fill="url(#bodyFrameBack)"
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />
            {/* Spine Line */}
            <line x1="100" y1="52" x2="100" y2="175" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 3" />

            {/* Lower Leg / Feet Base Back */}
            <path d="M 73 245 Q 70 285 68 315 L 60 320 Q 62 285 65 245 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />
            <path d="M 127 245 Q 130 285 132 315 L 140 320 Q 138 285 135 245 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="0.8" />

            {/* ----- BACK MUSCLE GROUPS (REALISTIC CURVED PATHS) ----- */}

            {/* 1. TRAPEZIUS (Neck to Mid Back Diamond) */}
            <g
              onClick={() => onSelectMuscle("traps")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              <path
                d="M 100 48 C 88 56 74 65 68 68 C 84 76 94 92 100 108 C 106 92 116 76 132 68 C 126 65 112 56 100 48 Z"
                {...getMuscleStyle("traps")}
              />
            </g>

            {/* 2. REAR DELTOIDS */}
            <g
              onClick={() => onSelectMuscle("rear_delts")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Rear Delt */}
              <path
                d="M 67 68 C 54 70 45 78 43 92 C 46 98 52 98 58 92 C 64 85 66 76 67 68 Z"
                {...getMuscleStyle("rear_delts")}
              />
              {/* Right Rear Delt */}
              <path
                d="M 133 68 C 146 70 155 78 157 92 C 154 98 148 98 142 92 C 136 85 134 76 133 68 Z"
                {...getMuscleStyle("rear_delts")}
              />
            </g>

            {/* 3. TRICEPS (Long & Lateral Heads Left & Right) */}
            <g
              onClick={() => onSelectMuscle("triceps")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Tricep */}
              <path
                d="M 43 92 C 37 100 37 122 45 135 C 52 136 57 126 56 110 C 56 98 50 93 43 92 Z"
                {...getMuscleStyle("triceps")}
              />
              {/* Right Tricep */}
              <path
                d="M 157 92 C 163 100 163 122 155 135 C 148 136 143 126 144 110 C 144 98 150 93 157 92 Z"
                {...getMuscleStyle("triceps")}
              />
            </g>

            {/* 4. UPPER BACK (Rhomboids / Infraspinatus) */}
            <g
              onClick={() => onSelectMuscle("upper_back")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Upper Back */}
              <path
                d="M 98 75 C 80 80 66 84 64 96 C 75 106 88 108 98 108 Z"
                {...getMuscleStyle("upper_back")}
              />
              {/* Right Upper Back */}
              <path
                d="M 102 75 C 120 80 134 84 136 96 C 125 106 112 108 102 108 Z"
                {...getMuscleStyle("upper_back")}
              />
            </g>

            {/* 5. LATS (Latissimus Dorsi Left & Right) */}
            <g
              onClick={() => onSelectMuscle("lats")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Lat */}
              <path
                d="M 64 96 C 58 110 62 132 78 145 C 88 145 96 130 98 110 C 85 110 72 102 64 96 Z"
                {...getMuscleStyle("lats")}
              />
              {/* Right Lat */}
              <path
                d="M 136 96 C 142 110 138 132 122 145 C 112 145 104 130 102 110 C 115 110 128 102 136 96 Z"
                {...getMuscleStyle("lats")}
              />
            </g>

            {/* 6. LOWER BACK (Erector Spinae) */}
            <g
              onClick={() => onSelectMuscle("lower_back")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              <path
                d="M 98 112 L 98 165 C 90 165 82 155 80 146 C 88 132 95 120 98 112 Z"
                {...getMuscleStyle("lower_back")}
              />
              <path
                d="M 102 112 L 102 165 C 110 165 118 155 120 146 C 112 132 105 120 102 112 Z"
                {...getMuscleStyle("lower_back")}
              />
            </g>

            {/* 7. GLUTES (Gluteus Maximus Left & Right) */}
            <g
              onClick={() => onSelectMuscle("glutes")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Glute */}
              <path
                d="M 98 168 C 80 168 66 175 66 195 C 68 212 88 216 98 210 Z"
                {...getMuscleStyle("glutes")}
              />
              {/* Right Glute */}
              <path
                d="M 102 168 C 120 168 134 175 134 195 C 132 212 112 216 102 210 Z"
                {...getMuscleStyle("glutes")}
              />
            </g>

            {/* 8. HAMSTRINGS (Biceps Femoris Left & Right) */}
            <g
              onClick={() => onSelectMuscle("hamstrings")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Hamstring */}
              <path
                d="M 68 210 C 66 225 70 246 78 260 C 88 260 94 246 96 215 C 86 215 76 214 68 210 Z"
                {...getMuscleStyle("hamstrings")}
              />
              {/* Right Hamstring */}
              <path
                d="M 132 210 C 134 225 130 246 122 260 C 112 260 106 246 104 215 C 114 215 124 214 132 210 Z"
                {...getMuscleStyle("hamstrings")}
              />
            </g>

            {/* 9. CALVES (Gastrocnemius / Soleus Left & Right) */}
            <g
              onClick={() => onSelectMuscle("calves")}
              className="cursor-pointer transition-all hover:opacity-80"
            >
              {/* Left Calf */}
              <path
                d="M 77 262 C 65 270 65 292 72 312 C 78 312 83 298 83 280 C 83 268 80 264 77 262 Z"
                {...getMuscleStyle("calves")}
              />
              {/* Right Calf */}
              <path
                d="M 123 262 C 135 270 135 292 128 312 C 122 312 117 298 117 280 C 117 268 120 264 123 262 Z"
                {...getMuscleStyle("calves")}
              />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
};
