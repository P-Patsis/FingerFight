package io.github.ppatsis.fingerfight;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FingerFightPush")
public class PushStatus extends Plugin {
    private static final String TAG = "FingerFightPush";

    @PluginMethod
    public void status(PluginCall call) {
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        boolean granted = Build.VERSION.SDK_INT < 33 ||
            getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        boolean enabled = manager.areNotificationsEnabled();
        int invites = channelImportance(manager, "friend-invites");
        int requests = channelImportance(manager, "friend-requests");
        Log.i(TAG, "permissionGranted=" + granted + " appEnabled=" + enabled +
            " inviteImportance=" + invites + " requestImportance=" + requests);
        JSObject result = new JSObject();
        result.put("granted", granted);
        result.put("enabled", enabled);
        result.put("invites", invites);
        result.put("requests", requests);
        call.resolve(result);
    }

    private int channelImportance(NotificationManager manager, String id) {
        if (Build.VERSION.SDK_INT < 26) return NotificationManager.IMPORTANCE_DEFAULT;
        NotificationChannel channel = manager.getNotificationChannel(id);
        return channel == null ? -1 : channel.getImportance();
    }

    static void logTap(Intent intent) {
        if (intent == null || !intent.hasExtra("google.message_id")) return;
        String type = intent.getStringExtra("type");
        if ("friend-invite".equals(type) || "friend-request".equals(type)) {
            Log.i(TAG, "notification_tap type=" + type);
        }
    }
}
