package in.guidedtrust.demo;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.os.Build;
import android.view.WindowManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.Executor;
import java.util.function.Consumer;

/**
 * Call context for the digital-arrest lock. Metadata only: the phone's audio mode (is a cellular or VoIP call on?),
 * when the last call ended, and whether this screen is being recorded or shared (Android 15+).
 * No call audio, no phone numbers, no READ_PHONE_STATE: AudioManager.getMode() needs no permission.
 */
@CapacitorPlugin(name = "CallContext")
public class CallContextPlugin extends Plugin {
    private static final String PREFS = "gtl.callctx", LAST_END = "last_call_ended_at";
    // Remote-control apps scammers ask victims to install. Listed in the manifest's <queries>, so no QUERY_ALL_PACKAGES.
    // shortcut: a fixed starter list; refresh it from the server's threat feed before real use.
    private static final String[] REMOTE_APPS = {"com.anydesk.anydeskandroid", "com.teamviewer.quicksupport.market",
            "com.teamviewer.teamviewer.market.mobile", "com.carriez.flutter_hbb", "com.rustdesk.rustdesk", "com.sand.airdroid"};
    private static final long DAY_MS = 24L * 60 * 60 * 1000;
    private AudioManager audio;
    private int lastMode = AudioManager.MODE_NORMAL;
    private Boolean recording = null; // null: this Android version cannot tell
    private AudioManager.OnModeChangedListener modeListener;
    private Consumer<Integer> recordingListener;

    @Override
    public void load() {
        audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        lastMode = audio.getMode();
        Executor main = ContextCompat.getMainExecutor(getContext());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            modeListener = this::onMode;
            audio.addOnModeChangedListener(main, modeListener);
        }
        if (Build.VERSION.SDK_INT >= 35 && getActivity() != null) {
            recordingListener = state -> {
                recording = state == WindowManager.SCREEN_RECORDING_STATE_VISIBLE;
                notifyListeners("callState", snapshot());
            };
            int s = getActivity().getWindowManager().addScreenRecordingCallback(main, recordingListener);
            recording = s == WindowManager.SCREEN_RECORDING_STATE_VISIBLE;
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (modeListener != null) audio.removeOnModeChangedListener(modeListener);
        if (recordingListener != null && getActivity() != null && Build.VERSION.SDK_INT >= 35)
            getActivity().getWindowManager().removeScreenRecordingCallback(recordingListener);
    }

    private void onMode(int mode) {
        if (kind(lastMode) != null && kind(mode) == null) prefs().edit().putLong(LAST_END, System.currentTimeMillis()).apply();
        lastMode = mode;
        notifyListeners("callState", snapshot());
    }

    /** "cellular", "voip", or null when no call is on. */
    private static String kind(int mode) {
        switch (mode) {
            case AudioManager.MODE_IN_CALL:
            case AudioManager.MODE_CALL_SCREENING:
            case AudioManager.MODE_CALL_REDIRECT:
                return "cellular";
            case AudioManager.MODE_IN_COMMUNICATION:
            case AudioManager.MODE_COMMUNICATION_REDIRECT:
                return "voip";
            default:
                return null; // MODE_NORMAL means "no call we can see", not "safe"
        }
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** True if a remote-control app was installed in the last 24 hours: only the yes/no leaves the phone. */
    private boolean remoteAppInstalledToday() {
        PackageManager pm = getContext().getPackageManager();
        long since = System.currentTimeMillis() - DAY_MS;
        for (String pkg : REMOTE_APPS) {
            try {
                if (pm.getPackageInfo(pkg, 0).firstInstallTime >= since) return true;
            } catch (PackageManager.NameNotFoundException ignored) {
                // not installed
            }
        }
        return false;
    }

    private JSObject snapshot() {
        int mode = audio.getMode();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) { // no listener before Android 12: notice the change on read
            if (kind(lastMode) != null && kind(mode) == null) prefs().edit().putLong(LAST_END, System.currentTimeMillis()).apply();
            lastMode = mode;
        }
        String k = kind(mode);
        long end = prefs().getLong(LAST_END, 0);
        JSObject o = new JSObject();
        o.put("callActive", k != null);
        o.put("callKind", k);
        o.put("lastCallEndedAt", end > 0 ? end : null);
        o.put("screenRecording", recording);
        o.put("remoteAccess", remoteAppInstalledToday());
        o.put("source", "audio_mode");
        return o;
    }

    @PluginMethod
    public void get(PluginCall call) {
        call.resolve(snapshot());
    }
}
