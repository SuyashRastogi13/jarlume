package com.jarlume.share;

import com.jarlume.summary.MonthSummary;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.time.YearMonth;

public final class ShareDtos {

    private ShareDtos() {
    }

    /** @param showAmounts false shows only how the money was divided, in percent */
    public record CreateShareRequest(@NotNull YearMonth month, boolean showName, boolean showAmounts) {
    }

    /** What the owner sees in their list. */
    public record MyShare(Long id, String url, YearMonth month, boolean showName, boolean showAmounts, Instant createdAt) {
    }

    /** What is kept for a link: the totals at that moment and what may be shown. No single expense is in it. */
    public record Card(MonthSummary summary, String name, boolean showAmounts) {
    }
}
