// MediaSession & Audio Control Service for background music and ducking

let isDucked = false;

export function setupMediaSession(
  onPlay?: () => void,
  onPause?: () => void,
  onNextTrack?: () => void,
  onPreviousTrack?: () => void
) {
  if (typeof window === "undefined" || !("mediaSession" in navigator)) {
    return;
  }

  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: "GymBro Workout Session",
      artist: "YourGymBro AI Coach",
      album: "Active Lifting",
      artwork: [{ src: "/favicon.ico", sizes: "96x96", type: "image/png" }]
    });

    if (onPlay) navigator.mediaSession.setActionHandler("play", onPlay);
    if (onPause) navigator.mediaSession.setActionHandler("pause", onPause);
    if (onNextTrack) navigator.mediaSession.setActionHandler("nexttrack", onNextTrack);
    if (onPreviousTrack) navigator.mediaSession.setActionHandler("previoustrack", onPreviousTrack);
  } catch (e) {
    console.error("MediaSession setup failed", e);
  }
}

export function updateMediaPlaybackState(state: "playing" | "paused" | "none") {
  if (typeof window !== "undefined" && "mediaSession" in navigator) {
    try {
      navigator.mediaSession.playbackState = state;
    } catch (e) {}
  }
}

export function duckAudioVolume(ducking: boolean) {
  isDucked = ducking;
  // Dispatch custom audio ducking event for player widgets or HTML5 elements
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("gymbro_audio_ducking", { detail: { isDucked: ducking } }));
  }
}
