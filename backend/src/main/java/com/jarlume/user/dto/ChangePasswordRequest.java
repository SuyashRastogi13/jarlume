package com.jarlume.user.dto;

import com.jarlume.auth.dto.Password;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(@NotBlank @Size(max = 128) String currentPassword, @Password String newPassword) {
}
