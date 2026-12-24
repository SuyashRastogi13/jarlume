package com.jarlume.share;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ShareApiTest extends IntegrationTest {

    private JsonNode share(Person who, boolean name, boolean amounts) throws Exception {
        return reply(as(who, body(post("/api/shares"), Map.of("month", "2026-11", "showName", name, "showAmounts", amounts))), 201);
    }

    private static String path(JsonNode share) {
        return share.get("url").asString().replace("https://jarlume.test", "");
    }

    @Test
    void anyoneWithTheLinkSeesThePictureUntilItIsRemoved() throws Exception {
        Person who = signUpWithSample();
        JsonNode s = share(who, true, true);
        String page = mvc.perform(get(path(s))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(page).contains("November 2026: Asha’s month in Jarlume", "og:image", s.get("url").asString() + "/picture.png").doesNotContain("Rao", who.email());
        mvc.perform(get(path(s) + "/picture.png")).andExpect(status().isOk()).andExpect(content().contentType("image/png"));

        reply(as(signUp(), delete("/api/shares/" + s.get("id").asLong())), 404); // not theirs to remove
        reply(as(who, delete("/api/shares/" + s.get("id").asLong())), 204);
        assertThat(mvc.perform(get(path(s))).andExpect(status().isNotFound()).andReturn().getResponse().getContentAsString()).contains("does not work any more");
        reply(get(path(s) + "/picture.png"), 404);
    }

    @Test
    void noExpenseAndNoHiddenNameIsKeptInTheLink() throws Exception {
        Person who = signUpWithSample();
        String page = mvc.perform(get(path(share(who, false, false)))).andReturn().getResponse().getContentAsString();
        assertThat(page).doesNotContain("Asha");
        assertThat(jdbc.queryForObject("SELECT data::text FROM shares", String.class)).doesNotContain("Asha", "Chai", "expenses", "biggest");
        assertThat(reply(as(who, get("/api/shares")), 200).get(0).get("showAmounts").asBoolean()).isFalse();
    }
}
