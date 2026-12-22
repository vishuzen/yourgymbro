import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { Capacitor } from "@capacitor/core";

let speechSynth: SpeechSynthesis | null = null;
let cachedVoice: SpeechSynthesisVoice | null = null;
let isPrimed = false;

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  speechSynth = window.speechSynthesis;
  const loadVoices = () => {
    try {
      const voices = speechSynth?.getVoices() || [];
      const engVoice = voices.find(v => v.lang.startsWith("en"));
      if (engVoice) cachedVoice = engVoice;
    } catch (e) {}
  };
  loadVoices();
  if (speechSynth.onvoiceschanged !== undefined) {
    speechSynth.onvoiceschanged = loadVoices;
  }
}

export function primeSpeechSynthesis() {
  if (Capacitor.isNativePlatform()) return;
  if (!speechSynth || isPrimed) return;
  try {
    const silent = new SpeechSynthesisUtterance(" ");
    silent.volume = 0.01;
    speechSynth.speak(silent);
    isPrimed = true;
  } catch (e) {}
}

export function playWebAudioChime(freq1: number = 800, freq2: number = 1000) {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq1, ctx.currentTime);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);

    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(freq2, ctx.currentTime);
      gain2.gain.setValueAtTime(0.2, ctx.currentTime);
      osc2.start();
      osc2.stop(ctx.currentTime + 0.25);
    }, 200);
  } catch (e) {}
}

export async function speakText(text: string, onStart?: () => void, onEnd?: () => void) {
  // 1. Native Capacitor Android/iOS Text-to-Speech Engine
  if (Capacitor.isNativePlatform()) {
    try {
      if (onStart) onStart();
      await TextToSpeech.stop().catch(() => {});
      await TextToSpeech.speak({
        text,
        lang: "en-US",
        rate: 1.0,
        pitch: 1.0,
        volume: 1.0,
        category: "ambient",
      });
      if (onEnd) onEnd();
      return;
    } catch (err) {
      console.warn("Native Capacitor TextToSpeech failed, using web fallback:", err);
    }
  }

  // 2. Web Browser Speech Synthesis Fallback
  if (!speechSynth) {
    playWebAudioChime();
    if (onEnd) onEnd();
    return;
  }

  try {
    speechSynth.cancel(); // Cancel any ongoing speech
    const utterance = new SpeechSynthesisUtterance(text);
    if (cachedVoice) utterance.voice = cachedVoice;
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    if (onStart) utterance.onstart = () => onStart();
    if (onEnd) {
      utterance.onend = () => onEnd();
      utterance.onerror = () => onEnd();
    }

    speechSynth.speak(utterance);
    // Web Audio fallback chime alongside speech
    playWebAudioChime(600, 900);
  } catch (e) {
    console.error("Speech synthesis failed", e);
    playWebAudioChime();
    if (onEnd) onEnd();
  }
}

export function triggerHapticAlert(type: "heavy" | "warning" | "success" = "heavy") {
  try {
    if ("vibrate" in navigator) {
      if (type === "heavy") {
        navigator.vibrate([200, 100, 200, 100, 300]);
      } else if (type === "warning") {
        navigator.vibrate([150, 100, 150]);
      } else {
        navigator.vibrate(200);
      }
    }
  } catch (e) {
    console.error("Haptic vibration failed", e);
  }
}

export function announceRest15SecondWarning(
  exerciseName?: string,
  setNum?: number,
  weight?: number,
  reps?: number,
  weightUnit: string = "kg",
  onStartDucking?: () => void,
  onEndDucking?: () => void
) {
  let message = "15 seconds left in your rest period.";
  if (exerciseName && setNum) {
    message = `15 seconds left. Next set: ${exerciseName}, set ${setNum}${weight ? ` at ${weight} ${weightUnit}` : ""}${reps ? ` for ${reps} reps` : ""}.`;
  }

  if (onStartDucking) onStartDucking();
  speakText(message, undefined, onEndDucking);
}

export function announceRestFinished(onStartDucking?: () => void, onEndDucking?: () => void) {
  triggerHapticAlert("heavy");
  if (onStartDucking) onStartDucking();
  speakText("Rest time is up! Get ready for your next set.", undefined, onEndDucking);
}
