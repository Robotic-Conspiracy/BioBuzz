package org.firstinspires.ftc.teamcode.autos;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

// Walking the auto path enum must visit each path once and stay on Done instead of
// running off the end of the array.
public class FullAutoPathsTest {

    @Test
    public void nextPathWalksAllPathsThenStaysDone() {
        FullAutoMain.Paths path = FullAutoMain.Paths.StartToShootPath;
        path = path.getNextPath();
        assertEquals(FullAutoMain.Paths.ShootToFlowerPath1, path);
        path = path.getNextPath();
        assertEquals(FullAutoMain.Paths.FlowerToShootPath1, path);
        path = path.getNextPath();
        assertEquals(FullAutoMain.Paths.ShootToFlowerPath2, path);
        path = path.getNextPath();
        assertEquals(FullAutoMain.Paths.FlowerToShootPath2, path);
        path = path.getNextPath();
        assertEquals(FullAutoMain.Paths.ShootToPark, path);
        path = path.getNextPath();
        assertEquals(FullAutoMain.Paths.Done, path);
        assertEquals(FullAutoMain.Paths.Done, path.getNextPath());
        assertEquals(FullAutoMain.Paths.Done, FullAutoMain.Paths.Done.getNextPath());
    }

    @Test
    public void pathFinishesAtParametricEndOrNearEndpoint() {
        assertTrue(FullAutoMain.pathFinished(true, 100, false));
        assertTrue(FullAutoMain.pathFinished(false, 1.4, false));
        assertTrue(FullAutoMain.pathFinished(false, 100, true));
        assertFalse(FullAutoMain.pathFinished(false, 1.5, false));
        assertFalse(FullAutoMain.pathFinished(false, 100, false));
    }
}
