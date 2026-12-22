package com.gymworkouttracker.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

@CapacitorPlugin(
    name = "StepCounter",
    permissions = {
        @Permission(
            alias = "activity",
            strings = { Manifest.permission.ACTIVITY_RECOGNITION }
        )
    }
)
public class StepCounterPlugin extends Plugin implements SensorEventListener {

    private SensorManager sensorManager;
    private Sensor stepCounterSensor;
    private Sensor stepDetectorSensor;

    private static final String PREFS_NAME = "GymBroStepCounterPrefs";
    private static final String KEY_BASELINE_DATE = "baseline_date";
    private static final String KEY_BASELINE_STEPS = "baseline_steps";
    private static final String KEY_TODAY_STEPS = "today_steps";

    @Override
    public void load() {
        super.load();
        Context context = getContext();
        if (context != null) {
            sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
        }
        registerSensorListener();
        startForegroundService();
    }

    private void registerSensorListener() {
        Context context = getContext();
        if (context == null) return;
        if (sensorManager == null) {
            sensorManager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
        }
        if (sensorManager != null) {
            if (stepCounterSensor == null) {
                stepCounterSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            }
            if (stepDetectorSensor == null) {
                stepDetectorSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
            }

            try {
                sensorManager.unregisterListener(this);
                // Register hardware step sensor with SENSOR_DELAY_FASTEST for zero-delay instant real-time event streaming
                if (stepCounterSensor != null) {
                    sensorManager.registerListener(this, stepCounterSensor, SensorManager.SENSOR_DELAY_FASTEST);
                } else if (stepDetectorSensor != null) {
                    sensorManager.registerListener(this, stepDetectorSensor, SensorManager.SENSOR_DELAY_FASTEST);
                }
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }

    private void startForegroundService() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
                    return;
                }
            }
            Context context = getContext();
            Intent serviceIntent = new Intent(context, BackgroundStepService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event.sensor.getType() == Sensor.TYPE_STEP_COUNTER) {
            int totalHardwareSteps = (int) event.values[0];
            updateDailySteps(totalHardwareSteps);
        } else if (event.sensor.getType() == Sensor.TYPE_STEP_DETECTOR && stepCounterSensor == null) {
            incrementDailySteps(1);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // No-op
    }

    private synchronized int updateDailySteps(int currentHardwareSteps) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        
        String todayDate = new SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(new Date());
        String savedDate = prefs.getString(KEY_BASELINE_DATE, "");

        int baselineSteps = prefs.getInt(KEY_BASELINE_STEPS, -1);

        if (!todayDate.equals(savedDate) || baselineSteps < 0 || currentHardwareSteps < baselineSteps) {
            baselineSteps = currentHardwareSteps;
            prefs.edit()
                .putString(KEY_BASELINE_DATE, todayDate)
                .putInt(KEY_BASELINE_STEPS, baselineSteps)
                .apply();
        }

        int todaySteps = Math.max(0, currentHardwareSteps - baselineSteps);
        prefs.edit().putInt(KEY_TODAY_STEPS, todaySteps).apply();

        JSObject ret = new JSObject();
        ret.put("steps", todaySteps);
        ret.put("date", todayDate);
        notifyListeners("stepUpdate", ret);

        return todaySteps;
    }

    private synchronized int incrementDailySteps(int count) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String todayDate = new SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(new Date());
        String savedDate = prefs.getString(KEY_BASELINE_DATE, "");

        int currentTodaySteps = prefs.getInt(KEY_TODAY_STEPS, 0);

        if (!todayDate.equals(savedDate)) {
            currentTodaySteps = 0;
            prefs.edit().putString(KEY_BASELINE_DATE, todayDate).apply();
        }

        int updatedSteps = currentTodaySteps + count;
        prefs.edit().putInt(KEY_TODAY_STEPS, updatedSteps).apply();

        JSObject ret = new JSObject();
        ret.put("steps", updatedSteps);
        ret.put("date", todayDate);
        notifyListeners("stepUpdate", ret);

        return updatedSteps;
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        JSObject ret = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            boolean granted = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
            ret.put("granted", granted);
        } else {
            ret.put("granted", true);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACTIVITY_RECOGNITION) != PackageManager.PERMISSION_GRANTED) {
                requestPermissionForAlias("activity", call, "activityPermissionCallback");
                return;
            }
        }
        registerSensorListener();
        startForegroundService();
        JSObject ret = new JSObject();
        ret.put("granted", true);
        call.resolve(ret);
    }

    @PermissionCallback
    private void activityPermissionCallback(PluginCall call) {
        boolean granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
                ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        if (granted) {
            registerSensorListener();
            startForegroundService();
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void getTodaySteps(PluginCall call) {
        registerSensorListener();
        startForegroundService();
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int steps = prefs.getInt(KEY_TODAY_STEPS, 0);

        JSObject ret = new JSObject();
        ret.put("steps", steps);
        ret.put("hasSensor", stepCounterSensor != null);
        call.resolve(ret);
    }

    @PluginMethod
    public void startStepCounter(PluginCall call) {
        registerSensorListener();
        startForegroundService();
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int steps = prefs.getInt(KEY_TODAY_STEPS, 0);

        JSObject ret = new JSObject();
        ret.put("success", true);
        ret.put("steps", steps);
        ret.put("hasSensor", stepCounterSensor != null);
        call.resolve(ret);
    }
}
