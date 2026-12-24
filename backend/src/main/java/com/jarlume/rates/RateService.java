package com.jarlume.rates;

import com.jarlume.common.text.Money;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.MathContext;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

/**
 * Fetches the exchange rates once a day from ExchangeRate-API's free service, which needs no key
 * (its terms ask for the "Rates By Exchange Rate API" link in the website's footer).
 * If it can't be reached, the last rates stay in use.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RateService {

    private static final String SOURCE = "https://open.er-api.com/v6/latest/INR";

    /** @param rupees what one unit of each currency costs in rupees */
    public record Rates(LocalDate day, Map<String, BigDecimal> rupees) {
    }

    record Reply(String result, String base_code, Map<String, BigDecimal> rates) {
    }

    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final Clock clock;
    @Value("${app.jobs.rates-enabled:true}")
    private final boolean enabled;

    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        if (enabled) Thread.ofVirtual().start(this::hourly);
    }

    /** Looks every hour, and asks the service only when today's rates are missing. */
    @Scheduled(cron = "0 20 * * * *")
    public void hourly() {
        LocalDate today = LocalDate.now(clock.withZone(ZoneOffset.UTC));
        if (!enabled || latest().filter(r -> !r.day().isBefore(today)).isPresent()) return;
        try {
            String reply = RestClient.create().get().uri(SOURCE).retrieve().body(String.class);
            // Its reply has more fields than are needed here, so they are read one by one.
            var tree = json.readTree(reply);
            save(today, new Reply(tree.path("result").asString(""), tree.path("base_code").asString(""),
                    json.convertValue(tree.path("rates"), new TypeReference<Map<String, BigDecimal>>() { })));
        } catch (RuntimeException e) {
            log.warn("Exchange rates could not be fetched, the last ones stay in use: {}", e.getMessage());
        }
    }

    void save(LocalDate day, Reply reply) {
        if (!"success".equals(reply.result()) || !"INR".equals(reply.base_code()) || reply.rates() == null) {
            throw new IllegalStateException("The reply is not a list of rates");
        }
        Map<String, BigDecimal> last = latest().map(Rates::rupees).orElse(Map.of()), rupees = new TreeMap<>();
        for (Money.Currency c : Money.currencies().values()) {
            BigDecimal perRupee = reply.rates().get(c.code()), old = last.getOrDefault(c.code(), c.rupees());
            BigDecimal now = perRupee == null || perRupee.signum() <= 0 ? old : BigDecimal.ONE.divide(perRupee, new MathContext(8));
            // A rate ten times off from one day to the next is a mistake somewhere, not a market.
            boolean sane = now.compareTo(old.multiply(BigDecimal.TEN)) < 0 && now.multiply(BigDecimal.TEN).compareTo(old) > 0;
            rupees.put(c.code(), sane ? now : old);
        }
        rupees.put("INR", BigDecimal.ONE);
        jdbc.update("INSERT INTO exchange_rates (day, rupees) VALUES (?, ?::jsonb) ON CONFLICT (day) DO UPDATE SET rupees = excluded.rupees",
                day, json.writeValueAsString(rupees));
        log.info("Exchange rates of {} saved", day);
    }

    public Optional<Rates> latest() {
        return jdbc.query("SELECT day, rupees::text FROM exchange_rates ORDER BY day DESC LIMIT 1", (rs, i) -> new Rates(
                rs.getObject(1, LocalDate.class), json.readValue(rs.getString(2), new TypeReference<Map<String, BigDecimal>>() { }))).stream().findFirst();
    }
}
