import React, { useEffect, useState } from "react";
import { useWorkout } from "../context/WorkoutContext";
import { MapPin, Navigation, Play, Pause, Square, Flame, Footprints, Clock, Gauge, Compass, ShieldAlert, X, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix default Leaflet icon paths
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Custom glowing pulse icon for user current position
const userPositionIcon = L.divIcon({
  className: "custom-gps-user-marker",
  html: `<div class="relative flex items-center justify-center w-6 h-6">
          <div class="absolute w-6 h-6 bg-blue-500/40 rounded-full animate-ping"></div>
          <div class="w-4 h-4 bg-blue-600 border-2 border-white rounded-full shadow-lg"></div>
        </div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

// Auto-recenter helper component
const MapRecenter: React.FC<{ center: [number, number] }> = ({ center }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom(), { animate: true });
  }, [center, map]);
  return null;
};

interface OutdoorWalkMapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OutdoorWalkMapModal: React.FC<OutdoorWalkMapModalProps> = ({ isOpen, onClose }) => {
  const {
    gpsTrackingState,
    finishOutdoorWalkSession,
    resetGpsTracking,
    todayStepLog,
    profile
  } = useWorkout();

  const [isPaused, setIsPaused] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [showSummaryModal, setShowSummaryModal] = useState(false);

  // Timer Effect
  useEffect(() => {
    if (!isOpen || isPaused || showSummaryModal) return;
    const timer = setInterval(() => {
      setDurationSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, isPaused, showSummaryModal]);

  if (!isOpen) return null;

  const currentLat = gpsTrackingState.lastCoordinate?.latitude || 28.6139;
  const currentLng = gpsTrackingState.lastCoordinate?.longitude || 77.2090;
  const currentCenter: [number, number] = [currentLat, currentLng];

  const distanceKm = Math.round((gpsTrackingState.totalDistanceMeters / 1000) * 100) / 100;
  const steps = gpsTrackingState.currentSteps || 0;
  const speedKmh = gpsTrackingState.currentSpeedKmh || 0;
  const caloriesBurned = Math.round(distanceKm * (profile.weight || 70) * 0.75);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleFinishClick = () => {
    setIsPaused(true);
    setShowSummaryModal(true);
  };

  const handleConfirmSave = () => {
    finishOutdoorWalkSession({
      durationSeconds,
      distanceKm,
      steps,
      routePolyline: gpsTrackingState.routePolyline
    });
    setShowSummaryModal(false);
    setIsPaused(false);
    setDurationSeconds(0);
    onClose();
  };

  const handleDiscardWalk = () => {
    resetGpsTracking();
    setShowSummaryModal(false);
    setIsPaused(false);
    setDurationSeconds(0);
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-0 sm:p-4"
        id="outdoor-walk-map-modal"
      >
        <motion.div
          initial={{ scale: 0.95, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.95, y: 20 }}
          className="bg-slate-900 w-full h-full sm:h-[90vh] sm:max-w-4xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden relative"
        >
          {/* Header Bar */}
          <div className="absolute top-4 left-4 right-4 z-[1000] flex items-center justify-between pointer-events-none">
            {/* Live Status Badge */}
            <div className="bg-slate-900/90 backdrop-blur-md border border-slate-800 text-white px-3.5 py-2 rounded-2xl shadow-xl flex items-center space-x-2.5 pointer-events-auto">
              <div className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
              <div>
                <h4 className="font-display font-extrabold text-xs tracking-tight">Live Outdoor Walk</h4>
                <p className="text-[10px] text-slate-400 font-medium">GPS Breadcrumb Polyline Route</p>
              </div>
            </div>

            {/* Close Modal Button */}
            <button
              onClick={onClose}
              className="p-2.5 bg-slate-900/90 backdrop-blur-md border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white rounded-2xl transition-all shadow-xl pointer-events-auto cursor-pointer"
              id="close-map-modal-btn"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Main Map Area */}
          <div className="w-full h-full relative flex-1">
            {gpsTrackingState.error ? (
              <div className="absolute inset-0 z-[500] bg-slate-900/90 flex flex-col items-center justify-center p-6 text-center text-white">
                <ShieldAlert className="h-12 w-12 text-rose-500 mb-3" />
                <h3 className="font-display font-extrabold text-lg">GPS Access Error</h3>
                <p className="text-sm text-slate-400 max-w-sm mt-1 mb-4">{gpsTrackingState.error}</p>
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all"
                >
                  Return to Dashboard
                </button>
              </div>
            ) : (
              <MapContainer
                center={currentCenter}
                zoom={17}
                scrollWheelZoom={true}
                className="w-full h-full z-0"
                attributionControl={false}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <MapRecenter center={currentCenter} />

                {/* Polyline Route Line */}
                {gpsTrackingState.routePolyline.length > 1 && (
                  <Polyline
                    positions={gpsTrackingState.routePolyline}
                    pathOptions={{
                      color: "#2563eb",
                      weight: 6,
                      opacity: 0.9,
                      lineCap: "round",
                      lineJoin: "round"
                    }}
                  />
                )}

                {/* Current Position Marker */}
                <Marker position={currentCenter} icon={userPositionIcon} />
              </MapContainer>
            )}

            {/* GPS Accuracy Pill */}
            {gpsTrackingState.gpsAccuracyMeters && (
              <div className="absolute top-20 left-4 z-[1000] bg-slate-900/90 backdrop-blur-md border border-slate-800 text-blue-400 px-3 py-1 rounded-xl text-[11px] font-extrabold shadow-lg flex items-center space-x-1.5">
                <Compass className="h-3.5 w-3.5 animate-spin-slow text-blue-400" />
                <span>Accuracy: ±{Math.round(gpsTrackingState.gpsAccuracyMeters)}m</span>
              </div>
            )}
          </div>

          {/* Bottom Live Metrics & Control Panel HUD */}
          <div className="bg-slate-900 border-t border-slate-800/80 p-4 sm:p-5 z-[1000] space-y-4">
            {/* Primary Live Metrics Tiles (5 Clean Equal Tiles) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
              {/* Distance */}
              <div className="bg-slate-800/80 border border-slate-700/60 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Distance</span>
                <span className="font-display font-extrabold text-lg text-white">
                  {distanceKm} <span className="text-[10px] text-slate-400">km</span>
                </span>
              </div>

              {/* Speed */}
              <div className="bg-slate-800/80 border border-slate-700/60 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Speed</span>
                <span className="font-display font-extrabold text-lg text-blue-400">
                  {speedKmh} <span className="text-[10px] text-slate-400">km/h</span>
                </span>
              </div>

              {/* Steps */}
              <div className="bg-slate-800/80 border border-slate-700/60 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">GPS Steps</span>
                <span className="font-display font-extrabold text-lg text-white">
                  {steps.toLocaleString()}
                </span>
              </div>

              {/* Calories */}
              <div className="bg-slate-800/80 border border-slate-700/60 p-2.5 rounded-2xl text-center">
                <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Calories</span>
                <span className="font-display font-extrabold text-lg text-amber-400">
                  {caloriesBurned} <span className="text-[10px] text-slate-400">kcal</span>
                </span>
              </div>

              {/* Timer */}
              <div className="bg-slate-800/80 border border-slate-700/60 p-2.5 rounded-2xl text-center col-span-2 sm:col-span-1">
                <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">Duration</span>
                <span className="font-display font-extrabold text-lg text-indigo-400">
                  {formatTimer(durationSeconds)}
                </span>
              </div>
            </div>

            {/* Session Action Control Buttons */}
            <div className="flex items-center justify-center space-x-2.5 pt-1">
              <button
                onClick={handleDiscardWalk}
                className="py-3.5 px-4 bg-slate-800 hover:bg-rose-900/40 text-slate-400 hover:text-rose-300 border border-slate-700/60 font-extrabold text-xs sm:text-sm rounded-2xl flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                id="discard-walk-btn"
                title="Discard Walk"
              >
                <Trash2 className="h-4 w-4" />
                <span>Discard</span>
              </button>

              <button
                onClick={() => setIsPaused(!isPaused)}
                className={`flex-1 py-3.5 px-4 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center space-x-1.5 transition-all shadow-lg active:scale-95 cursor-pointer ${
                  isPaused
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20"
                    : "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/20"
                }`}
                id="pause-resume-walk-btn"
              >
                {isPaused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4 fill-current" />}
                <span>{isPaused ? "Resume Walk" : "Pause Walk"}</span>
              </button>

              <button
                onClick={handleFinishClick}
                className="flex-1 py-3.5 px-4 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs sm:text-sm rounded-2xl flex items-center justify-center space-x-1.5 transition-all shadow-lg shadow-rose-600/20 active:scale-95 cursor-pointer"
                id="finish-save-walk-btn"
              >
                <Square className="h-4 w-4 fill-current" />
                <span>Finish & Save</span>
              </button>
            </div>
          </div>

          {/* Walk Completion Route & Stats Summary Card Overlay */}
          {showSummaryModal && (
            <div className="absolute inset-0 z-[2000] bg-slate-950/95 backdrop-blur-xl p-5 flex flex-col justify-between overflow-y-auto">
              <div className="max-w-md mx-auto w-full space-y-4 my-auto py-4">
                {/* Header Badge */}
                <div className="text-center space-y-1">
                  <div className="inline-flex items-center space-x-2 px-3 py-1 bg-emerald-500/20 border border-emerald-500/30 rounded-full text-emerald-400 font-extrabold text-xs">
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Outdoor Walk Completed</span>
                  </div>
                  <h2 className="font-display font-extrabold text-2xl text-white">Route & Workout Summary</h2>
                  <p className="text-slate-400 text-xs font-medium">Review your GPS route snapshot and walk metrics before saving.</p>
                </div>

                {/* Visual Route Snapshot Card */}
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-3 shadow-2xl">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1">
                    <span>GPS Route Followed</span>
                    <span className="text-blue-400">{gpsTrackingState.routePolyline.length} GPS Points</span>
                  </div>

                  {/* Summary Grid */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Distance Covered</span>
                      <span className="font-display font-black text-xl text-white">{distanceKm} <span className="text-xs text-slate-400 font-normal">km</span></span>
                    </div>

                    <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Calories Burned</span>
                      <span className="font-display font-black text-xl text-amber-400">{caloriesBurned} <span className="text-xs text-slate-400 font-normal">kcal</span></span>
                    </div>

                    <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Time Spent</span>
                      <span className="font-display font-black text-xl text-indigo-400">{formatTimer(durationSeconds)}</span>
                    </div>

                    <div className="bg-slate-800/80 p-3 rounded-2xl border border-slate-700/60">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Steps to Add</span>
                      <span className="font-display font-black text-xl text-emerald-400">+{steps.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Save Confirmation Buttons */}
                <div className="space-y-2 pt-2">
                  <button
                    onClick={handleConfirmSave}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold text-sm rounded-2xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 cursor-pointer flex items-center justify-center space-x-2"
                    id="confirm-save-walk-btn"
                  >
                    <Footprints className="h-4 w-4" />
                    <span>Confirm & Save to Step Counter</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setShowSummaryModal(false)}
                      className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
                    >
                      Resume Walk
                    </button>
                    <button
                      onClick={handleDiscardWalk}
                      className="py-2.5 bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800/50 font-extrabold text-xs rounded-xl transition-all cursor-pointer"
                    >
                      Discard Walk
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
