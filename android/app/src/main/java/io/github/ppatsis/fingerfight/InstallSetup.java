package io.github.ppatsis.fingerfight;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "InstallSetup")
public class InstallSetup extends Plugin {
    @PluginMethod
    public void claim(PluginCall call) {
        Context context = getContext();
        boolean freshInstall = false;
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            var preferences = context.getSharedPreferences("install-setup", Context.MODE_PRIVATE);
            synchronized (InstallSetup.class) {
                if (info.firstInstallTime == info.lastUpdateTime && !preferences.getBoolean("offered", false)) {
                    freshInstall = preferences.edit().putBoolean("offered", true).commit();
                }
            }
        } catch (PackageManager.NameNotFoundException ignored) {
            // The app remains usable if the package manager cannot read installation metadata.
        }
        call.resolve(new JSObject().put("freshInstall", freshInstall));
    }
}
