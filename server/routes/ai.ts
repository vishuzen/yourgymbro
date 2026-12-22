import { Router, Response } from "express";
import { verifyToken, AuthenticatedRequest } from "../middleware/auth";
import {
  CONFIG_KEYS,
  DEFAULT_ELEVENLABS_VOICE_ID,
  DEFAULT_GEMINI_MODEL,
  getSystemConfigValue,
} from "../utils/systemConfig";

export const aiRouter = Router();

aiRouter.use(verifyToken);

const CANDIDATE_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
];

const FOOD_RESPONSE_SCHEMA = {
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
          fat: { type: "INTEGER" },
        },
        required: ["name", "portion", "calories", "protein", "carbs", "fat"],
      },
    },
  },
  required: ["mealTitle", "mealType", "healthScore", "detailedAnalysis", "macroBalanceAdvice", "items"],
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

function cleanJsonMarkdown(rawText: string): string {
  let cleaned = rawText.trim();
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)(\s*```|$)/i);
  if (match && match[1]) {
    cleaned = match[1].trim();
  }
  return cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}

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
        openBrackets.push(char);
      } else if (char === "}") {
        if (openBrackets[openBrackets.length - 1] === "{") openBrackets.pop();
      } else if (char === "]") {
        if (openBrackets[openBrackets.length - 1] === "[") openBrackets.pop();
      }
    }
  }

  if (inString) str += '"';
  str = str.replace(/,\s*$/, "");
  while (openBrackets.length > 0) {
    const last = openBrackets.pop();
    str += last === "{" ? "}" : "]";
  }
  return str;
}

/**
 * Calls Google Gemini REST API using the admin-configured API key and model list.
 */
export async function callServerGeminiWithFallback(payload: any): Promise<any> {
  const apiKey = await getSystemConfigValue(CONFIG_KEYS.GEMINI_API_KEY);
  if (!apiKey) {
    throw new Error(
      "AI features are not active yet because the Gemini API key has not been configured in the Admin Dashboard."
    );
  }

  const preferredModel = await getSystemConfigValue(CONFIG_KEYS.GEMINI_MODEL, DEFAULT_GEMINI_MODEL);
  const models = Array.from(new Set([preferredModel, ...CANDIDATE_GEMINI_MODELS]));

  let lastError: Error | null = null;

  for (const model of models) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => null);
        const errMsg = errJson?.error?.message || `HTTP ${response.status}`;

        if (
          errMsg.toLowerCase().includes("api key") ||
          errMsg.toLowerCase().includes("key_invalid") ||
          response.status === 401 ||
          response.status === 403
        ) {
          throw new Error(`Admin Gemini API key error: ${errMsg}`);
        }

        lastError = new Error(`Model ${model} failed: ${errMsg}`);
        continue;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        lastError = new Error(`Model ${model} returned an empty response.`);
        continue;
      }

      return data;
    } catch (err: any) {
      lastError = err;
      if (err.message && (err.message.toLowerCase().includes("api key") || err.message.includes("KEY_INVALID"))) {
        throw err;
      }
    }
  }

  throw lastError || new Error("Failed to connect to Gemini API across all candidate models.");
}

/**
 * GET /api/ai/status
 * Reports whether admin-configured AI & voice integrations are active (never returns secret keys).
 */
aiRouter.get("/status", async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const [geminiKey, geminiModel, elevenKey, elevenVoiceId] = await Promise.all([
      getSystemConfigValue(CONFIG_KEYS.GEMINI_API_KEY),
      getSystemConfigValue(CONFIG_KEYS.GEMINI_MODEL, DEFAULT_GEMINI_MODEL),
      getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_API_KEY),
      getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_VOICE_ID, DEFAULT_ELEVENLABS_VOICE_ID),
    ]);

    res.json({
      geminiConfigured: Boolean(geminiKey),
      geminiModel,
      elevenLabsConfigured: Boolean(elevenKey),
      elevenLabsVoiceId: elevenVoiceId,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to check AI integration status." });
  }
});

/**
 * POST /api/ai/generate
 * Server-side Gemini proxy for AI Coach chat, weekly/monthly reviews, and general prompts.
 */
aiRouter.post("/generate", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { contents, systemInstruction, generationConfig } = req.body;
    if (!contents) {
      res.status(400).json({ error: "Prompt contents are required." });
      return;
    }

    const payload: any = { contents };
    if (systemInstruction) payload.systemInstruction = systemInstruction;
    if (generationConfig) payload.generationConfig = generationConfig;

    const data = await callServerGeminiWithFallback(payload);
    res.json(data);
  } catch (error: any) {
    console.error("AI generate error:", error);
    res.status(500).json({ error: error.message || "Failed to generate AI response." });
  }
});

/**
 * POST /api/ai/scan-food
 * Server-side Gemini nutrition analyzer for food photos and text descriptions.
 */
aiRouter.post("/scan-food", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { mode, imageBase64, mimeType = "image/jpeg", textDescription } = req.body;

    let parts: any[] = [];
    if (mode === "text") {
      if (!textDescription || typeof textDescription !== "string" || !textDescription.trim()) {
        res.status(400).json({ error: "Food description text is required." });
        return;
      }
      parts = [{ text: `${DETAILED_FOOD_ANALYSIS_PROMPT}\n\nAnalyze this meal description: "${textDescription.trim()}"` }];
    } else {
      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "Food image data is required." });
        return;
      }
      let cleanBase64 = imageBase64;
      let resolvedMimeType = mimeType;
      if (imageBase64.startsWith("data:")) {
        const split = imageBase64.split(",");
        const match = split[0].match(/^data:(image\/[a-zA-Z0-9+.-]+);base64/);
        if (match) resolvedMimeType = match[1];
        cleanBase64 = split[1] || imageBase64;
      }
      parts = [
        { text: DETAILED_FOOD_ANALYSIS_PROMPT },
        { inlineData: { mimeType: resolvedMimeType, data: cleanBase64 } },
      ];
    }

    const payload = {
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
        responseSchema: FOOD_RESPONSE_SCHEMA,
      },
    };

    const data = await callServerGeminiWithFallback(payload);
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleaned = cleanJsonMarkdown(rawText);

    let parsed: any;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = JSON.parse(repairTruncatedJson(cleaned));
    }

    const items = (Array.isArray(parsed.items) ? parsed.items : []).map((item: any, idx: number) => ({
      id: `food-${Date.now()}-${idx}`,
      name: item.name || "Unknown Food",
      portion: item.portion || "1 serving",
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
      protein: Math.max(0, Math.round(Number(item.protein) || 0)),
      carbs: Math.max(0, Math.round(Number(item.carbs) || 0)),
      fat: Math.max(0, Math.round(Number(item.fat) || 0)),
    }));

    const totalCalories = items.reduce((s: number, i: any) => s + i.calories, 0);
    const totalProtein = items.reduce((s: number, i: any) => s + i.protein, 0);
    const totalCarbs = items.reduce((s: number, i: any) => s + i.carbs, 0);
    const totalFat = items.reduce((s: number, i: any) => s + i.fat, 0);

    const validMealTypes = ["Breakfast", "Lunch", "Dinner", "Snack"];
    const mealType = validMealTypes.includes(parsed.mealType) ? parsed.mealType : "Lunch";

    res.json({
      mealTitle: parsed.mealTitle || "Analyzed Meal",
      mealType,
      items,
      totalCalories,
      totalProtein,
      totalCarbs,
      totalFat,
      healthScore: Math.min(10, Math.max(1, Number(parsed.healthScore) || 7)),
      detailedAnalysis: parsed.detailedAnalysis || "Estimated macronutrient breakdown.",
      macroBalanceAdvice: parsed.macroBalanceAdvice || "Balance with protein and fiber.",
    });
  } catch (error: any) {
    console.error("Food scan error:", error);
    res.status(500).json({ error: error.message || "Failed to analyze food." });
  }
});

/**
 * POST /api/ai/suggestions
 * Generates structured workout routine suggestions using the admin-configured Gemini API key.
 */
aiRouter.post("/suggestions", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { profile, history, personalRecords, goals, planner, customPrompt } = req.body;

    const systemInstruction = `You are an elite certified personal trainer and gym coach.
Your goal is to provide highly specific, motivating, and actionable workout recommendations, routine tweaks, and advice based on the user's workout data.
Always respond in structured JSON format following the requested schema. Ensure suggestions are practical, realistic, and tailored to the user's fitness goals, equipment, and current progress.`;

    const prompt = `Analyze the user's current workout profile, history, personal records, and goals, and provide tailored workout suggestions.

User Profile:
- Name: ${profile?.name || "User"}
- Weight: ${profile?.weight || "N/A"} ${profile?.weightUnit || "kg"}
- Height: ${profile?.height || "N/A"} ${profile?.heightUnit || "cm"}
- Fitness Goal: ${profile?.fitnessGoal || "General Fitness"}

Active Goals:
${JSON.stringify(goals || [], null, 2)}

Weekly Planner:
${JSON.stringify(planner || {}, null, 2)}

Recent Workout History:
${JSON.stringify((history || []).slice(0, 5), null, 2)}

Personal Records (Best Lifts):
${JSON.stringify(personalRecords || [], null, 2)}

Custom Request/Focus (if any):
"${customPrompt || "None. Provide a general optimization, progressive overload suggestion, or next routine recommendation."}"

Based on this, return a JSON object with:
1. "summary": A 2-3 sentence personalized assessment of their progress and streak.
2. "actionableAdvice": A list of 3 specific tips (e.g. progressive overload targets, form focus, rest duration tips).
3. "recommendedRoutines": An array of custom workout routines. If the program requires multiple days (e.g. Day 1, Day 2, Day 3 or a Push/Pull/Legs split), provide them as separate routines in this array. Each routine must have:
   - "name": String (e.g., "Day 1: Upper Body Strength Boost", "Day 2: Lower Body Power")
   - "description": String explanation of why this specific routine was created.
   - "exercises": Array of exercises, each with "name", "sets" (number), "reps" (string like "8-10" or "12"), "targetWeight" (string), and "rest" (string like "90s" or "2 mins").
4. "motivation": A brief, high-energy motivational quote or sentence.

Return ONLY a valid JSON object matching this structure.`;

    const data = await callServerGeminiWithFallback({
      contents: [{ parts: [{ text: prompt }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      generationConfig: { responseMimeType: "application/json" },
    });

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    res.json(JSON.parse(cleanJsonMarkdown(rawText)));
  } catch (error: any) {
    console.error("AI suggestions error:", error);
    res.status(500).json({ error: error.message || "Failed to generate AI suggestions." });
  }
});

/**
 * POST /api/ai/parse-speech
 * Parses spoken workout logs into structured set entries using the admin-configured Gemini API key.
 */
aiRouter.post("/parse-speech", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { transcript, activeExerciseName, exercises, weightUnit } = req.body;

    const systemInstruction = `You are a structured parser for a gym workout tracker.
Your job is to extract the weight (as a number), reps (as an integer), and the matched exercise name and exercise ID from the user's spoken command.
Return a valid JSON object matching the requested schema.`;

    const prompt = `Convert the user's spoken workout logging command into a structured JSON log entry.

Spoken command: "${transcript}"
Current active exercise being performed: "${activeExerciseName || "None"}"
List of exercises in this active workout:
${JSON.stringify(exercises || [], null, 2)}
User's weight unit: "${weightUnit || "kg"}"

Instructions:
1. Extract "weight" (number) and "reps" (integer).
2. Look for mentions of an exercise in the spoken command.
3. If no exercise name is mentioned, assume they are logging a set for the current active exercise: "${activeExerciseName}". Find its matching exerciseId in the provided list.
4. If an exercise is mentioned (e.g. "bench press" or "squats"), match it against one of the exercises in the list and find its exerciseId.
5. If the user mentions a weight without units, assume it matches the user's weight unit: "${weightUnit}".
6. Output JSON with:
   - "success": true/false (true if weight and reps were parsed successfully, false otherwise)
   - "exerciseId": the matched exercise ID from the list (can be string or number) or null
   - "exerciseName": string name of the matched exercise or null
   - "weight": number (or 0 if not found)
   - "reps": integer (or 0 if not found)
   - "error": string message (if success is false)

Return ONLY a valid JSON object matching this structure.`;

    const data = await callServerGeminiWithFallback({
      contents: [{ parts: [{ text: prompt }] }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
      generationConfig: { responseMimeType: "application/json" },
    });

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    res.json(JSON.parse(cleanJsonMarkdown(rawText)));
  } catch (error: any) {
    console.error("Speech Parse Error:", error);
    res.status(500).json({ error: error.message || "Failed to parse speech." });
  }
});

/**
 * POST /api/ai/tts
 * Streams ElevenLabs TTS audio using the admin-configured ElevenLabs API key.
 */
aiRouter.post("/tts", async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const elevenKey = await getSystemConfigValue(CONFIG_KEYS.ELEVENLABS_API_KEY);
    if (!elevenKey) {
      res.status(404).json({ error: "ElevenLabs API key is not configured on the server." });
      return;
    }

    const { text, voiceId } = req.body;
    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ error: "Speech text is required." });
      return;
    }

    const defaultVoice = await getSystemConfigValue(
      CONFIG_KEYS.ELEVENLABS_VOICE_ID,
      DEFAULT_ELEVENLABS_VOICE_ID
    );
    const activeVoiceId = (voiceId && String(voiceId).trim()) || defaultVoice;
    const cleanText = text.trim().slice(0, 450);

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(activeVoiceId)}`,
      {
        method: "POST",
        headers: {
          Accept: "audio/mpeg",
          "Content-Type": "application/json",
          "xi-api-key": elevenKey,
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_turbo_v2_5",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      res.status(response.status).json({ error: `ElevenLabs error: ${errBody || response.status}` });
      return;
    }

    const arrayBuffer = await response.arrayBuffer();
    res.setHeader("Content-Type", "audio/mpeg");
    res.send(Buffer.from(arrayBuffer));
  } catch (error: any) {
    console.error("TTS proxy error:", error);
    res.status(500).json({ error: error.message || "Failed to generate voice audio." });
  }
});
