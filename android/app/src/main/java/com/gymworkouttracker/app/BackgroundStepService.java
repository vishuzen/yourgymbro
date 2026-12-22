package com.gymworkouttracker.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class BackgroundStepService extends Service implements SensorEventListener {

    private static final String CHANNEL_ID = "gymbro_step_counter_channel";
    private static final int NOTIFICATION_ID = 8881;

    private SensorManager sensorManager;
    private Sensor stepCounterSensor;
    private Sensor stepDetectorSensor;

    private static final String PREFS_NAME = "GymBroStepCounterPrefs";
    private static final String KEY_BASELINE_DATE = "baseline_date";
    private static final String KEY_BASELINE_STEPS = "baseline_steps";
    private static final String KEY_TODAY_STEPS = "today_steps";

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();

        Notification notification = buildNotification(0);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception e) {
            e.printStackTrace();
            try {
                startForeground(NOTIFICATION_ID, notification);
            } catch (Exception ex) {
                ex.printStackTrace();
            }
        }

        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            stepCounterSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            stepDetectorSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
            
            if (stepCounterSensor != null) {
                sensorManager.registerListener(this, stepCounterSensor, SensorManager.SENSOR_DELAY_FASTEST);
            } else if (stepDetectorSensor != null) {
                sensorManager.registerListener(this, stepDetectorSensor, SensorManager.SENSOR_DELAY_FASTEST);
            }
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (sensorManager != null) {
            if (stepCounterSensor != null) {
                sensorManager.registerListener(this, stepCounterSensor, SensorManager.SENSOR_DELAY_FASTEST);
            } else if (stepDetectorSensor != null) {
                sensorManager.registerListener(this, stepDetectorSensor, SensorManager.SENSOR_DELAY_FASTEST);
            }
        }
        return START_STICKY;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event.sensor.getType() == Sensor.TYPE_STEP_COUNTER) {
            int currentHardwareSteps = (int) event.values[0];
            int todaySteps = updateDailySteps(currentHardwareSteps);
            updateNotification(todaySteps);
        } else if (event.sensor.getType() == Sensor.TYPE_STEP_DETECTOR && stepCounterSensor == null) {
            int todaySteps = incrementDailySteps(1);
            updateNotification(todaySteps);
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // No-op
    }

    private synchronized int updateDailySteps(int currentHardwareSteps) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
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

        return todaySteps;
    }

    private synchronized int incrementDailySteps(int count) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String todayDate = new SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(new Date());
        String savedDate = prefs.getString(KEY_BASELINE_DATE, "");

        int currentTodaySteps = prefs.getInt(KEY_TODAY_STEPS, 0);

        if (!todayDate.equals(savedDate)) {
            currentTodaySteps = 0;
            prefs.edit().putString(KEY_BASELINE_DATE, todayDate).apply();
        }

        int updatedSteps = currentTodaySteps + count;
        prefs.edit().putInt(KEY_TODAY_STEPS, updatedSteps).apply();

        return updatedSteps;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "GymBro Step Counter",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Background hardware step tracking service");
            channel.setShowBadge(false);

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(int stepCount) {
        Intent intent = new Intent(this, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0)
        );

        String text = stepCount > 0 ? "Daily Steps: " + String.format(Locale.getDefault(), "%,d", stepCount) : "Step Counter Active";

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("YourGymBro Step Tracker")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_menu_compass)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(pendingIntent)
            .build();
    }

    private void updateNotification(int stepCount) {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.notify(NOTIFICATION_ID, buildNotification(stepCount));
        }
    }

    @Override
    public void onDestroy() {
        if (sensorManager != null) {
            sensorManager.unregisterListener(this);
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
