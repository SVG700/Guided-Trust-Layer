package in.guidedtrust.demo;

import android.os.Bundle;
import android.graphics.Color;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpiPlugin.class);
        registerPlugin(CallContextPlugin.class);
        registerPlugin(ApproverKeyPlugin.class);
        registerPlugin(VoicePlugin.class);
        super.onCreate(savedInstanceState);
        // The payer app is always dark glass: keep the status and navigation icons light even when the phone is in light mode.
        EdgeToEdge.enable(this, SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT));
        // Phone font scale would inflate every text box past its card; the app has its own text-size setting.
        getBridge().getWebView().getSettings().setTextZoom(100);
    }
}
