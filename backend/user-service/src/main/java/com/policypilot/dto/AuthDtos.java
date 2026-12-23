package com.policypilot.dto;

import java.util.Set;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record UserView(
        UUID id,
        String name,
        String email,
        Set<String> roles,
        String avatar,
        String designation,
        String phone
    ) {}
}
