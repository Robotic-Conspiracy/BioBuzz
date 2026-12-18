package org.firstinspires.ftc.teamcode.web;

import android.content.Context;

import com.qualcomm.robotcore.util.RobotLog;
import com.qualcomm.robotcore.util.WebHandlerManager;

import org.firstinspires.ftc.ftccommon.external.WebHandlerRegistrar;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;

import fi.iki.elonen.NanoHTTPD;

/**
 * BioBuzz web dashboard. Serves the UI and the JSON API from the robot controller web server
 * (port 8080) so a laptop on the robot network can open {@code http://192.168.43.1:8080/dashboard/}.
 */
public final class Dashboard {
    public static final String PREFIX = "/dashboard";
    private static final String TAG = "BioBuzzDashboard";

    private Dashboard() {
    }

    /**
     * Called by the FTC SDK once the robot controller web server exists.
     * The SDK web server matches request paths exactly, so every URL is registered here.
     */
    @WebHandlerRegistrar
    public static void register(Context context, WebHandlerManager manager) {
        Context app = context.getApplicationContext();
        Api.init(app);
        byte[] index = readAsset(app, "index.html");

        registerPath(manager, PREFIX, index, "index.html");
        registerPath(manager, PREFIX + "/", index, "index.html");
        registerApi(manager, "/ping", session -> Json.object()
                .put("ok", true)
                .put("robot", "BioBuzz")
                .put("time", System.currentTimeMillis())
                .toString());
        Api.register(manager);

        List<String> assets = WebAssets.list(app);
        for (String path : assets) {
            registerPath(manager, PREFIX + "/" + path, readAsset(app, path), path);
        }
        RobotLog.ii(TAG, "dashboard registered at " + PREFIX + "/ (" + (assets.size() + 2) + " files)");
    }

    private static byte[] readAsset(Context context, String path) {
        try {
            return WebAssets.read(context, path);
        } catch (IOException e) {
            RobotLog.ee(TAG, "missing dashboard asset: " + path);
            return null;
        }
    }

    private static void registerPath(WebHandlerManager manager, String path, byte[] body, String name) {
        if (body == null) return;
        String mime = WebAssets.mimeType(name);
        manager.register(path, session -> {
            NanoHTTPD.Response response = NanoHTTPD.newFixedLengthResponse(
                    NanoHTTPD.Response.Status.OK, mime, new ByteArrayInputStream(body), body.length);
            response.addHeader("Cache-Control", "no-store");
            return response;
        });
    }

    /** Registers {@code /dashboard/api/<path>}; the handler returns the JSON body. */
    static void registerApi(WebHandlerManager manager, String path, ApiHandler handler) {
        manager.register(PREFIX + "/api" + path, session -> {
            try {
                NanoHTTPD.Response response = NanoHTTPD.newFixedLengthResponse(
                        NanoHTTPD.Response.Status.OK, "application/json", handler.handle(session));
                response.addHeader("Cache-Control", "no-store");
                return response;
            } catch (RuntimeException e) {
                RobotLog.ee(TAG, e, "api failed: " + path);
                return NanoHTTPD.newFixedLengthResponse(
                        NanoHTTPD.Response.Status.INTERNAL_ERROR, "application/json",
                        Json.object().put("error", String.valueOf(e.getMessage())).toString());
            }
        });
    }

    interface ApiHandler {
        String handle(NanoHTTPD.IHTTPSession session) throws IOException;
    }
}
