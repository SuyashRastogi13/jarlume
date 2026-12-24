package com.jarlume.auth.dto;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.ReportAsSingleViolation;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * The rules for a new password, in one place: 8 to 72 characters with a letter and a number.
 * BCrypt reads only the first 72 bytes, so longer ones are refused instead of cut.
 */
@NotNull
@Pattern(regexp = "^(?=.*\\p{L})(?=.*\\d).{8,72}$")
@ReportAsSingleViolation
@Constraint(validatedBy = PasswordBytes.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface Password {
    String message() default "Use 8 to 72 characters, with a letter and a number.";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
