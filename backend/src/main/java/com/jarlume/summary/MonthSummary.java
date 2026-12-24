package com.jarlume.summary;

import com.jarlume.common.text.Money;
import com.jarlume.common.text.Words;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/**
 * The figures of one month, ready to be drawn or put in an email. Amounts are in rupees.
 *
 * @param upTo     the last day counted when the month isn't over yet, otherwise null
 * @param planned  the monthly amount, with what was carried over into this month
 * @param before   what the month before cost, or null when there is nothing to compare with
 * @param parts    what each category cost, the largest first
 * @param days     what each day cost, from the 1st
 * @param biggest  the largest expenses
 * @param expenses every expense, or null in a shared summary, which never holds them
 */
public record MonthSummary(YearMonth month, LocalDate upTo, String lang, String currency, BigDecimal rate,
                           BigDecimal spent, BigDecimal planned, BigDecimal income, BigDecimal daily, BigDecimal before,
                           BigDecimal needs, BigDecimal wants, List<Part> parts, List<BigDecimal> days,
                           List<Line> biggest, List<Line> expenses) {

    public record Part(String category, BigDecimal amount) {
    }

    public record Line(LocalDate date, String what, String category, String group, String account, BigDecimal amount) {
    }

    /** For a share link: the totals only, without a single expense. */
    public MonthSummary totalsOnly() {
        return new MonthSummary(month, upTo, lang, currency, rate, spent, planned, income, daily, before, needs, wants, parts, days, null, null);
    }

    public Words words() {
        return Words.in(lang);
    }

    public Money money() {
        return Money.in(currency, rate);
    }

    public BigDecimal left() {
        return planned.subtract(spent);
    }
}
