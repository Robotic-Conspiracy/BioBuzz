package org.firstinspires.ftc.teamcode;

import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.eventloop.opmode.TeleOp;
import com.qualcomm.robotcore.hardware.Servo;

@TeleOp
public class idk extends OpMode {

    private Servo flowerIntake;
    public static double Position = 0.0;

    @Override
    public void init() {
        flowerIntake = Hardware.optional(hardwareMap, Servo.class, StaticData.FLOWER_INTAKE_SERVO_NAME);
        if (flowerIntake != null) flowerIntake.setDirection(Servo.Direction.FORWARD);
    }

    @Override
    public void loop() {
        if (flowerIntake != null) {
            flowerIntake.setPosition(Position);
            telemetry.addData("Flower Intake Position", flowerIntake.getPosition());
        } else {
            telemetry.addData("Flower Intake Position", "not connected");
        }
        telemetry.update();
    }
}
