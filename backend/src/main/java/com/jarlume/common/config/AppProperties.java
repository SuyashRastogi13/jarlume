package com.jarlume.common.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Typed access to the "app:" section of application.yml.
 * A Java record is an immutable data class: Spring fills it once at startup.
 * @Validated makes startup fail if, for example, the JWT secret is too short.
 */
@Validated
@ConfigurationProperties(prefix = "app")
public record AppProperties(@NotBlank String baseUrl, @NotNull @Valid Jwt jwt) {

    /** The website's address without a slash at the end. */
    public AppProperties {
        if (baseUrl != null) baseUrl = baseUrl.replaceAll("/+$", "");
    }

    public record Jwt(
            @NotBlank @Size(min = 32, message = "JWT secret must be at least 32 characters") String secret,
            long expirationMinutes,
            long rememberMinutes) {
    }
}
