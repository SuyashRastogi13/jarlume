package com.jarlume.summary;

import com.jarlume.common.exception.BadRequestException;
import com.jarlume.data.Book;
import com.jarlume.data.BookStore;
import com.jarlume.data.Expense;
import com.jarlume.common.text.Words;
import com.jarlume.summary.MonthSummary.Line;
import com.jarlume.summary.MonthSummary.Part;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** Works out one month's summary from what the person has saved. */
@Service
@RequiredArgsConstructor
public class SummaryService {

    private static final int BIGGEST = 5;
    private static final Set<String> NEEDED = Set.of("groceries", "bills", "transport");
    private static final Pattern NEEDED_WORDS =
            Pattern.compile("medicine|doctor|hospital|school|college|fees|notebook|health", Pattern.CASE_INSENSITIVE);

    private final BookStore store;
    private final Clock clock;

    @Transactional(readOnly = true)
    public MonthSummary of(Long userId, YearMonth month, ZoneId zone) {
        LocalDate today = LocalDate.now(clock.withZone(zone));
        if (month.isAfter(YearMonth.from(today))) throw new BadRequestException("This month has not started yet.");
        Book book = store.book(userId).orElseThrow(() -> new BadRequestException("There is nothing saved yet."));
        return build(book, store.expenses(userId, month), store.expenses(userId, month.minusMonths(1)), month, today);
    }

    static MonthSummary build(Book book, List<Expense> expenses, List<Expense> monthBefore, YearMonth month, LocalDate today) {
        boolean over = today.isAfter(month.atEndOfMonth()) || today.equals(month.atEndOfMonth());
        LocalDate upTo = over ? null : today;
        int daysCounted = over ? month.lengthOfMonth() : today.getDayOfMonth();
        Words words = Words.in(book.lang());

        BigDecimal spent = sum(expenses, Expense::amount);
        BigDecimal planned = book.budget().add(sum(book.carried().stream()
                .filter(c -> c.to().equals("month:" + month)).toList(), Book.Carried::amount));
        BigDecimal income = sum(book.income().stream().filter(i -> YearMonth.from(i.date()).equals(month)).toList(), Book.Income::amount);
        BigDecimal needs = sum(expenses.stream().filter(e -> isNeed(book, e)).toList(), Expense::amount);

        List<Part> parts = expenses.stream()
                .collect(Collectors.groupingBy(Expense::cat, Collectors.reducing(BigDecimal.ZERO, Expense::amount, BigDecimal::add)))
                .entrySet().stream().map(e -> new Part(e.getKey(), e.getValue()))
                .sorted(Comparator.comparing(Part::amount).reversed().thenComparing(Part::category)).toList();

        BigDecimal[] days = new BigDecimal[month.lengthOfMonth()];
        Arrays.fill(days, BigDecimal.ZERO);
        for (Expense e : expenses) days[e.date().getDayOfMonth() - 1] = days[e.date().getDayOfMonth() - 1].add(e.amount());

        List<Line> lines = expenses.stream().map(e -> line(book, words, e)).toList();
        List<Line> biggest = lines.stream().sorted(Comparator.comparing(Line::amount).reversed()).limit(BIGGEST).toList();

        return new MonthSummary(month, upTo, book.lang(), book.currency(),
                book.pin() != null && book.pin().cur().equals(book.currency()) ? book.pin().rupees() : null,
                spent, planned, income, spent.divide(BigDecimal.valueOf(daysCounted), 4, RoundingMode.HALF_UP),
                // Half a month against a whole one would say nothing, so only finished months are compared.
                over && !monthBefore.isEmpty() ? sum(monthBefore, Expense::amount) : null,
                needs, spent.subtract(needs), parts, List.of(days), biggest, lines);
    }

    private static Line line(Book book, Words words, Expense e) {
        String category = sub(book, e).map(Book.Sub::name).orElseGet(() -> words.category(e.cat()));
        String account = book.accounts().stream().filter(a -> e.acct() != null && a.id() == e.acct()).findFirst()
                .orElse(book.accounts().getFirst()).name();
        return new Line(e.date(), e.note().isBlank() ? category : e.note(), category, e.cat(), account, e.amount());
    }

    /** The same rule as on the website: marked on this one, or on anything with the same name, or else by its category. */
    static boolean isNeed(Book book, Expense e) {
        if (e.need() != null) return e.need();
        String name = key(e.note());
        Boolean marked = book.kinds().get(name);
        if (marked != null) return marked;
        if (book.bills().stream().anyMatch(b -> Boolean.TRUE.equals(b.plan()) && key(b.name()).equals(name))) return false;
        return NEEDED.contains(e.cat())
                || NEEDED_WORDS.matcher(e.note() + " " + sub(book, e).map(Book.Sub::name).orElse("")).find();
    }

    private static Optional<Book.Sub> sub(Book book, Expense e) {
        return e.sub() == null ? Optional.empty() : book.subs().stream().filter(s -> s.id().equals(e.sub())).findFirst();
    }

    private static String key(String note) {
        return note.strip().toLowerCase(Locale.ROOT);
    }

    private static <T> BigDecimal sum(Collection<T> list, Function<T, BigDecimal> amount) {
        return list.stream().map(amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
