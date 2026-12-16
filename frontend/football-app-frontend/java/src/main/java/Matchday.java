import com.eclipsesource.json.*;
import org.teavm.jso.JSExport;

public final class Matchday {
    private static JsonArray items(JsonObject o, String key) {
        JsonValue value = o.get(key);
        return value != null && value.isArray() ? value.asArray() : new JsonArray();
    }

    private static JsonObject team(JsonObject t) {
        JsonArray logos = items(t, "logos");
        String logo = logos.isEmpty() ? "/placeholder.svg" : logos.get(0).asObject().getString("href", "");
        return new JsonObject().add("id", t.getString("id", ""))
            .add("name", t.getString("displayName", "TBD"))
            .add("shortName", t.getString("shortDisplayName", "TBD"))
            .add("tla", t.getString("abbreviation", "TBD"))
            .add("crest", t.getString("logo", logo));
    }

    private static JsonValue goals(JsonObject side, boolean scheduled) {
        JsonValue score = side.get("score");
        if (scheduled || score == null || score.isNull()) return Json.NULL;
        if (score.isObject()) score = score.asObject().get("displayValue");
        if (score == null || score.isNull()) return Json.NULL;
        return score.isNumber() ? score : Json.value(Integer.parseInt(score.asString()));
    }

    private static JsonObject match(JsonObject event, String league, String code) {
        JsonObject game = event.get("competitions").asArray().get(0).asObject();
        JsonObject clock = game.get("status").asObject();
        JsonObject type = clock.get("type").asObject();
        String status = switch (type.getString("name", "")) {
            case "STATUS_POSTPONED" -> "POSTPONED";
            case "STATUS_CANCELED", "STATUS_CANCELLED" -> "CANCELLED";
            case "STATUS_HALFTIME" -> "PAUSED";
            case "STATUS_SUSPENDED" -> "SUSPENDED";
            default -> switch (type.getString("state", "")) {
                case "in" -> "IN_PLAY";
                case "post" -> "FINISHED";
                default -> "TIMED";
            };
        };
        JsonObject result = new JsonObject().add("id", code + "-" + event.get("id").asString())
            .add("utcDate", game.get("date").asString()).add("status", status)
            .add("competition", new JsonObject().add("name", league));
        if (status.equals("IN_PLAY")) result.add("minute", (int)(clock.getDouble("clock", 0) / 60));
        if (game.get("venue") != null && game.get("venue").isObject())
            result.add("venue", game.get("venue").asObject().getString("fullName", ""));
        JsonObject full = new JsonObject();
        for (JsonValue v : items(game, "competitors")) {
            JsonObject side = v.asObject();
            String key = side.get("homeAway").asString();
            result.add(key + "Team", team(side.get("team").asObject()));
            full.add(key, goals(side, !status.equals("IN_PLAY") && !status.equals("PAUSED") && !status.equals("FINISHED")));
        }
        if (full.get("home") == null || full.get("away") == null) throw new IllegalArgumentException();
        return result.add("score", new JsonObject().add("fullTime", full));
    }

    @JSExport
    public static String scores(String json, String league, String code) {
        JsonArray events = Json.parse(json).asObject().get("events").asArray();
        JsonArray matches = new JsonArray();
        for (JsonValue event : events) {
            try {
                matches.add(match(event.asObject(), league, code));
            } catch (RuntimeException malformed) {
                // Ignore an incomplete fixture without dropping the other results.
            }
        }
        if (!events.isEmpty() && matches.isEmpty()) throw new IllegalArgumentException("No valid fixtures");
        return matches.toString();
    }

    @JSExport
    public static String standings(String json) {
        JsonArray rows = new JsonArray();
        for (JsonValue group : items(Json.parse(json).asObject(), "children")) {
            JsonObject table = group.asObject().get("standings").asObject();
            for (JsonValue entry : items(table, "entries")) {
                JsonObject e = entry.asObject();
                JsonObject row = new JsonObject().add("team", team(e.get("team").asObject()));
                for (JsonValue value : items(e, "stats")) {
                    JsonObject stat = value.asObject();
                    String key = switch (stat.getString("name", "")) {
                        case "rank" -> "position";
                        case "gamesPlayed" -> "playedGames";
                        case "wins" -> "won";
                        case "ties" -> "draw";
                        case "losses" -> "lost";
                        case "pointsFor" -> "goalsFor";
                        case "pointsAgainst" -> "goalsAgainst";
                        case "pointDifferential" -> "goalDifference";
                        case "points" -> "points";
                        default -> null;
                    };
                    if (key != null) row.add(key, stat.get("value"));
                }
                rows.add(row);
            }
        }
        return rows.toString();
    }
}
