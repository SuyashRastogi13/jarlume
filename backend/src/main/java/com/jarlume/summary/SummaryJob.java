package com.jarlume.summary;

import com.jarlume.common.mail.MailSender.Attachment;
import com.jarlume.common.mail.Mailer;
import com.jarlume.common.text.Words;
import com.jarlume.summary.MonthSummary.Part;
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

import java.time.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Emails everyone their summary of the month, with the PDF.
 *
 * When: on the last day of the month from 8 in the evening, in each person's own
 * time zone, so it covers the 1st to the last day. It is checked every hour and at
 * start-up. If the server was asleep that evening, the first two days of the next
 * month catch up.
 *
 * summary_log makes sure each person gets each month only once. Months in which
 * nothing was saved are left out.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SummaryJob {

    static final int SEND_FROM_HOUR = 20, CATCH_UP_DAYS = 2;
    /** Brevo's free plan sends up to 300 emails a day; the rest go out on the next days. */
    static final int MAX_PER_RUN = 100;

    private final UserRepository userRepository;
    private final SummaryService summaryService;
    private final SummaryPainter painter;
    private final Mailer mailer;
    private final JdbcTemplate jdbc;
    private final Clock clock;
    @Value("${app.jobs.summary-enabled:true}")
    private final boolean enabled;

    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        // A separate thread, so a slow send never delays the start.
        if (enabled) Thread.ofVirtual().start(this::hourly);
    }

    @Scheduled(cron = "0 5 * * * *")
    public void hourly() {
        if (enabled && mailer.isConfigured()) run();
    }

    /** Which month is due at this local time, if any. */
    static Optional<YearMonth> dueMonth(LocalDateTime now) {
        YearMonth month = YearMonth.from(now);
        if (now.toLocalDate().equals(month.atEndOfMonth()) && now.getHour() >= SEND_FROM_HOUR) return Optional.of(month);
        return now.getDayOfMonth() <= CATCH_UP_DAYS ? Optional.of(month.minusMonths(1)) : Optional.empty();
    }

    /** Returns how many emails were sent. Synchronized, so the start-up run and an hourly one can't overlap. */
    synchronized int run() {
        int sent = 0;
        for (String zone : jdbc.queryForList("SELECT DISTINCT time_zone FROM users WHERE summary_emails", String.class)) {
            Optional<YearMonth> due = dueMonth(LocalDateTime.now(clock.withZone(ZoneId.of(zone))));
            if (due.isEmpty()) continue;
            YearMonth month = due.get();
            List<Long> waiting = jdbc.queryForList("""
                    SELECT u.id FROM users u
                    WHERE u.summary_emails AND u.time_zone = ?
                      AND NOT EXISTS (SELECT 1 FROM summary_log l WHERE l.user_id = u.id AND l.period = ?)
                      AND EXISTS (SELECT 1 FROM expenses e WHERE e.user_id = u.id AND e.spent_on BETWEEN ? AND ?)
                    ORDER BY u.id LIMIT ?""", Long.class, zone, month.toString(), month.atDay(1), month.atEndOfMonth(), MAX_PER_RUN - sent);
            for (Long id : waiting) if (sendOne(id, month, ZoneId.of(zone))) sent++;
            if (sent >= MAX_PER_RUN) break;
        }
        if (sent > 0) log.info("Sent {} monthly summaries", sent);
        return sent;
    }

    private boolean sendOne(Long userId, YearMonth month, ZoneId zone) {
        // Written down first: if the server stops right after sending, nobody gets the same email twice.
        jdbc.update("INSERT INTO summary_log (user_id, period) VALUES (?, ?)", userId, month.toString());
        try {
            User user = userRepository.findById(userId).orElseThrow();
            MonthSummary s = summaryService.of(userId, month, zone);
            Words w = s.words();
            mailer.send(user, w, w.get("mail.summary.subject", w.month(month)), sentences(s, w),
                    new Attachment("jarlume-" + month + ".pdf", painter.pdf(s, user.getFullName())));
            return true;
        } catch (RuntimeException e) {
            log.warn("Monthly summary failed for user {}: {}", userId, e.getMessage());
            jdbc.update("DELETE FROM summary_log WHERE user_id = ? AND period = ?", userId, month.toString()); // try again next hour
            return false;
        }
    }

    static List<String> sentences(MonthSummary s, Words w) {
        List<String> out = new ArrayList<>();
        out.add(w.get("mail.summary.spent", w.month(s.month()), s.money().format(s.spent()), s.money().format(s.planned()))
                + (w == Words.in("ja") ? "" : " ")
                + w.get(s.left().signum() < 0 ? "mail.summary.over" : "mail.summary.left", s.money().format(s.left().abs())));
        if (!s.parts().isEmpty()) {
            Part most = s.parts().getFirst();
            out.add(w.get("mail.summary.most", w.category(most.category()), s.money().format(most.amount())));
        }
        out.add(w.get("mail.summary.file"));
        return out;
    }
}
