package io.github.ppatsis.fingerfight;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.junit.Assume;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class NativeFramePayloadTest {
    private static final class FrameCall extends PluginCall {
        String code;
        FrameCall(String json) throws Exception {
            super(null, "NativeTracking", "1", "detect", new JSObject(json));
        }
        @Override public void reject(String message, String code) { this.code=code; }
    }

    @Test public void androidJsonIntegersAndLongsReachTheJpegGuard() throws Exception {
        Class<?> pluginClass=null;
        try { pluginClass=Class.forName("io.github.ppatsis.fingerfight.NativeTracking"); }
        catch (ClassNotFoundException ignored) { /* The plain APK has no native tracking plugin. */ }
        Assume.assumeNotNull(pluginClass);
        Object plugin=pluginClass.getConstructor().newInstance();
        try {
            var detect=pluginClass.getMethod("detect",PluginCall.class);
            FrameCall boxedInteger=new FrameCall("{\"stamp\":123}");
            assertTrue(boxedInteger.getData().opt("stamp") instanceof Integer);
            assertNull(boxedInteger.getLong("stamp"));
            detect.invoke(plugin,boxedInteger);
            assertEquals("FRAME_EMPTY",boxedInteger.code);
            FrameCall boxedLong=new FrameCall("{\"stamp\":3000000000}");
            assertTrue(boxedLong.getData().opt("stamp") instanceof Long);
            detect.invoke(plugin,boxedLong);
            assertEquals("FRAME_EMPTY",boxedLong.code);
            FrameCall malformed=new FrameCall("{\"stamp\":\"123\"}");
            detect.invoke(plugin,malformed);
            assertEquals("FRAME_TIMESTAMP_TYPE",malformed.code);
            FrameCall fractional=new FrameCall("{\"stamp\":123.5}");
            detect.invoke(plugin,fractional);
            assertEquals("FRAME_TIMESTAMP_RANGE",fractional.code);
        } finally {
            var destroy=pluginClass.getDeclaredMethod("handleOnDestroy");
            destroy.setAccessible(true);
            destroy.invoke(plugin);
        }
    }
}
