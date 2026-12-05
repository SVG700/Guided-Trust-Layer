package in.guidedtrust.demo;

import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.util.concurrent.Executor;

/**
 * The trusted person's approval key. A P-256 key made inside the Android Keystore (hardware-backed where the phone has
 * it) that can sign only right after a strong fingerprint or face check. The private key never leaves the phone;
 * the server gets the public key once and then checks signatures over its one-time challenges.
 */
@CapacitorPlugin(name = "ApproverKey")
public class ApproverKeyPlugin extends Plugin {
    private static final int FLAGS = Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP;

    @PluginMethod
    public void enroll(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) { call.reject("Fingerprint approval needs Android 11 or newer"); return; }
        String alias = call.getString("alias", "");
        try {
            KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore");
            g.initialize(new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
                    .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                    .setDigests(KeyProperties.DIGEST_SHA256)
                    .setUserAuthenticationRequired(true)
                    .setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG) // every signature needs a fresh check
                    .setInvalidatedByBiometricEnrollment(true) // a newly added fingerprint kills the key
                    .build());
            KeyPair kp = g.generateKeyPair();
            JSObject o = new JSObject();
            o.put("publicKey", Base64.encodeToString(kp.getPublic().getEncoded(), Base64.NO_WRAP)); // X.509 SubjectPublicKeyInfo
            call.resolve(o);
        } catch (Exception e) {
            call.reject("Add a fingerprint or face in the phone's Settings first (" + e.getClass().getSimpleName() + ")");
        }
    }

    @PluginMethod
    public void sign(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) { call.reject("Fingerprint approval needs Android 11 or newer"); return; }
        byte[] challenge;
        Signature sig;
        try {
            challenge = Base64.decode(call.getString("challenge", ""), FLAGS);
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            PrivateKey key = (PrivateKey) ks.getKey(call.getString("alias", ""), null);
            if (key == null) { call.reject("No approval key on this phone: set it up again"); return; }
            sig = Signature.getInstance("SHA256withECDSA");
            sig.initSign(key);
        } catch (KeyPermanentlyInvalidatedException e) {
            call.reject("Fingerprints changed on this phone, so its approval key was cancelled: set it up again");
            return;
        } catch (Exception e) {
            call.reject("Approval key error: " + e.getMessage());
            return;
        }
        Executor main = ContextCompat.getMainExecutor(getContext());
        BiometricPrompt prompt = new BiometricPrompt.Builder(getContext())
                .setTitle(call.getString("title", "Approve this payment"))
                .setSubtitle(call.getString("subtitle", ""))
                .setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .setNegativeButton("Cancel", main, (d, w) -> call.reject("Fingerprint cancelled. Nothing was approved.", "NotAllowedError"))
                .build();
        prompt.authenticate(new BiometricPrompt.CryptoObject(sig), new CancellationSignal(), main,
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                        try {
                            Signature s = result.getCryptoObject().getSignature();
                            s.update(challenge);
                            JSObject o = new JSObject();
                            o.put("signature", Base64.encodeToString(s.sign(), FLAGS));
                            call.resolve(o);
                        } catch (Exception e) {
                            call.reject("Could not sign: " + e.getMessage());
                        }
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence msg) {
                        call.reject(msg + ". Nothing was approved.", "NotAllowedError");
                    }
                });
    }
}
