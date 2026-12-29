package com.jarlume.auth;

import com.jarlume.auth.dto.AuthResponse;
import com.jarlume.auth.dto.ConfirmRequest;
import com.jarlume.auth.dto.GooglePage;
import com.jarlume.auth.dto.GoogleRequest;
import com.jarlume.auth.dto.GoogleResponse;
import com.jarlume.auth.dto.LoginRequest;
import com.jarlume.auth.dto.ForgotPasswordRequest;
import com.jarlume.auth.dto.NewCodeRequest;
import com.jarlume.auth.dto.RegisterRequest;
import com.jarlume.auth.dto.ResetPasswordRequest;
import com.jarlume.auth.dto.SignUpStarted;
import com.jarlume.auth.google.GoogleClient;
import com.jarlume.auth.reset.PasswordResetService;
import com.jarlume.auth.signup.SignUpService;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.common.security.IpRateLimiter.Action;
import com.jarlume.common.web.ClientIp;
import com.jarlume.common.web.ClientZone;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Controllers only map HTTP to service calls. No business logic here. */
@Tag(name = "1. Signing up and in", description = "New accounts, sign-in, Google and forgotten passwords")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final SignUpService signUpService;
    private final PasswordResetService passwordResetService;
    private final IpRateLimiter ipLimiter;
    private final GoogleClient google;
    private final LeakedPasswords leaked;

    /** Where "Continue with Google" goes, or an empty 204 while this website has no Google key. */
    @GetMapping("/google")
    public ResponseEntity<GooglePage> googlePage() {
        return google.page().map(page -> ResponseEntity.ok(new GooglePage(page))).orElse(ResponseEntity.noContent().build());
    }

    /** Signs in with the code Google sent back, or makes an account for a new email. */
    @PostMapping("/google")
    public GoogleResponse google(@Valid @RequestBody GoogleRequest request, ClientZone zone, HttpServletRequest http) {
        ipLimiter.acquire(Action.LOGIN, ClientIp.of(http));
        // Google is asked before the database transaction starts, so a slow reply holds no connection.
        return authService.google(google.profile(request.code(), request.verifier()), request, zone.id());
    }

    /** Step 1 of signing up: emails a 6-digit code. There is no account until the code comes back. */
    @PostMapping("/register")
    public SignUpStarted register(@Valid @RequestBody RegisterRequest request, ClientZone zone, HttpServletRequest http) {
        ipLimiter.acquire(Action.REGISTER, ClientIp.of(http));
        leaked.refuse(request.password());
        return signUpService.start(request, zone.id());
    }

    /** Emails a new code for the same sign-up. Use the new signup value from the reply with it. */
    @PostMapping("/register/new-code")
    public SignUpStarted newCode(@Valid @RequestBody NewCodeRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.REGISTER, ClientIp.of(http));
        return signUpService.newCode(request.signup());
    }

    /** Step 2 of signing up: the right code makes the account and signs the person in. */
    @PostMapping("/register/confirm")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse confirm(@Valid @RequestBody ConfirmRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.LOGIN, ClientIp.of(http));
        AuthResponse in = authService.open(signUpService.check(request.signup(), request.code()));
        signUpService.forget(in.user().email());
        return in;
    }

    /** Signs in with an email and password. The token in the reply opens everything else. */
    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.LOGIN, ClientIp.of(http));
        return authService.login(request);
    }

    /** Emails a link to choose a new password. Always 202, whether or not the email has an account. */
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.PASSWORD_RESET, ClientIp.of(http));
        passwordResetService.requestReset(request.email());
    }

    /** Saves a new password, with the code from the link in the email. */
    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@Valid @RequestBody ResetPasswordRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.PASSWORD_RESET, ClientIp.of(http));
        leaked.refuse(request.password()); // before the link is used up, so it still works for another password
        passwordResetService.resetPassword(request.token(), request.password());
    }
}
