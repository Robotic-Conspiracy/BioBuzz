package org.firstinspires.ftc.teamcode.autos;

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
import com.qualcomm.robotcore.util.ElapsedTime;

import org.firstinspires.ftc.teamcode.StaticData;
import org.firstinspires.ftc.teamcode.pedro.Constants;


@Configurable
public abstract class FullAutoMain extends OpMode {

    // motors and servos
    private DcMotorEx launcher;
    private DcMotor intake;
    private CRServo windmillServo;
//    private CRServo leftIntakeServo;
//    private CRServo rightIntakeServo;
    private Servo flowerIntake;

    // telemetry
    private TelemetryManager panelsTelemetry;
    public Follower follower;

    // pathing stuff


    // states
    private ActionStates state = ActionStates.Moving;
    private Paths currentPath = Paths.StartToShootPath;

    // timers
    final ElapsedTime intakeTimer = new ElapsedTime();
    final ElapsedTime shootTimer = new ElapsedTime();
    private double shootStartTime = 0;
    private double intakeStartTime = 0;
    private double lastActiveLauncherSpeed = 0;
    private boolean closeToEnd = false;
    private double startTime = 0;

    // abstract methods
    public abstract Pose GetStartPath();
    public abstract Path startToShootPath();
    public abstract Path shootToFlowerPath1();
    public abstract Path flowerToShootPath1();
    public abstract Path shootToFlowerPath2();
    public abstract Path flowerToShootPath2();
    public abstract Path shootToPark();




    // setup
    private void init_launcher(){
        launcher = hardwareMap.get(DcMotorEx.class, StaticData.LAUNCHER_NAME);
        launcher.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        launcher.setMode(StaticData.LAUNCHER_RUN_MODE);
        launcher.setPIDFCoefficients(StaticData.LAUNCHER_RUN_MODE, new PIDFCoefficients(StaticData.P, StaticData.I, StaticData.D, StaticData.F));

        windmillServo = hardwareMap.get(CRServo.class, StaticData.WINDMILL_SERVO_NAME);

    }

    private void init_intake(){
        intake = hardwareMap.get(DcMotor.class, StaticData.INTAKE_NAME);
        flowerIntake = hardwareMap.get(Servo.class, StaticData.FLOWER_INTAKE_SERVO_NAME);


        intake.setZeroPowerBehavior(StaticData.INTAKE_ZERO_POWER_BEHAVIOR);
    }

    @Override
    public void init(){
        panelsTelemetry = PanelsTelemetry.INSTANCE.getTelemetry();
        init_launcher();
        init_intake();
        follower = Constants.create(hardwareMap);
        startTime = System.currentTimeMillis() / 1000.0;
        follower.setPose(GetStartPath());

    }

    // main loop
    @Override
    public void loop(){
        if((System.currentTimeMillis()/1000.0) - startTime > 10){
            follower.update();
            updateMove();
            StaticData.currentPose = follower.pose();

            System.out.printf("state: %s%n", state);
            System.out.println("current path: "+ currentPath.name());
            System.out.println("distance to end: "+ follower.distanceToEndpoint());
        }

//        panelsTelemetry.debug((System.currentTimeMillis() / 1000.0)-shootStartTime);
//        panelsTelemetry.update(telemetry);
    }

    // moving
    public void updateMove(){
        switch (currentPath){
            case StartToShootPath:
                follower.follow(startToShootPath());
                toShootUpdate();
                break;
            case ShootToFlowerPath1:
                follower.follow(shootToFlowerPath1());
                toFlowerUpdate();
                break;
            case FlowerToShootPath1:
                follower.follow(flowerToShootPath1());
                toShootUpdate();
                break;
            case ShootToFlowerPath2:
                follower.follow(shootToFlowerPath2());
                toFlowerUpdate();
                break;
            case FlowerToShootPath2:
                follower.follow(flowerToShootPath2());
                toShootUpdate();
                break;
            case ShootToPark:
                flowerIntake.setPosition(StaticData.foldedPosition);
                follower.follow(shootToPark());
                break;
            case Done:
                flowerIntake.setPosition(StaticData.foldedPosition);
                break;
        }
    }


    // shooting
    public void updateShoot(){
        launcher.setVelocity(1160);//around 2625 rpm   math: set_velocity * 60 / encoder_resolution(this is 28)
        if(launcher.getVelocity() >= 1160-20 && launcher.getVelocity() <= 1160+20) {
            windmillServo.setPower(0.5);
            lastActiveLauncherSpeed = launcher.getVelocity();
        } else if (launcher.getVelocity()-lastActiveLauncherSpeed < -150){
            lastActiveLauncherSpeed = 0;
            windmillServo.setPower(0);
        }

        //TODO: convert all usages of time from checking seconds to ms and stop using doubles for this
        double time = (System.currentTimeMillis() / 1000.0)-shootStartTime;
        panelsTelemetry.addData("shoot time > 3", time >= 3.0);
        panelsTelemetry.addData("shoot time", time);
        panelsTelemetry.update(telemetry);
        if (time >= 5.0){
            launcher.setVelocity(0);
            windmillServo.setPower(0);
            flowerIntake.setPosition(StaticData.extendedPosition);
            state = ActionStates.Idle;
        }
    }

    // intake
    public void updateIntake(){
        intake.setPower(1);
        flowerIntake.setPosition(StaticData.extendedPosition);

        if ((System.currentTimeMillis() / 1000.0)-intakeStartTime >= 3){;

            state = ActionStates.Idle;
        }
    }

    public void toShootUpdate(){
        if(follower.atParametricEnd() || follower.distanceToEndpoint() < 1.5 || closeToEnd){
            closeToEnd = true;
            switch (state){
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
                    System.out.println("Switching to next path");
                    state = ActionStates.Moving;
                    currentPath = currentPath.getNextPath();
                    break;
            }
        }
    }

    public void toFlowerUpdate(){


            switch (state){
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

    // enums
    private enum Paths{
        StartToShootPath(0),
        ShootToFlowerPath1(1),
        FlowerToShootPath1(83),
        ShootToFlowerPath2(84),
        FlowerToShootPath2(85),
        ShootToPark(3),
        Done(4);

        private int value;

        private Paths(int value){
            this.value = value;
        }

        public Paths getNextPath(){
            return Paths.values()[this.value + 1];
        }
    }

    private enum ActionStates{
        Intaking,
        Shooting,
        Moving,
        Idle

    }
}
