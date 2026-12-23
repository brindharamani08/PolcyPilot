package com.policypilot.dto;

import jakarta.validation.constraints.*;
import java.util.*;

public final class AuthDtos {
    private AuthDtos() {}

    public record Register(
        @NotBlank @Size(max=120) String name,
        @Email @NotBlank String email,
        @Pattern(regexp="^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,72}$") String password,
        boolean termsAccepted
    ) {}

    public record Login(
        @Email @NotBlank String email,
        @NotBlank String password
    ) {}

    public record Refresh(
        @NotBlank String refreshToken
    ) {}

    public record Verify(
        @Email @NotBlank String email,
        @Pattern(regexp="\\d{6}") String code
    ) {}

    public record Forgot(
        @Email @NotBlank String email
    ) {}

    public record Reset(
        @Email @NotBlank String email,
        @Pattern(regexp="\\d{6}") String code,
        @Pattern(regexp="^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,72}$") String password
    ) {}

    public record UserView(
        UUID id,
        String name,
        String email,
        Set<String> roles,
        String avatar,
        String designation,
        String phone
    ) {}

    public record Tokens(
        String accessToken,
        String refreshToken,
        long expiresIn,
        UserView user
    ) {}

    public record LoginResponse(
        boolean requiresOtp,
        String email
    ) {}

    public record GoogleLogin(
        @NotBlank String credential
    ) {}
}
