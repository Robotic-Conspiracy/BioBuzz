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

    @Override
    public Pose GetStartPath(){
        return start;
    }


    private final PoseFactory poseFactory = PoseFactory.degrees();

    private final Pose start = poseFactory.of(132.2564, 107.9911, 180);
    private final Pose startToShootPath = poseFactory.of(83.5, 129, 90);
    private final Pose shootToFlowerPath1Start = poseFactory.of(83.5, 129, 90);
    private final Pose shootToFlowerPath1 = poseFactory.of(124.6754, 90.0854, 0);
    private final Pose shootToFlowerPath1Control1 = poseFactory.of(87.9655, 116.8097, 0);
    private final Pose shootToFlowerPath1Control2 = poseFactory.of(99.6915, 88.502, 0);
    private final Pose shootToParkStart = poseFactory.of(124.6754, 90.0854, 0);
    private final Pose shootToPark = poseFactory.of(124.5327, 55.2968, 90);
    private final Pose shootToParkControl1 = poseFactory.of(90.6392, 90.3289, 0);

    public Path startToShootPath() {
        return Paths.line(start, startToShootPath).linear(start, startToShootPath);
    }

    public Path shootToFlowerPath1() {
        return Paths.curve(shootToFlowerPath1Start, shootToFlowerPath1Control1, shootToFlowerPath1Control2, shootToFlowerPath1).linear(shootToFlowerPath1Start, shootToFlowerPath1);
    }

    public Path shootToPark() {
        return Paths.curve(shootToParkStart, shootToParkControl1, shootToPark).linear(shootToParkStart, shootToPark);
    }

    @Override
    public Path flowerToShootPath1() {
        return Paths.curve(shootToFlowerPath1Start, shootToFlowerPath1Control1, shootToFlowerPath1Control2, shootToFlowerPath1).linear(shootToFlowerPath1Start, shootToFlowerPath1);
    }

    @Override
    public Path shootToFlowerPath2() {
        return Paths.curve(shootToFlowerPath1Start, shootToFlowerPath1Control1, shootToFlowerPath1Control2, shootToFlowerPath1).linear(shootToFlowerPath1Start, shootToFlowerPath1);
    }

    @Override
    public Path flowerToShootPath2() {
        return Paths.curve(shootToFlowerPath1Start, shootToFlowerPath1Control1, shootToFlowerPath1Control2, shootToFlowerPath1).linear(shootToFlowerPath1Start, shootToFlowerPath1);
    }


//    private final PoseFactory poseFactory = PoseFactory.degrees();
//
//    private final Pose start = poseFactory.of(132.2564, 107.9911, 180);
//    private final Pose startToShootPath = poseFactory.of(83.5, 129, 90);
//    private final Pose shootToFlowerPath1Start = poseFactory.of(83.5, 129, 90);
//    private final Pose shootToFlowerPath1 = poseFactory.of(124.6754, 90.0854, 0);
//    private final Pose shootToFlowerPath1Control1 = poseFactory.of(87.9655, 116.8097, 0);
//    private final Pose shootToFlowerPath1Control2 = poseFactory.of(99.6915, 88.502, 0);
//    private final Pose flowerToShootPath1Start = poseFactory.of(124.6754, 90.0854, 0);
//    private final Pose flowerToShootPath1 = poseFactory.of(75.55, 8.25, 270);
//    private final Pose flowerToShootPath1Control1 = poseFactory.of(103.6691, 75.4895, 0);
//    private final Pose flowerToShootPath1Control2 = poseFactory.of(132.7196, 32.718, 0);
//    private final Pose flowerToShootPath1Control3 = poseFactory.of(79.5681, 40.2638, 0);
//    private final Pose shootToFlowerPath2Start = poseFactory.of(75.55, 8.25, 270);
//    private final Pose shootToFlowerPath2 = poseFactory.of(95.17, 14.715, 270);
//    private final Pose shootToFlowerPath2Control1 = poseFactory.of(88.9846, 25.5646, 0);
//    private final Pose flowerToShootPath2Start = poseFactory.of(95.17, 14.715, 270);
//    private final Pose flowerToShootPath2 = poseFactory.of(75.56, 8.25, 270);
//    private final Pose flowerToShootPath2Control1 = poseFactory.of(89.5943, 50.5084, 0);
//    private final Pose shootToParkStart = poseFactory.of(75.56, 8.25, 270);
//    private final Pose shootToPark = poseFactory.of(126.9276, 32.75, 270);
//    private final Pose shootToParkControl1 = poseFactory.of(93.8032, 32.9332, 0);
//
//    public Path startToShootPath() {
//        return Paths.line(start, startToShootPath).linear(start, startToShootPath);
//    }
//
//    public Path shootToFlowerPath1() {
//        return Paths.curve(shootToFlowerPath1Start, shootToFlowerPath1Control1, shootToFlowerPath1Control2, shootToFlowerPath1).linear(shootToFlowerPath1Start, shootToFlowerPath1);
//    }
//
//    public Path flowerToShootPath1() {
//        return Paths.curve(flowerToShootPath1Start, flowerToShootPath1Control1, flowerToShootPath1Control2, flowerToShootPath1Control3, flowerToShootPath1).linear(flowerToShootPath1Start, flowerToShootPath1);
//    }
//
//    public Path shootToFlowerPath2() {
//        return Paths.curve(shootToFlowerPath2Start, shootToFlowerPath2Control1, shootToFlowerPath2).linear(shootToFlowerPath2Start, shootToFlowerPath2);
//    }
//
//    public Path flowerToShootPath2() {
//        return Paths.curve(flowerToShootPath2Start, flowerToShootPath2Control1, flowerToShootPath2).linear(flowerToShootPath2Start, flowerToShootPath2);
//    }
//
//    public Path shootToPark() {
//        return Paths.curve(shootToParkStart, shootToParkControl1, shootToPark).linear(shootToParkStart, shootToPark);
//    }

}
