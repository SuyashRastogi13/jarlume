package com.jarlume.remind;

import com.jarlume.common.mail.Mailer;
import com.jarlume.common.text.Words;
import com.jarlume.data.Book;
import com.jarlume.data.BookStore;
import com.jarlume.remind.Reminders.Reminder;
import com.jarlume.user.User;
import com.jarlume.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * One email a day at most, from 9 in the morning in each person's own time zone, with every
 * subscription, bill and card bill that has come within the days they chose. Each is mentioned once.
 * Only for people who gave permission: the switch is off until they turn it on.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReminderJob {

    static final int FROM_HOUR = 9, TO_HOUR = 22, MAX_PER_RUN = 100;

    private final UserRepository userRepository;
    private final BookStore bookStore;
    private final Mailer mailer;
    private final JdbcTemplate jdbc;
    private final Clock clock;
    @Value("${app.jobs.reminders-enabled:true}")
    private final boolean enabled;

    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        if (enabled) Thread.ofVirtual().start(this::hourly);
    }

    @Scheduled(cron = "0 10 * * * *")
    public void hourly() {
        if (enabled && mailer.isConfigured()) run();
    }

    synchronized int run() {
        int sent = 0;
        for (String zone : jdbc.queryForList("SELECT DISTINCT time_zone FROM users WHERE reminder_emails", String.class)) {
            LocalDateTime now = LocalDateTime.now(clock.withZone(ZoneId.of(zone)));
            if (now.getHour() < FROM_HOUR || now.getHour() >= TO_HOUR) continue;
            LocalDate today = now.toLocalDate();
            for (Long id : jdbc.queryForList("SELECT id FROM users WHERE reminder_emails AND time_zone = ? "
                    + "AND (reminders_on IS NULL OR reminders_on < ?) ORDER BY id", Long.class, zone, today)) {
                if (sent >= MAX_PER_RUN) return sent;
                try {
                    if (sendOne(id, today)) sent++;
                    jdbc.update("UPDATE users SET reminders_on = ? WHERE id = ?", today, id);
                } catch (RuntimeException e) {
                    log.warn("Reminder failed for user {}: {}", id, e.getMessage()); // looked at again next hour
                }
            }
        }
        return sent;
    }

    private boolean sendOne(Long userId, LocalDate today) {
        Book book = bookStore.book(userId).orElse(null);
        User user = userRepository.findById(userId).orElse(null);
        if (book == null || user == null) return false;
        List<Reminder> fresh = Reminders.soon(book, spentFrom(userId), today).stream().filter(r -> claim(userId, r)).toList();
        if (fresh.isEmpty()) return false;
        Words w = Words.in(book.lang());
        List<String> text = new ArrayList<>(fresh.stream().map(Reminder::sentence).toList());
        if (fresh.stream().anyMatch(Reminder::plan)) text.add(w.get("mail.remind.decide"));
        try {
            mailer.send(user, w, fresh.size() == 1 ? fresh.getFirst().sentence() : w.get("mail.remind.many", fresh.size()), text, null);
            return true;
        } catch (RuntimeException e) {
            fresh.forEach(r -> jdbc.update("DELETE FROM reminder_log WHERE user_id = ? AND item = ? AND due_on = ?", userId, r.item(), r.due()));
            throw e;
        }
    }

    /** True the first time only. */
    private boolean claim(Long userId, Reminder r) {
        return jdbc.update("INSERT INTO reminder_log (user_id, item, due_on) VALUES (?, ?, ?) ON CONFLICT DO NOTHING", userId, r.item(), r.due()) == 1;
    }

    private Map<Long, BigDecimal> spentFrom(Long userId) {
        Map<Long, BigDecimal> out = new HashMap<>();
        jdbc.query("SELECT account_id, sum(amount) FROM expenses WHERE user_id = ? GROUP BY account_id",
                rs -> { out.put(rs.getObject(1, Long.class), rs.getBigDecimal(2)); }, userId);
        return out;
    }
}
