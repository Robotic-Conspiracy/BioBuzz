package org.firstinspires.ftc.teamcode.pedro;

import com.pedropathing.algorithm.Foresight;
import com.pedropathing.algorithm.ForesightConfig;
import com.pedropathing.controllers.Controller;
import com.pedropathing.follower.Follower;
import com.pedropathing.math.Matrix;
import com.pedropathing.math.Vector2D;
import com.pedropathing.revhub.drivetrains.Mecanum;
import com.pedropathing.revhub.drivetrains.MecanumConfig;
import com.pedropathing.revhub.localizers.PinpointConfig;
import com.pedropathing.revhub.localizers.PinpointLocalizer;
import com.pedropathing.tuning.autotune.Procedure;
import com.pedropathing.tuning.autotune.Tuner;
import com.qualcomm.hardware.gobilda.GoBildaPinpointDriver;
import com.qualcomm.robotcore.hardware.DcMotorSimple;
import com.qualcomm.robotcore.hardware.HardwareMap;

import org.firstinspires.ftc.robotcore.external.navigation.DistanceUnit;
import org.firstinspires.ftc.teamcode.StaticData;
import org.firstinspires.ftc.teamcode.pedro.procedures.Tests;

public class Constants {
    public static MecanumConfig drivetrainConfig = new MecanumConfig(c -> {
        c.frontLeftName.set(StaticData.LEFT_FRONT_NAME);
        c.frontRightName.set(StaticData.RIGHT_FRONT_NAME);
        c.backLeftName.set(StaticData.LEFT_BACK_NAME);
        c.backRightName.set(StaticData.RIGHT_BACK_NAME);
        c.frontLeftDirection.set(StaticData.LEFT_FRONT_DIRECTION);
        c.frontRightDirection.set(StaticData.RIGHT_FRONT_DIRECTION);
        c.backLeftDirection.set(StaticData.LEFT_BACK_DIRECTION);
        c.backRightDirection.set(StaticData.RIGHT_BACK_DIRECTION);
    });
//    public static PinpointConfig localizerConfig = new PinpointConfig(c -> {
//        c.name.set("pinpoint");
//        c.podType.set(GoBildaPinpointDriver.GoBildaOdometryPods.goBILDA_4_BAR_POD);
//        c.xPodOffset.set(-3.4052805262287773);
//        c.yPodOffset.set(2.9645153856652926);
//        c.xPodDirection.set(GoBildaPinpointDriver.EncoderDirection.FORWARD);
//        c.yPodDirection.set(GoBildaPinpointDriver.EncoderDirection.FORWARD);
//        c.globalDistanceUnit.set(DistanceUnit.INCH);
//        c.offsetUnits.set(DistanceUnit.INCH);
//    });
public static PinpointConfig localizerConfig = new PinpointConfig(c -> {
    c.name.set(StaticData.PINPOINT_NAME);
    c.podType.set(GoBildaPinpointDriver.GoBildaOdometryPods.goBILDA_4_BAR_POD);
    c.xPodOffset.set(3.3159607414185532);
    c.yPodOffset.set(-4.535742331677534);
    c.xPodDirection.set(GoBildaPinpointDriver.EncoderDirection.FORWARD);
    c.yPodDirection.set(GoBildaPinpointDriver.EncoderDirection.REVERSED);
    c.globalDistanceUnit.set(DistanceUnit.INCH);
    c.offsetUnits.set(DistanceUnit.INCH);
});

    public static ForesightConfig foresightConfig = new ForesightConfig(
            c -> {
                Controller primaryTranslationalForward = Controller.proportional(0.2962864907347653);
                Controller secondaryTranslationalForward = Controller.proportional(0.10946994140565533);
                Controller primaryTranslationalLateral = Controller.proportional(0.3634625037096668);
                Controller secondaryTranslationalLateral = Controller.proportional(0.13428968322375617);

                c.forwardTranslational.set(Controller.piecewise(secondaryTranslationalForward).put(2.5, primaryTranslationalForward));
                c.strafeTranslational.set(Controller.piecewise(secondaryTranslationalLateral).put(2.5, primaryTranslationalLateral));

                c.coast.set(Controller.proportionalFeedforward(0.012713405914650481));
                c.brake.set(Controller.proportionalFeedforward(0.010806395027452908));

                c.headingFeedback.set(Controller.proportional(5.093310551201931));
                c.headingBrakeCoefficients.set(Vector2D.cartesian(0.056175535781180924, 0.0061708110833024014));

                c.linearBrakeCoefficients.set(Matrix.diag(0.09846534654814222, 0.1019423186012491));
                c.quadraticBrakeCoefficients.set(Matrix.diag(0.0016114277114990304, 0.0013598432830729122));

                c.maxAchievableForwardVelocity.set(77.81016691965146);
                c.maxAchievableStrafeVelocity.set(62.102943958308686);
                c.naturalForwardDeceleration.set(30.008020242950288);
                c.naturalStrafeDeceleration.set(40.214427909644535);
            }
    );

    public static Follower create(HardwareMap h) {
        try {
            return new Follower(
                    new PinpointLocalizer(h, localizerConfig),
                    new Mecanum(h, drivetrainConfig),
                    new Foresight(foresightConfig)
            );
        } catch (RuntimeException e) {
            // test bot without drive motors or a Pinpoint: auto falls back to timer-only steps
            return null;
        }
    }
}