/*   MIT License
 *   Copyright (c) [2026] [Base 10 Assets, LLC]
 *
 *   Permission is hereby granted, free of charge, to any person obtaining a copy
 *   of this software and associated documentation files (the "Software"), to deal
 *   in the Software without restriction, including without limitation the rights
 *   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 *   copies of the Software, and to permit persons to whom the Software is
 *   furnished to do so, subject to the following conditions:

 *   The above copyright notice and this permission notice shall be included in all
 *   copies or substantial portions of the Software.

 *   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 *   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 *   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 *   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 *   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 *   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 *   SOFTWARE.
 */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THIS CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */
/* ETHAN DONT CHANGE THE CONFIG CHUD */

package org.firstinspires.ftc.teamcode;

import static com.qualcomm.robotcore.hardware.DcMotor.ZeroPowerBehavior.BRAKE;

import android.content.Context;
import android.content.SharedPreferences;

import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.CRServo;
import com.qualcomm.robotcore.hardware.DcMotor;
import com.qualcomm.robotcore.hardware.DcMotorEx;
import com.qualcomm.robotcore.hardware.PIDFCoefficients;
import com.qualcomm.robotcore.hardware.Servo;
import com.qualcomm.robotcore.hardware.VoltageSensor;
import org.firstinspires.ftc.ftccommon.external.OnCreate;
import org.firstinspires.ftc.teamcode.web.DashboardState;
import org.firstinspires.ftc.teamcode.web.Recorder;
import org.firstinspires.ftc.teamcode.web.Settings;

@TeleOp(name = "Mec BioBuzz StarterBot Teleop", group = "StarterBot")
public class BioBuzzStarterbotTeleopMecanum extends OpMode {

    private DcMotor leftFrontDrive = null;
    private DcMotor leftBackDrive = null;
    private DcMotor rightFrontDrive = null;
    private DcMotor rightBackDrive = null;
    private DcMotorEx launcher = null;
    private DcMotor intake = null;
    private CRServo windmillServo = null;
    private VoltageSensor voltageSensor = null;
    private Servo flowerIntake = null;

    double leftFrontPower;
    double rightFrontPower;
    double leftBackPower;
    double rightBackPower;
    double intakePower;
    private double windmillPower = 0;

    // 0 = normal, 1 = always inverted, 2 = inverted while the intake runs
    int driveMode = 0;
    boolean dpadUpWasPressed = false;
    boolean dpadDownWasPressed = false;
    SharedPreferences prefs;
    private String savedTuning = "";

    @Override
    public void init() {
        // bring back the drive mode from last time, anything weird in storage means normal
        prefs = hardwareMap.appContext.getSharedPreferences("biobuzz", Context.MODE_PRIVATE);
        int savedMode;
        try {
            savedMode = prefs.getInt("driveMode", 0);
        } catch (ClassCastException e) {
            savedMode = 0;
        }
        driveMode = (savedMode == 1 || savedMode == 2) ? savedMode : 0;

        // restore saved tuning from the last run
        StaticData.restoreTuning(prefs);
        savedTuning = StaticData.tuningSnapshot();

        // missing devices come back null, so a test bot without them still runs
        leftFrontDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.LEFT_FRONT_NAME);
        rightFrontDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.RIGHT_FRONT_NAME);
        leftBackDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.LEFT_BACK_NAME);
        rightBackDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.RIGHT_BACK_NAME);
        intake = Hardware.optional(hardwareMap, DcMotor.class, StaticData.INTAKE_NAME);
        launcher = Hardware.optional(hardwareMap, DcMotorEx.class, StaticData.LAUNCHER_NAME);
        windmillServo = Hardware.optional(hardwareMap, CRServo.class, StaticData.WINDMILL_SERVO_NAME);
        flowerIntake = Hardware.optional(hardwareMap, Servo.class, StaticData.FLOWER_INTAKE_SERVO_NAME);
        voltageSensor = Hardware.firstOrNull(hardwareMap.voltageSensor);

        if (leftFrontDrive != null) leftFrontDrive.setDirection(StaticData.LEFT_FRONT_DIRECTION);
        if (rightFrontDrive != null) rightFrontDrive.setDirection(StaticData.RIGHT_FRONT_DIRECTION);
        if (leftBackDrive != null) leftBackDrive.setDirection(StaticData.LEFT_BACK_DIRECTION);
        if (rightBackDrive != null) rightBackDrive.setDirection(StaticData.RIGHT_BACK_DIRECTION);

        // the intake motor is wired opposite its servos
        if (intake != null) {
            intake.setDirection(StaticData.INTAKE_DIRECTION);
            intake.setZeroPowerBehavior(StaticData.INTAKE_ZERO_POWER_BEHAVIOR);
        }

        if (leftFrontDrive != null) leftFrontDrive.setZeroPowerBehavior(BRAKE);
        if (rightFrontDrive != null) rightFrontDrive.setZeroPowerBehavior(BRAKE);
        if (leftBackDrive != null) leftBackDrive.setZeroPowerBehavior(BRAKE);
        if (rightBackDrive != null) rightBackDrive.setZeroPowerBehavior(BRAKE);

        if (launcher != null) {
            launcher.setZeroPowerBehavior(BRAKE);
            launcher.setMode(StaticData.LAUNCHER_RUN_MODE);
            launcher.setPIDFCoefficients(StaticData.LAUNCHER_RUN_MODE,
                    new PIDFCoefficients(StaticData.P, StaticData.I, StaticData.D, StaticData.F));
        }

        telemetry.addData("Status", "Initialized");
    }

    @Override
    public void init_loop() {
        if (flowerIntake != null) telemetry.addData("servo", flowerIntake.getPosition());
        telemetry.update();
    }

    @Override
    public void start() {
        // seed the edge detection so a button held at START does not count as a fresh press
        dpadUpWasPressed = gamepad1.dpad_up;
        dpadDownWasPressed = gamepad1.dpad_down;
        DashboardState state = DashboardState.INSTANCE;
        state.begin("Mec BioBuzz StarterBot Teleop", "teleop");
        StringBuilder missing = new StringBuilder();
        if (leftFrontDrive == null) missing.append("left front ");
        if (rightFrontDrive == null) missing.append("right front ");
        if (leftBackDrive == null) missing.append("left back ");
        if (rightBackDrive == null) missing.append("right back ");
        if (intake == null) missing.append("intake ");
        if (launcher == null) missing.append("launcher ");
        if (windmillServo == null) missing.append("windmill ");
        if (flowerIntake == null) missing.append("flower intake ");
        if (voltageSensor == null) missing.append("battery ");
        state.missingHardware = missing.toString().trim();
    }

    @Override
    public void loop() {
        Settings.drain();
        // dpad up toggles always-inverted drive, dpad down toggles invert-while-intake
        boolean upPressed = gamepad1.dpad_up && !dpadUpWasPressed;
        boolean downPressed = gamepad1.dpad_down && !dpadDownWasPressed;
        dpadUpWasPressed = gamepad1.dpad_up;
        dpadDownWasPressed = gamepad1.dpad_down;
        if (upPressed && !downPressed) {
            if (driveMode == 1) setDriveMode(0);
            else if (driveMode == 0) setDriveMode(1);
        } else if (downPressed && !upPressed) {
            if (driveMode == 2) setDriveMode(0);
            else if (driveMode == 0) setDriveMode(2);
        }
        if (gamepad1.yWasReleased()) {
            setDriveMode((driveMode + 1) % 3);
        }

        double forward = -gamepad1.left_stick_y;
        double strafe = -gamepad1.left_stick_x;
        double rotate = gamepad1.right_stick_x;

        boolean intakeActive = Math.abs(gamepad1.right_trigger - gamepad1.left_trigger) > 0.05;
        boolean driveFlipped = (driveMode == 1) || (driveMode == 2 && intakeActive);
        if (driveFlipped) {
            forward = -forward;
            strafe = -strafe;
        }

        mecanumDrive(forward, strafe, rotate);

        // right trigger = negative power = intake in (motor is reversed), left trigger = reverse
        intakePower = gamepad1.left_trigger - gamepad1.right_trigger;

        launch();

        if (intake != null) intake.setPower(intakePower);
        if (flowerIntake != null) {
            if (gamepad1.a) {
                flowerIntake.setPosition(StaticData.extendedPosition);
            } else {
                flowerIntake.setPosition(StaticData.foldedPosition);
            }
        }

        // save any tuning value that changed
        String tuning = StaticData.tuningSnapshot();
        if (!tuning.equals(savedTuning)) {
            StaticData.saveTuning(prefs);
            savedTuning = tuning;
        }

        double launcherVel = launcher != null ? launcher.getVelocity() : 0;
        boolean launcherReady = launcher != null
                && Math.abs(launcherVel - StaticData.LAUNCHER_TARGET_VELOCITY)
                <= StaticData.LAUNCHER_TARGET_TOLERANCE;
        String intakeState = intakePower < -0.05 ? "intaking"
                : (intakePower > 0.05 ? "reversing" : "off");
        String feederState = windmillPower > 0.05 ? "feeding"
                : (windmillPower < -0.05 ? "reversing" : "off");
        String launcherState = launcher == null ? "not connected"
                : (launcherReady ? "READY" : "spinning up");
        telemetry.addData("Launcher", "%s (goal %d, speed %.0f)",
                launcherState,
                StaticData.LAUNCHER_TARGET_VELOCITY, launcherVel);
        // numeric copies so the Graph view can plot them
        telemetry.addData("launcherVel", launcherVel);
        telemetry.addData("launcherTarget", StaticData.LAUNCHER_TARGET_VELOCITY);
        telemetry.addData("Intake", "%s, feeder %s", intakeState, feederState);
        telemetry.addData("Feeder power", windmillPower);
        telemetry.addData("Drive", "LF %.0f%% RF %.0f%% LB %.0f%% RB %.0f%% @ %.0f%%",
                leftFrontPower * 100, rightFrontPower * 100,
                leftBackPower * 100, rightBackPower * 100,
                StaticData.DRIVE_POWER_SCALE * 100);
        telemetry.addData("Drive modes", "inverted %s, intake-invert %s%s",
                driveMode == 1 ? "ON" : "off",
                driveMode == 2 ? "ON" : "off",
                driveFlipped ? " (flipped now)" : "");
        double batteryV = voltageSensor != null ? voltageSensor.getVoltage() : 0;
        if (voltageSensor != null) telemetry.addData("batteryV", batteryV);

        DashboardState state = DashboardState.INSTANCE;
        state.tick();
        state.launcherVel = launcherVel;
        state.launcherTarget = StaticData.LAUNCHER_TARGET_VELOCITY;
        state.launcherReady = launcherReady;
        state.windmillPower = windmillPower;
        state.intakePower = intakePower;
        state.batteryV = batteryV;
        state.lf = leftFrontPower * StaticData.DRIVE_POWER_SCALE;
        state.rf = rightFrontPower * StaticData.DRIVE_POWER_SCALE;
        state.lb = leftBackPower * StaticData.DRIVE_POWER_SCALE;
        state.rb = rightBackPower * StaticData.DRIVE_POWER_SCALE;
        state.driveMode = driveMode;
        state.flowerServo = flowerIntake != null ? flowerIntake.getPosition() : 0;
        state.flowerExtended = gamepad1.a;
        state.pidP = StaticData.P;
        state.pidI = StaticData.I;
        state.pidD = StaticData.D;
        state.pidF = StaticData.F;
        state.leftX = gamepad1.left_stick_x;
        state.leftY = gamepad1.left_stick_y;
        state.rightX = gamepad1.right_stick_x;
        state.rightY = gamepad1.right_stick_y;
        state.leftTrigger = gamepad1.left_trigger;
        state.rightTrigger = gamepad1.right_trigger;
        state.a = gamepad1.a;
        state.b = gamepad1.b;
        state.x = gamepad1.x;
        state.y = gamepad1.y;
        state.rightBumper = gamepad1.right_bumper;
        state.leftBumper = gamepad1.left_bumper;
        state.dpadUp = gamepad1.dpad_up;
        state.dpadDown = gamepad1.dpad_down;
        state.dpadLeft = gamepad1.dpad_left;
        state.dpadRight = gamepad1.dpad_right;
        Recorder.sample();

        telemetry.update();
    }

    @Override
    public void stop() {
        if (prefs != null) StaticData.saveTuning(prefs);
        DashboardState.INSTANCE.end();
    }

    void setDriveMode(int mode) {
        driveMode = mode;
        prefs.edit().putInt("driveMode", mode).apply();
    }

    @OnCreate
    public static void onRobotCreate(Context context) {
        SharedPreferences p = context.getSharedPreferences("biobuzz", Context.MODE_PRIVATE);
        StaticData.restoreTuning(p);
    }

    void mecanumDrive(double forward, double strafe, double rotate) {
        double dz = StaticData.inRangeOrDefault(StaticData.DRIVE_DEADZONE, 0, 0.9, 0.1);
        if (Math.abs(forward) < dz) {
            forward = 0;
        }
        if (Math.abs(strafe) < dz) {
            strafe = 0;
        }
        if (Math.abs(rotate) < dz) {
            rotate = 0;
        }
        leftFrontPower = forward - strafe + rotate;
        rightFrontPower = forward + strafe - rotate;
        leftBackPower = forward + strafe + rotate;
        rightBackPower = forward - strafe - rotate;

        double max = Math.max(Math.abs(leftFrontPower), Math.abs(rightFrontPower));
        max = Math.max(max, Math.abs(leftBackPower));
        max = Math.max(max, Math.abs(rightBackPower));

        if (max > 1.0) {
            leftFrontPower /= max;
            rightFrontPower /= max;
            leftBackPower /= max;
            rightBackPower /= max;
        }

        double scale = StaticData.inRangeOrDefault(StaticData.DRIVE_POWER_SCALE, 0, 1, 1.0);
        if (leftFrontDrive != null) leftFrontDrive.setPower(leftFrontPower * scale);
        if (rightFrontDrive != null) rightFrontDrive.setPower(rightFrontPower * scale);
        if (leftBackDrive != null) leftBackDrive.setPower(leftBackPower * scale);
        if (rightBackDrive != null) rightBackDrive.setPower(rightBackPower * scale);
    }

    void launch() {
        if (launcher != null) {
            if (gamepad1.right_bumper) {
                launcher.setVelocity(StaticData.LAUNCHER_TARGET_VELOCITY);
            } else if (gamepad1.left_bumper) {
                launcher.setVelocity(StaticData.LAUNCHER_REVERSE_VELOCITY);
            } else {
                launcher.setVelocity(0);
            }
        }

        double velocity = launcher != null ? launcher.getVelocity() : 0;
        if (launcher != null
                && Math.abs(velocity - StaticData.LAUNCHER_TARGET_VELOCITY) <= StaticData.LAUNCHER_TARGET_TOLERANCE) {
            windmillPower = StaticData.WINDMILL_POWER;
        } else if (velocity < 0 && gamepad1.left_bumper) {
            windmillPower = -StaticData.WINDMILL_POWER;
        } else {
            windmillPower = 0;
        }
        if (windmillServo != null) windmillServo.setPower(windmillPower);
    }
}
