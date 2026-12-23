package com.policypilot.controller;

import com.policypilot.dto.ApiResponse;
import com.policypilot.dto.AuthDtos.*;
import com.policypilot.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
public class AuthController {
    
    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<Void>> register(@Valid @RequestBody Register r) {
        service.register(r);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created(null, "OTP has been sent to your registered email."));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(@Valid @RequestBody Verify r) {
        service.verifyEmail(r);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody Login r) {
        LoginResponse response = service.login(r);
        return ApiResponse.ok(response);
    }

    @PostMapping("/google")
    public ApiResponse<Tokens> loginWithGoogle(@Valid @RequestBody GoogleLogin r) {
        Tokens tokens = service.loginWithGoogle(r.credential());
        return ApiResponse.ok(tokens);
    }

    @PostMapping("/login/verify")
    public ApiResponse<Tokens> verifyLoginOtp(@Valid @RequestBody Verify r) {
        Tokens tokens = service.verifyLoginOtp(r);
        return ApiResponse.ok(tokens);
    }

    @PostMapping("/refresh")
    public ApiResponse<Tokens> refresh(@Valid @RequestBody Refresh r) {
        return ApiResponse.ok(service.refresh(r));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@Valid @RequestBody Refresh r) {
        service.logout(r);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<ApiResponse<Void>> resendVerification(@Valid @RequestBody Forgot r) {
        service.resendOtp(r);
        return ResponseEntity.accepted()
                .body(ApiResponse.ok(null));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@Valid @RequestBody Forgot r) {
        service.forgotPassword(r);
        return ResponseEntity.ok(ApiResponse.ok(null, "OTP has been sent to your account if the email has already registered."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody Reset r) {
        service.resetPassword(r);
        return ResponseEntity.ok(ApiResponse.ok(null, "Password has been reset successfully."));
    }
}
