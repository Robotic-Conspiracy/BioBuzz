package org.firstinspires.ftc.teamcode.web;

import android.content.Context;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Named dashboard layouts and tuning snapshots stored on the Control Hub so every laptop sees
 * the same profiles. Each profile is one JSON file under files/dashboard/profiles/.
 */
final class Profiles {
    private Profiles() {
    }

    private static File dir() {
        Context context = Api.appContext();
        File dir = new File(context.getFilesDir(), "dashboard/profiles");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    static String list() {
        Map<String, String> files = new LinkedHashMap<>();
        File[] children = dir().listFiles();
        if (children != null) {
            for (File file : children) {
                if (file.isFile() && file.getName().endsWith(".json")) {
                    String name = file.getName().substring(0, file.getName().length() - 5);
                    files.put(name, read(file));
                }
            }
        }
        List<String> names = new ArrayList<>(files.keySet());
        Collections.sort(names);
        StringBuilder sb = new StringBuilder("{\"profiles\":[");
        boolean first = true;
        for (String name : names) {
            if (!first) sb.append(',');
            first = false;
            String data = files.get(name);
            sb.append("{\"id\":").append(Json.escape(name))
                    .append(",\"data\":").append(data == null ? "null" : data).append('}');
        }
        sb.append("]}");
        return sb.toString();
    }

    static String save(Map<String, Object> body) {
        Object nameRaw = body.get("name");
        Object data = body.get("data");
        if (!(nameRaw instanceof String) || ((String) nameRaw).trim().isEmpty()) {
            return "{\"ok\":false,\"error\":\"name required\"}";
        }
        if (data == null) return "{\"ok\":false,\"error\":\"data required\"}";
        String id = idOf((String) nameRaw);
        String json;
        try {
            // serialize the data untouched through the tiny parser/writer
            json = write(data);
        } catch (RuntimeException e) {
            return "{\"ok\":false,\"error\":\"invalid data\"}";
        }
        File file = new File(dir(), id + ".json");
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(json.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            return "{\"ok\":false,\"error\":\"could not save profile\"}";
        }
        return "{\"ok\":true,\"id\":" + Json.escape(id) + ",\"name\":" + Json.escape((String) nameRaw) + "}";
    }

    static String delete(Map<String, Object> body) {
        Object id = body.get("id");
        if (!(id instanceof String) || ((String) id).isEmpty()) {
            return "{\"ok\":false,\"error\":\"id required\"}";
        }
        // ids come back from list() as file slugs already; reject anything path-like
        String name = (String) id;
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            boolean safe = (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '_';
            if (!safe) return "{\"ok\":false,\"error\":\"bad id\"}";
        }
        File file = new File(dir(), name + ".json");
        boolean removed = file.isFile() && file.delete();
        return "{\"ok\":" + removed + "}";
    }

    private static String read(File file) {
        try (FileInputStream in = new FileInputStream(file)) {
            byte[] bytes = new byte[(int) file.length()];
            int off = 0;
            while (off < bytes.length) {
                int r = in.read(bytes, off, bytes.length - off);
                if (r < 0) break;
                off += r;
            }
            return new String(bytes, 0, off, StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "null";
        }
    }

    private static String idOf(String name) {
        StringBuilder sb = new StringBuilder();
        String lower = name.trim().toLowerCase();
        for (int i = 0; i < lower.length() && sb.length() < 48; i++) {
            char c = lower.charAt(i);
            if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-' || c == '_') {
                sb.append(c);
            } else if (c == ' ') {
                sb.append('-');
            }
        }
        if (sb.length() == 0) sb.append("profile");
        // disambiguate names that collapse to the same id
        int hash = lower.hashCode() & 0xffff;
        return sb + "-" + Integer.toHexString(hash);
    }

    /** Re-serializes a parsed JSON value. */
    @SuppressWarnings("unchecked")
    private static String write(Object value) {
        if (value == null) return "null";
        if (value instanceof String) return Json.escape((String) value);
        if (value instanceof Boolean) return value.toString();
        if (value instanceof Number) {
            double n = ((Number) value).doubleValue();
            if (!Double.isFinite(n)) return "0";
            if (n == Math.rint(n) && Math.abs(n) < 1e15) return Long.toString((long) n);
            return Double.toString(Math.round(n * 1e6) / 1e6);
        }
        if (value instanceof Map) {
            StringBuilder sb = new StringBuilder("{");
            boolean first = true;
            for (Map.Entry<String, Object> entry : ((Map<String, Object>) value).entrySet()) {
                if (!first) sb.append(',');
                first = false;
                sb.append(Json.escape(entry.getKey())).append(':').append(write(entry.getValue()));
            }
            return sb.append('}').toString();
        }
        if (value instanceof List) {
            StringBuilder sb = new StringBuilder("[");
            boolean first = true;
            for (Object item : (List<Object>) value) {
                if (!first) sb.append(',');
                first = false;
                sb.append(write(item));
            }
            return sb.append(']').toString();
        }
        return Json.escape(String.valueOf(value));
    }
}
