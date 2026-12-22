import React, { useState, useEffect } from "react";
import { Play, Pause, SkipForward, SkipBack, Music, Volume2, VolumeX } from "lucide-react";
import { setupMediaSession, updateMediaPlaybackState, duckAudioVolume } from "../utils/musicService";

export const MusicPlayerWidget: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDucked, setIsDucked] = useState(false);
  const [trackName, setTrackName] = useState("Gym Workout Mix");
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setupMediaSession(
      () => {
        setIsPlaying(true);
        updateMediaPlaybackState("playing");
        if (audioRef.current) audioRef.current.play().catch(() => {});
      },
      () => {
        setIsPlaying(false);
        updateMediaPlaybackState("paused");
        if (audioRef.current) audioRef.current.pause();
      },
      () => { setTrackName("Next Gym Track"); },
      () => { setTrackName("Previous Track"); }
    );

    const handleDuckingEvent = (e: any) => {
      if (e.detail) {
        const ducked = !!e.detail.isDucked;
        setIsDucked(ducked);
        if (audioRef.current) {
          audioRef.current.volume = ducked ? 0.2 : 1.0;
        }
      }
    };

    window.addEventListener("gymbro_audio_ducking", handleDuckingEvent);
    return () => window.removeEventListener("gymbro_audio_ducking", handleDuckingEvent);
  }, []);

  const togglePlayPause = () => {
    const nextState = !isPlaying;
    setIsPlaying(nextState);
    updateMediaPlaybackState(nextState ? "playing" : "paused");

    if (audioRef.current) {
      if (nextState) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 backdrop-blur-md text-white px-3.5 py-2 rounded-2xl shadow-lg flex items-center justify-between text-xs w-full max-w-sm mx-auto">
      <audio
        ref={audioRef}
        loop
        src="data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA="
        className="hidden"
      />
      <div className="flex items-center space-x-2.5 overflow-hidden">
        <div className={`p-2 rounded-xl text-white ${isPlaying ? "bg-blue-600 animate-pulse" : "bg-slate-800"}`}>
          <Music className="h-4 w-4" />
        </div>
        <div className="truncate">
          <div className="flex items-center space-x-1.5">
            <span className="font-extrabold text-xs text-white truncate">{trackName}</span>
            {isDucked && (
              <span className="text-[9px] font-black text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded flex items-center space-x-0.5">
                <VolumeX className="h-2.5 w-2.5" />
                <span>Ducked</span>
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 font-medium truncate">
            {isPlaying ? "Audio Sync Active" : "Tap play to sync workout music"}
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-1 shrink-0 ml-2">
        <button
          onClick={() => setTrackName("Previous Track")}
          className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-all"
        >
          <SkipBack className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={togglePlayPause}
          className="p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-xs transition-all active:scale-95"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button
          onClick={() => setTrackName("Next Gym Track")}
          className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-all"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
