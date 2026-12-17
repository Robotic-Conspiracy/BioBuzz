package org.firstinspires.ftc.teamcode.autos;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

// The auto feeder must only run while the launcher is within tolerance of the target speed.
public class FullAutoShootTest {

    @Test
    public void feederRunsAtTargetSpeed() {
        assertEquals(0.5, FullAutoMain.feederPower(1160, 1160, 20, 0.5), 0.0);
        assertEquals(0.5, FullAutoMain.feederPower(1180, 1160, 20, 0.5), 0.0);
        assertEquals(0.5, FullAutoMain.feederPower(1140, 1160, 20, 0.5), 0.0);
    }

    @Test
    public void feederStopsWhenLauncherIsOutOfTolerance() {
        assertEquals(0.0, FullAutoMain.feederPower(1139, 1160, 20, 0.5), 0.0);
        assertEquals(0.0, FullAutoMain.feederPower(900, 1160, 20, 0.5), 0.0);
        assertEquals(0.0, FullAutoMain.feederPower(0, 1160, 20, 0.5), 0.0);
    }
}
