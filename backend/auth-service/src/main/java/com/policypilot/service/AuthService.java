package com.policypilot.service;

import com.policypilot.dto.AuthDtos.*;

public interface AuthService {
    void register(Register request);
    void verifyEmail(Verify request);
    LoginResponse login(Login request);
    Tokens verifyLoginOtp(Verify request);
    Tokens refresh(Refresh request);
    void logout(Refresh request);
    void resendOtp(Forgot request);
    Tokens loginWithGoogle(String credential);
    void forgotPassword(Forgot request);
    void resetPassword(Reset request);
}
