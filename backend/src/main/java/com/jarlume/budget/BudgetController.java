package com.jarlume.budget;

import com.jarlume.budget.BudgetDtos.*;
import com.jarlume.common.security.AuthUser;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.common.security.IpRateLimiter.Action;
import com.jarlume.common.web.ClientZone;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.util.List;

/** Shared budgets: family or flatmates use one monthly amount, each from their own account. */
@RestController
@RequestMapping("/api/budgets")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetService budgets;
    private final IpRateLimiter limiter;

    /** The shared budgets I am in, with everything spent from them in one month. */
    @GetMapping
    public ResponseEntity<List<SharedBudget>> mine(@AuthenticationPrincipal AuthUser me, @RequestParam YearMonth month) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(budgets.mine(me.id(), month));
    }

    /** Starts a shared budget. Whoever starts it is in charge of it. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Started create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody BudgetRequest request) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        return budgets.create(me.id(), request);
    }

    /** Changes the name or the monthly amount. Only for the person in charge. */
    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void change(@AuthenticationPrincipal AuthUser me, @PathVariable long id, @Valid @RequestBody BudgetRequest request) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        budgets.change(me.id(), id, request);
    }

    /** Deletes the budget for everyone in it. Only for the person in charge. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthUser me, @PathVariable long id) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        budgets.delete(me.id(), id);
    }

    /** Gives a new invitation link that works for 7 days. The link before it stops working. */
    @PostMapping("/{id}/invite")
    public Invite invite(@AuthenticationPrincipal AuthUser me, @PathVariable long id) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        return budgets.invite(me.id(), id);
    }

    /** Which budget an invitation is for, to look at before joining. */
    @GetMapping("/invitations/{code}")
    public Invitation invitation(@AuthenticationPrincipal AuthUser me, @PathVariable String code) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        return budgets.invitation(me.id(), code);
    }

    /** Joins the budget an invitation is for. */
    @PostMapping("/join")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void join(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody JoinRequest request) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        budgets.join(me.id(), request.code());
    }

    /** Leaves a budget, or removes someone from it, which only the person in charge can do. */
    @DeleteMapping("/{id}/members/{member}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@AuthenticationPrincipal AuthUser me, @PathVariable long id, @PathVariable long member) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        budgets.removeMember(me.id(), id, member);
    }

    /** Adds something I bought to a shared budget. */
    @PostMapping("/{id}/spends")
    @ResponseStatus(HttpStatus.CREATED)
    public Spend spend(@AuthenticationPrincipal AuthUser me, @PathVariable long id, @Valid @RequestBody SpendRequest request, ClientZone zone) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        return budgets.spend(me.id(), id, request, zone.id());
    }

    /** Takes something out again: my own, or anyone's for the person in charge. */
    @DeleteMapping("/{id}/spends/{spend}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeSpend(@AuthenticationPrincipal AuthUser me, @PathVariable long id, @PathVariable long spend) {
        limiter.acquire(Action.BUDGET, "user " + me.id());
        budgets.removeSpend(me.id(), id, spend);
    }
}
