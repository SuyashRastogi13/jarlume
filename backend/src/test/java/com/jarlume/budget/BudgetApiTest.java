package com.jarlume.budget;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.time.LocalDateTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class BudgetApiTest extends IntegrationTest {

    private JsonNode all(Person who) throws Exception {
        return reply(as(who, get("/api/budgets?month=2026-12")), 200);
    }

    private long start(Person who) throws Exception {
        reply(as(who, body(post("/api/budgets"), Map.of("name", "Our flat", "amount", 20000))), 201);
        return all(who).get(0).get("id").asLong();
    }

    private String invite(Person who, long id) throws Exception {
        String url = reply(as(who, post("/api/budgets/" + id + "/invite")), 200).get("url").asString();
        assertThat(url).startsWith("https://jarlume.test/join#");
        return url.substring(url.indexOf('#') + 1);
    }

    private void join(Person who, String code, int expected) throws Exception {
        reply(as(who, body(post("/api/budgets/join"), Map.of("code", code))), expected);
    }

    private JsonNode spend(Person who, long id, int amount, String day, int expected) throws Exception {
        return reply(as(who, body(post("/api/budgets/" + id + "/spends"), Map.of("date", day, "amount", amount, "cat", "groceries", "note", "Milk"))), expected);
    }

    @Test
    void twoPeopleSpendFromOneBudget() throws Exception {
        Person asha = signUp(), ravi = signUp();
        long id = start(asha);
        String code = invite(asha, id);
        JsonNode look = reply(as(ravi, get("/api/budgets/invitations/" + code)), 200);
        assertThat(look.get("budget").asString()).isEqualTo("Our flat");
        assertThat(look.get("joined").asBoolean()).isFalse();
        assertThat(all(ravi)).isEmpty();
        join(ravi, code, 204);
        join(ravi, code, 204); // twice changes nothing
        spend(asha, id, 300, "2026-12-20", 201);
        long his = spend(ravi, id, 200, "2026-12-24", 201).get("id").asLong();
        spend(ravi, id, 999, "2026-11-30", 201); // another month

        JsonNode seen = all(ravi).get(0);
        assertThat(seen.get("members")).hasSize(2);
        assertThat(seen.get("mine").asBoolean()).isFalse();
        assertThat(all(asha).get(0).get("mine").asBoolean()).isTrue();
        assertThat(seen.get("spends")).hasSize(2);
        assertThat(seen.get("spends").get(0).get("id").asLong()).isEqualTo(his);
        assertThat(seen.get("spends").get(0).get("mine").asBoolean()).isTrue();
        assertThat(seen.get("spends").get(1).get("mine").asBoolean()).isFalse();
        assertThat(seen.toString()).doesNotContain(asha.email(), ravi.email());
        assertThat(reply(as(ravi, get("/api/data")), 200).get("expenses")).isEmpty(); // their own book is untouched
    }

    @Test
    void strangersCanDoNothingAndMembersOnlyTheirPart() throws Exception {
        Person asha = signUp(), ravi = signUp(), stranger = signUp();
        long id = start(asha);
        join(ravi, invite(asha, id), 204);
        long hers = spend(asha, id, 300, "2026-12-20", 201).get("id").asLong();
        Map<String, Object> change = Map.of("name", "Mine now", "amount", 1);
        long ashaMember = all(ravi).get(0).get("members").get(0).get("id").asLong();

        mvc.perform(get("/api/budgets?month=2026-12")).andExpect(status().isUnauthorized());
        assertThat(all(stranger)).isEmpty();
        spend(stranger, id, 5, "2026-12-20", 404);
        for (var who : Map.of(stranger, 404, ravi, 403).entrySet()) {
            reply(as(who.getKey(), body(put("/api/budgets/" + id), change)), who.getValue());
            reply(as(who.getKey(), delete("/api/budgets/" + id)), who.getValue());
            reply(as(who.getKey(), post("/api/budgets/" + id + "/invite")), who.getValue());
            reply(as(who.getKey(), delete("/api/budgets/" + id + "/spends/" + hers)), who.getValue());
            reply(as(who.getKey(), delete("/api/budgets/" + id + "/members/" + ashaMember)), who.getValue());
        }
        // Someone in charge of one budget has no say in another
        long other = start(stranger);
        reply(as(stranger, delete("/api/budgets/" + other + "/spends/" + hers)), 404);
        reply(as(stranger, delete("/api/budgets/" + other + "/members/" + ashaMember)), 404);
        assertThat(all(asha).get(0).get("name").asString()).isEqualTo("Our flat");
        assertThat(all(asha).get(0).get("spends")).hasSize(1);
        reply(as(asha, body(put("/api/budgets/" + id), Map.of("name", "Home", "amount", 500))), 204);
        assertThat(all(ravi).get(0).get("name").asString()).isEqualTo("Home");
    }

    @Test
    void invitationsEnd() throws Exception {
        Person asha = signUp(), ravi = signUp();
        long id = start(asha);
        String old = invite(asha, id), code = invite(asha, id);
        join(ravi, old, 404);
        join(ravi, code, 204);
        long his = all(ravi).get(0).get("members").get(1).get("id").asLong();
        reply(as(asha, delete("/api/budgets/" + id + "/members/" + his)), 204);
        assertThat(all(ravi)).isEmpty();
        join(ravi, code, 404); // removed people can't come back with the same link
        String last = invite(asha, id);
        at(LocalDateTime.of(2026, 12, 31, 12, 1));
        Person late = signUp();
        join(late, last, 404);
    }

    @Test
    void whoeverIsLeftTakesOverAndTheLastOneClosesIt() throws Exception {
        Person asha = signUp(), ravi = signUp();
        long id = start(asha);
        join(ravi, invite(asha, id), 204);
        spend(asha, id, 300, "2026-12-20", 201);
        reply(as(asha, body(delete("/api/users/me"), Map.of("password", "secret123"))), 204);
        JsonNode left = all(ravi).get(0);
        assertThat(left.get("mine").asBoolean()).isTrue();
        assertThat(left.get("spends")).hasSize(1);
        assertThat(left.get("spends").get(0).has("name")).isFalse();
        reply(as(ravi, delete("/api/budgets/" + id + "/members/" + left.get("members").get(0).get("id").asLong())), 204);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM budgets", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM budget_spends", Integer.class)).isZero();
    }

    @Test
    void wrongAmountsAndDaysAreRefused() throws Exception {
        Person asha = signUp();
        long id = start(asha);
        spend(asha, id, 0, "2026-12-20", 400);
        spend(asha, id, 10, "2026-12-26", 400);
        reply(as(asha, body(post("/api/budgets"), Map.of("name", " ", "amount", 5))), 400);
        for (int i = 1; i < BudgetService.MAX_BUDGETS; i++) start(asha);
        reply(as(asha, body(post("/api/budgets"), Map.of("name", "One more", "amount", 5))), 409);
        reply(as(asha, delete("/api/budgets/" + id)), 204);
        assertThat(all(asha)).hasSize(BudgetService.MAX_BUDGETS - 1);
        mvc.perform(get("/join")).andExpect(status().isOk());
    }
}
