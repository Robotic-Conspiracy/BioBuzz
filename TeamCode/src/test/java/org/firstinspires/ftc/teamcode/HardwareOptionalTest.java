package org.firstinspires.ftc.teamcode;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

import java.util.ArrayList;

// A test bot without a device must get null back instead of crashing the OpMode.
public class HardwareOptionalTest {

    @Test
    public void missingDeviceReturnsNull() {
        assertNull(Hardware.orNull(() -> {
            throw new IllegalArgumentException("no device named launcher");
        }));
    }

    @Test
    public void presentDeviceIsReturned() {
        assertEquals("intake", Hardware.orNull(() -> "intake"));
    }

    @Test
    public void nullMapReturnsNull() {
        assertNull(Hardware.optional(null, Object.class, "intake"));
    }

    @Test
    public void firstOrNullHandlesNoDevices() {
        assertNull(Hardware.firstOrNull(new ArrayList<Object>()));
    }
}
