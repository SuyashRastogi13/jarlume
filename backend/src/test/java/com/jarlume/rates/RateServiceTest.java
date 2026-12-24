package com.jarlume.rates;

import com.jarlume.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

class RateServiceTest extends IntegrationTest {

    @Autowired RateService service;

    @Test
    void savesUsableRatesAndKeepsTheOldOneForTheRest() throws Exception {
        reply(get("/api/public/rates"), 204);
        service.save(LocalDate.of(2026, 12, 25), new RateService.Reply("success", "INR",
                Map.of("USD", new BigDecimal("0.0125"), "EUR", new BigDecimal("500"), "GBP", BigDecimal.ZERO)));
        var r = reply(get("/api/public/rates"), 200);
        assertThat(r.get("day").asString()).isEqualTo("2026-12-25");
        assertThat(r.get("rupees").get("USD").asDouble()).isEqualTo(80);
        assertThat(r.get("rupees").get("EUR").asDouble()).isEqualTo(99.147); // 500 euros a rupee can't be right
        assertThat(r.get("rupees").get("GBP").asDouble()).isEqualTo(118.46);
        assertThat(r.get("rupees").size()).isEqualTo(152);
    }

    @Test
    void refusesAnErrorReply() {
        assertThatThrownBy(() -> service.save(LocalDate.now(), new RateService.Reply("error", null, null))).isInstanceOf(IllegalStateException.class);
    }
}
