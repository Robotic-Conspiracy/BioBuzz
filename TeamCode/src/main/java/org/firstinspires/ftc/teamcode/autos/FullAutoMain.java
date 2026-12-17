package org.firstinspires.ftc.teamcode.autos;

import android.content.Context;
import android.content.SharedPreferences;

import com.bylazar.configurables.PanelsConfigurables;
import com.bylazar.configurables.annotations.Configurable;
import com.bylazar.telemetry.PanelsTelemetry;
import com.bylazar.telemetry.TelemetryManager;
import com.pedropathing.follower.Follower;
import com.pedropathing.math.Pose;
import com.pedropathing.paths.Path;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.hardware.CRServo;
import com.qualcomm.robotcore.hardware.DcMotor;
import com.qualcomm.robotcore.hardware.DcMotorEx;
import com.qualcomm.robotcore.hardware.PIDFCoefficients;
import com.qualcomm.robotcore.hardware.Servo;

import org.firstinspires.ftc.teamcode.StaticData;
import org.firstinspires.ftc.teamcode.pedro.Constants;

@Configurable
public abstract class FullAutoMain extends OpMode {

    private DcMotorEx launcher;
    private DcMotor intake;
    private CRServo windmillServo;
    private Servo flowerIntake;

    private TelemetryManager panelsTelemetry;
    public Follower follower;

    private ActionStates state = ActionStates.Moving;
    private Paths currentPath = Paths.StartToShootPath;
    private Paths followedPath = null;

    private double shootStartTime = 0;
    private double intakeStartTime = 0;
    private double lastActiveLauncherSpeed = 0;
    private boolean closeToEnd = false;
    private double startTime = 0;

    public abstract Pose GetStartPath();
    public abstract Path startToShootPath();
    public abstract Path shootToFlowerPath1();
    public abstract Path flowerToShootPath1();
    public abstract Path shootToFlowerPath2();
    public abstract Path flowerToShootPath2();
    public abstract Path shootToPark();

    private void init_launcher() {
        launcher = hardwareMap.get(DcMotorEx.class, StaticData.LAUNCHER_NAME);
        launcher.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        launcher.setMode(StaticData.LAUNCHER_RUN_MODE);
        launcher.setPIDFCoefficients(StaticData.LAUNCHER_RUN_MODE,
                new PIDFCoefficients(StaticData.P, StaticData.I, StaticData.D, StaticData.F));
        windmillServo = hardwareMap.get(CRServo.class, StaticData.WINDMILL_SERVO_NAME);
    }

    private void init_intake() {
        intake = hardwareMap.get(DcMotor.class, StaticData.INTAKE_NAME);
        flowerIntake = hardwareMap.get(Servo.class, StaticData.FLOWER_INTAKE_SERVO_NAME);
        intake.setZeroPowerBehavior(StaticData.INTAKE_ZERO_POWER_BEHAVIOR);
    }

    @Override
    public void init() {
        SharedPreferences prefs = hardwareMap.appContext.getSharedPreferences("biobuzz", Context.MODE_PRIVATE);
        StaticData.restoreTuning(prefs);
        PanelsConfigurables.INSTANCE.refreshClass(StaticData.class);

        panelsTelemetry = PanelsTelemetry.INSTANCE.getTelemetry();
        init_launcher();
        init_intake();
        follower = Constants.create(hardwareMap);
        follower.setPose(GetStartPath());
    }

    @Override
    public void start() {
        // the start delay is counted from START, not from INIT
        startTime = System.currentTimeMillis() / 1000.0;
    }

    @Override
    public void loop() {
        if ((System.currentTimeMillis() / 1000.0) - startTime > StaticData.AUTO_START_DELAY_S) {
            follower.update();
            updateMove();
            StaticData.currentPose = follower.pose();
        }
    }

    // follow the current path once, not every loop
    private void followOnce(Path path) {
        if (followedPath != currentPath) {
            follower.follow(path);
            followedPath = currentPath;
        }
    }

    public void updateMove() {
        switch (currentPath) {
            case StartToShootPath:
                followOnce(startToShootPath());
                toShootUpdate();
                break;
            case ShootToFlowerPath1:
                followOnce(shootToFlowerPath1());
                toFlowerUpdate();
                break;
            case FlowerToShootPath1:
                followOnce(flowerToShootPath1());
                toShootUpdate();
                break;
            case ShootToFlowerPath2:
                followOnce(shootToFlowerPath2());
                toFlowerUpdate();
                break;
            case FlowerToShootPath2:
                followOnce(flowerToShootPath2());
                toShootUpdate();
                break;
            case ShootToPark:
                flowerIntake.setPosition(StaticData.foldedPosition);
                followOnce(shootToPark());
                break;
            case Done:
                flowerIntake.setPosition(StaticData.foldedPosition);
                break;
        }
    }

    public void updateShoot() {
        double velocity = launcher.getVelocity();
        launcher.setVelocity(StaticData.AUTO_SHOOT_VELOCITY);
        if (Math.abs(velocity - StaticData.AUTO_SHOOT_VELOCITY) <= StaticData.AUTO_SHOOT_TOLERANCE) {
            windmillServo.setPower(StaticData.AUTO_WINDMILL_POWER);
            lastActiveLauncherSpeed = velocity;
        } else if (velocity - lastActiveLauncherSpeed < -150) {
            lastActiveLauncherSpeed = 0;
            windmillServo.setPower(0);
        }

        double time = (System.currentTimeMillis() / 1000.0) - shootStartTime;
        panelsTelemetry.addData("shoot time > 3", time >= 3.0);
        panelsTelemetry.addData("shoot time", time);
        panelsTelemetry.update(telemetry);
        if (time >= StaticData.AUTO_SHOOT_TIME_S) {
            launcher.setVelocity(0);
            windmillServo.setPower(0);
            flowerIntake.setPosition(StaticData.extendedPosition);
            state = ActionStates.Idle;
        }
    }

    public void updateIntake() {
        intake.setPower(1);
        flowerIntake.setPosition(StaticData.extendedPosition);

        if ((System.currentTimeMillis() / 1000.0) - intakeStartTime >= StaticData.AUTO_INTAKE_TIME_S) {
            state = ActionStates.Idle;
        }
    }

    public void toShootUpdate() {
        if (follower.atParametricEnd() || follower.distanceToEndpoint() < 1.5 || closeToEnd) {
            closeToEnd = true;
            switch (state) {
                case Shooting:
                    updateShoot();
                    break;
                case Moving:
                    shootStartTime = System.currentTimeMillis() / 1000.0;
                    flowerIntake.setPosition(StaticData.foldedPosition);
                    state = ActionStates.Shooting;
                    break;
                case Idle:
                    launcher.setVelocity(0);
                    closeToEnd = false;
                    state = ActionStates.Moving;
                    currentPath = currentPath.getNextPath();
                    break;
            }
        }
    }

    public void toFlowerUpdate() {
        switch (state) {
            case Intaking:
                updateIntake();
                break;
            case Moving:
                intakeStartTime = System.currentTimeMillis() / 1000.0;
                state = ActionStates.Intaking;
                break;
            case Idle:
                intake.setPower(0);
                flowerIntake.setPosition(StaticData.foldedPosition);
                state = ActionStates.Moving;
                currentPath = Paths.ShootToPark;
                break;
        }
    }

    enum Paths {
        StartToShootPath,
        ShootToFlowerPath1,
        FlowerToShootPath1,
        ShootToFlowerPath2,
        FlowerToShootPath2,
        ShootToPark,
        Done;

        public Paths getNextPath() {
            return values()[Math.min(ordinal() + 1, values().length - 1)];
        }
    }

    private enum ActionStates {
        Intaking,
        Shooting,
        Moving,
        Idle
    }
}
