// Utility service for managing AI Coach local notifications (Inactivity, Low Protein, Plateaus, Scheduled Workouts)

const LAST_NOTIFIED_KEY = "workout_ai_last_notifications";

interface NotificationRecord {
  inactivity?: number;
  protein?: number;
  plateau?: number;
}

function getNotificationRecords(): NotificationRecord {
  try {
    const raw = localStorage.getItem(LAST_NOTIFIED_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveNotificationRecord(key: keyof NotificationRecord) {
  try {
    const records = getNotificationRecords();
    records[key] = Date.now();
    localStorage.setItem(LAST_NOTIFIED_KEY, JSON.stringify(records));
  } catch (e) {
    console.error("Failed to save notification record", e);
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) {
    console.warn("Notifications not supported in browser.");
    return false;
  }
  if (Notification.permission === "granted") {
    return true;
  }
  if (Notification.permission !== "denied") {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }
  return false;
}

export function sendLocalNotification(title: string, body: string, tag?: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }
  try {
    new Notification(title, {
      body,
      tag,
      icon: "/favicon.ico"
    });
  } catch (e) {
    console.error("Notification trigger failed", e);
  }
}

// 1. Check & Alert if inactive for 4+ days
export function checkAndAlertInactivity(history: Array<{ isCompleted?: boolean; endedAt?: string }>) {
  if (!Array.isArray(history)) return;
  const completed = history.filter(s => s && s.isCompleted && s.endedAt);
  if (completed.length === 0) return;

  const latest = completed.reduce((max, s) => {
    const t = new Date(s.endedAt!).getTime();
    return t > max ? t : max;
  }, 0);

  if (!latest) return;
  const daysDiff = (Date.now() - latest) / (1000 * 60 * 60 * 24);

  if (daysDiff >= 4) {
    const records = getNotificationRecords();
    const lastNotified = records.inactivity || 0;
    // Notify at most once per 24 hours
    if (Date.now() - lastNotified > 24 * 60 * 60 * 1000) {
      sendLocalNotification(
        "💪 AI Coach: Miss You at the Gym!",
        `You haven't logged a workout in ${Math.floor(daysDiff)} days. Time to get back and crush today's target!`,
        "ai-inactivity-alert"
      );
      saveNotificationRecord("inactivity");
    }
  }
}

// 2. Check & Alert if low protein after 5 PM
export function checkAndAlertLowProtein(currentProteinGrams: number, targetProteinGrams: number) {
  const now = new Date();
  const currentHour = now.getHours();

  // Trigger only between 5:00 PM and 10:00 PM
  if (currentHour < 17 || currentHour > 22) return;
  if (!targetProteinGrams || targetProteinGrams <= 0) return;

  const proteinPct = (currentProteinGrams / targetProteinGrams) * 100;
  if (proteinPct < 45) {
    const records = getNotificationRecords();
    const lastNotified = records.protein || 0;
    // Notify at most once per 12 hours
    if (Date.now() - lastNotified > 12 * 60 * 60 * 1000) {
      const remainingGrams = Math.round(targetProteinGrams - currentProteinGrams);
      sendLocalNotification(
        "🍗 Low Protein Alert!",
        `You're ${remainingGrams}g short of your ${targetProteinGrams}g daily protein target. Grab a protein shake or high-protein meal to boost recovery!`,
        "ai-protein-alert"
      );
      saveNotificationRecord("protein");
    }
  }
}

// 3. Trigger alert when Plateau is detected
export function alertPlateauDetected(exerciseName: string) {
  const records = getNotificationRecords();
  const lastNotified = records.plateau || 0;
  if (Date.now() - lastNotified > 24 * 60 * 60 * 1000) {
    sendLocalNotification(
      "📈 Plateau Warning!",
      `Your performance on ${exerciseName} has stalled over your last 3 sessions. Check AI Coach for a custom plateau breaker!`,
      "ai-plateau-alert"
    );
    saveNotificationRecord("plateau");
  }
}
