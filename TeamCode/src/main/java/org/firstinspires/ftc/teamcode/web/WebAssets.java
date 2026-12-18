package org.firstinspires.ftc.teamcode.web;

import android.content.Context;
import android.content.res.AssetManager;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Files the dashboard serves live in {@code TeamCode/src/main/assets/web/}.
 * The SDK web server matches paths exactly, so every file is listed up front and
 * registered as its own handler.
 */
final class WebAssets {
    static final String ROOT = "web";

    private WebAssets() {
    }

    /** Relative paths of every file under the asset root, for example "app/store.js". */
    static List<String> list(Context context) {
        List<String> out = new ArrayList<>();
        collect(context.getAssets(), ROOT, "", out);
        Collections.sort(out);
        return out;
    }

    private static void collect(AssetManager assets, String dir, String prefix, List<String> out) {
        try {
            String[] names = assets.list(dir);
            if (names == null) return;
            for (String name : names) {
                String path = prefix.isEmpty() ? name : prefix + "/" + name;
                String full = dir + "/" + name;
                if (assets.list(full).length > 0) {
                    collect(assets, full, path, out);
                } else {
                    out.add(path);
                }
            }
        } catch (IOException ignored) {
            // a missing folder just means nothing to serve
        }
    }

    static byte[] read(Context context, String path) throws IOException {
        InputStream in = context.getAssets().open(ROOT + "/" + path);
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream(Math.max(1024, in.available()));
            byte[] buffer = new byte[8192];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
            return out.toByteArray();
        } finally {
            in.close();
        }
    }

    static String mimeType(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html; charset=utf-8";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        if (lower.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }
}
