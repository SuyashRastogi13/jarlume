package com.jarlume.auth;

import com.jarlume.auth.dto.AuthResponse;
import com.jarlume.auth.dto.LoginRequest;
import com.jarlume.auth.dto.ForgotPasswordRequest;
import com.jarlume.auth.dto.RegisterRequest;
import com.jarlume.auth.dto.ResetPasswordRequest;
import com.jarlume.auth.reset.PasswordResetService;
import com.jarlume.common.security.IpRateLimiter;
import com.jarlume.common.security.IpRateLimiter.Action;
import com.jarlume.common.web.ClientIp;
import com.jarlume.common.web.ClientZone;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** Controllers only map HTTP to service calls. No business logic here. */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final PasswordResetService passwordResetService;
    private final IpRateLimiter ipLimiter;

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
