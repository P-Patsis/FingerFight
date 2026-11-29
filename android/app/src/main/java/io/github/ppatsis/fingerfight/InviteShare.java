package io.github.ppatsis.fingerfight;

import android.content.Intent;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "InviteShare")
public class InviteShare extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String text = call.getString("text");
        if (text == null || text.trim().isEmpty()) {
            call.reject("Invitation text is missing");
            return;
        }
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_TEXT, text);
        try {
            getActivity().startActivity(Intent.createChooser(send, "Share invitation"));
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("Android sharing is unavailable", error);
        }
    }
}
