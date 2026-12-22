export interface Landmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export type ExerciseType = "squat" | "hinge" | "push" | "pull" | "flexion";
export type RepPhase = "start" | "eccentric" | "isometric" | "concentric" | "complete";

export interface FormFeedback {
  reps: number;
  tempo: string; // e.g. "2-0-1"
  backVerdict: "Good" | "Round" | "Arch";
  depthPercent: number; // For squats
  symmetryScore: number; // 0-100
  speechCue?: string;
}

// ── Math Helpers ─────────────────────────────────────────────────────────────

export function calculateAngle(p1: Landmark, p2: Landmark, p3: Landmark): number {
  const v1 = { x: p1.x - p2.x, y: p1.y - p2.y };
  const v2 = { x: p3.x - p2.x, y: p3.y - p2.y };

  const dotProduct = v1.x * v2.x + v1.y * v2.y;
  const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
  const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);

  if (mag1 === 0 || mag2 === 0) return 0;

  const cosTheta = dotProduct / (mag1 * mag2);
  const angleRad = Math.acos(Math.max(-1, Math.min(1, cosTheta)));
  return (angleRad * 180) / Math.PI;
}

// Simple spine angle relative to gravity/vertical
export function calculateBackAngle(shoulder: Landmark, hip: Landmark): number {
  const dx = shoulder.x - hip.x;
  const dy = shoulder.y - hip.y;
  const angleRad = Math.atan2(Math.abs(dx), Math.abs(dy));
  return (angleRad * 180) / Math.PI;
}

// ── Rep counter State Machine ──────────────────────────────────────────────────

export class PoseRepCounter {
  private type: ExerciseType;
  private reps = 0;
  private currentState: "top" | "going_down" | "bottom" | "going_up" = "top";
  private lastRepTime = 0; // Cooldown timer to prevent rapid double-counting from noise
  
  // For tempo tracking
  private lastStateTime: number = Date.now();
  private eccentricTime = 0;
  private isometricTime = 0;
  private concentricTime = 0;
  private lastFeedbackCue = "";

  constructor(type: ExerciseType) {
    this.type = type;
  }

  public processFrame(landmarks: Landmark[]): FormFeedback {
    let depthPercent = 100;
    let speechCue: string | undefined;

    // Visibility side choosing
    const rightSideVis = ((landmarks[12]?.visibility || 0) + (landmarks[24]?.visibility || 0) + (landmarks[26]?.visibility || 0)) / 3;
    const leftSideVis = ((landmarks[11]?.visibility || 0) + (landmarks[23]?.visibility || 0) + (landmarks[25]?.visibility || 0)) / 3;
    const side = rightSideVis >= leftSideVis ? "right" : "left";

    const shoulder = landmarks[side === "right" ? 12 : 11];
    const hip = landmarks[side === "right" ? 24 : 23];
    const knee = landmarks[side === "right" ? 26 : 25];
    const ankle = landmarks[side === "right" ? 28 : 27];
    const elbow = landmarks[side === "right" ? 14 : 13];
    const wrist = landmarks[side === "right" ? 16 : 15];

    if (!hip || !knee || !ankle || !shoulder || !elbow || !wrist) {
      return { reps: this.reps, tempo: "0-0-0", backVerdict: "Good", depthPercent: 0, symmetryScore: 100 };
    }

    const now = Date.now();

    // ── 1. SQUAT PROFILE ──────────────────────────────────────────────────────
    if (this.type === "squat") {
      const squatAngle = calculateAngle(hip, knee, ankle);
      const backAngle = calculateBackAngle(shoulder, hip);
      depthPercent = Math.max(0, Math.min(100, Math.round(((170 - squatAngle) / (170 - 90)) * 100)));

      if (this.currentState === "top" && squatAngle < 155) {
        this.currentState = "going_down";
        this.eccentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_down" && squatAngle < 100) {
        this.currentState = "bottom";
        this.eccentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "bottom" && squatAngle >= 105) {
        this.currentState = "going_up";
        this.isometricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_up" && squatAngle >= 160) {
        this.currentState = "top";
        this.concentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
        if (now - this.lastRepTime > 1200) {
          this.reps += 1;
          this.lastRepTime = now;
          speechCue = `Rep ${this.reps}`;
        }
      }

      let backVerdict: "Good" | "Round" | "Arch" = "Good";
      if (backAngle > 40 && this.currentState === "going_down") {
        backVerdict = "Round";
        if (now - this.lastStateTime > 1500 && this.lastFeedbackCue !== "chest") {
          speechCue = "Keep your chest higher";
          this.lastFeedbackCue = "chest";
        }
      }

      return {
        reps: this.reps,
        tempo: `${Math.round(this.eccentricTime * 10) / 10}-${Math.round(this.isometricTime * 10) / 10}-${Math.round(this.concentricTime * 10) / 10}`,
        backVerdict,
        depthPercent,
        symmetryScore: 95,
        speechCue
      };
    }

    // ── 2. HINGE PROFILE (Deadlifts) ──────────────────────────────────────────
    if (this.type === "hinge") {
      const hingeAngle = calculateAngle(shoulder, hip, knee);
      const backAngle = calculateBackAngle(shoulder, hip);

      if (this.currentState === "top" && hingeAngle < 120) {
        this.currentState = "going_down";
        this.eccentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_down" && hingeAngle < 90) {
        this.currentState = "bottom";
        this.lastStateTime = now;
      } else if (this.currentState === "bottom" && hingeAngle >= 100) {
        this.currentState = "going_up";
        this.isometricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_up" && hingeAngle >= 165) {
        this.currentState = "top";
        this.concentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
        if (now - this.lastRepTime > 1200) {
          this.reps += 1;
          this.lastRepTime = now;
          speechCue = `Rep ${this.reps}`;
        }
      }

      let backVerdict: "Good" | "Round" | "Arch" = "Good";
      if (backAngle > 45 && this.currentState === "going_down") {
        backVerdict = "Round";
        if (now - this.lastStateTime > 1500 && this.lastFeedbackCue !== "spine") {
          speechCue = "Flat back";
          this.lastFeedbackCue = "spine";
        }
      }

      return {
        reps: this.reps,
        tempo: `${Math.round(this.eccentricTime * 10) / 10}-${Math.round(this.isometricTime * 10) / 10}-${Math.round(this.concentricTime * 10) / 10}`,
        backVerdict,
        depthPercent: 100,
        symmetryScore: 90,
        speechCue
      };
    }

    // ── 3. PUSH PROFILE (Bench / Shoulder Press) ──────────────────────────────
    if (this.type === "push") {
      const pushAngle = calculateAngle(shoulder, elbow, wrist);

      if (this.currentState === "top" && pushAngle < 140) {
        this.currentState = "going_down";
        this.eccentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_down" && pushAngle < 85) {
        this.currentState = "bottom";
        this.lastStateTime = now;
      } else if (this.currentState === "bottom" && pushAngle >= 95) {
        this.currentState = "going_up";
        this.isometricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_up" && pushAngle >= 155) {
        this.currentState = "top";
        this.concentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
        if (now - this.lastRepTime > 1200) {
          this.reps += 1;
          this.lastRepTime = now;
          speechCue = `Rep ${this.reps}`;
        }
      }

      return {
        reps: this.reps,
        tempo: `${Math.round(this.eccentricTime * 10) / 10}-${Math.round(this.isometricTime * 10) / 10}-${Math.round(this.concentricTime * 10) / 10}`,
        backVerdict: "Good",
        depthPercent: 100,
        symmetryScore: 94,
        speechCue
      };
    }

    // ── 4. PULL PROFILE (Rows / Pullups) ──────────────────────────────────────
    if (this.type === "pull") {
      const pullAngle = calculateAngle(shoulder, elbow, wrist);

      if (this.currentState === "bottom" && pullAngle < 140) {
        this.currentState = "going_up"; // contracting
        this.concentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_up" && pullAngle < 75) {
        this.currentState = "top"; // peak contraction
        this.lastStateTime = now;
      } else if (this.currentState === "top" && pullAngle >= 85) {
        this.currentState = "going_down"; // extending
        this.isometricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_down" && pullAngle >= 150) {
        this.currentState = "bottom"; // full extension
        this.eccentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
        if (now - this.lastRepTime > 1200) {
          this.reps += 1;
          this.lastRepTime = now;
          speechCue = `Rep ${this.reps}`;
        }
      }

      return {
        reps: this.reps,
        tempo: `${Math.round(this.eccentricTime * 10) / 10}-${Math.round(this.isometricTime * 10) / 10}-${Math.round(this.concentricTime * 10) / 10}`,
        backVerdict: "Good",
        depthPercent: 100,
        symmetryScore: 93,
        speechCue
      };
    }

    // ── 5. FLEXION PROFILE (Bicep Curl) ───────────────────────────────────────
    if (this.type === "flexion") {
      const flexAngle = calculateAngle(shoulder, elbow, wrist);

      if (this.currentState === "top" && flexAngle > 55) {
        this.currentState = "going_down";
        this.eccentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_down" && flexAngle > 145) {
        this.currentState = "bottom";
        this.lastStateTime = now;
      } else if (this.currentState === "bottom" && flexAngle <= 135) {
        this.currentState = "going_up";
        this.concentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
      } else if (this.currentState === "going_up" && flexAngle <= 50) {
        this.currentState = "top";
        this.concentricTime = (now - this.lastStateTime) / 1000;
        this.lastStateTime = now;
        if (now - this.lastRepTime > 1200) {
          this.reps += 1;
          this.lastRepTime = now;
          speechCue = `Rep ${this.reps}`;
        }
      }

      return {
        reps: this.reps,
        tempo: `${Math.round(this.eccentricTime * 10) / 10}-0-${Math.round(this.concentricTime * 10) / 10}`,
        backVerdict: "Good",
        depthPercent: 100,
        symmetryScore: 92,
        speechCue
      };
    }

    return { reps: this.reps, tempo: "0-0-0", backVerdict: "Good", depthPercent: 0, symmetryScore: 100 };
  }
}
