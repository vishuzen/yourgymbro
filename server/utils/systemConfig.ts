import { prisma } from "../db";

export const CONFIG_KEYS = {
  GEMINI_API_KEY: "GEMINI_API_KEY",
  GEMINI_MODEL: "GEMINI_MODEL",
  ELEVENLABS_API_KEY: "ELEVENLABS_API_KEY",
  ELEVENLABS_VOICE_ID: "ELEVENLABS_VOICE_ID",
} as const;

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const DEFAULT_ELEVENLABS_VOICE_ID = "pNInz6obpgDQGcFmaJgB";

/**
 * Resolves a configuration value by checking the database SystemConfig table first,
 * then falling back to environment variables, then an optional default value.
 */
export async function getSystemConfigValue(key: string, fallback = ""): Promise<string> {
  try {
    const record = await prisma.systemConfig.findUnique({
      where: { key },
    });
    if (record && record.value.trim()) {
      return record.value.trim();
    }
  } catch (err) {
    console.warn(`Failed to read SystemConfig key ${key}:`, err);
  }

  const envVal = process.env[key];
  if (envVal && envVal.trim()) {
    return envVal.trim();
  }

  return fallback;
}

/**
 * Saves or removes a key in SystemConfig.
 */
export async function setSystemConfigValue(
  key: string,
  value: string,
  description?: string
): Promise<void> {
  const trimmed = value.trim();
  if (!trimmed) {
    await prisma.systemConfig.deleteMany({ where: { key } });
    return;
  }

  await prisma.systemConfig.upsert({
    where: { key },
    create: {
      key,
      value: trimmed,
      description: description || null,
    },
    update: {
      value: trimmed,
      description: description !== undefined ? description : undefined,
    },
  });
}

/**
 * Returns a masked preview string for sensitive API keys.
 */
export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}
