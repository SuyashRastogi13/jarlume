package com.jarlume.budget;

import com.jarlume.data.Book;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** What goes in and out of /api/budgets. All amounts are in rupees, like everywhere else. */
public final class BudgetDtos {

    private BudgetDtos() {
    }

    /** @param amount what everyone together may spend in one month */
    public record BudgetRequest(@NotBlank @Size(max = 40) String name,
                                @NotNull @Positive @Digits(integer = 12, fraction = 12) BigDecimal amount) {
    }

    public record SpendRequest(@NotNull LocalDate date, @NotNull @Positive @Digits(integer = 12, fraction = 12) BigDecimal amount,
                               @NotNull @Pattern(regexp = Book.CATEGORY) String cat, @NotNull @Size(max = 60) String note) {
    }

    public record JoinRequest(@NotBlank @Size(max = 24) String code) {
    }

    /**
     * One shared budget as one of its people sees it, with what was spent in one month.
     *
     * @param mine true for the person in charge, who can change it and invite or remove people
     */
    public record SharedBudget(long id, String name, BigDecimal amount, boolean mine, List<Member> members, List<Spend> spends) {
    }

    /** @param id the number of this membership, not of the person's account */
    public record Member(long id, String name, boolean me, boolean inCharge) {
    }

    /**
     * @param by   the member who added it, left out when they are no longer in the budget
     * @param name who added it, left out when their account is gone
     */
    public record Spend(long id, LocalDate date, BigDecimal amount, String cat, String note, Long by, String name, boolean mine) {
    }

    public record Started(long id) {
    }

    public record Invite(String url) {
    }

    /** What someone with the link sees before they join. */
    public record Invitation(String budget, String from, boolean joined) {
    }
}
