package app.workledger.tracker;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * Native source of truth for the clock while the WebView is not running.
 *
 * The web app owns the session history. This class only remembers what the
 * widget / notification buttons did, how much time completed natively while
 * the app was closed, and the last stats payload the web app pushed.
 *
 * Two rules keep the two sides from double counting:
 *
 * 1. Time completed natively is remembered together with the id of the last
 *    command it belongs to. It is only added on top of a payload whose
 *    <code>appliedCommandId</code> is still lower, i.e. a payload that cannot
 *    contain it yet.
 * 2. Once a payload reaches the native <code>last_command_id</code> the web
 *    app has replayed the whole queue, so it becomes the source of truth for
 *    the running clock and the native extras are dropped.
 */
final class ClockState {
    static final String PREFS = "workledger_widget";

    /** Guards every read-modify-write of the fields below. */
    static final Object LOCK = new Object();

    static final String K_PAYLOAD = "payload";
    static final String K_ACTIVE_START = "active_start_ms";
    static final String K_PAUSED_FROM = "paused_from_ms";
    static final String K_COMMANDS = "pending_commands";
    static final String K_LAST_COMMAND_ID = "last_command_id";
    static final String K_EXTRA_TODAY = "extra_today_ms";
    static final String K_EXTRA_TODAY_DAY = "extra_today_day";
    static final String K_EXTRA_WEEK = "extra_week_ms";
    static final String K_EXTRA_WEEK_START = "extra_week_start";
    static final String K_EXTRA_CMD_ID = "extra_cmd_id";
    static final String K_NOTIFICATION_ON = "notification_enabled";

    private ClockState() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // ---------------------------------------------------------------- clock

    static long activeStart(Context c) {
        return prefs(c).getLong(K_ACTIVE_START, 0);
    }

    static void setActiveStart(Context c, long value) {
        prefs(c).edit().putLong(K_ACTIVE_START, value).apply();
    }

    static long pausedFrom(Context c) {
        return prefs(c).getLong(K_PAUSED_FROM, 0);
    }

    static void setPausedFrom(Context c, long value) {
        prefs(c).edit().putLong(K_PAUSED_FROM, value).apply();
    }

    static boolean isWorking(Context c) {
        return activeStart(c) > 0 && pausedFrom(c) == 0;
    }

    // -------------------------------------------------------------- commands

    static long lastCommandId(Context c) {
        return prefs(c).getLong(K_LAST_COMMAND_ID, 0);
    }

    static JSONArray commands(Context c) {
        String raw = prefs(c).getString(K_COMMANDS, null);
        if (raw == null) return new JSONArray();
        try {
            return new JSONArray(raw);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    /** Appends a command to the queue and returns its id. */
    static long enqueue(Context c, String type, long at) {
        SharedPreferences p = prefs(c);
        long id = p.getLong(K_LAST_COMMAND_ID, 0) + 1;
        JSONArray list;
        String raw = p.getString(K_COMMANDS, null);
        try {
            list = raw == null ? new JSONArray() : new JSONArray(raw);
        } catch (Exception e) {
            list = new JSONArray();
        }
        try {
            JSONObject cmd = new JSONObject();
            cmd.put("id", id);
            cmd.put("type", type);
            cmd.put("at", at);
            list.put(cmd);
            // Bounded so an app that is never opened cannot grow this forever.
            while (list.length() > 50) {
                list.remove(0);
            }
        } catch (Exception e) {
            return id;
        }
        p.edit()
            .putString(K_COMMANDS, list.toString())
            .putLong(K_LAST_COMMAND_ID, id)
            .apply();
        return id;
    }

    // ----------------------------------------------------------- native time

    /**
     * Remembers a stretch of work that was closed natively (widget END /
     * PAUSE) so the widgets can show it before the web app has caught up.
     */
    static void addSegment(Context c, long from, long to) {
        if (to <= from) return;
        SharedPreferences p = prefs(c);

        long day = startOfDay(to);
        long weekStart = startOfWeek(to);

        long todayMs = p.getLong(K_EXTRA_TODAY, 0);
        long todayDay = p.getLong(K_EXTRA_TODAY_DAY, 0);
        if (todayDay != day) {
            todayMs = 0;
            todayDay = day;
        }
        todayMs += Math.max(0, to - Math.max(from, day));

        long weekMs = p.getLong(K_EXTRA_WEEK, 0);
        long weekKey = p.getLong(K_EXTRA_WEEK_START, 0);
        if (weekKey != weekStart) {
            weekMs = 0;
            weekKey = weekStart;
        }
        weekMs += Math.max(0, to - Math.max(from, weekStart));

        p.edit()
            .putLong(K_EXTRA_TODAY, todayMs)
            .putLong(K_EXTRA_TODAY_DAY, todayDay)
            .putLong(K_EXTRA_WEEK, weekMs)
            .putLong(K_EXTRA_WEEK_START, weekKey)
            .putLong(K_EXTRA_CMD_ID, lastCommandId(c))
            .apply();
    }

    /**
     * The totals the widgets should display: the last payload's completed time
     * (only if it belongs to the current day / week), plus anything completed
     * natively that the payload cannot contain yet, plus the live part of a
     * running shift.
     *
     * @return <code>{todayMs, weekMs}</code>
     */
    static long[] totals(Context c, long now) {
        long dayStart = startOfDay(now);
        long weekStart = startOfWeek(now);
        SharedPreferences p = prefs(c);

        long extraCmdId = p.getLong(K_EXTRA_CMD_ID, 0);
        long payloadApplied = 0;
        JSONObject data = payload(c);
        if (data != null) {
            payloadApplied = data.optLong("appliedCommandId", 0);
        }
        boolean extrasAreNewer = data == null || extraCmdId > payloadApplied;

        long today = 0;
        long week = 0;

        if (extrasAreNewer) {
            if (p.getLong(K_EXTRA_TODAY_DAY, 0) == dayStart) {
                today += p.getLong(K_EXTRA_TODAY, 0);
            }
            if (p.getLong(K_EXTRA_WEEK_START, 0) == weekStart) {
                week += p.getLong(K_EXTRA_WEEK, 0);
            }
        }

        if (data != null) {
            // A payload from a previous day / week must not leak into this one.
            if (data.optLong("todayStartMs", -1) == dayStart) {
                today += data.optLong("todayCompletedMs", 0);
            }
            if (data.optLong("weekStartMs", -1) == weekStart) {
                week += data.optLong("weekCompletedMs", 0);
            }
        }

        long active = activeStart(c);
        if (isWorking(c)) {
            today += Math.max(0, now - Math.max(active, dayStart));
            week += Math.max(0, now - Math.max(active, weekStart));
        }
        return new long[] { today, week };
    }

    /**
     * Applies a payload pushed by the web app. Native keeps control until the
     * payload proves it has replayed every command, so a push that is still
     * behind the queue cannot wipe a fresh clock-in.
     */
    static void applyPayload(Context c, JSONObject data) {
        prefs(c).edit().putString(K_PAYLOAD, data.toString()).apply();

        long applied = data.optLong("appliedCommandId", 0);
        if (applied < lastCommandId(c)) return;

        setActiveStart(c, data.optLong("activeStartMs", 0));
        setPausedFrom(c, data.optLong("pausedFromMs", 0));

        SharedPreferences p = prefs(c);
        if (p.getLong(K_EXTRA_CMD_ID, 0) <= applied) {
            p.edit()
                .putLong(K_EXTRA_TODAY, 0)
                .putLong(K_EXTRA_TODAY_DAY, 0)
                .putLong(K_EXTRA_WEEK, 0)
                .putLong(K_EXTRA_WEEK_START, 0)
                .putLong(K_EXTRA_CMD_ID, 0)
                .apply();
        }
    }

    static JSONObject payload(Context c) {
        String raw = prefs(c).getString(K_PAYLOAD, null);
        if (raw == null) return null;
        try {
            return new JSONObject(raw);
        } catch (Exception e) {
            return null;
        }
    }

    // ---------------------------------------------------------- notification

    static boolean notificationEnabled(Context c) {
        return prefs(c).getBoolean(K_NOTIFICATION_ON, true);
    }

    static void setNotificationEnabled(Context c, boolean enabled) {
        prefs(c).edit().putBoolean(K_NOTIFICATION_ON, enabled).apply();
    }

    // ------------------------------------------------------------ presentation

    /**
     * @param idleText shown when nothing is running and no payload arrived yet
     */
    static String statusText(Context c, long now, String idleText) {
        if (isWorking(c)) {
            return "Working since " + label(activeStart(c));
        }
        long paused = pausedFrom(c);
        if (paused > 0) {
            return "On break since " + label(paused);
        }
        return payload(c) != null ? "Not working" : idleText;
    }

    /**
     * One compact line with the daily / weekly goal progress, or an empty
     * string when no goal is configured (0 hides it) or nothing was pushed yet.
     */
    static String goalText(Context c, long now) {
        JSONObject data = payload(c);
        if (data == null) return "";

        long daily = data.optLong("dailyTargetMs", 0);
        long weekly = data.optLong("weeklyTargetMs", 0);
        if (daily <= 0 && weekly <= 0) return "";

        long[] totals = totals(c, now);
        StringBuilder sb = new StringBuilder();
        if (daily > 0) appendGoal(sb, "Day", totals[0], daily);
        if (weekly > 0) {
            if (sb.length() > 0) sb.append("  ·  ");
            appendGoal(sb, "Week", totals[1], weekly);
        }
        return sb.toString();
    }

    private static void appendGoal(StringBuilder sb, String label, long done, long target) {
        sb.append(label).append(' ');
        if (done >= target) {
            sb.append("goal met");
        } else {
            sb.append(StatsWidgetProvider.formatDuration(target - done)).append(" left");
        }
    }

    /** Local midnight of the day that contains <code>now</code>. */
    static long startOfDay(long now) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    /**
     * Midnight of the Saturday that starts the week containing <code>now</code>.
     * Weeks run Saturday → Friday, matching the web app.
     */
    static long startOfWeek(long now) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        // Calendar.SUNDAY == 1 … Calendar.SATURDAY == 7, Saturday must map to 0.
        int daysSinceSaturday = cal.get(Calendar.DAY_OF_WEEK) % 7;
        cal.add(Calendar.DAY_OF_MONTH, -daysSinceSaturday);
        return cal.getTimeInMillis();
    }

    /** "09:15" for the given epoch milliseconds, in the device time zone. */
    static String label(long epochMs) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(epochMs);
        int hour = cal.get(Calendar.HOUR_OF_DAY);
        int minute = cal.get(Calendar.MINUTE);
        return (hour < 10 ? "0" : "") + hour + ":" + (minute < 10 ? "0" : "") + minute;
    }
}
