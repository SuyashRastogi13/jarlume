package com.jarlume.data;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * One expense, with the field names the website uses.
 *
 * @param cat    one of the six categories
 * @param amount in rupees
 * @param acct   the account it was paid from
 * @param sub    one of the person's own categories, or null
 * @param need   true for a need, false for a want, null when the category decides
 */
public record Expense(long id, @NotNull LocalDate date, @NotNull @Pattern(regexp = Book.CATEGORY) String cat,
                      @NotNull @Positive @Digits(integer = 15, fraction = 12) BigDecimal amount,
                      @NotNull @Size(max = 300) String note, Long acct, @Size(max = 40) String sub, Boolean need) {
}
