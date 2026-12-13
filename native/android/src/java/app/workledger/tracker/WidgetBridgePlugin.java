package app.workledger.tracker;

import android.Manifest;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;

/**
 * Bridge between the web app and the native clock layer.
 *
 * The web app pushes stats (<code>refresh</code>) and pulls back the clock
 * actions that were pressed on the widget / notification while it was closed
 * (<code>pullCommands</code>). It also owns the live notification switch and
 * the Android 13+ notification permission prompt.
 */
@CapacitorPlugin(
    name = "WidgetBridge",
    permissions = {
        @Permission(
            strings = { Manifest.permission.POST_NOTIFICATIONS },
            alias = "notifications"
        )
    }
)
public class WidgetBridgePlugin extends Plugin {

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

        synchronized (ClockState.LOCK) {
            ClockState.applyPayload(context, data);
        }
        pushWidgets(context);
        NotificationHelper.update(context);
        call.resolve();
    }

    @PluginMethod
    public void pullCommands(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.reject("No context available");
            return;
        }

        JSONArray commands;
        long lastCommandId;
        synchronized (ClockState.LOCK) {
            commands = ClockState.commands(context);
            lastCommandId = ClockState.lastCommandId(context);
        }

        JSObject result = new JSObject();
        result.put("commands", commands);
        result.put("lastCommandId", lastCommandId);
        call.resolve(result);
    }

    @PluginMethod
    public void setNotificationEnabled(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.reject("No context available");
            return;
        }

        Boolean enabled = call.getBoolean("enabled", true);
        ClockState.setNotificationEnabled(context, enabled == null || enabled);
        NotificationHelper.update(context);
        call.resolve();
    }

    /** Opens a link in the phone's browser (used to download an update). */
    @PluginMethod
    public void openUrl(PluginCall call) {
        Context context = getContext();
        String url = call.getString("url");
        if (context == null) {
            call.reject("No context available");
            return;
        }
        if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) {
            call.reject("Invalid URL");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open browser", e);
        }
    }

    /** Asks for the Android 13+ notification permission and reports the result. */    @PluginMethod
    public void ensureNotificationPermission(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.reject("No context available");
            return;
        }

        if (Build.VERSION.SDK_INT < 33) {
            resolveGranted(call);
            return;
        }
        if (context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED) {
            resolveGranted(call);
            return;
        }

        PermissionState state = getPermissionState("notifications");
        if (state == PermissionState.GRANTED) {
            resolveGranted(call);
            return;
        }

        requestPermissionForAlias("notifications", call, "notificationsPermissionCallback");
    }

    @PermissionCallback
    private void notificationsPermissionCallback(PluginCall call) {
        Context context = getContext();
        if (context != null) {
            NotificationHelper.update(context);
        }
        resolveGranted(call);
    }

    private void resolveGranted(PluginCall call) {
        Context context = getContext();
        JSObject result = new JSObject();
        result.put("granted", context != null && NotificationHelper.canPost(context));
        call.resolve(result);
    }

    /** Redraws both home screen widgets from the current native clock state. */
    static void pushWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        pushUpdate(context, manager, StatsWidgetProvider.class);
        pushUpdate(context, manager, ControlsWidgetProvider.class);
    }

    private static void pushUpdate(Context context, AppWidgetManager manager, Class<?> provider) {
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
