package org.firstinspires.ftc.teamcode;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.pedropathing.api.PoseFactory;
import com.pedropathing.math.Pose;
import com.pedropathing.paths.Path;
import com.qualcomm.robotcore.hardware.CRServo;
import com.qualcomm.robotcore.hardware.DcMotorEx;
import com.qualcomm.robotcore.hardware.Servo;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;

// B-button hive shot: pick the closest spot for the selected team, start/abort,
// and run the launcher and windmill once aligned.
public class HiveShooterTest {

    private static final PoseFactory POSES = PoseFactory.degrees();

    private static class FakeDrive implements HiveShooter.Drive {
        Pose pose;
        boolean atEnd = false;
        Path followed = null;
        int stops = 0;
        int updates = 0;
        int poseUpdates = 0;

        @Override
        public Pose pose() {
            return pose;
        }

        @Override
        public void follow(Path path) {
            followed = path;
        }

        @Override
        public void update() {
            updates++;
        }

        @Override
        public boolean atParametricEnd() {
            return atEnd;
        }

        @Override
        public double distanceToEndpoint() {
            return 100;
        }

        @Override
        public void stop() {
            stops++;
        }

        @Override
        public void updatePose() {
            poseUpdates++;
        }
    }

    private FakeDrive drive;
    private DcMotorEx launcher;
    private CRServo windmill;
    private Servo flowerIntake;
    private HiveShooter shooter;
    private boolean savedRedTeam;
    private double savedShootTime;
    private int savedShootVelocity;

    @Before
    public void setUp() {
        drive = new FakeDrive();
        launcher = mock(DcMotorEx.class);
        windmill = mock(CRServo.class);
        flowerIntake = mock(Servo.class);
        shooter = new HiveShooter(drive, launcher, windmill, flowerIntake);
        savedRedTeam = StaticData.RED_TEAM;
        savedShootTime = StaticData.AUTO_SHOOT_TIME_S;
        savedShootVelocity = StaticData.AUTO_SHOOT_VELOCITY;
    }

    @After
    public void tearDown() {
        StaticData.RED_TEAM = savedRedTeam;
        StaticData.AUTO_SHOOT_TIME_S = savedShootTime;
        StaticData.AUTO_SHOOT_VELOCITY = savedShootVelocity;
    }

    @Test
    public void redSpotsAreMirroredAroundFieldCenter() {
        assertEquals(144 - HiveShooter.BLUE_TOP.pose.x(), HiveShooter.RED_TOP.pose.x(), 1e-9);
        assertEquals(HiveShooter.BLUE_TOP.pose.y(), HiveShooter.RED_TOP.pose.y(), 1e-9);
        assertEquals(144 - HiveShooter.BLUE_BOTTOM.pose.x(), HiveShooter.RED_BOTTOM.pose.x(), 1e-9);
        assertTrue(HiveShooter.RED_TOP.pose.x() < 72);
        assertTrue(HiveShooter.RED_BOTTOM.pose.x() < 72);
        assertTrue(HiveShooter.BLUE_TOP.pose.x() > 72);
        assertTrue(HiveShooter.BLUE_BOTTOM.pose.x() > 72);
    }

    @Test
    public void closestSpotDependsOnTeamAndRobotPosition() {
        Pose blueStart = POSES.of(132.2564, 107.9911, 180);
        assertEquals("blue top", HiveShooter.closestSpot(blueStart, false).name);
        assertEquals("red top", HiveShooter.closestSpot(blueStart, true).name);

        Pose nearBottom = POSES.of(72, 20, 0);
        assertEquals("blue bottom", HiveShooter.closestSpot(nearBottom, false).name);
        assertEquals("red bottom", HiveShooter.closestSpot(nearBottom, true).name);
    }

    @Test
    public void startFollowsPathToClosestBlueSpotAndAbortStops() {
        StaticData.RED_TEAM = false;
        drive.pose = POSES.of(132.2564, 107.9911, 180);

        assertTrue(shooter.start());
        assertTrue(shooter.isActive());
        assertEquals(HiveShooter.State.ALIGNING, shooter.state());
        assertNotNull(shooter.target());
        assertEquals("blue top", shooter.target().name);
        assertNotNull(drive.followed);
        verify(flowerIntake).setPosition(StaticData.foldedPosition);

        shooter.toggle(); // second press aborts
        assertFalse(shooter.isActive());
        assertEquals(HiveShooter.State.IDLE, shooter.state());
        assertEquals(1, drive.stops);
        verify(launcher).setVelocity(0);
        verify(windmill).setPower(0);
    }

    @Test
    public void toggleStartsWhenIdle() {
        StaticData.RED_TEAM = true;
        drive.pose = POSES.of(11.7436, 107.9911, 0);

        shooter.toggle();
        assertTrue(shooter.isActive());
        assertEquals("red top", shooter.target().name);
    }

    @Test
    public void alignedSequenceRunsLauncherAndWindmill() {
        StaticData.RED_TEAM = false;
        StaticData.AUTO_SHOOT_VELOCITY = 1160;
        StaticData.AUTO_SHOOT_TIME_S = 60;
        drive.pose = POSES.of(132.2564, 107.9911, 180);
        drive.atEnd = true;
        when(launcher.getVelocity()).thenReturn((double) StaticData.AUTO_SHOOT_VELOCITY);

        shooter.start();
        shooter.update(); // reaches the spot, switches to shooting
        assertEquals(HiveShooter.State.SHOOTING, shooter.state());

        shooter.update(); // shooting tick
        assertEquals(HiveShooter.State.SHOOTING, shooter.state());
        verify(launcher).setVelocity(StaticData.AUTO_SHOOT_VELOCITY);
        verify(windmill).setPower(StaticData.AUTO_WINDMILL_POWER);
    }

    @Test
    public void missingHardwareIsNotAvailable() {
        HiveShooter noFollower = new HiveShooter((HiveShooter.Drive) null, launcher, windmill, flowerIntake);
        assertFalse(noFollower.available());
        assertFalse(noFollower.start());
        assertFalse(noFollower.isActive());

        HiveShooter noLauncher = new HiveShooter(drive, null, windmill, flowerIntake);
        assertFalse(noLauncher.available());
        assertFalse(noLauncher.start());
    }
}
