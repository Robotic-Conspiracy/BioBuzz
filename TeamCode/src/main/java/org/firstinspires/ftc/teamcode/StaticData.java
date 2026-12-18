package org.firstinspires.ftc.teamcode;

import android.content.SharedPreferences;

import com.pedropathing.math.Pose;
import com.qualcomm.robotcore.hardware.DcMotor;
import com.qualcomm.robotcore.hardware.DcMotorSimple;

/**
 * Hardware names and tuning values shared by teleop and auto.
 * Tunables are non-final static fields so they can be edited from the Driver Station or saved prefs.
 */
public class StaticData {
    // code defaults for the saved tuning
    private static final double DEF_P = 600;
    private static final double DEF_I = 1.3;
    private static final double DEF_D = 1.5;
    private static final double DEF_F = 0;
    private static final int DEF_LAUNCHER_TARGET_VELOCITY = 1160;
    private static final int DEF_LAUNCHER_REVERSE_VELOCITY = -200;
    private static final int DEF_LAUNCHER_TARGET_TOLERANCE = 30;
    private static final double DEF_WINDMILL_POWER = 1.0;
    private static final int DEF_AUTO_SHOOT_VELOCITY = 1160;
    private static final int DEF_AUTO_SHOOT_TOLERANCE = 20;
    private static final double DEF_AUTO_WINDMILL_POWER = 0.5;
    private static final double DEF_AUTO_SHOOT_TIME_S = 5.0;
    private static final double DEF_AUTO_INTAKE_TIME_S = 3.0;
    private static final double DEF_AUTO_START_DELAY_S = 10.0;
    private static final double DEF_DRIVE_POWER_SCALE = 1.0;
    private static final double DEF_DRIVE_DEADZONE = 0.1;
    private static final boolean DEF_RED_TEAM = false;

    // launcher PID and teleop speeds
    public static double P = DEF_P;
    public static double I = DEF_I;
    public static double D = DEF_D;
    public static double F = DEF_F;
    public static int LAUNCHER_TARGET_VELOCITY = DEF_LAUNCHER_TARGET_VELOCITY; // about 2625 RPM
    public static int LAUNCHER_REVERSE_VELOCITY = DEF_LAUNCHER_REVERSE_VELOCITY;
    public static int LAUNCHER_TARGET_TOLERANCE = DEF_LAUNCHER_TARGET_TOLERANCE;
    public static double WINDMILL_POWER = DEF_WINDMILL_POWER;

    // auto speeds and timers
    public static int AUTO_SHOOT_VELOCITY = DEF_AUTO_SHOOT_VELOCITY;
    public static int AUTO_SHOOT_TOLERANCE = DEF_AUTO_SHOOT_TOLERANCE;
    public static double AUTO_WINDMILL_POWER = DEF_AUTO_WINDMILL_POWER;
    public static double AUTO_SHOOT_TIME_S = DEF_AUTO_SHOOT_TIME_S;
    public static double AUTO_INTAKE_TIME_S = DEF_AUTO_INTAKE_TIME_S;
    public static double AUTO_START_DELAY_S = DEF_AUTO_START_DELAY_S;

    // drive speed cap and stick deadzone
    public static double DRIVE_POWER_SCALE = DEF_DRIVE_POWER_SCALE;
    public static double DRIVE_DEADZONE = DEF_DRIVE_DEADZONE;

    // alliance side for the B-button hive shot; false = blue, true = red
    public static boolean RED_TEAM = DEF_RED_TEAM;

    // hardware names and directions (must match the robot config)
    public static final String LAUNCHER_NAME = "launcher";
    public static final DcMotor.RunMode LAUNCHER_RUN_MODE = DcMotor.RunMode.RUN_USING_ENCODER;

    public static final String LEFT_FRONT_NAME = "left_front_drive";
    public static final String RIGHT_FRONT_NAME = "right_front_drive";
    public static final String LEFT_BACK_NAME = "left_back_drive";
    public static final String RIGHT_BACK_NAME = "right_back_drive";
    public static final DcMotorSimple.Direction LEFT_FRONT_DIRECTION = DcMotorSimple.Direction.REVERSE;
    public static final DcMotorSimple.Direction RIGHT_FRONT_DIRECTION = DcMotorSimple.Direction.FORWARD;
    public static final DcMotorSimple.Direction LEFT_BACK_DIRECTION = DcMotorSimple.Direction.REVERSE;
    public static final DcMotorSimple.Direction RIGHT_BACK_DIRECTION = DcMotorSimple.Direction.FORWARD;

    public static final String INTAKE_NAME = "intake";
    public static final String WINDMILL_SERVO_NAME = "windmillServo";
    public static final String FLOWER_INTAKE_SERVO_NAME = "flower_intake";
    public static final DcMotorSimple.Direction INTAKE_DIRECTION = DcMotorSimple.Direction.REVERSE;
    public static final DcMotor.ZeroPowerBehavior INTAKE_ZERO_POWER_BEHAVIOR = DcMotor.ZeroPowerBehavior.BRAKE;

    public static final String PINPOINT_NAME = "pinpoint";

    // shared between auto and other code
    public static Pose currentPose;

    public static final double extendedPosition = 0;
    public static final double foldedPosition = 0.6;

    /*
     * Bring back saved tuning from the robot. Anything missing or out of range keeps the default.
     */
    public static void restoreTuning(SharedPreferences p) {
        try {
            P = restoreDouble(p, "P", DEF_P, 0, 2000);
            I = restoreDouble(p, "I", DEF_I, 0, 100);
            D = restoreDouble(p, "D", DEF_D, 0, 100);
            F = restoreDouble(p, "F", DEF_F, -100, 100);
            LAUNCHER_TARGET_VELOCITY = restoreInt(p, "LAUNCHER_TARGET_VELOCITY", DEF_LAUNCHER_TARGET_VELOCITY, 1, 6000);
            LAUNCHER_REVERSE_VELOCITY = restoreInt(p, "LAUNCHER_REVERSE_VELOCITY", DEF_LAUNCHER_REVERSE_VELOCITY, -6000, 6000);
            LAUNCHER_TARGET_TOLERANCE = restoreInt(p, "LAUNCHER_TARGET_TOLERANCE", DEF_LAUNCHER_TARGET_TOLERANCE, 0, 500);
            WINDMILL_POWER = restoreDouble(p, "WINDMILL_POWER", DEF_WINDMILL_POWER, -1, 1);
            AUTO_SHOOT_VELOCITY = restoreInt(p, "AUTO_SHOOT_VELOCITY", DEF_AUTO_SHOOT_VELOCITY, 1, 6000);
            AUTO_SHOOT_TOLERANCE = restoreInt(p, "AUTO_SHOOT_TOLERANCE", DEF_AUTO_SHOOT_TOLERANCE, 0, 500);
            AUTO_WINDMILL_POWER = restoreDouble(p, "AUTO_WINDMILL_POWER", DEF_AUTO_WINDMILL_POWER, -1, 1);
            AUTO_SHOOT_TIME_S = restoreDouble(p, "AUTO_SHOOT_TIME_S", DEF_AUTO_SHOOT_TIME_S, 0, 30);
            AUTO_INTAKE_TIME_S = restoreDouble(p, "AUTO_INTAKE_TIME_S", DEF_AUTO_INTAKE_TIME_S, 0, 30);
            AUTO_START_DELAY_S = restoreDouble(p, "AUTO_START_DELAY_S", DEF_AUTO_START_DELAY_S, 0, 30);
            DRIVE_POWER_SCALE = restoreDouble(p, "DRIVE_POWER_SCALE", DEF_DRIVE_POWER_SCALE, 0, 1);
            DRIVE_DEADZONE = restoreDouble(p, "DRIVE_DEADZONE", DEF_DRIVE_DEADZONE, 0, 0.9);
            RED_TEAM = restoreBoolean(p, "RED_TEAM", DEF_RED_TEAM);
        } catch (ClassCastException e) {
            // storage was messed with by hand, keep code defaults
        }
    }

    public static void saveTuning(SharedPreferences p) {
        p.edit()
                .putLong("P", Double.doubleToRawLongBits(P))
                .putLong("I", Double.doubleToRawLongBits(I))
                .putLong("D", Double.doubleToRawLongBits(D))
                .putLong("F", Double.doubleToRawLongBits(F))
                .putInt("LAUNCHER_TARGET_VELOCITY", LAUNCHER_TARGET_VELOCITY)
                .putInt("LAUNCHER_REVERSE_VELOCITY", LAUNCHER_REVERSE_VELOCITY)
                .putInt("LAUNCHER_TARGET_TOLERANCE", LAUNCHER_TARGET_TOLERANCE)
                .putLong("WINDMILL_POWER", Double.doubleToRawLongBits(WINDMILL_POWER))
                .putInt("AUTO_SHOOT_VELOCITY", AUTO_SHOOT_VELOCITY)
                .putInt("AUTO_SHOOT_TOLERANCE", AUTO_SHOOT_TOLERANCE)
                .putLong("AUTO_WINDMILL_POWER", Double.doubleToRawLongBits(AUTO_WINDMILL_POWER))
                .putLong("AUTO_SHOOT_TIME_S", Double.doubleToRawLongBits(AUTO_SHOOT_TIME_S))
                .putLong("AUTO_INTAKE_TIME_S", Double.doubleToRawLongBits(AUTO_INTAKE_TIME_S))
                .putLong("AUTO_START_DELAY_S", Double.doubleToRawLongBits(AUTO_START_DELAY_S))
                .putLong("DRIVE_POWER_SCALE", Double.doubleToRawLongBits(DRIVE_POWER_SCALE))
                .putLong("DRIVE_DEADZONE", Double.doubleToRawLongBits(DRIVE_DEADZONE))
                .putBoolean("RED_TEAM", RED_TEAM)
                .apply();
    }

    // text form of every tunable, used to notice a live edit and save it
    public static String tuningSnapshot() {
        return P + "," + I + "," + D + "," + F + ","
                + LAUNCHER_TARGET_VELOCITY + "," + LAUNCHER_REVERSE_VELOCITY + "," + LAUNCHER_TARGET_TOLERANCE + ","
                + WINDMILL_POWER + "," + AUTO_SHOOT_VELOCITY + "," + AUTO_SHOOT_TOLERANCE + ","
                + AUTO_WINDMILL_POWER + "," + AUTO_SHOOT_TIME_S + "," + AUTO_INTAKE_TIME_S + ","
                + AUTO_START_DELAY_S + "," + DRIVE_POWER_SCALE + "," + DRIVE_DEADZONE + "," + RED_TEAM;
    }

    // outside the range or not a real number: fall back to the default
    public static double inRangeOrDefault(double v, double min, double max, double def) {
        if (Double.isNaN(v) || Double.isInfinite(v) || v < min || v > max) return def;
        return v;
    }

    static double restoreDouble(SharedPreferences p, String key, double def, double min, double max) {
        double saved = Double.longBitsToDouble(p.getLong(key, Double.doubleToRawLongBits(def)));
        if (Double.isNaN(saved) || Double.isInfinite(saved) || saved < min || saved > max) return def;
        return saved;
    }

    static int restoreInt(SharedPreferences p, String key, int def, int min, int max) {
        int saved = p.getInt(key, def);
        return (saved < min || saved > max) ? def : saved;
    }

    static boolean restoreBoolean(SharedPreferences p, String key, boolean def) {
        try {
            return p.getBoolean(key, def);
        } catch (ClassCastException e) {
            return def;
        }
    }
}
