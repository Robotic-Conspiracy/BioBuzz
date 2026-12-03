package org.firstinspires.ftc.teamcode.autos.Blue;

import com.pedropathing.api.Paths;
import com.pedropathing.api.PoseFactory;
import com.pedropathing.math.Pose;
import com.pedropathing.paths.Path;
import com.qualcomm.robotcore.eventloop.opmode.Autonomous;
import com.qualcomm.robotcore.eventloop.opmode.OpMode;
import com.qualcomm.robotcore.hardware.DcMotor;

import org.firstinspires.ftc.teamcode.StaticData;
import org.firstinspires.ftc.teamcode.autos.FullAutoMain;

@Autonomous(name = "FullAutoBlue", group = "Autonomous")
public class FullAuto extends FullAutoMain {
    private final PoseFactory poseFactory = PoseFactory.degrees();

    private final Pose start = poseFactory.of(132.2564, 107.9911, 180);
    private final Pose startToShootPath = poseFactory.of(83.5, 129, 90);
    private final Pose shootToFlowerPath1Start = poseFactory.of(83.5, 129, 90);
    private final Pose shootToFlowerPath1 = poseFactory.of(131, 95, 0);
    private final Pose flowerToShootPath1Start = poseFactory.of(131, 95, 0);
    private final Pose flowerToShootPath1 = poseFactory.of(81.5477, 9.2525, 270);
    private final Pose flowerToShootPath1Control1 = poseFactory.of(103.6691, 75.4895, 0);
    private final Pose flowerToShootPath1Control2 = poseFactory.of(132.5891, 61.8929, 0);
    private final Pose flowerToShootPath1Control3 = poseFactory.of(106.4186, 35.4578, 0);
    private final Pose shootToFlowerPath2Start = poseFactory.of(81.5477, 9.2525, 270);
    private final Pose shootToFlowerPath2 = poseFactory.of(95, 11, 270);
    private final Pose shootToFlowerPath2Control1 = poseFactory.of(88.9846, 25.5646, 0);
    private final Pose flowerToShootPath2Start = poseFactory.of(95, 11, 270);
    private final Pose flowerToShootPath2 = poseFactory.of(81.55, 9.25, 270);
    private final Pose flowerToShootPath2Control1 = poseFactory.of(89.3294, 25.7097, 0);
    private final Pose shootToParkStart = poseFactory.of(81.55, 9.25, 270);
    private final Pose shootToPark = poseFactory.of(130, 32.75, 270);
    private final Pose shootToParkControl1 = poseFactory.of(93.8032, 32.9332, 0);

    public Path startToShootPath() {
        return Paths.line(start, startToShootPath).linear(start, startToShootPath);
    }

    public Path shootToFlowerPath1() {
        return Paths.line(shootToFlowerPath1Start, shootToFlowerPath1).linear(shootToFlowerPath1Start, shootToFlowerPath1);
    }

    public Path flowerToShootPath1() {
        return Paths.curve(flowerToShootPath1Start, flowerToShootPath1Control1, flowerToShootPath1Control2, flowerToShootPath1Control3, flowerToShootPath1).linear(flowerToShootPath1Start, flowerToShootPath1);
    }

    public Path shootToFlowerPath2() {
        return Paths.curve(shootToFlowerPath2Start, shootToFlowerPath2Control1, shootToFlowerPath2).linear(shootToFlowerPath2Start, shootToFlowerPath2);
    }

    public Path flowerToShootPath2() {
        return Paths.curve(flowerToShootPath2Start, flowerToShootPath2Control1, flowerToShootPath2).linear(flowerToShootPath2Start, flowerToShootPath2);
    }

    public Path shootToPark() {
        return Paths.curve(shootToParkStart, shootToParkControl1, shootToPark).linear(shootToParkStart, shootToPark);
    }
    @Override
    public Pose GetStartPath(){
        return poseFactory.of(132.2564, 107.9911, 180);
    }


}
