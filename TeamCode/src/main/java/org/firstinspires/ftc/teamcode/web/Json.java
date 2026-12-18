package org.firstinspires.ftc.teamcode.web;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tiny JSON writer/parser. TeamCode cannot rely on a JSON library being on the robot at runtime,
 * and the dashboard payloads are small and simple.
 */
public final class Json {

    private final StringBuilder out = new StringBuilder(256);
    private boolean empty = true;

    private Json() {
        out.append('{');
    }

    public static Json object() {
        return new Json();
    }

    public static String escape(String value) {
        if (value == null) return "null";
        StringBuilder b = new StringBuilder(value.length() + 2);
        b.append('"');
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                default:
                    if (c < 0x20) {
                        b.append(String.format("\\u%04x", (int) c));
                    } else {
                        b.append(c);
                    }
            }
        }
        b.append('"');
        return b.toString();
    }

    private Json key(String key) {
        if (!empty) out.append(',');
        empty = false;
        out.append(escape(key)).append(':');
        return this;
    }

    public Json put(String key, String value) {
        key(key).out.append(escape(value));
        return this;
    }

    public Json put(String key, double value) {
        key(key);
        out.append(finite(value));
        return this;
    }

    public Json put(String key, int value) {
        key(key).out.append(value);
        return this;
    }

    public Json put(String key, long value) {
        key(key).out.append(value);
        return this;
    }

    public Json put(String key, boolean value) {
        key(key).out.append(value);
        return this;
    }

    /** Writes an already-formatted JSON value (array or object). */
    public Json putRaw(String key, String rawJson) {
        key(key).out.append(rawJson);
        return this;
    }

    public Json putNull(String key) {
        key(key).out.append("null");
        return this;
    }

    @Override
    public String toString() {
        return out.toString() + '}';
    }

    static String finite(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return "0";
        if (value == Math.rint(value) && Math.abs(value) < 1e15) {
            return Long.toString((long) value);
        }
        return Double.toString(Math.round(value * 1000.0) / 1000.0);
    }

    // ---------------------------------------------------------------- parsing

    /** Parses a JSON document into Map / List / String / Double / Boolean / null. */
    public static Object parse(String text) {
        Parser parser = new Parser(text == null ? "" : text);
        Object value = parser.value();
        parser.skipSpace();
        if (!parser.done()) throw new IllegalArgumentException("trailing JSON at " + parser.pos);
        return value;
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> parseObject(String text) {
        Object value = parse(text);
        if (!(value instanceof Map)) throw new IllegalArgumentException("expected a JSON object");
        return (Map<String, Object>) value;
    }

    private static final class Parser {
        private final String text;
        private int pos;

        Parser(String text) {
            this.text = text;
        }

        boolean done() {
            return pos >= text.length();
        }

        void skipSpace() {
            while (pos < text.length() && Character.isWhitespace(text.charAt(pos))) pos++;
        }

        Object value() {
            skipSpace();
            if (done()) throw new IllegalArgumentException("unexpected end of JSON");
            char c = text.charAt(pos);
            switch (c) {
                case '{': return object();
                case '[': return array();
                case '"': return string();
                case 't': expect("true"); return Boolean.TRUE;
                case 'f': expect("false"); return Boolean.FALSE;
                case 'n': expect("null"); return null;
                default: return number();
            }
        }

        Map<String, Object> object() {
            Map<String, Object> map = new LinkedHashMap<>();
            pos++; // {
            skipSpace();
            if (peek() == '}') {
                pos++;
                return map;
            }
            while (true) {
                skipSpace();
                String key = string();
                skipSpace();
                if (peek() != ':') throw new IllegalArgumentException("expected ':' at " + pos);
                pos++;
                map.put(key, value());
                skipSpace();
                char c = peek();
                pos++;
                if (c == '}') return map;
                if (c != ',') throw new IllegalArgumentException("expected ',' or '}' at " + (pos - 1));
            }
        }

        List<Object> array() {
            List<Object> list = new ArrayList<>();
            pos++; // [
            skipSpace();
            if (peek() == ']') {
                pos++;
                return list;
            }
            while (true) {
                list.add(value());
                skipSpace();
                char c = peek();
                pos++;
                if (c == ']') return list;
                if (c != ',') throw new IllegalArgumentException("expected ',' or ']' at " + (pos - 1));
            }
        }

        String string() {
            if (peek() != '"') throw new IllegalArgumentException("expected string at " + pos);
            pos++;
            StringBuilder b = new StringBuilder();
            while (true) {
                if (done()) throw new IllegalArgumentException("unterminated string");
                char c = text.charAt(pos++);
                if (c == '"') return b.toString();
                if (c != '\\') {
                    b.append(c);
                    continue;
                }
                if (done()) throw new IllegalArgumentException("unterminated escape");
                char e = text.charAt(pos++);
                switch (e) {
                    case '"': b.append('"'); break;
                    case '\\': b.append('\\'); break;
                    case '/': b.append('/'); break;
                    case 'b': b.append('\b'); break;
                    case 'f': b.append('\f'); break;
                    case 'n': b.append('\n'); break;
                    case 'r': b.append('\r'); break;
                    case 't': b.append('\t'); break;
                    case 'u':
                        if (pos + 4 > text.length()) throw new IllegalArgumentException("bad \\u escape");
                        b.append((char) Integer.parseInt(text.substring(pos, pos + 4), 16));
                        pos += 4;
                        break;
                    default: throw new IllegalArgumentException("bad escape \\" + e);
                }
            }
        }

        Double number() {
            int start = pos;
            if (peek() == '-') pos++;
            while (!done()) {
                char c = text.charAt(pos);
                if ((c >= '0' && c <= '9') || c == '.' || c == 'e' || c == 'E' || c == '+' || c == '-') {
                    pos++;
                } else {
                    break;
                }
            }
            if (start == pos) throw new IllegalArgumentException("expected a value at " + pos);
            return Double.valueOf(text.substring(start, pos));
        }

        char peek() {
            if (done()) throw new IllegalArgumentException("unexpected end of JSON");
            return text.charAt(pos);
        }

        void expect(String literal) {
            if (!text.startsWith(literal, pos)) throw new IllegalArgumentException("expected " + literal + " at " + pos);
            pos += literal.length();
        }
    }
}
