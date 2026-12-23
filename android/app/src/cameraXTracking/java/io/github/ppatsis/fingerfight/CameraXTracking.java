package io.github.ppatsis.fingerfight;

import android.Manifest;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.os.SystemClock;
import android.util.Log;
import android.util.Size;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mediapipe.framework.image.BitmapImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.core.Delegate;
import com.google.mediapipe.tasks.vision.core.ImageProcessingOptions;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker;
import java.nio.ByteBuffer;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

@CapacitorPlugin(name = "CameraXTracking")
public class CameraXTracking extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private ProcessCameraProvider provider;
    private ImageAnalysis analysis;
    private HandLandmarker tracker;
    private Bitmap bitmap;
    private ByteBuffer packed;
    private volatile JSObject latest;
    private volatile int generation;
    private boolean opening;
    private long sequence, hands, previousNs;

    @PluginMethod
    public void start(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (opening || analysis != null) { call.reject("CameraX already active", "CAMERA_BUSY"); return; }
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                call.reject("Camera permission required", "CAMERA_PERMISSION"); return;
            }
            latest = null;
            opening = true;
            int ticket = ++generation;
            String mode = call.getString("delegate", "off");
            var future = ProcessCameraProvider.getInstance(getContext());
            future.addListener(() -> {
                if (ticket != generation) { call.reject("Camera start cancelled", "CAMERA_CANCELLED"); return; }
                try {
                    provider = future.get();
                    worker.execute(() -> initialize(call, ticket, mode));
                } catch (Exception error) { failed(call, ticket, "CAMERA_PROVIDER", error); }
            }, ContextCompat.getMainExecutor(getContext()));
        });
    }

    private void initialize(PluginCall call, int ticket, String mode) {
        try {
            if (ticket != generation) { call.reject("Camera start cancelled", "CAMERA_CANCELLED"); return; }
            closeTracker();
            sequence = hands = previousNs = 0;
            if (!"off".equals(mode)) {
                Delegate delegate = "CPU".equals(mode) ? Delegate.CPU : Delegate.GPU;
                BaseOptions base = BaseOptions.builder().setDelegate(delegate)
                    .setModelAssetPath("public/vendor/vision/hand_landmarker.task").build();
                tracker = HandLandmarker.createFromOptions(getContext(),
                    HandLandmarker.HandLandmarkerOptions.builder().setBaseOptions(base).setNumHands(1)
                        .setRunningMode(RunningMode.VIDEO).build());
            }
            getActivity().runOnUiThread(() -> bind(call, ticket, mode));
        } catch (RuntimeException | LinkageError error) { failed(call, ticket, "CAMERAX_MODEL", error); }
    }

    private void bind(PluginCall call, int ticket, String mode) {
        if (ticket != generation) { call.reject("Camera start cancelled", "CAMERA_CANCELLED"); return; }
        try {
            analysis = new ImageAnalysis.Builder().setTargetResolution(new Size(320, 240))
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .setOutputImageFormat("off".equals(mode) ? ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888
                    : ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888).build();
            analysis.setAnalyzer(worker, image -> consume(image, ticket));
            provider.bindToLifecycle(getActivity(), CameraSelector.DEFAULT_FRONT_CAMERA, analysis);
            opening = false;
            call.resolve(new JSObject().put("delegate", mode));
        } catch (RuntimeException error) { failed(call, ticket, "CAMERAX_BIND", error); }
    }

    private void consume(ImageProxy image, int ticket) {
        try {
            if (ticket != generation) return;
            long stamp = image.getImageInfo().getTimestamp();
            if (stamp <= previousNs) return;
            double gapMs = previousNs == 0 ? 0 : (stamp-previousNs)/1e6;
            previousNs = stamp;
            long start = SystemClock.elapsedRealtimeNanos();
            int width=image.getWidth(), height=image.getHeight(), rotation=image.getImageInfo().getRotationDegrees();
            JSObject packet=new JSObject().put("sequence", ++sequence).put("sensorMs", stamp/1e6)
                .put("gapMs", gapMs).put("width",width).put("height",height).put("rotation",rotation);
            if (tracker != null) {
                if (bitmap == null || bitmap.getWidth()!=width || bitmap.getHeight()!=height) {
                    if (bitmap != null) bitmap.recycle();
                    bitmap=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);
                }
                ImageProxy.PlaneProxy plane=image.getPlanes()[0];
                ByteBuffer source=plane.getBuffer();
                if (plane.getRowStride()!=width*4) {
                    if (packed==null || packed.capacity()!=width*height*4) packed=ByteBuffer.allocateDirect(width*height*4);
                    packed.clear();
                    int origin=source.position();
                    for(int line=0;line<height;line++){
                        int pos=origin+line*plane.getRowStride();
                        ByteBuffer row=source.duplicate();
                        row.position(pos); row.limit(pos+width*4); packed.put(row);
                    }
                    packed.flip(); source=packed;
                }
                bitmap.copyPixelsFromBuffer(source);
                ImageProcessingOptions options=ImageProcessingOptions.builder().setRotationDegrees(rotation).build();
                try (MPImage input=new BitmapImageBuilder(bitmap).build()) {
                    long inferenceStart=SystemClock.elapsedRealtimeNanos();
                    var result=tracker.detectForVideo(input, options, stamp/1_000_000);
                    packet.put("inferenceMs",(SystemClock.elapsedRealtimeNanos()-inferenceStart)/1e6)
                        .put("prepareMs",(inferenceStart-start)/1e6)
                        .put("result",NativeTracking.serialize(result));
                    if (!result.landmarks().isEmpty()) hands++;
                }
            }
            if (ticket==generation) latest=packet.put("handObservations",hands);
        } catch (RuntimeException | LinkageError error) {
            Log.e("FFCameraXTracking","analyze",error);
            if (ticket==generation) {
                latest=new JSObject().put("error","CAMERAX_ANALYZE").put("message",String.valueOf(error.getMessage()));
                getActivity().runOnUiThread(() -> { if (ticket==generation) stopCamera(); });
            }
        } finally { image.close(); }
    }

    private void failed(PluginCall call, int ticket, String code, Throwable error) {
        Log.e("FFCameraXTracking",code,error);
        getActivity().runOnUiThread(() -> { if (ticket==generation) stopCamera(); });
        call.reject(String.valueOf(error.getMessage()),code);
    }

    @PluginMethod
    public void poll(PluginCall call) {
        JSObject snapshot=latest;
        call.resolve(snapshot==null?new JSObject():snapshot);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopCamera();
            worker.execute(() -> call.resolve());
        });
    }

    private void stopCamera() {
        generation++;
        opening=false;
        if (analysis!=null) {
            analysis.clearAnalyzer();
            provider.unbind(analysis);
            analysis=null;
        }
        worker.execute(this::closeTracker);
    }

    private void closeTracker() {
        if (tracker!=null) { tracker.close(); tracker=null; }
        if (bitmap!=null) { bitmap.recycle(); bitmap=null; }
        packed=null;
    }

    @Override protected void handleOnPause() { stopCamera(); }
    @Override protected void handleOnDestroy() { stopCamera(); worker.shutdown(); }
}
