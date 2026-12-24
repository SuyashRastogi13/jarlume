package com.jarlume.data;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public final class DataDtos {

    private DataDtos() {
    }

    /**
     * Everything a person has saved.
     *
     * @param mark the mark of the last save, so a website whose reply got lost can tell that its save did arrive
     * @param book left out until they save for the first time
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AllData(long version, String mark, Book book, List<Expense> expenses) {
    }

    /**
     * What changed since the version the website last saw.
     *
     * @param base   that version. If the server has a newer one, nothing is saved and the reply is 409.
     * @param mark   a random text that names this save
     * @param book   the new book, or null when only expenses changed
     * @param months the full list of expenses for each month that changed; an empty list clears a month
     */
    public record SaveRequest(@NotNull Long base, @Size(max = 40) String mark, @Valid Book book,
                              @Size(max = 1200) Map<@Pattern(regexp = Book.MONTH) String,
                                      @NotNull @Size(max = 3000) List<@NotNull @Valid Expense>> months) {
    }

    public record Saved(long version) {
    }
}
