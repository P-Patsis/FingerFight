package io.github.ppatsis.fingerfight;

import android.animation.ValueAnimator;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private boolean pageReady;
    @Override public void onCreate(Bundle savedInstanceState) {
        long started = SystemClock.uptimeMillis();
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        boolean animate = savedInstanceState == null && Build.VERSION.SDK_INT >= 31
            && ValueAnimator.areAnimatorsEnabled();
        long earliest = started + (animate ? 2180 : 0);
        long deadline = started + 2500;
        splash.setKeepOnScreenCondition(() -> {
            long now = SystemClock.uptimeMillis();
            return now < deadline && (!pageReady || now < earliest);
        });
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override public void onPageLoaded(WebView view) {
                pageReady = true;
            }
        });
        registerPlugin(PushStatus.class);
        registerPlugin(InviteShare.class);
        registerPlugin(InstallSetup.class);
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
