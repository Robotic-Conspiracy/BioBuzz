package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.hardware.HardwareMap;

/**
 * Hardware lookups that do not crash when a device is missing.
 * A test bot without some motors or servos still runs the same OpModes; the missing parts are
 * skipped. On the full robot every lookup succeeds, so behavior is unchanged.
 */
public final class Hardware {

    private Hardware() {
    }

    /** A lookup that may fail because the device is not in the robot config. */
    interface Lookup<T> {
        T get();
    }

    /** Runs the lookup, turning a missing-device exception into null. */
    static <T> T orNull(Lookup<T> lookup) {
        try {
            return lookup.get();
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Returns the device, or null when it is not in the robot config. */
    public static <T> T optional(HardwareMap map, Class<? extends T> type, String name) {
        if (map == null) return null;
        return orNull(() -> map.get(type, name));
    }

    /** Returns the first voltage sensor, or null when the hub does not report one. */
    public static <T> T firstOrNull(Iterable<T> devices) {
        if (devices == null) return null;
        for (T device : devices) return device;
        return null;
    }
}
