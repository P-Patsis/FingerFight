package io.github.ppatsis.fingerfight;

import android.Manifest;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.hardware.camera2.CameraCharacteristics;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.webkit.WebView;
import androidx.annotation.OptIn;
import androidx.camera.camera2.interop.Camera2CameraInfo;
import androidx.camera.camera2.interop.ExperimentalCamera2Interop;
import androidx.camera.core.Preview;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.core.resolutionselector.ResolutionStrategy;
import androidx.camera.view.PreviewView;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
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
import com.google.mediapipe.framework.image.ByteBufferImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.core.Delegate;
import com.google.mediapipe.tasks.vision.core.ImageProcessingOptions;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker;
import java.nio.ByteBuffer;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

@CapacitorPlugin(name = "CameraXTracking", permissions = @Permission(alias = "camera", strings = Manifest.permission.CAMERA))
public class CameraXTracking extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private ProcessCameraProvider provider;
    private ImageAnalysis analysis;
    private HandLandmarker tracker;
    private String trackerMode;
    private Preview preview;
    private PreviewView previewView;
    private final Object observation = new Object();
    private PluginCall pending;
    private volatile boolean sensorRealtime;
    private volatile boolean front;
    private volatile boolean sampling;
    private volatile int samplingEpoch;
    private long modelStamp = -1;
    private ByteBuffer packed;
    private volatile JSObject latest;
    private volatile int generation;
    private boolean opening;
    private long sequence, hands, previousNs;

    @PluginMethod
    public void permission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) call.resolve();
        else requestPermissionForAlias("camera", call, "permissionResult");
    }

    @PermissionCallback
    private void permissionResult(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) call.resolve();
        else call.reject("Camera permission denied", "CAMERA_PERMISSION");
    }

    @PluginMethod
    public void clock(PluginCall call) {
        call.resolve(new JSObject().put("nativeNow",SystemClock.elapsedRealtimeNanos()/1e6));
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        worker.execute(() -> {
            try {
                prepareTracker(call.getString("delegate","GPU"));
                call.resolve(new JSObject().put("nativeNow",SystemClock.elapsedRealtimeNanos()/1e6));
            } catch (RuntimeException | LinkageError error) {
                Log.e("FFCameraXTracking","prepare",error);
                call.reject(String.valueOf(error.getMessage()),"CAMERAX_MODEL");
            }
        });
    }

    private void prepareTracker(String mode) {
        if (tracker != null && mode.equals(trackerMode)) return;
        closeTracker();
        if ("off".equals(mode)) return;
        Delegate delegate = "CPU".equals(mode) ? Delegate.CPU : Delegate.GPU;
        BaseOptions base = BaseOptions.builder().setDelegate(delegate)
            .setModelAssetPath("public/vendor/vision/hand_landmarker.task").build();
        tracker = HandLandmarker.createFromOptions(getContext(),
            HandLandmarker.HandLandmarkerOptions.builder().setBaseOptions(base).setNumHands(1)
                .setRunningMode(RunningMode.VIDEO).build());
        trackerMode=mode;
    }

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
            sequence = hands = previousNs = 0;
            prepareTracker(mode);
            getActivity().runOnUiThread(() -> bind(call, ticket, mode));
        } catch (RuntimeException | LinkageError error) { failed(call, ticket, "CAMERAX_MODEL", error); }
    }

    @OptIn(markerClass = ExperimentalCamera2Interop.class)
    private void bind(PluginCall call, int ticket, String mode) {
        if (ticket != generation) { call.reject("Camera start cancelled", "CAMERA_CANCELLED"); return; }
        try {
            int requested=call.getInt("width",640);
            int width=requested==320||requested==480?requested:640;
            Size size=new Size(width,width*3/4);
            ResolutionSelector resolution=new ResolutionSelector.Builder()
                .setResolutionStrategy(new ResolutionStrategy(size,ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER))
                .build();
            analysis = new ImageAnalysis.Builder().setResolutionSelector(resolution)
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .setOutputImageFormat("off".equals(mode) ? ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888
                    : ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888).build();
            analysis.setAnalyzer(worker, image -> consume(image, ticket));
            sampling=!Boolean.TRUE.equals(call.getBoolean("gameplay",false));
            front=!Boolean.FALSE.equals(call.getBoolean("front",true));
            CameraSelector selector=front?CameraSelector.DEFAULT_FRONT_CAMERA:CameraSelector.DEFAULT_BACK_CAMERA;
            if(Boolean.TRUE.equals(call.getBoolean("preview",false))){
                installPreview();
                preview=new Preview.Builder().setResolutionSelector(resolution).build();
                preview.setSurfaceProvider(previewView.getSurfaceProvider());
            }
            var camera=preview==null?provider.bindToLifecycle(getActivity(),selector,analysis)
                :provider.bindToLifecycle(getActivity(),selector,analysis,preview);
            Integer timestampSource=Camera2CameraInfo.from(camera.getCameraInfo())
                .getCameraCharacteristic(CameraCharacteristics.SENSOR_INFO_TIMESTAMP_SOURCE);
            sensorRealtime=timestampSource!=null&&timestampSource==CameraCharacteristics.SENSOR_INFO_TIMESTAMP_SOURCE_REALTIME;
            opening = false;
            call.resolve(new JSObject().put("delegate", mode));
        } catch (RuntimeException error) { failed(call, ticket, "CAMERAX_BIND", error); }
    }

    private void consume(ImageProxy image, int ticket) {
        try {
            int sampleEpoch=samplingEpoch;
            if (ticket != generation || !sampling) return;
            long stamp = image.getImageInfo().getTimestamp();
            if (stamp <= previousNs) return;
            double gapMs = previousNs == 0 ? 0 : (stamp-previousNs)/1e6;
            previousNs = stamp;
            long start = SystemClock.elapsedRealtimeNanos();
            int width=image.getWidth(), height=image.getHeight(), rotation=image.getImageInfo().getRotationDegrees();
            if(sequence==0)Log.i("FFCameraXTracking","Analysis resolution "+width+"x"+height+" rotation "+rotation);
            JSObject packet=new JSObject().put("sequence", ++sequence).put("sensorMs", stamp/1e6)
                .put("captureMs",sensorRealtime?stamp/1e6:start/1e6).put("sensorRealtime",sensorRealtime)
                .put("analyzerMs",start/1e6).put("gapMs", gapMs).put("width",width).put("height",height).put("rotation",rotation);
            if (tracker != null) {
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
                ImageProcessingOptions options=ImageProcessingOptions.builder().setRotationDegrees(rotation).build();
                try (MPImage input=new ByteBufferImageBuilder(source.slice(),width,height,MPImage.IMAGE_FORMAT_RGBA).build()) {
                    long inferenceStart=SystemClock.elapsedRealtimeNanos();
                    modelStamp=Math.max(modelStamp+1,stamp/1_000_000);
                    var result=tracker.detectForVideo(input, options, modelStamp);
                    long inferenceEnd=SystemClock.elapsedRealtimeNanos();
                    packet.put("inferenceStartMs",inferenceStart/1e6).put("inferenceEndMs",inferenceEnd/1e6)
                        .put("inferenceMs",(inferenceEnd-inferenceStart)/1e6)
                        .put("prepareMs",(inferenceStart-start)/1e6)
                        .put("result",NativeTracking.serialize(result));
                    if (!result.landmarks().isEmpty()) hands++;
                }
            }
            if (ticket==generation&&sampling&&sampleEpoch==samplingEpoch) publish(packet.put("handObservations",hands).put("completedMs",SystemClock.elapsedRealtimeNanos()/1e6));
        } catch (RuntimeException | LinkageError error) {
            Log.e("FFCameraXTracking","analyze",error);
            if (ticket==generation) {
                publish(new JSObject().put("error","CAMERAX_ANALYZE").put("message",String.valueOf(error.getMessage())));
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

    private void publish(JSObject packet) {
        synchronized(observation){
            latest=packet;
            if(pending!=null){deliver(pending,packet);pending=null;}
        }
    }

    @PluginMethod
    public void sampling(PluginCall call) {
        synchronized(observation){
            samplingEpoch++;
            latest=null;
            sampling=Boolean.TRUE.equals(call.getBoolean("active",false));
            if(!sampling&&pending!=null){pending.resolve();pending=null;}
        }
        call.resolve();
    }

    @PluginMethod
    public void next(PluginCall call) {
        synchronized (observation) {
            JSObject packet=latest;
            if(packet!=null&&(packet.has("error")||packet.optLong("sequence")>call.getInt("after",0))) deliver(call,packet);
            else if(pending!=null) call.reject("An observation request is already waiting","CAMERAX_PENDING");
            else pending=call;
        }
    }

    private void deliver(PluginCall call,JSObject packet){
        call.resolve(packet.put("bridgeMs",SystemClock.elapsedRealtimeNanos()/1e6));
    }

    private void installPreview(){
        if(previewView!=null)return;
        WebView web=getBridge().getWebView();
        FrameLayout root=new FrameLayout(getContext());
        ViewGroup parent=(ViewGroup)web.getParent();
        int index=parent.indexOfChild(web);
        ViewGroup.LayoutParams params=web.getLayoutParams();
        parent.removeView(web);
        parent.addView(root,index,params);
        previewView=new PreviewView(getContext());
        previewView.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        previewView.setScaleType(PreviewView.ScaleType.FIT_CENTER);
        previewView.setVisibility(View.INVISIBLE);
        root.addView(previewView,new FrameLayout.LayoutParams(1,1));
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
    }

    @PluginMethod
    public void viewport(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if(previewView!=null){
                boolean visible=preview!=null&&Boolean.TRUE.equals(call.getBoolean("visible",false));
                if(visible){
                    WebView web=getBridge().getWebView();
                    double cssWidth=call.getData().optDouble("viewportWidth",0);
                    if(cssWidth>0){
                        double scale=web.getWidth()/cssWidth;
                        int x=(int)Math.round(call.getData().optDouble("x",0)*scale);
                        int y=(int)Math.round(call.getData().optDouble("y",0)*scale);
                        int width=(int)Math.round(call.getData().optDouble("width",0)*scale);
                        int height=(int)Math.round(call.getData().optDouble("height",0)*scale);
                        visible=width>0&&height>0&&x>=0&&y>=0&&x+width<=web.getWidth()+1&&y+height<=web.getHeight()+1;
                        if(visible){
                            FrameLayout.LayoutParams size=new FrameLayout.LayoutParams(width,height);
                            size.leftMargin=x;size.topMargin=y;
                            previewView.setLayoutParams(size);
                        }
                    }else visible=false;
                }
                previewView.setVisibility(visible?View.VISIBLE:View.INVISIBLE);
                getBridge().getWebView().setBackgroundColor(visible?Color.TRANSPARENT:opaqueBackground());
                call.resolve(new JSObject().put("visible",visible));
            }else call.resolve(new JSObject().put("visible",false));
        });
    }

    private int opaqueBackground(){
        String configured=getBridge().getConfig().getBackgroundColor();
        return configured==null?Color.WHITE:Color.parseColor(configured);
    }

    @PluginMethod
    public void snapshot(PluginCall call){
        getActivity().runOnUiThread(() -> {
            if(analysis==null||previewView==null||previewView.getVisibility()!=View.VISIBLE){
                call.reject("No visible camera preview","CAMERAX_PHOTO_UNAVAILABLE");return;
            }
            Bitmap source=previewView.getBitmap();
            if(source==null){call.reject("Preview not ready","CAMERAX_PHOTO_UNAVAILABLE");return;}
            worker.execute(() -> {
                try {
                    int width=source.getWidth(),height=source.getHeight();
                    Bitmap scaled=Bitmap.createScaledBitmap(source,240,Math.max(1,(int)Math.round(240.0*height/width)),true);
                    try(ByteArrayOutputStream jpeg=new ByteArrayOutputStream()){
                        scaled.compress(Bitmap.CompressFormat.JPEG,80,jpeg);
                        call.resolve(new JSObject().put("jpeg",Base64.encodeToString(jpeg.toByteArray(),Base64.NO_WRAP)));
                    }finally{if(scaled!=source)scaled.recycle();}
                }catch(Exception error){call.reject("Camera photo failed","CAMERAX_PHOTO",error);}
                finally{source.recycle();}
            });
        });
    }

    @PluginMethod
    public void discardModel(PluginCall call) {
        worker.execute(() -> {
            try { closeTracker(); call.resolve(); }
            catch(RuntimeException error){
                Log.e("FFCameraXTracking","dispose",error);
                call.reject("Could not dispose CameraX model","CAMERAX_DISPOSE",error);
            }
        });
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
        opening=false;sampling=false;
        synchronized(observation){latest=null;if(pending!=null){pending.resolve();pending=null;}}
        if(previewView!=null){
            previewView.setVisibility(View.INVISIBLE);
            getBridge().getWebView().setBackgroundColor(opaqueBackground());
        }
        if(preview!=null){provider.unbind(preview);preview=null;}
        if (analysis!=null) {
            analysis.clearAnalyzer();
            provider.unbind(analysis);
            analysis=null;
        }
    }

    private void closeTracker() {
        if (tracker!=null) { tracker.close(); tracker=null; }
        trackerMode=null;modelStamp=-1;packed=null;
    }

    @Override protected void handleOnPause() { stopCamera(); }
    @Override protected void handleOnDestroy() { stopCamera(); worker.execute(this::closeTracker); worker.shutdown(); }
}
