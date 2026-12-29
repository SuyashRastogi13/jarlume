package com.jarlume.user;

import com.jarlume.auth.AuthService;
import com.jarlume.auth.LeakedPasswords;
import com.jarlume.auth.dto.AuthResponse;
import com.jarlume.common.security.AuthUser;
import com.jarlume.common.web.ClientZone;
import com.jarlume.user.dto.ChangePasswordRequest;
import com.jarlume.user.dto.DeleteAccountRequest;
import com.jarlume.user.dto.EmailSettingsRequest;
import com.jarlume.user.dto.UserResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "5. Your account", description = "Who is signed in, password, emails and deleting the account")
@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final AuthService authService;
    private final LeakedPasswords leaked;

    /** Who is signed in. */
    // @AuthenticationPrincipal gives us the user from the JWT; there is no user id in the address.
    @GetMapping
    public UserResponse me(@AuthenticationPrincipal AuthUser user, ClientZone zone) {
        return userService.getMe(user.id(), zone.id());
    }

    /**
     * Changing the password signs out every other device (their tokens stop working).
     * This device gets a new token in the reply, so it stays signed in.
     */
    @PutMapping("/password")
    public AuthResponse changePassword(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody ChangePasswordRequest request) {
        leaked.refuse(request.newPassword());
        userService.changePassword(user.id(), request);
        return authService.freshToken(user.id(), user.remember());
    }

    /** Signs out every device, this one too. The website then removes what it kept on each of them. */
    @PostMapping("/sign-out-everywhere")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void signOutEverywhere(@AuthenticationPrincipal AuthUser user) {
        userService.signOutEverywhere(user.id());
    }

    /** The two email switches on the account page. */
    @PutMapping("/emails")
    public UserResponse emails(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody EmailSettingsRequest request) {
        return userService.setEmails(user.id(), request);
    }

    /** Deletes the account and, through the database's ON DELETE CASCADE, everything saved in it. */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody DeleteAccountRequest request) {
        userService.deleteAccount(user.id(), request);
    }
}
