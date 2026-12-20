package io.github.ppatsis.fingerfight;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "LabReport")
public class LabReport extends Plugin {
    private static final String MIME = "application/json";
    private static final int MAX_REPORT_CHARS = 384 * 1024;

    @PluginMethod
    public void copy(PluginCall call) {
        String json = report(call);
        if (json == null) return;
        getActivity().runOnUiThread(() -> {
            try {
                ClipboardManager clipboard = getContext().getSystemService(ClipboardManager.class);
                if (clipboard == null) {
                    call.reject("Android clipboard is unavailable");
                    return;
                }
                clipboard.setPrimaryClip(ClipData.newPlainText("Finger Fight report", json));
                call.resolve();
            } catch (RuntimeException error) {
                call.reject("Android clipboard could not copy the report", error);
            }
        });
    }

    @PluginMethod
    public void share(PluginCall call) {
        String json = report(call);
        if (json == null) return;
        try {
            File cache = new File(getContext().getCacheDir(), "lab-reports");
            if (!cache.isDirectory() && !cache.mkdirs()) throw new IOException("Report cache is unavailable");
            File file = new File(cache, filename(call));
            try (OutputStream output = new FileOutputStream(file)) {
                output.write(json.getBytes(StandardCharsets.UTF_8));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_SEND).setType(MIME)
                .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri("Finger Fight report", uri));
            getActivity().startActivity(Intent.createChooser(intent, "Share Finger Fight report"));
            call.resolve();
        } catch (IOException | RuntimeException error) {
            call.reject("Android could not share the report", error);
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        if (report(call) == null) return;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType(MIME).putExtra(Intent.EXTRA_TITLE, filename(call));
        try {
            startActivityForResult(call, intent, "saveResult");
        } catch (RuntimeException error) {
            call.reject("Android file picker is unavailable", error);
        }
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri target = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || target == null) {
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        String json = report(call);
        if (json == null) return;
        try (OutputStream output = getContext().getContentResolver().openOutputStream(target, "wt")) {
            if (output == null) throw new IOException("No output stream for the selected document");
            output.write(json.getBytes(StandardCharsets.UTF_8));
        } catch (IOException | RuntimeException error) {
            call.reject("Android could not save the report", error);
            return;
        }
        call.resolve();
    }

    private static String report(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.isEmpty() || json.length() > MAX_REPORT_CHARS) {
            call.reject("Report is missing or too large for Android export");
            return null;
        }
        return json;
    }

    private static String filename(PluginCall call) {
        String name = call.getString("filename", "");
        return name.matches("FingerFight-report(-[0-9a-f-]{36})?\\.json") ? name : "FingerFight-report.json";
    }
}
