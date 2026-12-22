/**
 * Centralized API Client & Service Registry for YourGymBro
 * 
 * ALL backend endpoints, base URL configurations, and network requests are
 * managed in this single file. When deploying from localhost to your hosted
 * backend, simply update VITE_API_BASE_URL in your .env file or customize the
 * server URL in Settings.
 */

// ─── 1. Base URL Resolution ──────────────────────────────────────────────────

const STORAGE_API_URL_KEY = "workout_api_url";
const STORAGE_TOKEN_KEY = "workout_auth_token";
const STORAGE_USER_KEY = "workout_auth_user";

/**
 * Resolves the active backend API base URL with multi-environment fallbacks:
 * 1. User/Developer override from localStorage (configurable in Settings)
 * 2. Vite environment variable: VITE_API_BASE_URL
 * 3. Localhost fallback for browser and Capacitor Android environments
 */
export function getApiBaseUrl(): string {
  // 1. Check custom override in localStorage
  if (typeof window !== "undefined") {
    const customUrl = localStorage.getItem(STORAGE_API_URL_KEY);
    if (customUrl && customUrl.trim()) {
      return customUrl.trim().replace(/\/$/, "");
    }
  }

  // 2. Check Vite environment variable
  const envUrl = (import.meta as any).env?.VITE_API_BASE_URL;
  if (envUrl && typeof envUrl === "string" && envUrl.trim()) {
    return envUrl.trim().replace(/\/$/, "");
  }

  // 3. Environment-aware defaults
  if (typeof window !== "undefined") {
    const origin = window.location.origin;

    // Running inside native Capacitor Android/iOS WebView
    if (origin.startsWith("capacitor://") || origin.startsWith("http://localhost")) {
      // In dev on native device or emulator:
      // Note: If testing on a physical Android device on local Wi-Fi, set the LAN IP (e.g. http://192.168.1.50:3000)
      return "http://localhost:3000";
    }

    // Standard web browser deployment
    if (origin && !origin.includes("localhost")) {
      return origin;
    }
  }

  return "http://localhost:3000";
}

export function setCustomApiBaseUrl(url: string | null): void {
  if (typeof window === "undefined") return;
  if (url && url.trim()) {
    localStorage.setItem(STORAGE_API_URL_KEY, url.trim().replace(/\/$/, ""));
  } else {
    localStorage.removeItem(STORAGE_API_URL_KEY);
  }
}

// ─── 2. Auth State & Token Management ────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "USER" | "ADMIN";
  createdAt?: string;
  avatarUrl?: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  profile?: any;
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STORAGE_TOKEN_KEY);
}

export function setAuthSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_TOKEN_KEY, token);
  localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent("gymbro_auth_state_changed", { detail: { isAuthenticated: true, user } }));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  localStorage.removeItem(STORAGE_USER_KEY);
  window.dispatchEvent(new CustomEvent("gymbro_auth_state_changed", { detail: { isAuthenticated: false, user: null } }));
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  return !!getAuthToken();
}

// ─── 3. Endpoint Registry (Single Source of Truth) ───────────────────────────

export const API_ENDPOINTS = {
  // Authentication
  AUTH: {
    REGISTER: "/api/auth/register",
    LOGIN: "/api/auth/login",
    ME: "/api/auth/me",
    LOGOUT: "/api/auth/logout",
    UPDATE_PASSWORD: "/api/auth/update-password",
  },
  // User Profile
  USER: {
    PROFILE: "/api/user/profile",
    SETTINGS: "/api/user/settings",
    SYNC: "/api/user/sync",
  },
  // Cloud Synchronization
  SYNC: {
    PUSH: "/api/sync/push",
    PULL: "/api/sync/pull",
  },
  // Workouts
  WORKOUTS: {
    SESSIONS: "/api/workouts/sessions",
    SESSION_DETAIL: (id: string) => `/api/workouts/sessions/${id}`,
    TEMPLATES: "/api/workouts/templates",
    TEMPLATE_DETAIL: (id: string) => `/api/workouts/templates/${id}`,
    PRS: "/api/workouts/prs",
  },
  // Nutrition & Calorie Tracking
  NUTRITION: {
    FOOD_LOGS: "/api/nutrition/logs",
    DELETE_FOOD_ITEM: (date: string, itemId: string) => `/api/nutrition/logs/${date}/${itemId}`,
    SAVED_MEALS: "/api/nutrition/saved-meals",
    SAVED_MEAL_DETAIL: (id: string) => `/api/nutrition/saved-meals/${id}`,
    DAILY_GOAL: "/api/nutrition/goal",
  },
  // Steps & Pedometer
  ACTIVITY: {
    STEP_LOGS: "/api/activity/steps",
    OUTDOOR_WALKS: "/api/activity/walks",
  },
  // Body Measurements & Progress
  MEASUREMENTS: {
    WEIGHT_LOGS: "/api/measurements/weights",
    BODY_MEASUREMENTS: "/api/measurements/circumference",
    BODY_FAT_LOGS: "/api/measurements/body-fat",
  },
  // Exercise Catalog
  EXERCISES: {
    LIST: "/api/exercises",
    CUSTOM: "/api/exercises/custom",
    DETAIL: (id: string | number) => `/api/exercises/${id}`,
  },
  // AI Endpoints
  AI: {
    STATUS: "/api/ai/status",
    GENERATE: "/api/ai/generate",
    SUGGESTIONS: "/api/ai/suggestions",
    PARSE_SPEECH: "/api/ai/parse-speech",
    FOOD_SCAN_PROXY: "/api/ai/scan-food",
    TTS: "/api/ai/tts",
  },
  // Admin Website Endpoints (For Hosted Admin Portal)
  ADMIN: {
    STATS: "/api/admin/stats",
    USERS: "/api/admin/users",
    USER_DETAIL: (id: string) => `/api/admin/users/${id}`,
    TOGGLE_ROLE: (id: string) => `/api/admin/users/${id}/role`,
    EXERCISES: "/api/admin/exercises",
    TEMPLATES: "/api/admin/templates",
    SETTINGS: "/api/admin/settings",
  }
} as const;

// ─── 4. Typed Request Wrapper ────────────────────────────────────────────────

export class ApiError extends Error {
  public status: number;
  public details?: any;

  constructor(message: string, status: number, details?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
}

/**
 * Core HTTP Request method with automatic JSON serialization,
 * Authorization header injection, and centralized error handling.
 */
export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {}),
  };

  // Automatically attach JWT token if present
  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  } else if (options.requiresAuth) {
    throw new ApiError("Authentication required. Please log in.", 401);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (netErr: any) {
    throw new ApiError(
      `Network connection failed. Unable to reach server at ${baseUrl}.`,
      0,
      netErr
    );
  }

  // Handle Unauthorized (Token Expired)
  if (response.status === 401) {
    clearAuthSession();
  }

  // Parse response body
  let responseData: any = null;
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      responseData = await response.json();
    } catch {
      responseData = null;
    }
  } else {
    try {
      responseData = await response.text();
    } catch {
      responseData = null;
    }
  }

  if (!response.ok) {
    const errorMsg =
      (responseData && typeof responseData === "object" && (responseData.error || responseData.message)) ||
      `Request failed with HTTP status ${response.status}`;
    throw new ApiError(errorMsg, response.status, responseData);
  }

  return responseData as T;
}

// ─── 5. Domain API Services ──────────────────────────────────────────────────

/**
 * Authentication API Service
 */
export const authApi = {
  async register(data: { email: string; password: string; name: string; fitnessGoal?: string }): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>(API_ENDPOINTS.AUTH.REGISTER, {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (res?.token && res?.user) {
      setAuthSession(res.token, res.user);
    }
    return res;
  },

  async login(data: { email: string; password: string }): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>(API_ENDPOINTS.AUTH.LOGIN, {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (res?.token && res?.user) {
      setAuthSession(res.token, res.user);
    }
    return res;
  },

  async getMe(): Promise<AuthUser> {
    const res = await apiRequest<AuthUser | { user: AuthUser; profile?: any }>(API_ENDPOINTS.AUTH.ME, {
      method: "GET",
      requiresAuth: true,
    });
    const user = "user" in res ? res.user : res;
    if (typeof window !== "undefined" && user) {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
    }
    return user;
  },

  async logout(): Promise<void> {
    try {
      await apiRequest(API_ENDPOINTS.AUTH.LOGOUT, { method: "POST" });
    } finally {
      clearAuthSession();
    }
  },

  async updatePassword(data: { oldPassword: string; newPassword: string }): Promise<{ success: boolean }> {
    return apiRequest(API_ENDPOINTS.AUTH.UPDATE_PASSWORD, {
      method: "POST",
      body: JSON.stringify(data),
      requiresAuth: true,
    });
  }
};

/**
 * User Profile & Full Cloud Sync API Service
 */
export const userApi = {
  async getProfile(): Promise<any> {
    return apiRequest(API_ENDPOINTS.USER.PROFILE, {
      method: "GET",
      requiresAuth: true,
    });
  },

  async updateProfile(profile: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.USER.PROFILE, {
      method: "PUT",
      body: JSON.stringify({ profile }),
      requiresAuth: true,
    });
  },

  /**
   * Syncs full local client state to cloud database or pulls latest down
   */
  async syncAll(localPayload: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.USER.SYNC, {
      method: "POST",
      body: JSON.stringify(localPayload),
      requiresAuth: true,
    });
  }
};

/**
 * Dedicated Cloud Synchronization API Service
 */
export const syncApi = {
  /**
   * Fetches full cloud backup for current user
   */
  async pull(): Promise<{
    success: boolean;
    lastSyncedAt: string;
    profile: any;
    history: any[];
    templates: any[];
    personalRecords: any[];
    stepLogs: any[];
    foodLogs: Record<string, any>;
    savedMeals: any[];
    measurementLogs: any[];
    globalExercises?: any[];
    weeklyPlanner?: any;
    goals?: any[];
    bodyWeightLogs?: any[];
    unlockedAchievements?: any[];
    customExercises?: any[];
  }> {
    return apiRequest(API_ENDPOINTS.SYNC.PULL, {
      method: "GET",
      requiresAuth: true,
    });
  },

  /**
   * Pushes full local client state to the cloud database
   */
  async push(payload: {
    profile?: any;
    history?: any[];
    templates?: any[];
    personalRecords?: any[];
    stepLogs?: any[];
    foodLogs?: Record<string, any>;
    savedMeals?: any[];
    measurementLogs?: any[];
    weeklyPlanner?: any;
    goals?: any[];
    bodyWeightLogs?: any[];
    unlockedAchievements?: any[];
    customExercises?: any[];
  }): Promise<{
    success: boolean;
    lastSyncedAt: string;
    syncedCounts: {
      workouts: number;
      templates: number;
      stepLogs: number;
      foodLogs: number;
      savedMeals: number;
    };
  }> {
    return apiRequest(API_ENDPOINTS.SYNC.PUSH, {
      method: "POST",
      body: JSON.stringify(payload),
      requiresAuth: true,
    });
  }
};

/**
 * Workout & Template API Service
 */
export const workoutApi = {
  async getSessions(): Promise<any[]> {
    return apiRequest(API_ENDPOINTS.WORKOUTS.SESSIONS, {
      method: "GET",
      requiresAuth: true,
    });
  },

  async saveSession(session: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.WORKOUTS.SESSIONS, {
      method: "POST",
      body: JSON.stringify({ session }),
      requiresAuth: true,
    });
  },

  async deleteSession(id: string): Promise<{ success: boolean }> {
    return apiRequest(API_ENDPOINTS.WORKOUTS.SESSION_DETAIL(id), {
      method: "DELETE",
      requiresAuth: true,
    });
  },

  async getTemplates(): Promise<any[]> {
    return apiRequest(API_ENDPOINTS.WORKOUTS.TEMPLATES, {
      method: "GET",
      requiresAuth: true,
    });
  },

  async saveTemplate(template: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.WORKOUTS.TEMPLATES, {
      method: "POST",
      body: JSON.stringify({ template }),
      requiresAuth: true,
    });
  },

  async deleteTemplate(id: string): Promise<{ success: boolean }> {
    return apiRequest(API_ENDPOINTS.WORKOUTS.TEMPLATE_DETAIL(id), {
      method: "DELETE",
      requiresAuth: true,
    });
  }
};

/**
 * Nutrition & Food Logs API Service
 */
export const nutritionApi = {
  async getFoodLogs(date?: string): Promise<any> {
    const query = date ? `?date=${encodeURIComponent(date)}` : "";
    return apiRequest(`${API_ENDPOINTS.NUTRITION.FOOD_LOGS}${query}`, {
      method: "GET",
      requiresAuth: true,
    });
  },

  async logFoodItem(date: string, item: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.NUTRITION.FOOD_LOGS, {
      method: "POST",
      body: JSON.stringify({ date, item }),
      requiresAuth: true,
    });
  },

  async deleteFoodItem(date: string, itemId: string): Promise<{ success: boolean }> {
    return apiRequest(API_ENDPOINTS.NUTRITION.DELETE_FOOD_ITEM(date, itemId), {
      method: "DELETE",
      requiresAuth: true,
    });
  },

  async getSavedMeals(): Promise<any[]> {
    return apiRequest(API_ENDPOINTS.NUTRITION.SAVED_MEALS, {
      method: "GET",
      requiresAuth: true,
    });
  },

  async saveMeal(meal: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.NUTRITION.SAVED_MEALS, {
      method: "POST",
      body: JSON.stringify({ meal }),
      requiresAuth: true,
    });
  },

  async deleteSavedMeal(id: string): Promise<{ success: boolean }> {
    return apiRequest(API_ENDPOINTS.NUTRITION.SAVED_MEAL_DETAIL(id), {
      method: "DELETE",
      requiresAuth: true,
    });
  }
};

/**
 * Step Counter & GPS Walk API Service
 */
export const activityApi = {
  async syncSteps(stepLog: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.ACTIVITY.STEP_LOGS, {
      method: "POST",
      body: JSON.stringify({ stepLog }),
      requiresAuth: true,
    });
  },

  async getStepLogs(): Promise<any[]> {
    return apiRequest(API_ENDPOINTS.ACTIVITY.STEP_LOGS, {
      method: "GET",
      requiresAuth: true,
    });
  },

  async saveOutdoorWalk(walk: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.ACTIVITY.OUTDOOR_WALKS, {
      method: "POST",
      body: JSON.stringify({ walk }),
      requiresAuth: true,
    });
  }
};

/**
 * Global Exercise Catalog API Service
 */
export const exercisesApi = {
  async listGlobal(): Promise<{ success: boolean; exercises: any[] }> {
    return apiRequest(API_ENDPOINTS.EXERCISES.LIST, {
      method: "GET",
      requiresAuth: true,
    });
  }
};

/**
 * AI Endpoints Service (uses admin-configured API keys on the backend)
 */
export const aiApi = {
  async getStatus(): Promise<{
    geminiConfigured: boolean;
    geminiModel: string;
    elevenLabsConfigured: boolean;
    elevenLabsVoiceId: string;
  }> {
    return apiRequest(API_ENDPOINTS.AI.STATUS, {
      method: "GET",
      requiresAuth: true,
    });
  },

  async generate(payload: { contents: any; systemInstruction?: any; generationConfig?: any }): Promise<any> {
    return apiRequest(API_ENDPOINTS.AI.GENERATE, {
      method: "POST",
      body: JSON.stringify(payload),
      requiresAuth: true,
    });
  },

  async scanFood(payload: {
    mode: "image" | "text";
    imageBase64?: string;
    mimeType?: string;
    textDescription?: string;
  }): Promise<any> {
    return apiRequest(API_ENDPOINTS.AI.FOOD_SCAN_PROXY, {
      method: "POST",
      body: JSON.stringify(payload),
      requiresAuth: true,
    });
  },

  async getSuggestions(payload: any): Promise<any> {
    return apiRequest(API_ENDPOINTS.AI.SUGGESTIONS, {
      method: "POST",
      body: JSON.stringify(payload),
      requiresAuth: true,
    });
  },

  async parseSpeech(payload: { transcript: string; activeExerciseName?: string; exercises?: any[]; weightUnit?: string }): Promise<any> {
    return apiRequest(API_ENDPOINTS.AI.PARSE_SPEECH, {
      method: "POST",
      body: JSON.stringify(payload),
      requiresAuth: true,
    });
  },

  async speakTts(text: string, voiceId?: string): Promise<Blob | null> {
    const token = getAuthToken();
    if (!token) return null;
    const response = await fetch(`${getApiBaseUrl()}${API_ENDPOINTS.AI.TTS}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text, voiceId }),
    });
    if (!response.ok) return null;
    return response.blob();
  }
};

