package in.guidedtrust.demo;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

/** Sandbox UPI: a second app in the same APK, a demo UPI app with a pretend bank account (no real money).
 *  It answers upi://pay links, so Android lists it beside GPay and PhonePe; the web app sees this activity
 *  through Upi.launchInfo() and shows the Sandbox UPI screens instead of Guided Trust. */
public class SandboxUpiActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpiPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getBridge().getWebView().getSettings().setTextZoom(100);
    }
}
