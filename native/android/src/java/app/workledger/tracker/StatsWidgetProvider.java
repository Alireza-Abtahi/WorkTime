package app.workledger.tracker;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import org.json.JSONObject;

/**
 * Home screen widget showing today's and this week's working hours plus
 * the current clock-in status. Tapping it opens WorkLedger.
 */
public class StatsWidgetProvider extends AppWidgetProvider {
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
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_stats);

        long todayMs = 0;
        long weekMs = 0;
        String statusText = "Open WorkLedger once";

        SharedPreferences prefs =
            context.getSharedPreferences("workledger_widget", Context.MODE_PRIVATE);
        String raw = prefs.getString("payload", null);
        if (raw != null) {
            try {
                JSONObject data = new JSONObject(raw);
                long activeStartMs = data.optLong("activeStartMs", 0);
                long todayStartMs = data.optLong("todayStartMs", 0);
                long weekStartMs = data.optLong("weekStartMs", 0);
                todayMs = data.optLong("todayCompletedMs", 0);
                weekMs = data.optLong("weekCompletedMs", 0);

                // Keep counting a running session live, even between app pushes
                if (activeStartMs > 0) {
                    long now = System.currentTimeMillis();
                    todayMs += Math.max(0, now - Math.max(activeStartMs, todayStartMs));
                    weekMs += Math.max(0, now - Math.max(activeStartMs, weekStartMs));
                }

                boolean active = !data.isNull("activeStartLabel");
                statusText = active
                    ? "Working since " + data.optString("activeStartLabel")
                    : "Not working";
            } catch (Exception ignored) {
                // Corrupt payload — show the fallback status
            }
        }

        views.setTextViewText(R.id.widget_today, formatDuration(todayMs));
        views.setTextViewText(R.id.widget_week, formatDuration(weekMs));
        views.setTextViewText(R.id.widget_status, statusText);

        Intent open = new Intent(context, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            0,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_stats_root, pi);
        return views;
    }

    static String formatDuration(long ms) {
        long totalMinutes = Math.max(0, ms) / 60000;
        long hours = totalMinutes / 60;
        long minutes = totalMinutes % 60;
        return hours + "h " + (minutes < 10 ? "0" : "") + minutes + "m";
    }
}
