package com.jarlume.data;

import com.jarlume.common.text.Words;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;

import java.sql.Date;
import java.sql.Types;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/** Reads and writes the "books" and "expenses" tables. Every query is limited to one user. */
@Repository
@RequiredArgsConstructor
public class BookStore {

    private static final RowMapper<Expense> EXPENSE = (rs, i) -> new Expense(rs.getLong("id"),
            rs.getObject("spent_on", LocalDate.class), rs.getString("category"), rs.getBigDecimal("amount").stripTrailingZeros(),
            rs.getString("note"), rs.getObject("account_id", Long.class), rs.getString("sub"), rs.getObject("is_need", Boolean.class));

    private final JdbcTemplate jdbc;
    private final JsonMapper json;

    /** An empty book for a new account. */
    public void create(Long userId) {
        jdbc.update("INSERT INTO books (user_id) VALUES (?)", userId);
    }

    public long version(Long userId) {
        return one("SELECT version FROM books WHERE user_id = ?", userId);
    }

    String mark(Long userId) {
        return jdbc.queryForList("SELECT last_mark FROM books WHERE user_id = ?", String.class, userId).stream()
                .filter(Objects::nonNull).findFirst().orElse(null);
    }

    /** The version, holding the row until the save is done, so two saves at once go one after the other. */
    long lockVersion(Long userId) {
        return one("SELECT version FROM books WHERE user_id = ? FOR UPDATE", userId);
    }

    public Optional<Book> book(Long userId) {
        return jdbc.queryForList("SELECT data::text FROM books WHERE user_id = ? AND data IS NOT NULL", String.class, userId)
                .stream().findFirst().map(text -> json.readValue(text, Book.class));
    }

    /** The words of the language this person chose. */
    public Words words(Long userId) {
        return Words.in(jdbc.queryForList("SELECT coalesce(data->>'lang', 'en') FROM books WHERE user_id = ?", String.class, userId)
                .stream().findFirst().orElse("en"));
    }

    public List<Expense> expenses(Long userId) {
        return jdbc.query("SELECT * FROM expenses WHERE user_id = ? ORDER BY spent_on, id", EXPENSE, userId);
    }

    public List<Expense> expenses(Long userId, YearMonth month) {
        return jdbc.query("SELECT * FROM expenses WHERE user_id = ? AND spent_on BETWEEN ? AND ? ORDER BY spent_on, id", EXPENSE,
                userId, month.atDay(1), month.atEndOfMonth());
    }

    void saveBook(Long userId, Book book) {
        jdbc.update("UPDATE books SET data = ?::jsonb WHERE user_id = ?", json.writeValueAsString(book), userId);
    }

    long nextVersion(Long userId, String mark) {
        Long n = jdbc.queryForObject("UPDATE books SET version = version + 1, last_mark = ?, updated_at = now() WHERE user_id = ? RETURNING version",
                Long.class, mark, userId);
        return n == null ? 0 : n;
    }

    void clear(Long userId, Collection<YearMonth> months) {
        jdbc.batchUpdate("DELETE FROM expenses WHERE user_id = ? AND spent_on BETWEEN ? AND ?", months.stream()
                .map(m -> new Object[]{userId, Date.valueOf(m.atDay(1)), Date.valueOf(m.atEndOfMonth())}).toList());
    }

    void add(Long userId, List<Expense> expenses) {
        jdbc.batchUpdate("INSERT INTO expenses (user_id, id, spent_on, amount, category, sub, account_id, is_need, note) "
                + "VALUES (?, ?, ?, round(?, 4), ?, ?, ?, ?, ?)", expenses, 500, (ps, e) -> {
            ps.setLong(1, userId);
            ps.setLong(2, e.id());
            ps.setObject(3, e.date());
            ps.setBigDecimal(4, e.amount());
            ps.setString(5, e.cat());
            ps.setString(6, e.sub());
            ps.setObject(7, e.acct(), Types.BIGINT);
            ps.setObject(8, e.need(), Types.BOOLEAN);
            ps.setString(9, e.note());
        });
    }

    long countExpenses(Long userId) {
        return one("SELECT count(*) FROM expenses WHERE user_id = ?", userId);
    }

    private long one(String sql, Long userId) {
        Long n = jdbc.queryForObject(sql, Long.class, userId);
        return n == null ? 0 : n;
    }
}
