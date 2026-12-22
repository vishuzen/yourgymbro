/**
 * GPS Pedometer Service
 * Calculates physical outdoor distance traveled using Lat/Lng Geolocation and Haversine formula.
 * Converts real physical distance to step count based on personal stride length.
 */

export interface GpsCoordinate {
  latitude: number;
  longitude: number;
  accuracy: number; // in meters
  speed?: number | null; // in m/s
  timestamp: number;
}

export interface GpsTrackingState {
  isTracking: boolean;
  totalDistanceMeters: number;
  currentSteps: number;
  lastCoordinate: GpsCoordinate | null;
  gpsAccuracyMeters: number | null;
  routePolyline: Array<[number, number]>;
  currentSpeedKmh: number;
  currentPaceMinPerKm: string;
  error: string | null;
}

/**
 * Calculates stride length in meters based on height in cm and gender
 */
export function calculateStrideLengthMeters(heightCm: number = 175, gender: "Male" | "Female" = "Male"): number {
  const multiplier = gender === "Female" ? 0.413 : 0.415;
  return (heightCm * multiplier) / 100;
}

/**
 * Haversine Formula: Calculates physical distance in meters between two Lat/Lng coordinates
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in meters
}

/**
 * Converts physical GPS distance in meters to step count using personal stride length
 */
export function convertDistanceToSteps(
  distanceMeters: number,
  heightCm: number = 175,
  gender: "Male" | "Female" = "Male"
): number {
  if (distanceMeters <= 0) return 0;
  const strideMeters = calculateStrideLengthMeters(heightCm, gender);
  return Math.round(distanceMeters / strideMeters);
}

class GpsPedometerManager {
  private watchId: number | null = null;
  private lastCoord: GpsCoordinate | null = null;
  private accumulatedDistanceMeters: number = 0;
  private routePolyline: Array<[number, number]> = [];
  private onUpdateCallback: ((state: GpsTrackingState) => void) | null = null;
  private heightCm: number = 175;
  private gender: "Male" | "Female" = "Male";

  public startTracking(
    heightCm: number,
    gender: "Male" | "Female",
    onUpdate: (state: GpsTrackingState) => void
  ): boolean {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      onUpdate({
        isTracking: false,
        totalDistanceMeters: 0,
        currentSteps: 0,
        lastCoordinate: null,
        gpsAccuracyMeters: null,
        routePolyline: [],
        currentSpeedKmh: 0,
        currentPaceMinPerKm: "--:--",
        error: "Geolocation is not supported by your device or browser.",
      });
      return false;
    }

    this.stopTracking();
    this.heightCm = heightCm;
    this.gender = gender;
    this.onUpdateCallback = onUpdate;
    this.accumulatedDistanceMeters = 0;
    this.routePolyline = [];
    this.lastCoord = null;

    try {
      this.watchId = navigator.geolocation.watchPosition(
        (position) => this.handlePositionUpdate(position),
        (error) => this.handlePositionError(error),
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 1000,
        }
      );
      return true;
    } catch (e: any) {
      this.handlePositionError(e);
      return false;
    }
  }

  public stopTracking() {
    if (this.watchId !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.lastCoord = null;
  }

  public resetRoute() {
    this.accumulatedDistanceMeters = 0;
    this.routePolyline = [];
    this.lastCoord = null;
    if (this.onUpdateCallback) {
      this.onUpdateCallback({
        isTracking: this.watchId !== null,
        totalDistanceMeters: 0,
        currentSteps: 0,
        lastCoordinate: null,
        gpsAccuracyMeters: null,
        routePolyline: [],
        currentSpeedKmh: 0,
        currentPaceMinPerKm: "--:--",
        error: null,
      });
    }
  }

  private handlePositionUpdate(position: GeolocationPosition) {
    const { latitude, longitude, accuracy, speed } = position.coords;
    const timestamp = position.timestamp;

    const current: GpsCoordinate = {
      latitude,
      longitude,
      accuracy,
      speed,
      timestamp,
    };

    // Calculate Speed in km/h
    let speedKmh = 0;
    if (typeof speed === "number" && speed > 0) {
      speedKmh = Math.round(speed * 3.6 * 10) / 10;
    }

    // Filter out inaccurate GPS updates (> 25 meters uncertainty)
    if (accuracy > 25) {
      if (this.onUpdateCallback) {
        this.onUpdateCallback({
          isTracking: true,
          totalDistanceMeters: this.accumulatedDistanceMeters,
          currentSteps: convertDistanceToSteps(this.accumulatedDistanceMeters, this.heightCm, this.gender),
          lastCoordinate: current,
          gpsAccuracyMeters: accuracy,
          routePolyline: this.routePolyline,
          currentSpeedKmh: speedKmh,
          currentPaceMinPerKm: this.calculatePaceString(speedKmh),
          error: null,
        });
      }
      return;
    }

    // Append to polyline if new point or first point
    if (this.lastCoord) {
      const deltaMeters = calculateHaversineDistanceMeters(
        this.lastCoord.latitude,
        this.lastCoord.longitude,
        current.latitude,
        current.longitude
      );

      // Filter GPS drift noise: ignore movements < 1.8 meters or unrealistic speeds (> 25 m/s or 90 km/h)
      if (deltaMeters >= 1.8 && deltaMeters < 150) {
        this.accumulatedDistanceMeters += deltaMeters;
        this.routePolyline.push([latitude, longitude]);
        this.lastCoord = current;

        // Calculate speed from delta if native speed parameter is missing/null
        if (speedKmh === 0 && timestamp > this.lastCoord.timestamp) {
          const timeSec = (timestamp - this.lastCoord.timestamp) / 1000;
          if (timeSec > 0) {
            speedKmh = Math.round((deltaMeters / timeSec) * 3.6 * 10) / 10;
          }
        }
      }
    } else {
      this.routePolyline.push([latitude, longitude]);
      this.lastCoord = current;
    }

    const steps = convertDistanceToSteps(this.accumulatedDistanceMeters, this.heightCm, this.gender);
    const paceStr = this.calculatePaceString(speedKmh);

    if (this.onUpdateCallback) {
      this.onUpdateCallback({
        isTracking: true,
        totalDistanceMeters: this.accumulatedDistanceMeters,
        currentSteps: steps,
        lastCoordinate: current,
        gpsAccuracyMeters: accuracy,
        routePolyline: this.routePolyline,
        currentSpeedKmh: speedKmh,
        currentPaceMinPerKm: paceStr,
        error: null,
      });
    }
  }

  private calculatePaceString(speedKmh: number): string {
    if (speedKmh <= 0.5) return "--:--";
    const paceMinDecimal = 60 / speedKmh;
    const mins = Math.floor(paceMinDecimal);
    const secs = Math.round((paceMinDecimal - mins) * 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  }

  private handlePositionError(error: GeolocationPositionError | any) {
    let errorMsg = "Unable to get GPS location.";
    if (error?.code === 1) {
      errorMsg = "Location permission denied. Please allow GPS access in settings.";
    } else if (error?.code === 2) {
      errorMsg = "GPS location unavailable. Please check your device GPS settings.";
    } else if (error?.code === 3) {
      errorMsg = "GPS request timed out.";
    }

    if (this.onUpdateCallback) {
      this.onUpdateCallback({
        isTracking: false,
        totalDistanceMeters: this.accumulatedDistanceMeters,
        currentSteps: convertDistanceToSteps(this.accumulatedDistanceMeters, this.heightCm, this.gender),
        lastCoordinate: this.lastCoord,
        gpsAccuracyMeters: null,
        routePolyline: this.routePolyline,
        currentSpeedKmh: 0,
        currentPaceMinPerKm: "--:--",
        error: errorMsg,
      });
    }
  }
}

export const GpsPedometerService = new GpsPedometerManager();
