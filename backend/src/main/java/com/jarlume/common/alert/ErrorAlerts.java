package com.jarlume.common.alert;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.LoggerContext;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.classic.spi.IThrowableProxy;
import ch.qos.logback.core.AppenderBase;
import com.jarlume.common.mail.EmailPage;
import com.jarlume.common.mail.MailSender;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Emails the owner of the website when something breaks. It listens to the server's log, so it hears of
 * everything logged as an error: requests that failed, the nightly jobs, and the database being away.
 *
 * - The same problem is told once an hour, and there are at most 10 emails a day, because Brevo's free
 *   300 a day are needed for everybody else's emails.
 * - The email names the kind of error and the line of code. Error messages can hold somebody's email or
 *   figures, so they stay in the log.
 */
@Slf4j
@Component
public class ErrorAlerts {

    static final Duration QUIET = Duration.ofHours(1), DAY = Duration.ofDays(1);
    static final int MAX_PER_DAY = 10;
    private static final String OURS = "com.jarlume.";

    private static final class Seen {
        Instant toldAt;
        int since;
    }

    private final MailSender sender;
    private final String to;
    private final ZoneId zone;
    private final Clock clock;
    private final Map<String, Seen> seen = new HashMap<>();
    private final List<Instant> told = new ArrayList<>();
    private final AppenderBase<ILoggingEvent> listener = new AppenderBase<>() {
        @Override
        protected void append(ILoggingEvent event) {
            if (event.getLevel().isGreaterOrEqual(Level.ERROR)) heard(event);
        }
    };

    public ErrorAlerts(MailSender sender, @Value("${app.alerts.to:}") String to,
                       @Value("${app.alerts.time-zone:Asia/Kolkata}") String zone, Clock clock) {
        this.sender = sender;
        this.to = to.trim();
        this.zone = ZoneId.of(zone);
        this.clock = clock;
    }

    @PostConstruct
    void listen() {
        if (to.isEmpty() || !sender.isConfigured() || !(LoggerFactory.getILoggerFactory() instanceof LoggerContext context)) return;
        listener.setContext(context);
        listener.start();
        context.getLogger(Logger.ROOT_LOGGER_NAME).addAppender(listener);
        log.info("Error alerts are on");
    }

    @PreDestroy
    void stop() {
        if (listener.isStarted()) ((LoggerContext) listener.getContext()).getLogger(Logger.ROOT_LOGGER_NAME).detachAppender(listener);
        listener.stop();
    }

    private void heard(ILoggingEvent event) {
        // Hibernate logs every refused row as an error, also those our code expects, such as a second
        // sign-up with one email. A real problem reaches our own code and is logged there.
        if (event.getLoggerName().startsWith("org.hibernate")) return;
        String kind = "Error", place = null;
        for (IThrowableProxy t = event.getThrowableProxy(); t != null; t = t.getCause()) {
            kind = t.getClassName().substring(t.getClassName().lastIndexOf('.') + 1);
            String at = place(t);
            if (at != null) place = at;
        }
        if (place == null) place = event.getLoggerName().substring(event.getLoggerName().lastIndexOf('.') + 1);

        int missed;
        Instant now = clock.instant();
        synchronized (seen) {
            seen.values().removeIf(s -> !s.toldAt.isAfter(now.minus(DAY)));
            told.removeIf(t -> !t.isAfter(now.minus(DAY)));
            Seen s = seen.get(kind + "|" + place);
            if (s != null && s.toldAt.isAfter(now.minus(QUIET)) || told.size() >= MAX_PER_DAY) {
                if (s != null) s.since++;
                return;
            }
            if (s == null) seen.put(kind + "|" + place, s = new Seen());
            missed = s.since;
            s.since = 0;
            s.toldAt = now;
            told.add(now);
        }
        MailSender.Email email = write(kind, place, event.getMessage(), missed, now);
        Thread.ofVirtual().start(() -> {
            try {
                sender.send(email);
            } catch (RuntimeException e) {
                log.warn("Error alert could not be sent: {}", e.getMessage()); // a warning, so it does not cause another alert
            }
        });
    }

    /** The first line of our own code in this error, such as "SummaryPainter.pdf, line 120". */
    private static String place(IThrowableProxy t) {
        for (var line : t.getStackTraceElementProxyArray()) {
            StackTraceElement at = line.getStackTraceElement();
            if (at.getClassName().startsWith(OURS) && !at.getClassName().contains("$$")) {
                return at.getClassName().substring(at.getClassName().lastIndexOf('.') + 1) + "." + at.getMethodName() + ", line " + at.getLineNumber();
            }
        }
        return null;
    }

    private MailSender.Email write(String kind, String place, String message, int missed, Instant now) {
        List<String> text = new ArrayList<>(List.of("Something went wrong on Jarlume on "
                + DateTimeFormatter.ofPattern("d MMMM yyyy 'at' HH:mm", Locale.ENGLISH).withZone(zone).format(now) + " (" + zone.getId() + ").",
                "What: " + kind, "Where: " + place,
                // The sentence as written in the code, with {} where the details would be
                "The server's note: " + (message == null || message.isBlank() ? "none" : message.substring(0, Math.min(200, message.length())))));
        if (missed > 0) text.add("It also happened " + missed + (missed == 1 ? " time" : " times") + " since the last email about it.");
        text.add("The same problem is told once an hour at most. To see all of it, open jarlume in Render and choose Logs.");
        String link = "https://dashboard.render.com", words = "Open Render:";
        return new MailSender.Email(to, "Jarlume", "Jarlume problem: " + kind + " in " + place,
                EmailPage.text(text, words, link, null, null), EmailPage.html(text, words, link, null, null), null);
    }
}
