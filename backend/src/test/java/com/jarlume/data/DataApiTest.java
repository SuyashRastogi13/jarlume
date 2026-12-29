package com.jarlume.data;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

class DataApiTest extends IntegrationTest {

    private Map<String, Object> expense(long id, String date, Object amount) {
        return Map.of("id", id, "date", date, "cat", "eating", "amount", amount, "note", "Chai", "acct", 1);
    }

    private int save(Person who, long base, Object months) throws Exception {
        return mvc.perform(as(who, body(put("/api/data"), Map.of("base", base, "months", months)))).andReturn().getResponse().getStatus();
    }

    @Test
    void everythingComesBackAsItWasSaved() throws Exception {
        Person who = signUpWithSample();
        JsonNode back = reply(as(who, get("/api/data")), 200);
        ObjectNode sample = sample();
        assertThat(same(back.get("book"), sample.get("book"))).isTrue();
        assertThat(back.get("expenses").size()).isEqualTo(sample.get("expenses").size());
        Map<Long, JsonNode> byId = new java.util.HashMap<>();
        back.get("expenses").forEach(e -> byId.put(e.get("id").asLong(), e));
        for (JsonNode e : sample.get("expenses")) assertThat(same(byId.get(e.get("id").asLong()), e)).as(e.toString()).isTrue();
    }

    /** Equal, with 5 and 5.0 being the same number. */
    private static boolean same(JsonNode a, JsonNode b) {
        if (a == null || b == null) return a == b;
        if (a.isNumber() && b.isNumber()) return a.decimalValue().compareTo(b.decimalValue()) == 0;
        if (a.isObject()) return a.size() == b.size() && a.propertyNames().stream().allMatch(k -> same(a.get(k), b.get(k)));
        if (a.isArray()) {
            if (a.size() != b.size()) return false;
            for (int i = 0; i < a.size(); i++) if (!same(a.get(i), b.get(i))) return false;
            return true;
        }
        return a.equals(b);
    }

    @Test
    void aNewAccountIsEmptyAndNothingNewIsSaidShortly() throws Exception {
        Person who = signUp();
        JsonNode all = reply(as(who, get("/api/data")), 200);
        assertThat(all.has("book")).isFalse();
        assertThat(all.get("expenses").size()).isZero();
        reply(as(who, get("/api/data?have=0")), 204);
        assertThat(save(who, 0, Map.of("2026-12", List.of(expense(1, "2026-12-24", 20))))).isEqualTo(200);
        assertThat(reply(as(who, get("/api/data?have=0")), 200).get("version").asLong()).isEqualTo(1);
    }

    @Test
    void anOldVersionCantOverwriteANewOne() throws Exception {
        Person who = signUp();
        assertThat(save(who, 0, Map.of("2026-12", List.of(expense(1, "2026-12-24", 20))))).isEqualTo(200);
        assertThat(save(who, 0, Map.of("2026-12", List.of()))).isEqualTo(409);
        assertThat(reply(as(who, get("/api/data")), 200).get("expenses").size()).isEqualTo(1);
    }

    @Test
    void ofTwoSavesAtOnceOnlyOneWins() throws Exception {
        Person who = signUp();
        try (var pool = Executors.newFixedThreadPool(DataGate.PER_PERSON)) {
            List<Callable<Integer>> tries = java.util.stream.LongStream.rangeClosed(1, DataGate.PER_PERSON)
                    .<Callable<Integer>>mapToObj(i -> () -> save(who, 0, Map.of("2026-12", List.of(expense(i, "2026-12-24", i))))).toList();
            List<Integer> codes = pool.invokeAll(tries).stream().map(f -> {
                try { return f.get(); } catch (Exception e) { throw new IllegalStateException(e); }
            }).toList();
            assertThat(codes).containsOnlyOnce(200).filteredOn(c -> c != 200).containsOnly(409);
        }
        assertThat(reply(as(who, get("/api/data")), 200).get("expenses").size()).isEqualTo(1);
    }

    @Test
    void anExpenseCanMoveToAnotherMonth() throws Exception {
        Person who = signUp();
        save(who, 0, Map.of("2026-12", List.of(expense(1, "2026-12-02", 20))));
        assertThat(save(who, 1, Map.of("2026-12", List.of(), "2026-11", List.of(expense(1, "2026-11-30", 20))))).isEqualTo(200);
        assertThat(reply(as(who, get("/api/data")), 200).get("expenses").get(0).get("date").asString()).isEqualTo("2026-11-30");
    }

    @Test
    void wrongDataIsRefusedAndNothingOfItIsSaved() throws Exception {
        Person who = signUp();
        assertThat(save(who, 0, Map.of("2026-12", List.of(expense(1, "2026-11-02", 20))))).isEqualTo(400);  // wrong month
        assertThat(save(who, 0, Map.of("2026-12", List.of(expense(1, "2026-12-02", 20), expense(1, "2026-12-03", 5))))).isEqualTo(400); // same id
        assertThat(save(who, 0, Map.of("2026-12", List.of(expense(1, "2026-12-02", -5))))).isEqualTo(400);
        assertThat(save(who, 0, Map.of("2026-13", List.of()))).isEqualTo(400);
        assertThat(save(who, 0, Map.of("2026-12", List.of(expense(1, "2026-12-02", "1e999999999"))))).isEqualTo(400);
        ObjectNode book = (ObjectNode) sample().get("book");
        book.put("surprise", true); // a field the server doesn't know must not be lost quietly
        reply(as(who, body(put("/api/data"), Map.of("base", 0, "book", book))), 400);
        assertThat(reply(as(who, get("/api/data")), 200).get("version").asLong()).isZero();
    }

    @Test
    void nobodySeesAnotherPersonsData() throws Exception {
        Person asha = signUpWithSample(), ravi = signUp();
        JsonNode his = reply(as(ravi, get("/api/data")), 200);
        assertThat(his.get("expenses").size()).isZero();
        // The same ids in two accounts don't clash, and clearing his month leaves hers alone.
        assertThat(save(ravi, 0, Map.of("2026-12", List.of(expense(1, "2026-12-02", 20))))).isEqualTo(200);
        assertThat(save(ravi, 1, Map.of("2026-12", List.of()))).isEqualTo(200);
        assertThat(reply(as(asha, get("/api/data")), 200).get("expenses").size()).isEqualTo(sample().get("expenses").size());
    }

    @Test
    void hugeBodiesAreRefused() throws Exception {
        reply(body(post("/api/auth/login"), "{\"email\":\"" + "a".repeat(70_000) + "\"}"), 413);
    }

    /** A website whose reply got lost finds its own mark and knows that its save did arrive. */
    @Test
    void theLastSaveKeepsItsMark() throws Exception {
        Person who = signUp();
        reply(as(who, body(put("/api/data"), Map.of("base", 0, "mark", "abc123", "months", Map.of()))), 200);
        assertThat(reply(as(who, get("/api/data")), 200).get("mark").asString()).isEqualTo("abc123");
    }

    @Test
    void amountsWithTooManyDigitsAreRefused() throws Exception {
        Person who = signUp();
        for (String amount : List.of("1e131000", "1e300", "1e-16000")) {
            ObjectNode book = (ObjectNode) sample().get("book");
            ((ObjectNode) book.get("income").get(0)).put("amount", new java.math.BigDecimal(amount));
            reply(as(who, body(put("/api/data"), Map.of("base", 0, "book", book))), 400);
        }
        ObjectNode book = (ObjectNode) sample().get("book");
        ((ObjectNode) book.get("income").get(0)).put("amount", 1.4210854715202004e-14); // what browsers make of 0.1 + 0.2 - 0.3
        reply(as(who, body(put("/api/data"), Map.of("base", 0, "book", book))), 200);
    }

    @Test
    void oddRequestsAreRefusedWithoutAnErrorOfOurs() throws Exception {
        Person who = signUp();
        var r = reply(as(who, delete("/api/budgets/999").accept(org.springframework.http.MediaType.APPLICATION_XML)), 404);
        assertThat(r.get("message").asString()).contains("not in this budget");
        reply(as(who, get("/api/data").contentType("multipart/form-data")), 200);
        reply(get("/api/data").accept(org.springframework.http.MediaType.APPLICATION_XML), 401);
    }
}
