package app.workledger.tracker;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Receives the latest WorkLedger stats from the web app and pushes them
 * to the home screen widgets (stats + start/end controls).
 */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    private static final String PREFS_NAME = "workledger_widget";
    private static final String KEY_PAYLOAD = "payload";

    @PluginMethod
    public void refresh(PluginCall call) {
        JSObject data = call.getObject("data");
        if (data == null) {
            call.reject("Missing widget data");
            return;
        }

        Context context = getContext();
        if (context == null) {
            call.reject("No context available");
            return;
        }

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_PAYLOAD, data.toString()).apply();

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        pushUpdate(context, manager, StatsWidgetProvider.class);
        pushUpdate(context, manager, ControlsWidgetProvider.class);
        call.resolve();
    }

    private void pushUpdate(Context context, AppWidgetManager manager, Class<?> provider) {
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, provider));
        if (ids == null || ids.length == 0) {
            return;
        }
        Intent intent = new Intent(context, provider);
        intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        context.sendBroadcast(intent);
    }
}
