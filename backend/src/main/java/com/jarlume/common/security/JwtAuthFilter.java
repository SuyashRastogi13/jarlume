package com.jarlume.common.security;

import com.jarlume.user.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

/**
 * Runs once for every request, before the controllers. If there's a valid
 * "Authorization: Bearer <token>" header, it records the user in Spring
 * Security's context. If not, the request carries on without a user and
 * SecurityConfig decides whether that's allowed (public pages) or a 401.
 *
 * A valid signature is not enough on its own: the account must still exist, and
 * the token's password stamp must match the current password. So after a password
 * change or reset, tokens on every other device stop working at once. The same goes for
 * "Sign out everywhere"; the reply then says so in a header, and the website removes what it kept there.
 */
@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    static final String SIGNED_OUT = "X-Signed-Out";
    private static final String PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith(PREFIX)) {
            jwtService.parse(header.substring(PREFIX.length()))
                    .flatMap(token -> currentUser(token, response))
                    .ifPresent(user -> SecurityContextHolder.getContext().setAuthentication(
                            new UsernamePasswordAuthenticationToken(user, null, List.of())));
        }
        chain.doFilter(request, response);
    }

    private Optional<AuthUser> currentUser(JwtService.TokenData token, HttpServletResponse response) {
        return userRepository.findById(token.user().id())
                .filter(u -> {
                    if (u.getSignInRound() == token.round()) return true;
                    response.setHeader(SIGNED_OUT, "everywhere");
                    return false;
                })
                .filter(u -> JwtService.passwordStamp(u.getPasswordHash()).equals(token.passwordStamp()))
                .map(u -> token.user());
    }
}
