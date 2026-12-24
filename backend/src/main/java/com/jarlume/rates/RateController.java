package com.jarlume.rates;

import com.jarlume.rates.RateService.Rates;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

@RestController
@RequiredArgsConstructor
public class RateController {

    private final RateService rateService;

    /** Public. An empty 204 until the first rates have been fetched; the website then uses its built-in ones. */
    @GetMapping("/api/public/rates")
    public ResponseEntity<Rates> rates() {
        return rateService.latest().map(r -> ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic()).body(r))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }
}
