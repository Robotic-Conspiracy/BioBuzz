package org.firstinspires.ftc.teamcode.autos.Blue;

import com.pedropathing.api.Paths;
import com.pedropathing.api.PoseFactory;
import com.pedropathing.math.Pose;
import com.pedropathing.paths.Path;
import com.qualcomm.robotcore.eventloop.opmode.Autonomous;

import org.firstinspires.ftc.teamcode.autos.FullAutoMain;

@Autonomous(name = "FullAutoBlue", group = "Autonomous")
public class FullAuto extends FullAutoMain {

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

    @Override
    public Pose GetStartPath() {
        return start;
    }

    @Override
    public Path startToShootPath() {
        return Paths.line(start, startToShootPath).linear(start, startToShootPath);
    }

    @Override
    public Path shootToFlowerPath1() {
        return Paths.curve(shootToFlowerPath1Start, shootToFlowerPath1Control1, shootToFlowerPath1Control2, shootToFlowerPath1).linear(shootToFlowerPath1Start, shootToFlowerPath1);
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

    @Override
    public Path shootToPark() {
        return Paths.curve(shootToParkStart, shootToParkControl1, shootToPark).linear(shootToParkStart, shootToPark);
    }
}
