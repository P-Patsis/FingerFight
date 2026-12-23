package io.github.ppatsis.fingerfight;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Debug;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mediapipe.framework.image.BitmapImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.core.Delegate;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "NativeTracking")
public class NativeTracking extends Plugin {
    private final ExecutorService inference = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private HandLandmarker tracker;
    private long previousStamp = -1;
    private boolean firstHand;

    @PluginMethod
    public void deviceState(PluginCall call) {
        JSObject state = new JSObject();
        ActivityManager activity = getContext().getSystemService(ActivityManager.class);
        if (activity != null) {
            ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
            activity.getMemoryInfo(memory);
            state.put("availableMemoryBytes", memory.availMem);
        }
        Intent battery = getContext().registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (battery != null) {
            int temperature = battery.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
            if (temperature != Integer.MIN_VALUE) state.put("batteryCelsius", temperature / 10.0);
            state.put("pluggedIn", battery.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0);
            int status = battery.getIntExtra(BatteryManager.EXTRA_STATUS, BatteryManager.BATTERY_STATUS_UNKNOWN);
            if (status != BatteryManager.BATTERY_STATUS_UNKNOWN) {
                state.put("batteryStatus", status);
                state.put("charging", status == BatteryManager.BATTERY_STATUS_CHARGING);
            }
        }
        PowerManager power = getContext().getSystemService(PowerManager.class);
        if (power != null && Build.VERSION.SDK_INT >= 29) state.put("thermalStatus", power.getCurrentThermalStatus());
        if (power != null && Build.VERSION.SDK_INT >= 30) {
            float headroom = power.getThermalHeadroom(0);
            if (Float.isFinite(headroom)) state.put("thermalHeadroom", headroom);
        }
        state.put("appProcessPssKiB", Debug.getPss());
        call.resolve(state);
    }

    @PluginMethod
    public void start(PluginCall call) {
        inference.execute(() -> {
            try {
                release();
                long started = SystemClock.elapsedRealtimeNanos();
                Delegate delegate = "CPU".equals(call.getString("delegate")) ? Delegate.CPU : Delegate.GPU;
                BaseOptions base = BaseOptions.builder().setDelegate(delegate)
                    .setModelAssetPath("public/vendor/vision/hand_landmarker.task").build();
                tracker = HandLandmarker.createFromOptions(getContext(),
                    HandLandmarker.HandLandmarkerOptions.builder().setBaseOptions(base).setNumHands(1)
                        .setRunningMode(RunningMode.VIDEO).build());
                call.resolve(new JSObject().put("delegate", delegate.name())
                    .put("modelMs", elapsed(started)));
            } catch (RuntimeException | LinkageError error) {
                Log.e("FFNativeTracking", "initialize", error);
                call.reject("initialize: " + error.getClass().getSimpleName() + ": " + error.getMessage());
            }
        });
    }

    @PluginMethod
    public void detect(PluginCall call) {
        String jpeg = call.getString("jpeg", "");
        Object value = call.getData().opt("stamp");
        if (!(value instanceof Number)) {
            call.reject("Expected a numeric frame timestamp", "FRAME_TIMESTAMP_TYPE");
            return;
        }
        double number = ((Number) value).doubleValue();
        if (!Double.isFinite(number) || number < 0 || number > 9007199254740991d || number != Math.floor(number)) {
            call.reject("Expected a non-negative integer frame timestamp", "FRAME_TIMESTAMP_RANGE");
            return;
        }
        long stamp = (long) number;
        if (jpeg.isEmpty()) { call.reject("Missing JPEG frame", "FRAME_EMPTY"); return; }
        if (jpeg.length() > 200000) { call.reject("JPEG frame exceeds limit", "FRAME_SIZE"); return; }
        if (!busy.compareAndSet(false, true)) { call.reject("Native frame slot occupied", "FRAME_BUSY"); return; }
        inference.execute(() -> {
            Bitmap bitmap = null;
            String operation = "frame-validation";
            try {
                if (tracker == null) { call.reject("Tracker unavailable", "TRACKER_UNAVAILABLE"); return; }
                if (stamp <= previousStamp) { call.reject("Frame timestamp did not advance", "FRAME_STALE"); return; }
                long started = SystemClock.elapsedRealtimeNanos();
                operation = "jpeg-decode";
                byte[] bytes = Base64.decode(jpeg, Base64.DEFAULT);
                bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bitmap == null) throw new IllegalArgumentException("Could not decode frame");
                long detecting = SystemClock.elapsedRealtimeNanos();
                previousStamp = stamp;
                operation = "detect-for-video";
                try (MPImage image = new BitmapImageBuilder(bitmap).build()) {
                    var result = tracker.detectForVideo(image, stamp);
                    double inferenceMs = elapsed(detecting);
                    if (previousStamp == stamp && !result.landmarks().isEmpty() && !firstHand) {
                        firstHand = true;
                        Log.i("FFNativeTracking", "first hand result " + bitmap.getWidth() + "x" + bitmap.getHeight());
                    }
                    operation = "result-serialize";
                    call.resolve(new JSObject().put("stamp", stamp).put("inferenceMs", inferenceMs)
                        .put("decodeMs", (detecting - started) / 1e6).put("result", serialize(result)));
                }
            } catch (RuntimeException | LinkageError error) {
                Log.e("FFNativeTracking", operation, error);
                call.reject(operation + ": " + error.getClass().getSimpleName() + ": " + error.getMessage(), operation);
            } finally {
                if (bitmap != null) bitmap.recycle();
                busy.set(false);
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        inference.execute(() -> {
            try { release(); call.resolve(); }
            catch (RuntimeException error) { call.reject("Could not stop native tracker"); }
        });
    }

    @Override
    protected void handleOnDestroy() {
        inference.execute(this::release);
        inference.shutdown();
    }

    private void release() {
        if (tracker != null) {
            tracker.close();
            tracker = null;
        }
        previousStamp = -1;
        firstHand = false;
    }

    static JSObject serialize(com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarkerResult result) {
        JSArray hands = new JSArray(), worldHands = new JSArray(), sides = new JSArray();
        for (var hand : result.landmarks()) {
            JSArray points = new JSArray();
            for (var point : hand) points.put(new JSObject().put("x", point.x()).put("y", point.y()).put("z", point.z()));
            hands.put(points);
        }
        for (var hand : result.worldLandmarks()) {
            JSArray points = new JSArray();
            for (var point : hand) points.put(new JSObject().put("x", point.x()).put("y", point.y()).put("z", point.z()));
            worldHands.put(points);
        }
        for (var side : result.handedness()) {
            JSArray labels = new JSArray();
            for (var category : side) labels.put(new JSObject().put("categoryName", category.categoryName()).put("score", category.score()));
            sides.put(labels);
        }
        return new JSObject().put("landmarks", hands).put("worldLandmarks", worldHands).put("handedness", sides);
    }

    private static double elapsed(long started) {
        return (SystemClock.elapsedRealtimeNanos() - started) / 1e6;
    }
}
