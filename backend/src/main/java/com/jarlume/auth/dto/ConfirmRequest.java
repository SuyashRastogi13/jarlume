package com.jarlume.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * @param signup from SignUpStarted
 * @param code   the 6 digits from the email
 */
public record ConfirmRequest(@NotBlank @Size(max = 100) String signup,
                             @NotNull @Pattern(regexp = "[0-9]{6}", message = "The code has 6 digits.") String code) {
}
