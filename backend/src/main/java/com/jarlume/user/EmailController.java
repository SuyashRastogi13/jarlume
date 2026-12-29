package com.jarlume.user;

import com.jarlume.user.dto.UnsubscribeRequest;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "5. Your account", description = "Who is signed in, password, emails and deleting the account")
@RestController
@RequiredArgsConstructor
public class EmailController {

    private final EmailPreferenceService emailPreferences;

    /** Public: the unsubscribe link in emails. The signed token proves which account it is. */
    @PostMapping("/api/email/unsubscribe")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(@Valid @RequestBody UnsubscribeRequest request) {
        emailPreferences.unsubscribe(request.u(), request.t());
    }
}
