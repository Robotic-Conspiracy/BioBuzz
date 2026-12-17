package org.firstinspires.ftc.teamcode.autos;

import com.qualcomm.robotcore.eventloop.opmode.Autonomous;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.hardware.DcMotor;

import org.firstinspires.ftc.teamcode.Hardware;
import org.firstinspires.ftc.teamcode.StaticData;

@Autonomous
public class LeaveAuto extends OpMode {

    private DcMotor leftFrontDrive;
    private DcMotor rightFrontDrive;
    private DcMotor leftBackDrive;
    private DcMotor rightBackDrive;

    private double DriveTime = 0.5f;
    private double RunTime = 0f;
    private double StartTime = 0f;

    double leftFrontPower;
    double rightFrontPower;
    double leftBackPower;
    double rightBackPower;
    private boolean ready = false;

    @Override
    public void init() {
        leftFrontDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.LEFT_FRONT_NAME);
        rightFrontDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.RIGHT_FRONT_NAME);
        leftBackDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.LEFT_BACK_NAME);
        rightBackDrive = Hardware.optional(hardwareMap, DcMotor.class, StaticData.RIGHT_BACK_NAME);

        if (leftFrontDrive != null) {
            leftFrontDrive.setDirection(StaticData.LEFT_FRONT_DIRECTION);
            leftFrontDrive.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        }
        if (rightFrontDrive != null) {
            rightFrontDrive.setDirection(StaticData.RIGHT_FRONT_DIRECTION);
            rightFrontDrive.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        }
        if (leftBackDrive != null) {
            leftBackDrive.setDirection(StaticData.LEFT_BACK_DIRECTION);
            leftBackDrive.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        }
        if (rightBackDrive != null) {
            rightBackDrive.setDirection(StaticData.RIGHT_BACK_DIRECTION);
            rightBackDrive.setZeroPowerBehavior(DcMotor.ZeroPowerBehavior.BRAKE);
        }
        ready = leftFrontDrive != null && rightFrontDrive != null
                && leftBackDrive != null && rightBackDrive != null;
    }

    @Override
    public void init_loop() {
        telemetry.addData("Auto", ready ? "ready" : "DISABLED: missing drive motors");
        telemetry.update();
    }

    @Override
    public void start() {
        StartTime = System.currentTimeMillis() / 1000.0;
    }

    @Override
    public void loop() {
        if (!ready) return;
        RunTime = (System.currentTimeMillis() / 1000.0) - StartTime;
        if (RunTime < DriveTime) {
            mecanumDrive(-1, 0, 0);
        } else {
            mecanumDrive(0, 0, 0);
        }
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
}
