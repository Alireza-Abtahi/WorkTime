package app.workledger.tracker;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/**
 * Home screen widget showing today's and this week's working hours plus
 * the current clock-in status. Tapping it opens WorkLedger.
 *
 * The numbers come from {@link ClockState}, which merges the last stats
 * payload pushed by the web app with anything completed natively while the
 * app was closed, and keeps a running shift ticking live.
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
        // The launcher refreshes widgets after a reboot, which is also the
        // moment the live notification needs to come back.
        NotificationHelper.update(context);
    }

    private RemoteViews buildViews(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_stats);

        long now = System.currentTimeMillis();
        long[] totals = ClockState.totals(context, now);

        views.setTextViewText(R.id.widget_today, formatDuration(totals[0]));
        views.setTextViewText(R.id.widget_week, formatDuration(totals[1]));
        views.setTextViewText(
            R.id.widget_status,
            ClockState.statusText(context, now, "Open WorkLedger once")
        );

        String goals = ClockState.goalText(context, now);
        if (goals.isEmpty()) {
            views.setViewVisibility(R.id.widget_goal, android.view.View.GONE);
        } else {
            views.setViewVisibility(R.id.widget_goal, android.view.View.VISIBLE);
            views.setTextViewText(R.id.widget_goal, goals);
        }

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
