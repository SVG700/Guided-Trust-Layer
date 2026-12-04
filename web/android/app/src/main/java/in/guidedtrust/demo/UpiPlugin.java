package in.guidedtrust.demo;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Opens the UPI app for result, so its reply (Status, responseCode, txnId...) comes back to the app to be logged. */
@CapacitorPlugin(name = "Upi")
public class UpiPlugin extends Plugin {

    @PluginMethod
    public void pay(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith("upi://pay")) { call.reject("not a upi://pay link"); return; }
        Intent pay = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        try {
            startActivityForResult(call, Intent.createChooser(pay, "Pay with"), "paid");
        } catch (ActivityNotFoundException e) {
            call.reject("NO_UPI_APP");
        }
    }

    /** Plain open (no result: opening for result made UPI apps decline personal payees), always via the app chooser,
     *  so a payer whose default UPI app fails can pick another one. */
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith("upi://pay")) { call.reject("not a upi://pay link"); return; }
        Intent pay = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        Intent chooser = Intent.createChooser(pay, "Pay with");
        chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(chooser);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("NO_UPI_APP");
        }
    }

    @ActivityCallback
    private void paid(PluginCall call, ActivityResult result) {
        JSObject out = new JSObject();
        out.put("resultCode", result.getResultCode());
        Intent data = result.getData();
        String response = data == null ? null : data.getStringExtra("response");
        JSObject extras = new JSObject();
        Bundle b = data == null ? null : data.getExtras();
        if (b != null) for (String k : b.keySet()) { Object v = b.get(k); extras.put(k, v == null ? null : String.valueOf(v)); }
        out.put("response", response);
        out.put("extras", extras);
        call.resolve(out);
    }
}
