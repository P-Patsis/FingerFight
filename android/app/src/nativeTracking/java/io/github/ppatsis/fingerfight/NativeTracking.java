package io.github.ppatsis.fingerfight;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.SystemClock;
import android.util.Base64;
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
                call.reject("Native tracker initialization failed: " + error.getMessage());
            }
        });
    }

    @PluginMethod
    public void detect(PluginCall call) {
        String jpeg = call.getString("jpeg", "");
        Long stamp = call.getLong("stamp");
        if (stamp == null || jpeg.isEmpty() || jpeg.length() > 200000 || !busy.compareAndSet(false, true)) {
            call.reject("Invalid or busy native frame slot");
            return;
        }
        inference.execute(() -> {
            Bitmap bitmap = null;
            try {
                if (tracker == null || stamp <= previousStamp) {
                    call.reject("Native tracker unavailable or stale frame");
                    return;
                }
                long started = SystemClock.elapsedRealtimeNanos();
                byte[] bytes = Base64.decode(jpeg, Base64.DEFAULT);
                bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bitmap == null) throw new IllegalArgumentException("Could not decode frame");
                long detecting = SystemClock.elapsedRealtimeNanos();
                previousStamp = stamp;
                try (MPImage image = new BitmapImageBuilder(bitmap).build()) {
                    var result = tracker.detectForVideo(image, stamp);
                    double inferenceMs = elapsed(detecting);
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
                    call.resolve(new JSObject().put("stamp", stamp).put("inferenceMs", inferenceMs)
                        .put("decodeMs", (detecting - started) / 1e6).put("result", new JSObject()
                            .put("landmarks", hands).put("worldLandmarks", worldHands).put("handedness", sides)));
                }
            } catch (RuntimeException | LinkageError error) {
                call.reject("Native inference failed: " + error.getMessage());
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
    }

    private static double elapsed(long started) {
        return (SystemClock.elapsedRealtimeNanos() - started) / 1e6;
    }
}
