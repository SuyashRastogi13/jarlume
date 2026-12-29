package com.jarlume.common.docs;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ApiDocsTest extends IntegrationTest {

    @Autowired RequestMappingHandlerMapping requestMappingHandlerMapping;

    @Test
    void everyAddressIsThereWithItsWords() throws Exception {
        JsonNode api = reply(get("/v3/api-docs"), 200);
        long ours = requestMappingHandlerMapping.getHandlerMethods().values().stream().filter(m -> m.getBeanType().getName().startsWith("com.jarlume.")).count();
        int found = 0;
        for (var path : api.get("paths").properties()) {
            for (var op : path.getValue().properties()) {
                found++;
                String what = op.getKey() + " " + path.getKey();
                assertThat(op.getValue().path("summary").asString("") + op.getValue().path("description").asString("")).as(what + " needs a line of Javadoc").isNotBlank();
                boolean open = path.getKey().matches("/api/(auth|public)/.*|/api/email/unsubscribe|/s/.*");
                assertThat(op.getValue().has("security")).as(what).isEqualTo(!open);
                assertThat(op.getValue().path("parameters").toString()).as(what).doesNotContain("\"zone\"", "\"user\"", "\"me\"");
            }
        }
        assertThat(found).isEqualTo((int) ours);
        assertThat(api.toString()).doesNotContain("passwordHash");
    }

    @Test
    void thePageOpens() throws Exception {
        mvc.perform(get("/docs")).andExpect(status().is3xxRedirection()).andExpect(redirectedUrl("/swagger-ui/index.html"));
        mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
    }

    @Test
    void aFormInsteadOfJsonIsTheCallersMistake() throws Exception {
        reply(post("/api/auth/login").contentType(MediaType.APPLICATION_FORM_URLENCODED).content("a=b"), 415);
    }
}
