package org.firstinspires.ftc.teamcode.web;

/**
 * Loop-driven match recorder. The OpMode thread calls {@link #sample()} at the end of each loop;
 * anything before {@link #start()} is a single volatile read and returns.
 */
public final class Recorder {
    public static final int MAX_SAMPLES = 18000; // ~6 minutes at 50 Hz

    private static volatile boolean recording = false;
    private static volatile int count = 0;
    private static long startedAt = 0;

    private static final long[] t = new long[MAX_SAMPLES];
    private static final float[] x = new float[MAX_SAMPLES];
    private static final float[] y = new float[MAX_SAMPLES];
    private static final float[] heading = new float[MAX_SAMPLES];
    private static final float[] launcherVel = new float[MAX_SAMPLES];
    private static final float[] launcherTarget = new float[MAX_SAMPLES];
    private static final float[] batteryV = new float[MAX_SAMPLES];
    private static final float[] lf = new float[MAX_SAMPLES];
    private static final float[] rf = new float[MAX_SAMPLES];
    private static final float[] lb = new float[MAX_SAMPLES];
    private static final float[] rb = new float[MAX_SAMPLES];
    private static final float[] intake = new float[MAX_SAMPLES];
    private static final float[] windmill = new float[MAX_SAMPLES];

    private Recorder() {
    }

    public static boolean isRecording() {
        return recording;
    }

    public static int count() {
        return count;
    }

    public static synchronized void start() {
        count = 0;
        startedAt = System.currentTimeMillis();
        recording = true;
    }

    public static void stop() {
        recording = false;
    }

    /** Called from the OpMode loop. Does nothing unless recording. */
    public static void sample() {
        if (!recording) return;
        DashboardState s = DashboardState.INSTANCE;
        int i = count;
        if (i >= MAX_SAMPLES) {
            recording = false;
            return;
        }
        t[i] = System.currentTimeMillis() - startedAt;
        x[i] = (float) s.poseX;
        y[i] = (float) s.poseY;
        heading[i] = (float) s.poseHeadingDeg;
        launcherVel[i] = (float) s.launcherVel;
        launcherTarget[i] = (float) s.launcherTarget;
        batteryV[i] = (float) s.batteryV;
        lf[i] = (float) s.lf;
        rf[i] = (float) s.rf;
        lb[i] = (float) s.lb;
        rb[i] = (float) s.rb;
        intake[i] = (float) s.intakePower;
        windmill[i] = (float) s.windmillPower;
        count = i + 1;
    }

    public static String toJson() {
        int n = count;
        Json json = Json.object()
                .put("recording", recording)
                .put("count", n)
                .put("durationMs", n > 0 ? t[n - 1] : 0);
        StringBuilder samples = new StringBuilder("[");
        for (int i = 0; i < n; i++) {
            if (i > 0) samples.append(',');
            samples.append('[')
                    .append(t[i]).append(',')
                    .append(round(x[i])).append(',')
                    .append(round(y[i])).append(',')
                    .append(round(heading[i])).append(',')
                    .append(round(launcherVel[i])).append(',')
                    .append(round(launcherTarget[i])).append(',')
                    .append(round(batteryV[i])).append(',')
                    .append(round(lf[i])).append(',')
                    .append(round(rf[i])).append(',')
                    .append(round(lb[i])).append(',')
                    .append(round(rb[i])).append(',')
                    .append(round(intake[i])).append(',')
                    .append(round(windmill[i]))
                    .append(']');
        }
        samples.append(']');
        json.putRaw("keys", "[\"t\",\"x\",\"y\",\"heading\",\"launcherVel\",\"launcherTarget\",\"batteryV\",\"lf\",\"rf\",\"lb\",\"rb\",\"intake\",\"windmill\"]");
        json.putRaw("samples", samples.toString());
        return json.toString();
    }

    private static double round(float value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
