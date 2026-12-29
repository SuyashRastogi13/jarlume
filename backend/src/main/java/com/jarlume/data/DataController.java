package com.jarlume.data;

import com.jarlume.common.security.AuthUser;
import com.jarlume.data.DataDtos.AllData;
import com.jarlume.data.DataDtos.SaveRequest;
import com.jarlume.data.DataDtos.Saved;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "2. Your data", description = "Expenses, budget, bills, loans, savings and settings")
@RestController
@RequestMapping("/api/data")
@RequiredArgsConstructor
public class DataController {

    private final DataService dataService;

    /** Everything, or an empty 204 when the website already has the newest version. */
    @GetMapping
    public ResponseEntity<AllData> load(@AuthenticationPrincipal AuthUser user, @RequestParam(required = false) Long have) {
        if (have != null && have == dataService.version(user.id())) {
            return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(dataService.load(user.id()));
    }

    /** Saves what changed. If another device saved in between, nothing is saved and the reply is 409. */
    @PutMapping
    public Saved save(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody SaveRequest request) {
        return dataService.save(user.id(), request);
    }
}
