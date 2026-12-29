package com.jarlume.summary;

import com.jarlume.common.security.AuthUser;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.user.User;
import com.jarlume.user.UserService;
import com.jarlume.common.web.ClientZone;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.YearMonth;
import java.time.ZoneId;

/** "Download" on the Summary page: any month, finished or not, such as /api/summary/2026-12.pdf */
@Tag(name = "3. Monthly summary", description = "A month as a PDF")
@RestController
@RequestMapping("/api/summary")
@RequiredArgsConstructor
public class SummaryController {

    private final SummaryService summaryService;
    private final SummaryPainter painter;
    private final UserService userService;
    private final IpRateLimiter limiter;

    /** One month as a PDF, such as 2026-12. */
    @GetMapping("/{month:\\d{4}-\\d{2}}.pdf")
    public ResponseEntity<byte[]> pdf(@AuthenticationPrincipal AuthUser me, @PathVariable YearMonth month, ClientZone zone) {
        limiter.acquire(IpRateLimiter.Action.PDF, "user " + me.id()); // drawing one is heavy work for a small server
        User user = userService.getUser(me.id());
        byte[] file = painter.pdf(summaryService.of(me.id(), month, zoneOf(user, zone.id())), user.getFullName());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("jarlume-" + month + ".pdf").build().toString())
                .body(file);
    }

    static ZoneId zoneOf(User user, ZoneId fromBrowser) {
        return fromBrowser != null ? fromBrowser : ZoneId.of(user.getTimeZone());
    }
}
