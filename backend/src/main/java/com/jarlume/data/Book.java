package com.jarlume.data;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Everything a person keeps in Jarlume apart from the expenses: settings, accounts,
 * income, bills, subscriptions, loans, shared costs and savings jars.
 *
 * The field names are the ones the website uses. All amounts are in rupees.
 * A field that isn't listed here is refused, so when the website gets a new one,
 * add it here too.
 *
 * Every amount has a limit on its digits: a number such as 1e100000 is short to send, but adding it up
 * or writing it out would keep the server busy and leave the account unreadable.
 */
public record Book(
        // ---- Settings ----
        @NotNull @Size(max = 30) String name,
        @NotBlank @Size(max = 5) String lang,
        @NotNull @Pattern(regexp = "[A-Z]{3}") String currency,
        @Valid Pin pin,
        @NotNull @Positive @Digits(integer = 16, fraction = 10) BigDecimal budget,
        boolean calm,
        @NotBlank @Size(max = 20) String graph,
        /** The suggested split: how many percent of the monthly amount goes to each category. */
        @NotNull @Size(max = 6) Map<@Pattern(regexp = CATEGORY) String, @NotNull @Min(0) @Max(100) Integer> shares,
        /** Days before a renewal to remind; 0 is never. */
        @Min(0) @Max(60) int remind,

        /** Warn when this many percent of a category or of the month is spent; 0 is never, null is not chosen yet. */
        @Min(0) @Max(100) Integer warn,

        // ---- Accounts and money moving between them ----
        @NotNull @NotEmpty @Size(max = 100) List<@NotNull @Valid Account> accounts,
        @NotNull @Size(max = 5000) List<@NotNull @Valid Income> income,
        @NotNull @Size(max = 5000) List<@NotNull @Valid Transfer> transfers,

        // ---- Bills, subscriptions and loans ----
        @NotNull @Size(max = 500) List<@NotNull @Valid Bill> bills,
        @NotNull @Size(max = 1000) List<@NotNull @Size(max = 300) String> notPlans,
        @NotNull @Size(max = 100) List<@NotNull @Valid Loan> loans,

        // ---- Shared costs ----
        @NotNull @Size(max = 500) List<@NotNull @Valid Person> people,
        @NotNull @Size(max = 5000) List<@NotNull @Valid Shared> shared,
        @NotNull @Size(max = 5000) List<@NotNull @Valid Settled> settled,

        // ---- Savings, carried over amounts, needs and wants, own categories ----
        @NotNull @Size(max = 200) List<@NotNull @Valid Goal> goals,
        @NotNull @Size(max = 500) List<@NotNull @Valid Carried> carried,
        @NotNull @Size(max = 30) String carryTo,
        @NotNull @Pattern(regexp = MONTH) String carrySince,
        @NotNull @Size(max = 2000) Map<@Size(max = 300) String, @NotNull Boolean> kinds,
        @Min(0) @Max(100) int wantGoal,
        @NotNull @Size(max = 200) List<@NotNull @Valid Sub> subs) {

    public static final String CATEGORY = "home|groceries|eating|transport|bills|other";
    static final String MONTH = "\\d{4}-(0[1-9]|1[0-2])";

    /** What one unit of the chosen currency cost in rupees when it was chosen, so typed amounts never drift. */
    public record Pin(@NotNull @Pattern(regexp = "[A-Z]{3}") String cur, @NotNull @Positive @Digits(integer = 20, fraction = 60) BigDecimal rupees) {
    }

    /** @param rate a card's interest a month, in percent; tax on it, the bill's day, the least to pay and the paying account */
    public record Account(long id, @NotBlank @Size(max = 60) String name, @NotNull @Pattern(regexp = "bank|cash|wallet|card") String kind,
                          @NotNull @Digits(integer = 20, fraction = 60) BigDecimal start, @Digits(integer = 20, fraction = 60) BigDecimal rate, @Digits(integer = 20, fraction = 60) BigDecimal tax, @Min(1) @Max(31) Integer due,
                          @Digits(integer = 20, fraction = 60) BigDecimal min, Long from) {
    }

    public record Income(long id, @NotNull LocalDate date, @NotNull @Positive @Digits(integer = 20, fraction = 60) BigDecimal amount, @NotNull @Size(max = 300) String note, Long acct) {
    }

    public record Transfer(long id, @NotNull LocalDate date, @NotNull @Positive @Digits(integer = 20, fraction = 60) BigDecimal amount, long from, long to) {
    }

    /** A bill, or a subscription when plan is true. next is the day it is due again. */
    public record Bill(long id, @NotBlank @Size(max = 100) String name, @NotNull @Positive @Digits(integer = 20, fraction = 60) BigDecimal amount,
                       @NotNull @Pattern(regexp = CATEGORY) String cat, @Size(max = 40) String sub,
                       @NotNull @Pattern(regexp = "week|month|quarter|year") String every, @NotNull LocalDate next,
                       @Min(1) @Max(31) int day, Long acct, Boolean plan, Boolean trial, @Size(max = 10) String use,
                       @Size(max = 200) List<@NotNull @Valid OldPrice> was, LocalDate stopped, LocalDate kept) {
    }

    public record OldPrice(@NotNull @Digits(integer = 20, fraction = 60) BigDecimal amount, @NotNull LocalDate date) {
    }

    public record Loan(long id, @NotBlank @Size(max = 100) String name, @NotNull @Digits(integer = 20, fraction = 60) BigDecimal total, @NotNull @Digits(integer = 20, fraction = 60) BigDecimal left,
                       @NotNull @Digits(integer = 20, fraction = 60) BigDecimal rate, @NotNull @Digits(integer = 20, fraction = 60) BigDecimal emi, @NotNull LocalDate next, @Min(1) @Max(31) int day, Long acct) {
    }

    public record Person(long id, @NotBlank @Size(max = 100) String name) {
    }

    /** paid and with hold people's ids, or "me". */
    public record Shared(long id, @NotNull LocalDate date, @NotBlank @Size(max = 300) String note, @NotNull @Positive @Digits(integer = 20, fraction = 60) BigDecimal amount,
                         @NotNull Object paid, @NotEmpty @Size(max = 500) List<@NotNull Object> with) {
        @AssertTrue(message = "must be people's ids or \"me\"")
        boolean isPeople() {
            return paid == null || with == null || (who(paid) && with.stream().allMatch(Shared::who));
        }

        private static boolean who(Object x) {
            return "me".equals(x) || x instanceof Integer || x instanceof Long;
        }
    }

    public record Settled(long id, long person, @NotNull @Digits(integer = 20, fraction = 60) BigDecimal amount, @NotNull LocalDate date) {
    }

    /** @param by the day it should be full, if one was picked */
    public record Goal(long id, @NotBlank @Size(max = 100) String name, @NotNull @Positive @Digits(integer = 20, fraction = 60) BigDecimal target,
                       @NotNull @PositiveOrZero @Digits(integer = 20, fraction = 60) BigDecimal saved, @NotNull @Pattern(regexp = "#[0-9A-Fa-f]{6}") String color, LocalDate by) {
    }

    /** What was left of one month and where it went: "month:2027-01" or a jar. */
    public record Carried(long id, @NotNull @Pattern(regexp = MONTH) String from, @NotNull @Size(max = 30) String to,
                          @NotNull @PositiveOrZero @Digits(integer = 20, fraction = 60) BigDecimal amount, Boolean auto) {
    }

    public record Sub(@NotBlank @Size(max = 40) String id, @NotBlank @Size(max = 60) String name,
                      @NotNull @Pattern(regexp = CATEGORY) String group) {
    }
}
