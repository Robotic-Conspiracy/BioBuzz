package org.firstinspires.ftc.teamcode;

import com.pedropathing.api.Paths;
import com.pedropathing.api.PoseFactory;
import com.pedropathing.follower.Follower;
import com.pedropathing.math.Pose;
import com.pedropathing.paths.Path;
import com.qualcomm.robotcore.hardware.CRServo;
import com.qualcomm.robotcore.hardware.DcMotorEx;
import com.qualcomm.robotcore.hardware.Servo;

import org.firstinspires.ftc.teamcode.autos.FullAutoMain;

/**
 * Teleop B-button hive shot: drive to the closest shooting spot around the current
 * team's hive, then run the launcher and windmill. Toggle again to abort.
 */
public class HiveShooter {
    public enum State {
        IDLE,
        ALIGNING,
        SHOOTING
    }

    /** Small seam over Pedro's Follower so the sequence can be unit tested. */
    public interface Drive {
        Pose pose();

        void follow(Path path);

        void update();

        boolean atParametricEnd();

        double distanceToEndpoint();

        void stop();

        void updatePose();
    }

    public static final class FollowerDrive implements Drive {
        private final Follower follower;

        public FollowerDrive(Follower follower) {
            this.follower = follower;
        }

        @Override
        public Pose pose() {
            return follower.pose();
        }

        @Override
        public void follow(Path path) {
            follower.follow(path);
        }

        @Override
        public void update() {
            follower.update();
        }

        @Override
        public boolean atParametricEnd() {
            return follower.atParametricEnd();
        }

        @Override
        public double distanceToEndpoint() {
            return follower.distanceToEndpoint();
        }

        @Override
        public void stop() {
            follower.stop();
        }

        @Override
        public void updatePose() {
            follower.localizer.update();
        }
    }

    public static final class Spot {
        public final String name;
        public final Pose pose;

        Spot(String name, Pose pose) {
            this.name = name;
            this.pose = pose;
        }
    }

    private static final PoseFactory DEGREES = PoseFactory.degrees();
    private static final PoseFactory RED_DEGREES = PoseFactory.degrees().mirrorX(72);

    // Blue hive is right of center; red is its mirror across x = 72.
    // Blue top matches the blue auto shoot path end pose.
    static final Spot BLUE_TOP = new Spot("blue top", DEGREES.of(83.5, 129, 90));
    static final Spot BLUE_BOTTOM = new Spot("blue bottom", DEGREES.of(83.5, 15, 270));
    static final Spot RED_TOP = new Spot("red top", RED_DEGREES.of(83.5, 129, 90));
    static final Spot RED_BOTTOM = new Spot("red bottom", RED_DEGREES.of(83.5, 15, 270));

    private static final Spot[] BLUE_SPOTS = { BLUE_TOP, BLUE_BOTTOM };
    private static final Spot[] RED_SPOTS = { RED_TOP, RED_BOTTOM };

    private final Drive drive;
    private final DcMotorEx launcher;
    private final CRServo windmillServo;
    private final Servo flowerIntake;

    private State state = State.IDLE;
    private Spot target = null;
    private double shootStartTime = 0;
    private double windmillPower = 0;

    public HiveShooter(Drive drive, DcMotorEx launcher, CRServo windmillServo, Servo flowerIntake) {
        this.drive = drive;
        this.launcher = launcher;
        this.windmillServo = windmillServo;
        this.flowerIntake = flowerIntake;
    }

    public static Spot[] spotsForTeam(boolean redTeam) {
        return redTeam ? RED_SPOTS : BLUE_SPOTS;
    }

    public static Spot closestSpot(Pose from, boolean redTeam) {
        Spot[] spots = spotsForTeam(redTeam);
        Spot best = spots[0];
        double bestDistance = distance(from, best.pose);
        for (int i = 1; i < spots.length; i++) {
            double distance = distance(from, spots[i].pose);
            if (distance < bestDistance) {
                best = spots[i];
                bestDistance = distance;
            }
        }
        return best;
    }

    private static double distance(Pose from, Pose to) {
        double dx = from.x() - to.x();
        double dy = from.y() - to.y();
        return Math.hypot(dx, dy);
    }

    public boolean available() {
        return drive != null && launcher != null;
    }

    public State state() {
        return state;
    }

    public boolean isActive() {
        return state != State.IDLE;
    }

    public Spot target() {
        return target;
    }

    public double windmillPower() {
        return windmillPower;
    }

    public String statusText() {
        if (!available()) {
            return "unavailable (need drive, Pinpoint and launcher)";
        }
        if (state == State.IDLE) {
            return "idle (" + (StaticData.RED_TEAM ? "red" : "blue") + " team, press B)";
        }
        String spot = target != null ? target.name : "?";
        return state == State.ALIGNING ? "aligning to " + spot : "shooting from " + spot;
    }

    /** B button: start the sequence, or abort it if it is already running. */
    public void toggle() {
        if (isActive()) {
            abort();
        } else {
            start();
        }
    }

    public boolean start() {
        if (!available() || isActive()) return false;
        Pose current = drive.pose();
        if (current == null) return false;

        target = closestSpot(current, StaticData.RED_TEAM);
        Path path = Paths.line(current, target.pose).linear(current, target.pose);
        state = State.ALIGNING;
        shootStartTime = 0;
        windmillPower = 0;
        setFlowerIntake(StaticData.foldedPosition);
        drive.follow(path);
        return true;
    }

    public void abort() {
        if (!isActive()) return;
        finish();
    }

    public void update() {
        if (state == State.ALIGNING) {
            drive.update();
            if (FullAutoMain.pathFinished(drive.atParametricEnd(), drive.distanceToEndpoint(), false)) {
                stopDrive();
                shootStartTime = nowSeconds();
                state = State.SHOOTING;
            }
        } else if (state == State.SHOOTING) {
            drive.updatePose();
            updateShoot();
        }
    }

    private void updateShoot() {
        double velocity = launcher != null ? launcher.getVelocity() : 0;
        if (launcher != null) launcher.setVelocity(StaticData.AUTO_SHOOT_VELOCITY);
        windmillPower = FullAutoMain.feederPower(velocity, StaticData.AUTO_SHOOT_VELOCITY,
                StaticData.AUTO_SHOOT_TOLERANCE, StaticData.AUTO_WINDMILL_POWER);
        if (windmillServo != null) windmillServo.setPower(windmillPower);
        if (nowSeconds() - shootStartTime >= StaticData.AUTO_SHOOT_TIME_S) {
            finish();
        }
    }

    private void finish() {
        stopDrive();
        if (launcher != null) launcher.setVelocity(0);
        windmillPower = 0;
        if (windmillServo != null) windmillServo.setPower(0);
        setFlowerIntake(StaticData.foldedPosition);
        state = State.IDLE;
        target = null;
    }

    private void stopDrive() {
        if (drive == null) return;
        drive.stop();
        drive.update(); // idle mode zeroes the wheels
    }

    private void setFlowerIntake(double position) {
        if (flowerIntake != null) flowerIntake.setPosition(position);
    }

    private static double nowSeconds() {
        return System.nanoTime() / 1e9;
    }
}
