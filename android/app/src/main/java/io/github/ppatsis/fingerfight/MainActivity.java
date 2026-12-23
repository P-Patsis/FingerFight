package io.github.ppatsis.fingerfight;

import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import android.util.Log;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private boolean pageReady;
    @Override public void onCreate(Bundle savedInstanceState) {
        long started = SystemClock.uptimeMillis();
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        long deadline = started + 2500;
        splash.setKeepOnScreenCondition(() -> !pageReady && SystemClock.uptimeMillis() < deadline);
        splash.setOnExitAnimationListener(view -> {
            Log.i("FingerFightStartup", "native splash exit ms=" + (SystemClock.uptimeMillis() - started));
            view.remove();
        });
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override public void onPageLoaded(WebView view) {
                pageReady = true;
                Log.i("FingerFightStartup", "web page loaded ms=" + (SystemClock.uptimeMillis() - started));
            }
        });
        registerPlugin(PushStatus.class);
        registerPlugin(InviteShare.class);
        if (getPackageName().endsWith(".staging")) registerPlugin(LabReport.class);
        registerPlugin(InstallSetup.class);
        try {
            registerPlugin(Class.forName(getPackageName().replaceFirst("[.](staging|debug)$", "") + ".NativeTracking")
                .asSubclass(Plugin.class));
        } catch (ClassNotFoundException ignored) { /* Enabled only in native tracking staging builds. */ }
        try {
            registerPlugin(Class.forName(MainActivity.class.getPackage().getName() + ".CameraXTracking")
                .asSubclass(Plugin.class));
        } catch (ClassNotFoundException ignored) { /* CameraX feasibility build only. */ }
        super.onCreate(savedInstanceState);
        if (getBridge() == null) pageReady = true;
        else getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        LauncherIcons.schedule(getApplicationContext());
    }
    @Override protected void onNewIntent(Intent intent) {
        PushStatus.logTap(intent);
        super.onNewIntent(intent);
    }
    @Override public void onStart() {
        super.onStart();
        LauncherIcons.setVisible(true);
    }
    @Override public void onStop() {
        LauncherIcons.setVisible(false);
        super.onStop();
    }
}
