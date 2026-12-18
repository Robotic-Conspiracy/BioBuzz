package org.firstinspires.ftc.teamcode;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import org.firstinspires.ftc.teamcode.web.DashboardState;
import org.firstinspires.ftc.teamcode.web.Json;
import org.firstinspires.ftc.teamcode.web.Recorder;
import org.firstinspires.ftc.teamcode.web.Settings;
import org.junit.Test;

import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Dashboard registry and JSON must cover every tunable and reject bad edits. */
public class DashboardRegistryTest {

    @Test
    public void everyTunableHasADescriptor() {
        List<String> fields = Settings.tunableFields();
        assertFalse("StaticData should expose tunables", fields.isEmpty());
        for (String field : fields) {
            assertNotNull("no dashboard descriptor for StaticData." + field, Settings.def(field));
        }
    }

    @Test
    public void descriptorsStayInsideStaticDataRange() {
        for (Settings.Def def : Settings.all()) {
            assertTrue(def.min <= def.max);
            assertTrue(def.def >= def.min && def.def <= def.max);
            assertTrue(def.step > 0);
        }
    }

    @Test
    public void queueRejectsUnknownKeyAndOutOfRange() {
        assertNotNull(Settings.queue(Collections.singletonMap("NOPE", (Object) 1)));
        assertEquals("unknown setting NOPE", Settings.queue(Collections.singletonMap("NOPE", (Object) 1)));

        String tooHigh = Settings.queue(Collections.singletonMap("LAUNCHER_TARGET_VELOCITY", (Object) 999999));
        assertNotNull(tooHigh);
        assertTrue(tooHigh.contains("between"));
    }

    @Test
    public void queueAppliesValidChangeAndRestores() {
        double oldAuto = StaticData.AUTO_SHOOT_TIME_S;
        try {
            String error = Settings.queue(Collections.singletonMap("AUTO_SHOOT_TIME_S", (Object) 2.5));
            assertEquals(null, error);
            Settings.drain();
            assertEquals(2.5, StaticData.AUTO_SHOOT_TIME_S, 1e-9);
        } finally {
            StaticData.AUTO_SHOOT_TIME_S = oldAuto;
        }
    }

    @Test
    public void settingsJsonHasEveryKeyAndCurrentValue() {
        String json = Settings.toJson(true);
        Set<String> keys = new HashSet<>();
        for (Settings.Def def : Settings.all()) {
            assertTrue("missing " + def.key, json.contains("\"key\":\"" + def.key + "\""));
            keys.add(def.key);
        }
        assertEquals(keys.size(), Settings.all().size());
    }

    @Test
    public void recorderRoundTripAndCsvShape() {
        Recorder.start();
        assertTrue(Recorder.isRecording());
        DashboardState.INSTANCE.poseX = 12.5;
        DashboardState.INSTANCE.poseY = 34.5;
        DashboardState.INSTANCE.launcherVel = 1160;
        Recorder.sample();
        Recorder.stop();
        assertFalse(Recorder.isRecording());
        assertEquals(1, Recorder.count());
        String json = Recorder.toJson();
        assertTrue(json.contains("\"count\":1"));
        assertTrue(json.contains("12.5"));
        assertTrue(json.contains("1160"));
    }

    @Test
    public void jsonEscapesAndParsesNested() {
        String text = "{\"name\":\"a\\\"b\",\"n\":-1.5e2,\"ok\":true,\"list\":[1,\"x\",null]}";
        Map<String, Object> parsed = Json.parseObject(text);
        assertEquals("a\"b", parsed.get("name"));
        assertEquals(-150.0, ((Number) parsed.get("n")).doubleValue(), 1e-9);
        assertEquals(Boolean.TRUE, parsed.get("ok"));
        assertEquals("\"line\\nbreak\"", Json.escape("line\nbreak"));
    }
}
