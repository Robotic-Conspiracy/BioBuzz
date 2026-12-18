package org.firstinspires.ftc.teamcode.web;

import android.content.Context;
import android.content.SharedPreferences;

import org.firstinspires.ftc.teamcode.StaticData;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Describes and edits every {@link StaticData} tunable.
 * Web requests only queue changes; {@link #drain()} applies them on the OpMode thread at the top
 * of the loop, so hardware is never touched from a socket thread.
 */
public final class Settings {
    private Settings() {
    }

    public static final class Def {
        public final String key;
        public final String label;
        public final String category;
        public final String unit;
        public final double min, max, step, def;
        public final boolean risky;
        public final boolean integer;

        Def(String key, String label, String category, String unit,
            double min, double max, double step, boolean risky, boolean integer) {
            this.key = key;
            this.label = label;
            this.category = category;
            this.unit = unit;
            this.min = min;
            this.max = max;
            this.step = step;
            this.risky = risky;
            this.integer = integer;
            this.def = defaultOf(key);
        }
    }

    // same ranges as StaticData.restoreTuning
    private static final List<Def> DEFS = Arrays.asList(
            new Def("P", "Launcher PID P", "Launcher", "ticks/s per tick", 0, 2000, 1, true, false),
            new Def("I", "Launcher PID I", "Launcher", "", 0, 100, 0.05, true, false),
            new Def("D", "Launcher PID D", "Launcher", "", 0, 100, 0.05, true, false),
            new Def("F", "Launcher PID F", "Launcher", "", -100, 100, 0.05, true, false),
            new Def("LAUNCHER_TARGET_VELOCITY", "Launcher target", "Launcher", "ticks/s", 1, 6000, 10, true, true),
            new Def("LAUNCHER_REVERSE_VELOCITY", "Launcher reverse", "Launcher", "ticks/s", -6000, 6000, 10, true, true),
            new Def("LAUNCHER_TARGET_TOLERANCE", "Launcher tolerance", "Launcher", "ticks/s", 0, 500, 1, true, true),
            new Def("WINDMILL_POWER", "Feeder power", "Intake & feeder", "", -1, 1, 0.01, true, false),
            new Def("DRIVE_POWER_SCALE", "Drive power cap", "Drive", "0-1", 0, 1, 0.01, true, false),
            new Def("DRIVE_DEADZONE", "Stick deadzone", "Drive", "0-1", 0, 0.9, 0.01, false, false),
            new Def("AUTO_SHOOT_VELOCITY", "Auto shoot speed", "Auto", "ticks/s", 1, 6000, 10, true, true),
            new Def("AUTO_SHOOT_TOLERANCE", "Auto shoot tolerance", "Auto", "ticks/s", 0, 500, 1, true, true),
            new Def("AUTO_WINDMILL_POWER", "Auto feeder power", "Auto", "", -1, 1, 0.01, true, false),
            new Def("AUTO_SHOOT_TIME_S", "Auto shoot time", "Auto", "s", 0, 30, 0.1, false, false),
            new Def("AUTO_INTAKE_TIME_S", "Auto intake time", "Auto", "s", 0, 30, 0.1, false, false),
            new Def("AUTO_START_DELAY_S", "Auto start delay", "Auto", "s", 0, 30, 0.5, false, false)
    );

    private static final Map<String, Def> BY_KEY = new LinkedHashMap<>();
    private static final Map<String, Double> PENDING = new ConcurrentHashMap<>();
    private static volatile Context appContext;

    static {
        for (Def def : DEFS) BY_KEY.put(def.key, def);
    }

    static void init(Context context) {
        appContext = context.getApplicationContext();
    }

    public static List<Def> all() {
        return DEFS;
    }

    public static Def def(String key) {
        return BY_KEY.get(key);
    }

    private static double defaultOf(String key) {
        try {
            Field f = StaticData.class.getDeclaredField("DEF_" + key);
            f.setAccessible(true);
            return f.getDouble(null);
        } catch (ReflectiveOperationException e) {
            return 0;
        }
    }

    public static double value(String key) {
        try {
            Field f = StaticData.class.getDeclaredField(key);
            return f.getDouble(null);
        } catch (ReflectiveOperationException e) {
            return 0;
        }
    }

    private static void write(String key, double value) {
        try {
            Field f = StaticData.class.getDeclaredField(key);
            if (f.getType() == int.class) {
                f.setInt(null, (int) Math.round(value));
            } else {
                f.setDouble(null, value);
            }
        } catch (ReflectiveOperationException e) {
            throw new IllegalArgumentException("unknown setting " + key);
        }
    }

    /** Validates and queues changes. Returns an error message, or null when all were accepted. */
    public static synchronized String queue(Map<String, Object> values) {
        if (values == null || values.isEmpty()) return "no values";
        Map<String, Double> accepted = new LinkedHashMap<>();
        for (Map.Entry<String, Object> entry : values.entrySet()) {
            Def def = BY_KEY.get(entry.getKey());
            if (def == null) return "unknown setting " + entry.getKey();
            if (!(entry.getValue() instanceof Number)) return def.key + " must be a number";
            double v = ((Number) entry.getValue()).doubleValue();
            if (Double.isNaN(v) || Double.isInfinite(v)) return def.key + " must be a number";
            if (v < def.min || v > def.max) {
                return def.label + " must be between " + def.min + " and " + def.max + " " + def.unit;
            }
            if (def.integer) v = Math.round(v);
            accepted.put(def.key, v);
        }
        PENDING.putAll(accepted);
        return null;
    }

    /** Applies queued changes on the OpMode loop thread and saves them to prefs. */
    public static void drain() {
        if (PENDING.isEmpty()) return;
        Map<String, Double> changes = new LinkedHashMap<>();
        for (String key : PENDING.keySet()) {
            Double v = PENDING.remove(key);
            if (v != null) changes.put(key, v);
        }
        if (changes.isEmpty()) return;
        for (Map.Entry<String, Double> entry : changes.entrySet()) {
            Def def = BY_KEY.get(entry.getKey());
            double v = entry.getValue();
            if (def == null) continue;
            write(def.key, v);
        }
        Context context = appContext;
        if (context != null) {
            SharedPreferences prefs = context.getSharedPreferences("biobuzz", Context.MODE_PRIVATE);
            StaticData.saveTuning(prefs);
        }
    }

    /** JSON used by tests and the API: list of descriptors with current values. */
    public static String toJson(boolean includeDescriptors) {
        StringBuilder sb = new StringBuilder("{\"settings\":[");
        boolean first = true;
        for (Def def : DEFS) {
            if (!first) sb.append(',');
            first = false;
            double value = value(def.key);
            sb.append("{\"key\":").append(Json.escape(def.key))
                    .append(",\"label\":").append(Json.escape(def.label))
                    .append(",\"category\":").append(Json.escape(def.category))
                    .append(",\"unit\":").append(Json.escape(def.unit))
                    .append(",\"min\":").append(Json.finite(def.min))
                    .append(",\"max\":").append(Json.finite(def.max))
                    .append(",\"step\":").append(Json.finite(def.step))
                    .append(",\"default\":").append(Json.finite(def.def))
                    .append(",\"risky\":").append(def.risky)
                    .append(",\"integer\":").append(def.integer)
                    .append(",\"pending\":").append(PENDING.containsKey(def.key))
                    .append(",\"value\":").append(Json.finite(value))
                    .append('}');
        }
        sb.append("]}");
        return sb.toString();
    }

    /** Keys of {@link StaticData} public static non-final numeric fields, for coverage tests. */
    public static List<String> tunableFields() {
        List<String> keys = new ArrayList<>();
        for (Field f : StaticData.class.getDeclaredFields()) {
            int m = f.getModifiers();
            if (!Modifier.isStatic(m) || !Modifier.isPublic(m) || Modifier.isFinal(m)) continue;
            Class<?> t = f.getType();
            if (t == double.class || t == int.class) keys.add(f.getName());
        }
        return keys;
    }
}
