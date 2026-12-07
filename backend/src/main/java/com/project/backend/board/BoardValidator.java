package com.project.backend.board;

import com.project.backend.web.ApiException;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

@Component
public class BoardValidator {
    private static final int MAX_BYTES = 15 * 1024 * 1024;
    private static final Set<String> TYPES = Set.of("note", "tasks", "link", "image", "calendar", "day", "drawing");

    public String validateAndSerialize(JsonNode content) {
        if (content == null || !content.isObject()
            || content.path("version").asInt() != 2
            || !text(content, "title", 500)
            || !content.path("camera").isObject()
            || !finite(content.path("camera"), "x") || !finite(content.path("camera"), "y")
            || !finite(content.path("camera"), "scale")
            || content.path("camera").path("scale").asDouble() < 0.2
            || content.path("camera").path("scale").asDouble() > 2.5
            || !content.path("items").isArray() || content.path("items").size() > 10000) {
            invalid();
        }
        String serialized = content.toString();
        if (serialized.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "BOARD_TOO_LARGE", "Доска превышает лимит 15 МБ. Удалите часть изображений.");
        }
        Set<String> ids = new HashSet<>();
        for (JsonNode item : content.path("items")) {
            String type = item.path("type").asText();
            String id = item.path("id").asText();
            if (!item.isObject() || !TYPES.contains(type) || id.length() > 100
                || !id.matches("[a-zA-Z0-9-]+") || !ids.add(id)
                || !text(item, "title", 10000)
                || !finite(item, "x") || !finite(item, "y")
                || !finite(item, "w") || !finite(item, "h")
                || item.path("w").asDouble() < (type.equals("drawing") ? 1 : 190)
                || item.path("h").asDouble() < (type.equals("drawing") ? 1 : 120)) {
                invalid();
            }
            if (type.equals("note") && !text(item, "text", 1_000_000)) invalid();
            if (type.equals("link") && !text(item, "url", 10000)) invalid();
            if (type.equals("tasks")) {
                if (!item.path("tasks").isArray() || item.path("tasks").size() > 10000) invalid();
                for (JsonNode task : item.path("tasks")) {
                    if (!text(task, "text", 100000) || !task.path("done").isBoolean()) invalid();
                }
            }
            if (type.equals("image") && (!item.path("src").isString()
                || !item.path("src").asText().matches("(?is)data:image/(png|jpeg|webp|gif|avif|bmp);base64,[a-z0-9+/=\\r\\n]+"))) invalid();
            if (type.equals("calendar") && !item.path("month").asText().matches("[0-9]{4}-(0[1-9]|1[0-2])")) invalid();
            if (type.equals("day") && !validDate(item.path("dayDate").asText())) invalid();
            if (type.equals("drawing") && (!text(item, "path", 4_000_000)
                || !text(item, "color", 100) || !finite(item, "size")
                || !finite(item, "viewWidth") || !finite(item, "viewHeight")
                || !item.path("erasures").isArray())) invalid();
        }
        return serialized;
    }

    private boolean finite(JsonNode node, String key) {
        return node.path(key).isNumber() && Double.isFinite(node.path(key).asDouble());
    }

    private boolean text(JsonNode node, String key, int max) {
        return node.path(key).isString() && node.path(key).asText().length() <= max;
    }

    private boolean validDate(String date) {
        try { java.time.LocalDate.parse(date); return date.length() == 10; }
        catch (java.time.format.DateTimeParseException e) { return false; }
    }

    private void invalid() {
        throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BOARD", "Некорректный формат доски. Данные не сохранены.");
    }
}
