package com.jarlume.share;

import com.jarlume.common.config.AppProperties;
import com.jarlume.common.exception.BadRequestException;
import com.jarlume.common.exception.NotFoundException;
import com.jarlume.share.ShareDtos.Card;
import com.jarlume.share.ShareDtos.CreateShareRequest;
import com.jarlume.share.ShareDtos.MyShare;
import com.jarlume.summary.MonthSummary;
import com.jarlume.summary.SummaryService;
import com.jarlume.user.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

/**
 * Sharing a month: freezes its totals behind a long random link that anyone who has it can open.
 * The owner can remove the link at any time, and nothing else of the account can be reached from it.
 */
@Service
@RequiredArgsConstructor
public class ShareService {

    static final int MAX_PER_DAY = 20, KEEP = 50, SLUG_LENGTH = 20;
    private static final String ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final SummaryService summaryService;
    private final UserService userService;
    private final AppProperties props;
    private final Clock clock;

    @Transactional
    public MyShare create(Long userId, CreateShareRequest request, ZoneId zone) {
        // Holds the person's own row, so links made at the same moment are all counted.
        jdbc.queryForList("SELECT id FROM users WHERE id = ? FOR UPDATE", userId);
        Integer today = jdbc.queryForObject("SELECT count(*) FROM shares WHERE user_id = ? AND created_at > ?", Integer.class,
                userId, Timestamp.from(clock.instant().minus(Duration.ofDays(1))));
        if (today != null && today >= MAX_PER_DAY) {
            throw new BadRequestException("That is a lot of links for one day. Try again tomorrow, or use one you already have.");
        }
        MonthSummary summary = summaryService.of(userId, request.month(), zone).totalsOnly();
        String name = request.showName() ? userService.getUser(userId).firstName() : null;
        String slug = newSlug();
        jdbc.update("INSERT INTO shares (user_id, slug, period, data, created_at) VALUES (?, ?, ?, ?::jsonb, ?)", userId, slug,
                request.month().toString(), json.writeValueAsString(new Card(summary, name, request.showAmounts())), Timestamp.from(clock.instant()));
        // Only the newest are kept, and the older links stop working.
        jdbc.update("DELETE FROM shares WHERE user_id = ? AND id NOT IN (SELECT id FROM shares WHERE user_id = ? ORDER BY id DESC LIMIT ?)",
                userId, userId, KEEP);
        return mine(userId).getFirst();
    }

    @Transactional(readOnly = true)
    public List<MyShare> mine(Long userId) {
        return jdbc.query("SELECT id, slug, period, data->>'name' IS NOT NULL, (data->>'showAmounts')::boolean, created_at "
                        + "FROM shares WHERE user_id = ? ORDER BY id DESC",
                (rs, i) -> new MyShare(rs.getLong(1), props.baseUrl() + "/s/" + rs.getString(2), YearMonth.parse(rs.getString(3)),
                        rs.getBoolean(4), rs.getBoolean(5), rs.getTimestamp(6).toInstant()), userId);
    }

    @Transactional
    public void delete(Long userId, Long id) {
        if (jdbc.update("DELETE FROM shares WHERE id = ? AND user_id = ?", id, userId) == 0) {
            throw new NotFoundException("This link was already removed.");
        }
    }

    /** Public: anyone with the link. */
    @Transactional(readOnly = true)
    public Optional<Card> find(String slug) {
        return jdbc.queryForList("SELECT data::text FROM shares WHERE slug = ?", String.class, slug).stream().findFirst()
                .map(text -> json.readValue(text, Card.class));
    }

    private static String newSlug() {
        StringBuilder out = new StringBuilder(SLUG_LENGTH);
        for (int i = 0; i < SLUG_LENGTH; i++) out.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        return out.toString();
    }
}
