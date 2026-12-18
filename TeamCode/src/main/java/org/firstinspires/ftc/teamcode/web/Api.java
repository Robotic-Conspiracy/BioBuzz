package org.firstinspires.ftc.teamcode.web;

import android.content.Context;

import com.qualcomm.robotcore.util.WebHandlerManager;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

import fi.iki.elonen.NanoHTTPD;

/** JSON API for the web dashboard. All handlers run on the web server thread. */
final class Api {
    private static final String TAG = "BioBuzzDashboard";
    private static Context appContext;
    private static final Object TOKEN_LOCK = new Object();
    private static String writeToken = "";
    private static final String UNLOCK_CODE = "biobuzz";

    private Api() {
    }

    static void init(Context context) {
        appContext = context.getApplicationContext();
        Settings.init(appContext);
    }

    static Context appContext() {
        return appContext;
    }

    static void register(WebHandlerManager manager) {
        Dashboard.registerApi(manager, "/state", session -> stateJson());
        Dashboard.registerApi(manager, "/settings", session -> {
            if ("POST".equalsIgnoreCase(session.getMethod().name())) {
                Map<String, Object> body = body(session);
                if (!authorized(body)) return error("dashboard is locked");
                Object raw = body.get("values");
                if (!(raw instanceof Map)) return error("values object required");
                String problem = Settings.queue(castMap(raw));
                if (problem != null) return error(problem);
                Settings.drain();
                return Json.object().put("ok", true).putRaw("settings", settingsArray()).toString();
            }
            return Settings.toJson(true);
        });
        Dashboard.registerApi(manager, "/settings/reset", session -> {
            Map<String, Object> body = body(session);
            if (!authorized(body)) return error("dashboard is locked");
            Object key = body.get("key");
            Map<String, Object> values = new LinkedHashMapBody();
            if (key instanceof String) {
                Settings.Def def = Settings.def((String) key);
                if (def == null) return error("unknown setting " + key);
                values.put(def.key, def.def);
            } else {
                for (Settings.Def def : Settings.all()) values.put(def.key, def.def);
            }
            String problem = Settings.queue(values);
            if (problem != null) return error(problem);
            Settings.drain();
            return Json.object().put("ok", true).putRaw("settings", settingsArray()).toString();
        });
        Dashboard.registerApi(manager, "/unlock", session -> {
            Map<String, Object> body = body(session);
            Object code = body.get("code");
            if (!UNLOCK_CODE.equals(code)) return error("wrong unlock code");
            String token;
            synchronized (TOKEN_LOCK) {
                if (writeToken.isEmpty()) {
                    writeToken = Long.toHexString(System.nanoTime()) + Long.toHexString(System.currentTimeMillis());
                }
                token = writeToken;
            }
            return Json.object().put("ok", true).put("token", token).toString();
        });
        Dashboard.registerApi(manager, "/lock", session -> {
            synchronized (TOKEN_LOCK) {
                writeToken = "";
            }
            return Json.object().put("ok", true).toString();
        });
        Dashboard.registerApi(manager, "/record/start", session -> {
            if (!authorized(body(session))) return error("dashboard is locked");
            Recorder.start();
            return Json.object().put("ok", true).put("recording", true).toString();
        });
        Dashboard.registerApi(manager, "/record/stop", session -> {
            if (!authorized(body(session))) return error("dashboard is locked");
            Recorder.stop();
            return Json.object().put("ok", true).put("recording", false).toString();
        });
        Dashboard.registerApi(manager, "/record", session -> Recorder.toJson());
        Dashboard.registerApi(manager, "/profiles", session -> {
            if ("POST".equalsIgnoreCase(session.getMethod().name())) {
                Map<String, Object> body = body(session);
                if (!authorized(body)) return error("dashboard is locked");
                return Profiles.save(body);
            }
            return Profiles.list();
        });
        // DELETE bodies are not readable through NanoHTTPD, so delete is a POST
        Dashboard.registerApi(manager, "/profiles/delete", session -> {
            Map<String, Object> body = body(session);
            if (!authorized(body)) return error("dashboard is locked");
            return Profiles.delete(body);
        });
    }

    private static String stateJson() {
        DashboardState s = DashboardState.INSTANCE;
        long now = System.currentTimeMillis();
        Json json = Json.object()
                .put("now", now)
                .putRaw("session", Json.object()
                        .put("opMode", s.opMode)
                        .put("kind", s.kind)
                        .put("running", s.running)
                        .put("loopCount", s.loopCount)
                        .put("lastLoopAtMs", s.lastLoopAtMs)
                        .put("missingHardware", s.missingHardware)
                        .toString())
                .putRaw("telemetry", Json.object()
                        .put("launcherVel", s.launcherVel)
                        .put("launcherTarget", s.launcherTarget)
                        .put("launcherReady", s.launcherReady)
                        .put("windmillPower", s.windmillPower)
                        .put("intakePower", s.intakePower)
                        .put("batteryV", s.batteryV)
                        .put("lf", s.lf)
                        .put("rf", s.rf)
                        .put("lb", s.lb)
                        .put("rb", s.rb)
                        .put("driveMode", s.driveMode)
                        .put("flowerServo", s.flowerServo)
                        .put("flowerExtended", s.flowerExtended)
                        .put("pidP", s.pidP)
                        .put("pidI", s.pidI)
                        .put("pidD", s.pidD)
                        .put("pidF", s.pidF)
                        .toString())
                .putRaw("auto", Json.object()
                        .put("state", s.autoState)
                        .put("path", s.autoPath)
                        .put("ready", s.autoReady)
                        .put("startAtMs", s.autoStartAtMs)
                        .toString())
                .putRaw("pose", Json.object()
                        .put("valid", s.poseValid)
                        .put("x", s.poseX)
                        .put("y", s.poseY)
                        .put("heading", s.poseHeadingDeg)
                        .put("atMs", s.poseAtMs)
                        .toString())
                .putRaw("gamepad", Json.object()
                        .put("leftX", s.leftX)
                        .put("leftY", s.leftY)
                        .put("rightX", s.rightX)
                        .put("rightY", s.rightY)
                        .put("leftTrigger", s.leftTrigger)
                        .put("rightTrigger", s.rightTrigger)
                        .put("a", s.a)
                        .put("b", s.b)
                        .put("x", s.x)
                        .put("y", s.y)
                        .put("rightBumper", s.rightBumper)
                        .put("leftBumper", s.leftBumper)
                        .put("dpadUp", s.dpadUp)
                        .put("dpadDown", s.dpadDown)
                        .put("dpadLeft", s.dpadLeft)
                        .put("dpadRight", s.dpadRight)
                        .toString())
                .put("recording", Recorder.isRecording())
                .put("recorded", Recorder.count())
                .put("locked", isLocked());
        s.trailJson(json);
        s.eventsJson(json);
        return json.toString();
    }

    private static String settingsArray() {
        String full = Settings.toJson(true);
        int start = full.indexOf('[');
        int end = full.lastIndexOf(']');
        return start >= 0 && end > start ? full.substring(start, end + 1) : "[]";
    }

    private static boolean isLocked() {
        synchronized (TOKEN_LOCK) {
            return writeToken.isEmpty();
        }
    }

    private static boolean authorized(Map<String, Object> body) {
        Object token = body.get("token");
        if (!(token instanceof String)) return false;
        synchronized (TOKEN_LOCK) {
            return !writeToken.isEmpty() && writeToken.equals(token);
        }
    }

    private static String error(String message) {
        return Json.object().put("ok", false).put("error", message).toString();
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> body(NanoHTTPD.IHTTPSession session) {
        Map<String, Object> parsed = new HashMap<>();
        Map<String, String> files = new HashMap<>();
        try {
            session.parseBody(files);
        } catch (Exception e) {
            return parsed;
        }
        String raw = files.get("postData");
        if (raw == null || raw.trim().isEmpty()) {
            String cl = session.getHeaders().get("content-length");
            if (cl != null) {
                try {
                    int len = Integer.parseInt(cl.trim());
                    if (len > 0 && len <= 1_000_000) {
                        byte[] buf = new byte[len];
                        int off = 0;
                        while (off < len) {
                            int r = session.getInputStream().read(buf, off, len - off);
                            if (r < 0) break;
                            off += r;
                        }
                        raw = new String(buf, 0, off, StandardCharsets.UTF_8);
                    }
                } catch (Exception ignored) {
                    // fall back to empty body
                }
            }
        }
        if (raw != null && !raw.trim().isEmpty()) {
            try {
                parsed = Json.parseObject(raw);
            } catch (RuntimeException e) {
                parsed = new HashMap<>();
            }
        }
        return parsed;
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> castMap(Object raw) {
        return (Map<String, Object>) raw;
    }

    private static final class LinkedHashMapBody extends java.util.LinkedHashMap<String, Object> {
    }
}
