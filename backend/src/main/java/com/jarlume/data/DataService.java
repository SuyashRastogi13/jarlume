package com.jarlume.data;

import com.jarlume.common.exception.BadRequestException;
import com.jarlume.common.exception.ConflictException;
import com.jarlume.data.DataDtos.AllData;
import com.jarlume.data.DataDtos.SaveRequest;
import com.jarlume.data.DataDtos.Saved;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Loads and saves what a person keeps in Jarlume. */
@Service
@RequiredArgsConstructor
public class DataService {

    static final long MAX_EXPENSES = 100_000;

    private final BookStore store;

    /** One moment in time for all three reads, so a save in between can't mix old and new. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public AllData load(Long userId) {
        return new AllData(store.version(userId), store.mark(userId), store.book(userId).orElse(null), store.expenses(userId));
    }

    @Transactional(readOnly = true)
    public long version(Long userId) {
        return store.version(userId);
    }

    /** Saves everything in the request, or nothing. */
    @Transactional
    public Saved save(Long userId, SaveRequest request) {
        long now = store.lockVersion(userId);
        if (now != request.base()) {
            throw new ConflictException("This was changed on another device in the meantime.");
        }
        if (request.book() != null) store.saveBook(userId, request.book());
        if (request.months() != null && !request.months().isEmpty()) saveMonths(userId, request.months());
        return new Saved(store.nextVersion(userId, request.mark()));
    }

    private void saveMonths(Long userId, Map<String, List<Expense>> byMonth) {
        Map<YearMonth, List<Expense>> months = byMonth.entrySet().stream()
                .collect(Collectors.toMap(e -> YearMonth.parse(e.getKey()), Map.Entry::getValue));
        Set<Long> ids = new HashSet<>();
        months.forEach((month, list) -> list.forEach(e -> {
            if (!YearMonth.from(e.date()).equals(month)) throw new BadRequestException("An expense is in the wrong month.");
            if (!ids.add(e.id())) throw new BadRequestException("Two expenses have the same id.");
        }));
        // All the old ones go first: an expense may have moved from one month to another.
        store.clear(userId, months.keySet());
        months.values().forEach(list -> store.add(userId, list));
        if (store.countExpenses(userId) > MAX_EXPENSES) {
            throw new BadRequestException("That is more expenses than one account can hold.");
        }
    }
}
