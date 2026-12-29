package com.jarlume.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** @param signup from SignUpStarted */
public record NewCodeRequest(@NotBlank @Size(max = 100) String signup) {
}
