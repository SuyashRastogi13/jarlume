package com.jarlume.budget;

import com.jarlume.budget.BudgetDtos.*;
import com.jarlume.common.config.AppProperties;
import com.jarlume.common.exception.BadRequestException;
import com.jarlume.common.exception.ConflictException;
import com.jarlume.common.exception.NotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.*;
import java.util.List;

/**
 * Shared budgets. Every method starts by checking that the person is in the budget; to anyone
 * else it looks as if there is no such budget. Nothing of a person's own book is ever shown here.
 */
@Service
@RequiredArgsConstructor
public class BudgetService {

    static final int MAX_BUDGETS = 10, MAX_MEMBERS = 20, MAX_SPENDS_A_MONTH = 1000, MAX_SPENDS = 20_000, CODE_LENGTH = 20;
    static final Duration INVITE_WORKS = Duration.ofDays(7);
    private static final String ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String IN_CHARGE = "(SELECT min(id) FROM budget_members WHERE budget_id = ?)";

    private final JdbcTemplate jdbc;
    private final AppProperties props;
    private final Clock clock;

    @Transactional(readOnly = true)
    public List<SharedBudget> mine(Long userId, YearMonth month) {
        record Row(long id, String name, java.math.BigDecimal amount) {
        }
        return jdbc.query("SELECT b.id, b.name, b.amount FROM budgets b JOIN budget_members m ON m.budget_id = b.id WHERE m.user_id = ? ORDER BY m.id",
                        (rs, i) -> new Row(rs.getLong(1), rs.getString(2), rs.getBigDecimal(3).stripTrailingZeros()), userId)
                .stream().map(b -> {
                    List<Member> members = members(userId, b.id());
                    boolean mine = members.stream().anyMatch(m -> m.me() && m.inCharge());
                    return new SharedBudget(b.id(), b.name(), b.amount(), mine, members, spends(userId, b.id(), month));
                }).toList();
    }

    private List<Member> members(Long userId, long budget) {
        return jdbc.query("SELECT m.id, u.full_name, m.user_id FROM budget_members m JOIN users u ON u.id = m.user_id WHERE m.budget_id = ? ORDER BY m.id",
                (rs, i) -> new Member(rs.getLong(1), rs.getString(2), rs.getLong(3) == userId, i == 0), budget);
    }

    private List<Spend> spends(Long userId, long budget, YearMonth month) {
        return jdbc.query("""
                SELECT s.id, s.spent_on, s.amount, s.category, s.note, m.id AS member, u.full_name, s.user_id
                FROM budget_spends s
                LEFT JOIN users u ON u.id = s.user_id
                LEFT JOIN budget_members m ON m.budget_id = s.budget_id AND m.user_id = s.user_id
                WHERE s.budget_id = ? AND s.spent_on BETWEEN ? AND ?
                ORDER BY s.spent_on DESC, s.id DESC""",
                (rs, i) -> new Spend(rs.getLong("id"), rs.getObject("spent_on", LocalDate.class), rs.getBigDecimal("amount").stripTrailingZeros(),
                        rs.getString("category"), rs.getString("note"), rs.getObject("member", Long.class), rs.getString("full_name"),
                        userId.equals(rs.getObject("user_id", Long.class))),
                budget, month.atDay(1), month.atEndOfMonth());
    }

    @Transactional
    public Started create(Long userId, BudgetRequest request) {
        roomForOneMore(userId);
        Long id = jdbc.queryForObject("INSERT INTO budgets (name, amount) VALUES (?, round(?, 4)) RETURNING id", Long.class,
                request.name().strip(), request.amount());
        jdbc.update("INSERT INTO budget_members (budget_id, user_id) VALUES (?, ?)", id, userId);
        return new Started(id);
    }

    @Transactional
    public void change(Long userId, long budget, BudgetRequest request) {
        mustBeInCharge(userId, budget);
        jdbc.update("UPDATE budgets SET name = ?, amount = round(?, 4) WHERE id = ?", request.name().strip(), request.amount(), budget);
    }

    @Transactional
    public void delete(Long userId, long budget) {
        mustBeInCharge(userId, budget);
        jdbc.update("DELETE FROM budgets WHERE id = ?", budget);
    }

    @Transactional
    public Invite invite(Long userId, long budget) {
        mustBeInCharge(userId, budget);
        StringBuilder code = new StringBuilder();
        for (int i = 0; i < CODE_LENGTH; i++) code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        jdbc.update("UPDATE budgets SET invite = ?, invite_expires = ? WHERE id = ?", code.toString(),
                Timestamp.from(clock.instant().plus(INVITE_WORKS)), budget);
        // After the #, so the code never reaches a server log or another website.
        return new Invite(props.baseUrl() + "/join#" + code);
    }

    @Transactional(readOnly = true)
    public Invitation invitation(Long userId, String code) {
        long budget = budgetOf(code);
        List<Member> members = members(userId, budget);
        return new Invitation(jdbc.queryForObject("SELECT name FROM budgets WHERE id = ?", String.class, budget),
                members.getFirst().name(), members.stream().anyMatch(Member::me));
    }

    @Transactional
    public void join(Long userId, String code) {
        long budget = lock(budgetOf(code));
        budgetOf(code); // still the same link, now that nobody else can change it
        if (isIn(userId, budget)) return;
        roomForOneMore(userId);
        if (count("SELECT count(*) FROM budget_members WHERE budget_id = ?", budget) >= MAX_MEMBERS) {
            throw new BadRequestException("This budget already has as many people as it can hold.");
        }
        jdbc.update("INSERT INTO budget_members (budget_id, user_id) VALUES (?, ?)", budget, userId);
    }

    @Transactional
    public void removeMember(Long userId, long budget, long member) {
        lock(budget);
        mustBeIn(userId, budget);
        boolean me = count("SELECT count(*) FROM budget_members WHERE id = ? AND budget_id = ? AND user_id = ?", member, budget, userId) > 0;
        if (!me) mustBeInCharge(userId, budget);
        if (jdbc.update("DELETE FROM budget_members WHERE id = ? AND budget_id = ?", member, budget) == 0) {
            throw new NotFoundException("That person is not in this budget any more.");
        }
        // Someone who was removed must not walk back in with the old link.
        if (!me) jdbc.update("UPDATE budgets SET invite = NULL, invite_expires = NULL WHERE id = ?", budget);
    }

    @Transactional
    public Spend spend(Long userId, long budget, SpendRequest request, ZoneId zone) {
        lock(budget);
        mustBeIn(userId, budget);
        LocalDate today = LocalDate.ofInstant(clock.instant(), zone == null ? ZoneOffset.UTC : zone);
        // One day of room, for someone whose clock or time zone is a little off.
        if (request.date().isAfter(today.plusDays(1)) || request.date().getYear() < 2000) {
            throw new BadRequestException("Pick a day that is not in the future.");
        }
        YearMonth month = YearMonth.from(request.date());
        if (count("SELECT count(*) FROM budget_spends WHERE budget_id = ? AND spent_on BETWEEN ? AND ?", budget, month.atDay(1), month.atEndOfMonth()) >= MAX_SPENDS_A_MONTH) {
            throw new BadRequestException("That is more than one budget can hold in a month.");
        }
        if (count("SELECT count(*) FROM budget_spends WHERE budget_id = ?", budget) >= MAX_SPENDS) {
            throw new BadRequestException("This budget is full. Start a new one.");
        }
        Long id = jdbc.queryForObject("INSERT INTO budget_spends (budget_id, user_id, spent_on, amount, category, note) VALUES (?, ?, ?, round(?, 4), ?, ?) RETURNING id",
                Long.class, budget, userId, request.date(), request.amount(), request.cat(), request.note().strip());
        return spends(userId, budget, month).stream().filter(s -> s.id() == id).findFirst().orElseThrow();
    }

    @Transactional
    public void removeSpend(Long userId, long budget, long spend) {
        mustBeIn(userId, budget);
        List<Long> by = jdbc.query("SELECT user_id FROM budget_spends WHERE id = ? AND budget_id = ?", (rs, i) -> rs.getObject(1, Long.class), spend, budget);
        if (by.isEmpty()) throw new NotFoundException("This was already deleted.");
        if (!userId.equals(by.getFirst())) mustBeInCharge(userId, budget);
        jdbc.update("DELETE FROM budget_spends WHERE id = ? AND budget_id = ?", spend, budget);
    }

    private long budgetOf(String code) {
        return jdbc.queryForList("SELECT id FROM budgets WHERE invite = ? AND invite_expires > ?", Long.class, code, Timestamp.from(clock.instant()))
                .stream().findFirst().orElseThrow(() -> new NotFoundException("This invitation does not work any more. Ask for a new link."));
    }

    /** Holds the budget until this is done, so that two people at once go one after the other. */
    private long lock(long budget) {
        return jdbc.queryForList("SELECT id FROM budgets WHERE id = ? FOR UPDATE", Long.class, budget).stream().findFirst().orElseThrow(BudgetService::gone);
    }

    private boolean isIn(Long userId, long budget) {
        return count("SELECT count(*) FROM budget_members WHERE budget_id = ? AND user_id = ?", budget, userId) > 0;
    }

    private void mustBeIn(Long userId, long budget) {
        if (!isIn(userId, budget)) throw gone();
    }

    private void mustBeInCharge(Long userId, long budget) {
        mustBeIn(userId, budget);
        if (count("SELECT count(*) FROM budget_members WHERE user_id = ? AND id = " + IN_CHARGE, userId, budget) == 0) {
            throw new AccessDeniedException("Only the person in charge can do this");
        }
    }

    private void roomForOneMore(Long userId) {
        // Holds the person's own row, so two requests at once can't both take the last place.
        jdbc.queryForList("SELECT id FROM users WHERE id = ? FOR UPDATE", userId);
        if (count("SELECT count(*) FROM budget_members WHERE user_id = ?", userId) >= MAX_BUDGETS) {
            throw new ConflictException("You can be in 10 shared budgets at most. Leave one first.");
        }
    }

    private long count(String sql, Object... args) {
        Long n = jdbc.queryForObject(sql, Long.class, args);
        return n == null ? 0 : n;
    }

    private static NotFoundException gone() {
        return new NotFoundException("You are not in this budget any more.");
    }
}
