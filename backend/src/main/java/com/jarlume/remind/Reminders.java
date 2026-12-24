package com.jarlume.remind;

import com.jarlume.common.text.Money;
import com.jarlume.common.text.Words;
import com.jarlume.data.Book;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * Finds what is coming up: subscriptions about to renew, and bills and card bills about to be due.
 * For subscriptions and cards the rules are the same as for the reminder at the bottom of the website.
 */
final class Reminders {

    private Reminders() {
    }

    /** @param item "plan-4", "bill-2" or "card-3", to remember that it was sent */
    record Reminder(String item, LocalDate due, String sentence, boolean plan) {
    }

    /** @param spentFrom what the expenses paid from each account add up to; the key null holds those without one */
    static List<Reminder> soon(Book book, Map<Long, BigDecimal> spentFrom, LocalDate today) {
        if (book.remind() == 0) return List.of();
        LocalDate until = today.plusDays(book.remind());
        Words w = Words.in(book.lang());
        Money money = Money.in(book.currency(), book.pin() != null && book.pin().cur().equals(book.currency()) ? book.pin().rupees() : null);
        List<Reminder> out = new ArrayList<>();
        for (Book.Bill b : book.bills()) {
            if (!Boolean.TRUE.equals(b.plan())) {
                // A weekly bill would always be within a week, so it is mentioned the day before
                LocalDate from = b.next().minusDays(b.every().equals("week") ? 1 : book.remind());
                if (b.next().isBefore(today) || today.isBefore(from)) continue;
                out.add(new Reminder("bill-" + b.id(), b.next(), w.get("mail.remind.bill", b.name(), w.day(b.next()), money.format(b.amount())), false));
                continue;
            }
            boolean running = b.stopped() == null, decided = b.next().equals(b.kept());
            if (!running || decided || b.next().isBefore(today) || b.next().isAfter(until)) continue;
            out.add(new Reminder("plan-" + b.id(), b.next(), w.get(Boolean.TRUE.equals(b.trial()) ? "mail.remind.trial" : "mail.remind.plan",
                    b.name(), w.day(b.next()), money.format(b.amount())), true));
        }
        for (Book.Account a : book.accounts()) {
            if (!a.kind().equals("card") || a.due() == null) continue;
            LocalDate due = cardDue(a.due(), today);
            BigDecimal owed = balance(book, a, spentFrom).negate();
            boolean paid = book.transfers().stream().anyMatch(t -> t.to() == a.id() && t.date().isAfter(due.minusDays(21)));
            if (owed.signum() <= 0 || paid || due.isAfter(until)) continue;
            out.add(new Reminder("card-" + a.id(), due, w.get("mail.remind.card", a.name(), w.day(due), money.format(owed)), false));
        }
        out.sort(Comparator.comparing(Reminder::due).thenComparing(Reminder::item));
        return out;
    }

    /** The next time this day of the month comes round; the 31st is the last day of shorter months. */
    static LocalDate cardDue(int day, LocalDate today) {
        LocalDate due = on(YearMonth.from(today), day);
        return due.isBefore(today) ? on(YearMonth.from(today).plusMonths(1), day) : due;
    }

    private static LocalDate on(YearMonth month, int day) {
        return month.atDay(Math.min(day, month.lengthOfMonth()));
    }

    static BigDecimal balance(Book book, Book.Account a, Map<Long, BigDecimal> spentFrom) {
        BigDecimal b = a.start();
        for (Book.Income i : book.income()) if (accountOf(book, i.acct()) == a.id()) b = b.add(i.amount());
        for (Map.Entry<Long, BigDecimal> e : spentFrom.entrySet()) if (accountOf(book, e.getKey()) == a.id()) b = b.subtract(e.getValue());
        for (Book.Transfer t : book.transfers()) {
            if (t.to() == a.id()) b = b.add(t.amount());
            if (t.from() == a.id()) b = b.subtract(t.amount());
        }
        return b;
    }

    /** Money without an account, or with one that was removed, belongs to the first account. */
    private static long accountOf(Book book, Long id) {
        return book.accounts().stream().filter(a -> id != null && a.id() == id).findFirst().orElse(book.accounts().getFirst()).id();
    }
}
