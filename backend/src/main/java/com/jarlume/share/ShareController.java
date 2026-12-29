package com.jarlume.share;

import com.jarlume.common.config.AppProperties;
import com.jarlume.common.exception.NotFoundException;
import com.jarlume.common.security.AuthUser;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.common.security.IpRateLimiter.Action;
import com.jarlume.common.web.ClientIp;
import com.jarlume.common.web.ClientZone;
import com.jarlume.share.ShareDtos.Card;
import com.jarlume.share.ShareDtos.CreateShareRequest;
import com.jarlume.share.ShareDtos.MyShare;
import com.jarlume.summary.SummaryPainter;
import com.jarlume.user.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.ZoneId;
import java.util.List;

@Tag(name = "4. Share links", description = "A month's totals behind a random address")
@RestController
@RequiredArgsConstructor
public class ShareController {

    private static final String SLUG = "{slug:[A-Za-z0-9]{20}}";

    private final ShareService shareService;
    private final SummaryPainter painter;
    private final UserService userService;
    private final IpRateLimiter ipLimiter;
    private final AppProperties props;

    /** Makes a link to one month's totals. */
    @PostMapping("/api/shares")
    @ResponseStatus(HttpStatus.CREATED)
    public MyShare create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody CreateShareRequest request, ClientZone zone) {
        return shareService.create(me.id(), request, zone.id() != null ? zone.id() : ZoneId.of(userService.getUser(me.id()).getTimeZone()));
    }

    /** The links you made. */
    @GetMapping("/api/shares")
    public List<MyShare> mine(@AuthenticationPrincipal AuthUser me) {
        return shareService.mine(me.id());
    }

    /** Removes a link, which then stops working for everyone. */
    @DeleteMapping("/api/shares/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        shareService.delete(me.id(), id);
    }

    /** The share link itself. */
    @GetMapping(value = "/s/" + SLUG, produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> page(@PathVariable String slug) {
        Card card = shareService.find(slug).orElse(null);
        return ResponseEntity.status(card == null ? HttpStatus.NOT_FOUND : HttpStatus.OK)
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType("text/html;charset=UTF-8"))
                .body(SharePage.html(card, slug, props.baseUrl()));
    }

    /** Its picture, kept by browsers for ten minutes only, so a removed link is soon gone everywhere. */
    @GetMapping(value = "/s/" + SLUG + "/picture.png", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> picture(@PathVariable String slug, HttpServletRequest http) {
        ipLimiter.acquire(Action.SHARE_VIEW, ClientIp.of(http));
        Card card = shareService.find(slug).orElseThrow(() -> new NotFoundException("Not found"));
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePrivate())
                .body(painter.picture(card.summary(), card.name(), card.showAmounts()));
    }
}
