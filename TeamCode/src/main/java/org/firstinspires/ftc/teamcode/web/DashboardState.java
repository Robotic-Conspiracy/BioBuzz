package org.firstinspires.ftc.teamcode.web;

/**
 * Live telemetry written by the OpMode thread and read by the web server.
 * Writers only make plain field assignments; readers build JSON from a copy.
 * No hardware access happens here.
 */
public final class DashboardState {
    public static final DashboardState INSTANCE = new DashboardState();
    public static final int TRAIL_MAX = 900;

    private DashboardState() {
    }

    // --- session
    public volatile String opMode = "";
    public volatile String kind = "idle"; // idle, teleop, auto
    public volatile boolean running = false;
    public volatile long loopCount = 0;
    public volatile long lastLoopAtMs = 0;
    public volatile String missingHardware = "";

    // --- telemetry
    public volatile double launcherVel = 0;
    public volatile double launcherTarget = 0;
    public volatile double windmillPower = 0;
    public volatile double intakePower = 0;
    public volatile double batteryV = 0;
    public volatile double lf = 0, rf = 0, lb = 0, rb = 0;
    public volatile int driveMode = 0;
    public volatile boolean launcherReady = false;
    public volatile double flowerServo = 0;
    public volatile boolean flowerExtended = false;
    public volatile double pidP = 0, pidI = 0, pidD = 0, pidF = 0;

    // --- auto
    public volatile String autoState = "";
    public volatile String autoPath = "";
    public volatile boolean autoReady = false;
    public volatile long autoStartAtMs = 0;

    // --- pose (Pinpoint / Pedro frame, inches)
    public volatile boolean poseValid = false;
    public volatile double poseX = 0, poseY = 0, poseHeadingDeg = 0;
    public volatile long poseAtMs = 0;

    // --- gamepad
    public volatile double leftX = 0, leftY = 0, rightX = 0, rightY = 0;
    public volatile double leftTrigger = 0, rightTrigger = 0;
    public volatile boolean a, b, x, y, rightBumper, leftBumper, dpadUp, dpadDown, dpadLeft, dpadRight, start;

    // --- trail
    private final double[] trailX = new double[TRAIL_MAX];
    private final double[] trailY = new double[TRAIL_MAX];
    private final double[] trailH = new double[TRAIL_MAX];
    private final long[] trailT = new long[TRAIL_MAX];
    private volatile int trailCount = 0;
    private volatile int trailHead = 0;

    // --- auto events (timeline)
    private static final int EVENT_MAX = 200;
    private final String[] eventText = new String[EVENT_MAX];
    private final long[] eventAt = new long[EVENT_MAX];
    private volatile int eventCount = 0;
    private volatile int eventHead = 0;

    public void begin(String name, String mode) {
        opMode = name;
        kind = mode;
        running = true;
        loopCount = 0;
        lastLoopAtMs = System.currentTimeMillis();
        trailCount = 0;
        trailHead = 0;
        eventCount = 0;
        eventHead = 0;
        if (!"auto".equals(mode)) poseValid = false;
        missingHardware = "";
    }

    public void end() {
        running = false;
        kind = "idle";
        lastLoopAtMs = System.currentTimeMillis();
    }

    public void tick() {
        loopCount++;
        lastLoopAtMs = System.currentTimeMillis();
    }

    public void publishPose(double x, double y, double headingDeg) {
        poseX = x;
        poseY = y;
        poseHeadingDeg = headingDeg;
        poseAtMs = System.currentTimeMillis();
        if (!poseValid) {
            poseValid = true;
            trailCount = 0;
            trailHead = 0;
        }
        int head = trailHead;
        trailX[head] = x;
        trailY[head] = y;
        trailH[head] = headingDeg;
        trailT[head] = poseAtMs;
        trailHead = (head + 1) % TRAIL_MAX;
        if (trailCount < TRAIL_MAX) trailCount++;
    }

    public void clearTrail() {
        trailCount = 0;
        trailHead = 0;
    }

    public void event(String text) {
        int head = eventHead;
        eventText[head] = text;
        eventAt[head] = System.currentTimeMillis();
        eventHead = (head + 1) % EVENT_MAX;
        if (eventCount < EVENT_MAX) eventCount++;
    }

    public void autoStatus(String path, String state, boolean ready) {
        autoPath = path == null ? "" : path;
        autoState = state == null ? "" : state;
        autoReady = ready;
    }

    public void trailJson(Json out) {
        int count = trailCount;
        int head = trailHead;
        StringBuilder sb = new StringBuilder("[");
        int start = (head - count + TRAIL_MAX) % TRAIL_MAX;
        for (int i = 0; i < count; i++) {
            int idx = (start + i) % TRAIL_MAX;
            if (i > 0) sb.append(',');
            sb.append('[').append(Math.round(trailX[idx] * 100) / 100.0).append(',')
                    .append(Math.round(trailY[idx] * 100) / 100.0).append(',')
                    .append(Math.round(trailH[idx] * 10) / 10.0).append(',')
                    .append(trailT[idx]).append(']');
        }
        sb.append(']');
        out.putRaw("trail", sb.toString());
    }

    public void eventsJson(Json out) {
        int count = eventCount;
        int head = eventHead;
        StringBuilder sb = new StringBuilder("[");
        int start = (head - count + EVENT_MAX) % EVENT_MAX;
        for (int i = 0; i < count; i++) {
            int idx = (start + i) % EVENT_MAX;
            if (i > 0) sb.append(',');
            sb.append("{\"t\":").append(eventAt[idx]).append(",\"text\":").append(Json.escape(eventText[idx])).append('}');
        }
        sb.append(']');
        out.putRaw("events", sb.toString());
    }
}
