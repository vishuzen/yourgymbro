import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { Capacitor } from "@capacitor/core";
import { aiApi, getAuthToken } from "../services/api";

/**
 * Gym Location & Geofencing Utility Service
 */

// Haversine formula to compute distance between two GPS coordinates in meters
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

export function checkGymArrival(
  userLat: number,
  userLon: number,
  gymLat: number,
  gymLon: number,
  radiusMeters: number = 100
): boolean {
  const distance = calculateDistanceMeters(userLat, userLon, gymLat, gymLon);
  return distance <= radiusMeters;
}

const COOLDOWN_KEY = "last_gym_welcome_timestamp";
const COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4 Hours

export function shouldTriggerWelcomeGreeting(): boolean {
  try {
    const lastTimestampStr = localStorage.getItem(COOLDOWN_KEY);
    if (!lastTimestampStr) return true;

    const lastTimestamp = parseInt(lastTimestampStr, 10);
    if (isNaN(lastTimestamp)) return true;

    const now = Date.now();
    return now - lastTimestamp >= COOLDOWN_MS;
  } catch (err) {
    return true;
  }
}

export function markWelcomeGreetingTriggered(): void {
  try {
    localStorage.setItem(COOLDOWN_KEY, Date.now().toString());
  } catch (err) {
    console.error("Failed to mark welcome greeting timestamp", err);
  }
}

export function generateWelcomeMessage(
  userName: string,
  gymName?: string,
  scheduledWorkout?: string | null,
  personality?: string
): string {
  const name = userName ? userName : "champion";
  const gym = gymName ? gymName : "the gym";

  let greeting = `Welcome back ${name} to ${gym}!`;

  if (personality === "Tough Love") {
    greeting = `No excuses today, ${name}! Welcome to ${gym}. Time to put in the real work.`;
  } else if (personality === "Scientific") {
    greeting = `Welcome to ${gym}, ${name}. Optimal muscle activation awaits your session.`;
  } else if (personality === "Casual") {
    greeting = `Hey ${name}, welcome to ${gym}! Ready to hit some reps?`;
  }

  if (scheduledWorkout) {
    greeting += ` You have your ${scheduledWorkout} routine lined up today. Let's crush it!`;
  } else {
    greeting += ` Are you ready to crush your workout session today?`;
  }

  return greeting;
}

let currentAudioFallback: HTMLAudioElement | null = null;

export async function stopSpeech(): Promise<void> {
  if (currentAudioFallback) {
    try {
      currentAudioFallback.pause();
      currentAudioFallback.currentTime = 0;
    } catch (_) {}
    currentAudioFallback = null;
  }

  if (typeof window !== "undefined" && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch (_) {}
  }

  if (Capacitor.isNativePlatform()) {
    try {
      await TextToSpeech.stop();
    } catch (_) {}
  }
}

function getBestHDVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  // 1. Natural / Neural / HD Google or Microsoft English Voices
  const hdVoice = voices.find(v =>
    v.lang.startsWith("en") && (
      v.name.toLowerCase().includes("natural") ||
      v.name.toLowerCase().includes("neural") ||
      v.name.toLowerCase().includes("google us english") ||
      v.name.toLowerCase().includes("google uk english male") ||
      v.name.toLowerCase().includes("google uk english female") ||
      v.name.toLowerCase().includes("premium") ||
      v.name.toLowerCase().includes("enhanced")
    )
  );
  if (hdVoice) return hdVoice;

  // 2. Any Google English voice
  const googleVoice = voices.find(v => v.lang.startsWith("en") && v.name.toLowerCase().includes("google"));
  if (googleVoice) return googleVoice;

  // 3. Local service English voice
  const localVoice = voices.find(v => v.lang.startsWith("en") && v.localService);
  if (localVoice) return localVoice;

  // 4. Fallback to any English voice
  return voices.find(v => v.lang.startsWith("en")) || voices[0];
}

export async function speakText(text: string): Promise<void> {
  if (!text || typeof window === "undefined") return;

  // Check if live workout voice is disabled by user setting
  if (typeof localStorage !== "undefined") {
    const liveVoiceEnabled = localStorage.getItem("workout_enable_live_voice");
    if (liveVoiceEnabled === "false") {
      return; // Voice is muted by user preference
    }
  }

  const cleanText = text.replace(/[*_#`]/g, "").trim();
  if (!cleanText) return;

  await stopSpeech();

  // Tier 0: ElevenLabs Ultra-Realistic Human AI Voice via backend proxy (admin-configured key)
  const elevenVoiceId =
    (typeof localStorage !== "undefined" &&
      (localStorage.getItem("elevenlabs_voice_id") || localStorage.getItem("workout_elevenlabs_voice_id"))) ||
    undefined;

  if (getAuthToken()) {
    try {
      const audioBlob = await aiApi.speakTts(
        cleanText.length > 450 ? cleanText.substring(0, 450) : cleanText,
        elevenVoiceId
      );
      if (audioBlob) {
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audio.volume = 1.0;
        currentAudioFallback = audio;
        await audio.play();
        return; // Successfully spoken with server-backed ElevenLabs Human AI Voice!
      }
    } catch (err) {
      console.warn("Server TTS fallback to device voice:", err);
    }
  }

  // Primary Engine: Native Capacitor Plugin (Android / iOS native app)
  if (Capacitor.isNativePlatform()) {
    try {
      // Query native Android supported voices to pick Google HD voice if available
      let selectedVoiceIndex: number | undefined = undefined;
      try {
        const supported = await TextToSpeech.getSupportedVoices();
        if (supported && supported.voices && supported.voices.length > 0) {
          const hdVoiceIdx = supported.voices.findIndex(v =>
            v.lang.startsWith("en") && (
              v.name.toLowerCase().includes("google") ||
              v.name.toLowerCase().includes("natural") ||
              v.name.toLowerCase().includes("hd") ||
              v.name.toLowerCase().includes("network")
            )
          );
          if (hdVoiceIdx !== -1) {
            selectedVoiceIndex = hdVoiceIdx;
          }
        }
      } catch (_) {}

      await TextToSpeech.speak({
        text: cleanText,
        lang: "en-US",
        voice: selectedVoiceIndex,
        rate: 1.0,
        pitch: 1.0,
        volume: 1.0,
        category: "ambient",
      });
      return; // Successfully spoken via Native Android/iOS engine
    } catch (err) {
      console.warn("Capacitor Native TTS failed, attempting Web Speech API fallback:", err);
    }
  }

  // Secondary Engine: Native Web Speech API with HD Voice Selection
  let hasStarted = false;
  if (window.speechSynthesis) {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        hasStarted = true;
      };

      utterance.onerror = (e) => {
        console.warn("Native SpeechSynthesis error, switching to Audio fallback:", e);
        playAudioFallback(cleanText);
      };

      const setVoiceAndSpeak = () => {
        const voices = window.speechSynthesis.getVoices();
        const bestVoice = getBestHDVoice(voices);
        if (bestVoice) {
          utterance.voice = bestVoice;
        }
        window.speechSynthesis.speak(utterance);
      };

      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
          setVoiceAndSpeak();
          window.speechSynthesis.onvoiceschanged = null;
        };
        // Also trigger fallback speech attempt immediately in case onvoiceschanged does not fire
        setVoiceAndSpeak();
      } else {
        setVoiceAndSpeak();
      }

      // Check if Web Speech API actually started within 600ms
      setTimeout(() => {
        if (!hasStarted && !window.speechSynthesis.speaking) {
          console.warn("Web Speech API timeout, switching to Audio Fallback");
          playAudioFallback(cleanText);
        }
      }, 600);
      return;
    } catch (err) {
      console.warn("Native SpeechSynthesis failed to initiate:", err);
    }
  }

  // Tertiary Engine: Cloud Audio Stream (Polly Neural Voice Fallback)
  playAudioFallback(cleanText);
}

function playAudioFallback(text: string): void {
  try {
    if (typeof window === "undefined") return;
    if (window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }

    const cleanText = text.replace(/[*_#`]/g, "").trim();
    if (!cleanText) return;
    const truncatedText = cleanText.length > 250 ? cleanText.substring(0, 250) : cleanText;
    // Use Joanna (Amazon Polly Neural natural female coach) or Matthew (Polly Neural male coach)
    const ttsUrl = `https://api.streamelements.com/kappa/v2/speech?voice=Joanna&text=${encodeURIComponent(truncatedText)}`;

    const audio = new Audio(ttsUrl);
    audio.volume = 1.0;
    currentAudioFallback = audio;

    audio.play().catch((err) => {
      console.error("Audio Fallback playback failed:", err);
    });
  } catch (err) {
    console.error("Error executing audio fallback:", err);
  }
}

