package in.guidedtrust.demo;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Speech for the voice controller. Android's web view has no Web Speech API, so this wraps the phone's own
 * SpeechRecognizer (one utterance per listen call) and TextToSpeech. Audio is handled by the phone's speech
 * service; the app only gets the transcript, which it matches on the phone.
 */
@CapacitorPlugin(name = "Voice", permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone") })
public class VoicePlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private final Map<String, PluginCall> speaking = new ConcurrentHashMap<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> ttsReady = status == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { finish(id); }
            @Override public void onError(String id) { finish(id); }
            @Override public void onStop(String id, boolean interrupted) { finish(id); }
        });
    }

    private void finish(String id) {
        PluginCall c = speaking.remove(id);
        if (c != null) c.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        main.post(() -> { if (recognizer != null) recognizer.destroy(); });
        if (tts != null) tts.shutdown();
    }

    @PluginMethod
    public void listen(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) requestPermissionForAlias("microphone", call, "micDone");
        else start(call);
    }

    @PermissionCallback
    private void micDone(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) start(call);
        else call.reject("Microphone permission was refused", "not-allowed");
    }

    private void start(PluginCall call) {
        String lang = call.getString("lang", "en-IN");
        main.post(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("No speech recogniser on this phone", "unavailable"); return; }
            if (recognizer != null) recognizer.destroy();
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onResults(Bundle b) {
                    ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    float[] conf = b.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
                    if (r == null || r.isEmpty()) { call.reject("Could not hear that", "no-speech"); return; }
                    JSArray alts = new JSArray();   // every guess, best first: the app picks the one that makes sense on screen
                    for (int k = 0; k < r.size(); k++) {
                        JSObject a = new JSObject();
                        a.put("text", r.get(k));
                        a.put("confidence", conf != null && k < conf.length && conf[k] >= 0 ? conf[k] : 0);
                        alts.put(a);
                    }
                    JSObject o = new JSObject();
                    o.put("text", r.get(0));
                    o.put("alternatives", alts);
                    call.resolve(o);
                }
                @Override public void onError(int e) {
                    call.reject("Could not hear that", e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed" : "no-speech");
                }
                @Override public void onReadyForSpeech(Bundle b) {}
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float v) {}
                @Override public void onBufferReceived(byte[] b) {}
                @Override public void onEndOfSpeech() {}
                @Override public void onPartialResults(Bundle b) {}
                @Override public void onEvent(int t, Bundle b) {}
            });
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
            i.putExtra(RecognizerIntent.EXTRA_CONFIDENCE_SCORES, true);
            if (Build.VERSION.SDK_INT >= 33) {   // lean towards the words on screen and the shop names
                try {
                    ArrayList<String> hints = new ArrayList<>(call.getArray("hints", new JSArray()).toList());
                    if (!hints.isEmpty()) i.putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, hints);
                } catch (org.json.JSONException ignored) { }
            }
            recognizer.startListening(i);
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> { if (recognizer != null) recognizer.cancel(); });
        call.resolve();
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!ttsReady) { call.reject("Text to speech is not ready", "unavailable"); return; }
        tts.setLanguage(Locale.forLanguageTag(call.getString("lang", "en-IN")));
        String id = Long.toString(System.nanoTime());
        speaking.put(id, call);
        tts.speak(call.getString("text", ""), TextToSpeech.QUEUE_FLUSH, null, id);
    }
}
