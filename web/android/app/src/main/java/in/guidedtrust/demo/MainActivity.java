package in.guidedtrust.demo;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpiPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Phone font scale would inflate every text box past its card; the app has its own text-size setting.
        getBridge().getWebView().getSettings().setTextZoom(100);
    }
}
