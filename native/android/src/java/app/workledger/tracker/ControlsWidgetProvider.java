package app.workledger.tracker;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;
import org.json.JSONObject;

/**
 * Home screen widget with START / END buttons. It reuses the same
 * workledger://start and workledger://end deep links as the app shortcuts,
 * so MainActivity handles both identically.
 */
public class ControlsWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(
        Context context,
        AppWidgetManager appWidgetManager,
        int[] appWidgetIds
    ) {
        RemoteViews views = buildViews(context);
        for (int id : appWidgetIds) {
            appWidgetManager.updateAppWidget(id, views);
        }
    }

    private RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_controls);

        boolean active = false;
        String statusText = "Ready to clock in";

        SharedPreferences prefs =
            context.getSharedPreferences("workledger_widget", Context.MODE_PRIVATE);
        String raw = prefs.getString("payload", null);
        if (raw != null) {
            try {
                JSONObject data = new JSONObject(raw);
                active = !data.isNull("activeStartLabel");
                statusText = active
                    ? "Working since " + data.optString("activeStartLabel")
                    : "Ready to clock in";
            } catch (Exception ignored) {
                // Corrupt payload — keep the default status
            }
        }

        views.setTextViewText(R.id.widget_controls_status, statusText);
        // Dim the button that is already active
        views.setTextColor(
            R.id.widget_btn_start,
            active ? 0xFF64748B : 0xFF052E16
        );
        views.setTextColor(
            R.id.widget_btn_end,
            active ? 0xFFF1F5F9 : 0xFF64748B
        );

        views.setOnClickPendingIntent(
            R.id.widget_btn_start,
            actionIntent(context, "start", 1)
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_end,
            actionIntent(context, "end", 2)
        );

        // Tap the status line to open the app
        Intent open = new Intent(context, MainActivity.class);
        PendingIntent openPi = PendingIntent.getActivity(
            context,
            0,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_controls_status, openPi);
        return views;
    }

    private PendingIntent actionIntent(Context context, String action, int requestCode) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("workledger://" + action));
        intent.setClass(context, MainActivity.class);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
