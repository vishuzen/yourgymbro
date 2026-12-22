import { MealType } from "../types";
import { aiApi } from "../services/api";

export interface AnalyzedFoodItem {
  id: string;
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DetailedFoodAnalysisResult {
  mealTitle: string;
  mealType: MealType;
  items: AnalyzedFoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  healthScore: number; // 1 to 10 scale
  detailedAnalysis: string;
  macroBalanceAdvice: string;
}

export const MODELS_TO_TRY = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-pro"
];

/**
 * Gets API key from parameter, localStorage, or environment variables
 */
export function getAvailableGeminiApiKey(customKey?: string): string {
  if (customKey && customKey.trim()) return customKey.trim();

  const localKey = localStorage.getItem("workout_gemini_api_key");
  if (localKey && localKey.trim()) return localKey.trim();

  // Try Vite / Process env fallbacks if available
  const viteKey = (import.meta as any).env?.VITE_GEMINI_API_KEY;
  if (viteKey && viteKey.trim()) return viteKey.trim();

  const processKey = typeof process !== "undefined" ? process.env?.GEMINI_API_KEY : undefined;
  if (processKey && processKey.trim()) return processKey.trim();

  return "";
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    mealTitle: { type: "STRING" },
    mealType: { type: "STRING", enum: ["Breakfast", "Lunch", "Dinner", "Snack"] },
    healthScore: { type: "NUMBER" },
    detailedAnalysis: { type: "STRING" },
    macroBalanceAdvice: { type: "STRING" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          portion: { type: "STRING" },
          calories: { type: "INTEGER" },
          protein: { type: "INTEGER" },
          carbs: { type: "INTEGER" },
          fat: { type: "INTEGER" }
        },
        required: ["name", "portion", "calories", "protein", "carbs", "fat"]
      }
    }
  },
  required: ["mealTitle", "mealType", "healthScore", "detailedAnalysis", "macroBalanceAdvice", "items"]
};

const DETAILED_FOOD_ANALYSIS_PROMPT = `
You are an expert nutritionist and food vision AI. Examine the food (photo or text description) carefully.

Identify EVERY distinct food item, bread/roti, curry, side dish, rice, protein, salad, or drink.
Calculate exact portion sizes, calories, and macronutrients (protein, carbs, fat in grams) FOR EACH INDIVIDUAL ITEM.

Requirements:
1. Identify each dish by name (e.g. "Whole Wheat Roti", "Mixed Vegetable Sabzi", "Yellow Dal Fry").
2. Estimate the portion size/weight for each dish (e.g. "2 medium rotis (~70g)", "1 bowl (~200g)").
3. Compute positive integer values for calories, protein (g), carbs (g), and fat (g) per dish based on real nutritional values.
4. Calculate an overall health score (1 to 10) based on nutrient density and cooking oil estimates.
5. Provide a detailed nutritional analysis explaining energy density, macro balance, and digestion.
6. Provide macro balance advice for fitness and muscle maintenance.

Return a STRICT JSON object only matching the requested schema.
`;

/**
 * Analyzes a food image using the backend Gemini AI proxy (key configured by admin).
 */
export async function analyzeFoodImageWithGemini(
  base64Data: string,
  providedMimeType: string = "image/jpeg",
  _apiKey?: string
): Promise<DetailedFoodAnalysisResult> {
  return aiApi.scanFood({
    mode: "image",
    imageBase64: base64Data,
    mimeType: providedMimeType || "image/jpeg",
  });
}

/**
 * Analyzes a food text description using the backend Gemini AI proxy (key configured by admin).
 */
export async function analyzeFoodTextWithGemini(
  foodDescription: string,
  _apiKey?: string
): Promise<DetailedFoodAnalysisResult> {
  return aiApi.scanFood({
    mode: "text",
    textDescription: foodDescription,
  });
}

/**
 * Generic Gemini API fetch helper with automatic model candidate fallback
 */
export async function callGeminiApiWithFallback(
  payload: any,
  apiKey: string
): Promise<any> {
  let lastError: Error | null = null;

  for (const model of MODELS_TO_TRY) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorJson = await response.json().catch(() => null);
        const errMsg = errorJson?.error?.message || `HTTP ${response.status}`;
        
        // If API key is invalid/unauthorized, fail early as trying other models won't help
        if (
          errMsg.toLowerCase().includes("api key") ||
          errMsg.toLowerCase().includes("key_invalid") ||
          response.status === 401 ||
          response.status === 403
        ) {
          throw new Error(errMsg);
        }

        console.warn(`Gemini model ${model} request failed (${errMsg}), trying next candidate model...`);
        lastError = new Error(`Model ${model} failed: ${errMsg}`);
        continue;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!rawText) {
        console.warn(`Gemini model ${model} returned empty response, trying next candidate model...`);
        lastError = new Error(`Model ${model} returned an empty response.`);
        continue;
      }

      return data;
    } catch (err: any) {
      console.warn(`Gemini API error with model ${model}:`, err.message);
      lastError = err;
      if (err.message && (err.message.toLowerCase().includes("api key") || err.message.includes("KEY_INVALID"))) {
        throw err;
      }
      continue;
    }
  }

  throw lastError || new Error("Failed to connect to Gemini API across all candidate models.");
}

/**
 * Calls Gemini REST API, attempting candidate models if primary fails
 */
async function callGeminiWithModelFallback(
  payload: any,
  apiKey: string
): Promise<DetailedFoodAnalysisResult> {
  const data = await callGeminiApiWithFallback(payload, apiKey);
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return parseDetailedFoodAnalysisResponse(rawText);
}

/**
 * Repairs truncated JSON strings by closing unclosed quotes, arrays, and objects
 */
function repairTruncatedJson(jsonStr: string): string {
  let str = jsonStr.trim();

  let inString = false;
  let isEscaped = false;
  const openBrackets: string[] = [];

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (isEscaped) {
      isEscaped = false;
      continue;
    }
    if (char === "\\") {
      isEscaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (char === "{" || char === "[") {
        openBrackets.push(char === "{" ? "}" : "]");
      } else if (char === "}" || char === "]") {
        if (openBrackets.length > 0 && openBrackets[openBrackets.length - 1] === char) {
          openBrackets.pop();
        }
      }
    }
  }

  if (inString) {
    str += '"';
  }

  str = str.replace(/,\s*$/, "");

  while (openBrackets.length > 0) {
    const closingChar = openBrackets.pop();
    str += closingChar;
  }

  return str;
}

/**
 * Parses detailed food analysis result from Gemini JSON output without static fallbacks
 */
function parseDetailedFoodAnalysisResponse(rawText: string): DetailedFoodAnalysisResult {
  let cleaned = rawText.trim();

  // Strip Markdown code fences like ```json ... ```
  cleaned = cleaned.replace(/^```[a-z]*\s*/i, "");
  cleaned = cleaned.replace(/\s*```\s*$/i, "");
  cleaned = cleaned.trim();

  // Isolate JSON object between first '{' and last '}'
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  } else if (firstBrace !== -1 && lastBrace === -1) {
    cleaned = cleaned.substring(firstBrace);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (firstErr) {
    try {
      const repaired = repairTruncatedJson(cleaned);
      parsed = JSON.parse(repaired);
    } catch (secondErr) {
      console.error("Failed to parse Gemini JSON raw text:", rawText, "Cleaned:", cleaned);
      throw new Error(`AI food analysis failed: ${(firstErr as Error).message || "Invalid JSON"}. Please try taking a clearer food photo or refining the text description.`);
    }
  }

  const validMealTypes: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];
  const mealType: MealType = validMealTypes.includes(parsed.mealType) ? parsed.mealType : "Lunch";

  const items: AnalyzedFoodItem[] = Array.isArray(parsed.items) && parsed.items.length > 0
    ? parsed.items.map((item: any, idx: number) => ({
        id: item.id || `item_${idx}_${Date.now()}`,
        name: item.name || `Food Item ${idx + 1}`,
        portion: item.portion || "1 serving",
        calories: Math.max(0, Math.round(Number(item.calories) || 0)),
        protein: Math.max(0, Math.round(Number(item.protein) || 0)),
        carbs: Math.max(0, Math.round(Number(item.carbs) || 0)),
        fat: Math.max(0, Math.round(Number(item.fat) || 0))
      }))
    : [];

  if (items.length === 0) {
    throw new Error("No distinct food items could be recognized in the meal.");
  }

  const totalCalories = items.reduce((s, i) => s + i.calories, 0);
  const totalProtein = items.reduce((s, i) => s + i.protein, 0);
  const totalCarbs = items.reduce((s, i) => s + i.carbs, 0);
  const totalFat = items.reduce((s, i) => s + i.fat, 0);

  return {
    mealTitle: parsed.mealTitle || "Analyzed Meal Plate",
    mealType: mealType,
    items: items,
    totalCalories,
    totalProtein,
    totalCarbs,
    totalFat,
    healthScore: Math.min(10, Math.max(1, Number(parsed.healthScore) || 8)),
    detailedAnalysis: parsed.detailedAnalysis || "Analysis calculated based on dish portion sizes and food visual features.",
    macroBalanceAdvice: parsed.macroBalanceAdvice || "Adjust protein or carbohydrate intake to align with your fitness targets."
  };
}
