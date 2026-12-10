package app.workledger.tracker;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Handles the clock buttons that must never open the app: the home screen
 * widget START / END buttons and the live notification action.
 *
 * Everything is recorded natively (a queued command plus the running clock),
 * the widgets and the notification are redrawn immediately, and the web app
 * replays the queue the next time it opens.
 */
public class ClockActionReceiver extends BroadcastReceiver {
    public static final String ACTION_START = "app.workledger.tracker.action.START";
    public static final String ACTION_END = "app.workledger.tracker.action.END";
    public static final String ACTION_PAUSE = "app.workledger.tracker.action.PAUSE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        long now = System.currentTimeMillis();

        synchronized (ClockState.LOCK) {
            if (ACTION_START.equals(action)) {
                if (!ClockState.isWorking(context)) {
                    // Idle → clock in, on break → the break becomes a gap.
                    ClockState.setPausedFrom(context, 0);
                    ClockState.setActiveStart(context, now);
                    ClockState.enqueue(context, "start", now);
                }
            } else if (ACTION_END.equals(action)) {
                long active = ClockState.activeStart(context);
                if (active > 0) {
                    ClockState.addSegment(context, active, now);
                    ClockState.setActiveStart(context, 0);
                }
                ClockState.setPausedFrom(context, 0);
                ClockState.enqueue(context, "end", now);
            } else if (ACTION_PAUSE.equals(action)) {
                if (ClockState.isWorking(context)) {
                    ClockState.addSegment(context, ClockState.activeStart(context), now);
                    ClockState.setActiveStart(context, 0);
                    ClockState.setPausedFrom(context, now);
                    ClockState.enqueue(context, "pause", now);
                }
            } else {
                return;
            }
        }

        WidgetBridgePlugin.pushWidgets(context);
        NotificationHelper.update(context);
    }
}
