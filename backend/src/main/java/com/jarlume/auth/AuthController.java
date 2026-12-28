package com.jarlume.auth;

import com.jarlume.auth.dto.AuthResponse;
import com.jarlume.auth.dto.GooglePage;
import com.jarlume.auth.dto.GoogleRequest;
import com.jarlume.auth.dto.GoogleResponse;
import com.jarlume.auth.dto.LoginRequest;
import com.jarlume.auth.dto.ForgotPasswordRequest;
import com.jarlume.auth.dto.RegisterRequest;
import com.jarlume.auth.dto.ResetPasswordRequest;
import com.jarlume.auth.google.GoogleClient;
import com.jarlume.auth.reset.PasswordResetService;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.common.security.IpRateLimiter.Action;
import com.jarlume.common.web.ClientIp;
import com.jarlume.common.web.ClientZone;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Controllers only map HTTP to service calls. No business logic here. */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;
    private final IpRateLimiter ipLimiter;
    private final GoogleClient google;

    /** Where "Continue with Google" goes, or an empty 204 while this website has no Google key. */
    @GetMapping("/google")
    public ResponseEntity<GooglePage> googlePage() {
        return google.page().map(page -> ResponseEntity.ok(new GooglePage(page))).orElse(ResponseEntity.noContent().build());
    }

    @PostMapping("/google")
    public GoogleResponse google(@Valid @RequestBody GoogleRequest request, ClientZone zone, HttpServletRequest http) {
        ipLimiter.acquire(Action.LOGIN, ClientIp.of(http));
        // Google is asked before the database transaction starts, so a slow reply holds no connection.
        return authService.google(google.profile(request.code(), request.verifier()), request, zone.id());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request, ClientZone zone,
                                 HttpServletRequest http) {
        ipLimiter.acquire(Action.REGISTER, ClientIp.of(http));
        return authService.register(request, zone.id());
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.LOGIN, ClientIp.of(http));
        return authService.login(request);
    }

    /** Always 202, whether or not the email has an account. */
    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.PASSWORD_RESET, ClientIp.of(http));
        passwordResetService.requestReset(request.email());
    }

    @PostMapping("/reset-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@Valid @RequestBody ResetPasswordRequest request, HttpServletRequest http) {
        ipLimiter.acquire(Action.PASSWORD_RESET, ClientIp.of(http));
        passwordResetService.resetPassword(request.token(), request.password());
    }
}
