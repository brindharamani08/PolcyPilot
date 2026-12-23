package com.policypilot.dto;

import jakarta.validation.constraints.*;

public final class ProfileDtos {
    private ProfileDtos() {}

    public record Update(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 120) String designation,
        @Size(max = 500) String avatarUrl,
        @Size(max = 50) String phone
    ) {}

    public record Password(
        @NotBlank String currentPassword,
        @NotBlank String newPassword
    ) {}

    public record Settings(
        @Pattern(regexp = "LIGHT|DARK|SYSTEM") String theme,
        @Pattern(regexp = "en|hi|ta") String language,
        boolean emailNotifications,
        boolean pushNotifications,
        boolean queryHistory
    ) {}
}
