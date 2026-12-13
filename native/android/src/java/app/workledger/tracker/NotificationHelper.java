package app.workledger.tracker;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

/**
 * The live notification: a small always-current readout of the clock with a
 * single action button (STOP while working, START while idle or on a break).
 *
 * It is posted / refreshed by the same events that refresh the widgets, so it
 * stays accurate even when the app has never been opened since install.
 */
final class NotificationHelper {
    private static final String CHANNEL_ID = "workledger_clock";
    private static final int NOTIFICATION_ID = 42;

    private NotificationHelper() {}

    static void update(Context context) {
        if (context == null) return;

        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        if (!ClockState.notificationEnabled(context) || !canPost(context)) {
            manager.cancel(NOTIFICATION_ID);
            return;
        }

        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Clock status",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Shows whether the WorkLedger clock is running");
            channel.setShowBadge(false);
            manager.createNotificationChannel(channel);
        }

        long now = System.currentTimeMillis();
        boolean working = ClockState.isWorking(context);
        long[] totals = ClockState.totals(context, now);

        String status = ClockState.statusText(context, now, "WorkLedger is ready");
        String summary = "Today " + StatsWidgetProvider.formatDuration(totals[0])
            + "  ·  Week " + StatsWidgetProvider.formatDuration(totals[1]);
        String goals = ClockState.goalText(context, now);
        String bigText = status + "\n" + summary
            + (goals.isEmpty() ? "" : "\n" + goals);

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            builder = new Notification.Builder(context, CHANNEL_ID);
        } else {
            builder = legacyBuilder(context);
        }

        builder
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("WorkLedger · " + status)
            .setContentText(summary)
            .setStyle(new Notification.BigTextStyle().bigText(bigText))
            .setContentIntent(openAppIntent(context))
            .setShowWhen(false)
            .setOnlyAlertOnce(true)
            .setOngoing(working || ClockState.pausedFrom(context) > 0);

        if (working) {
            builder.addAction(
                actionIcon(),
                "STOP",
                actionIntent(context, ClockActionReceiver.ACTION_END)
            );
        } else {
            builder.addAction(
                actionIcon(),
                "START",
                actionIntent(context, ClockActionReceiver.ACTION_START)
            );
        }

        manager.notify(NOTIFICATION_ID, builder.build());
    }

    @SuppressWarnings("deprecation")
    private static Notification.Builder legacyBuilder(Context context) {
        Notification.Builder builder = new Notification.Builder(context);
        builder.setPriority(Notification.PRIORITY_LOW);
        return builder;
    }

    private static int actionIcon() {
        return R.mipmap.ic_launcher;
    }

    private static PendingIntent openAppIntent(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent actionIntent(Context context, String action) {
        Intent intent = new Intent(context, ClockActionReceiver.class);
        intent.setAction(action);
        return PendingIntent.getBroadcast(
            context,
            action.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    /** Notifications need the POST_NOTIFICATIONS runtime grant on Android 13+. */
    static boolean canPost(Context context) {
        if (Build.VERSION.SDK_INT >= 33) {
            if (context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        return manager == null || manager.areNotificationsEnabled();
    }
}
