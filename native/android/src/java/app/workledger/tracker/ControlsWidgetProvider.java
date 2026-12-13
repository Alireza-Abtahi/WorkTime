package app.workledger.tracker;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/**
 * Home screen widget with START / END buttons.
 *
 * The buttons talk straight to {@link ClockActionReceiver}: the clock action
 * is recorded natively and the widget redraws itself right away. The app is
 * never launched, so the user's home screen stays where it is; the web app
 * picks the action up the next time it opens. Only the status line opens
 * WorkLedger.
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

        long now = System.currentTimeMillis();
        boolean working = ClockState.isWorking(context);
        boolean onBreak = !working && ClockState.pausedFrom(context) > 0;
        boolean idle = !working && !onBreak;

        views.setTextViewText(
            R.id.widget_controls_status,
            ClockState.statusText(context, now, "Ready to clock in")
        );

        // Today's total, so the widget is useful without opening the app.
        long[] totals = ClockState.totals(context, now);
        views.setTextViewText(
            R.id.widget_controls_today,
            "Today " + StatsWidgetProvider.formatDuration(totals[0])
        );

        // START doubles as RESUME while a break is running.
        views.setTextViewText(R.id.widget_btn_start, onBreak ? "RESUME" : "START");
        views.setTextColor(
            R.id.widget_btn_start,
            working ? 0xFF64748B : 0xFF052E16
        );
        views.setTextColor(
            R.id.widget_btn_end,
            idle ? 0xFF64748B : 0xFFF1F5F9
        );

        views.setOnClickPendingIntent(
            R.id.widget_btn_start,
            actionIntent(context, ClockActionReceiver.ACTION_START, 1)
        );
        views.setOnClickPendingIntent(
            R.id.widget_btn_end,
            actionIntent(context, ClockActionReceiver.ACTION_END, 2)
        );

        // Tap the status line to open WorkLedger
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
        Intent intent = new Intent(context, ClockActionReceiver.class);
        intent.setAction(action);
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
