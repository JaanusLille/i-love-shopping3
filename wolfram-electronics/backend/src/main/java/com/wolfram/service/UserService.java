package com.wolfram.service;

import com.wolfram.dto.AuthResponse;
import com.wolfram.dto.LoginResponse;
import com.wolfram.dto.TwoFactorSetupResponse;
import com.wolfram.dto.request.ForgotPasswordRequest;
import com.wolfram.dto.request.LoginRequest;
import com.wolfram.dto.request.RegisterRequest;
import com.wolfram.dto.request.ResetPasswordRequest;
import com.wolfram.dto.request.VerifyTwoFactorLoginRequest;
import com.wolfram.dto.request.VerifyTwoFactorRequest;
import com.wolfram.dto.AuthResponse;

import com.wolfram.dto.UserDto;
// import com.wolfram.dto.Request;

public interface UserService {
    AuthResponse register(RegisterRequest request);
    LoginResponse login(LoginRequest request);
    // AuthResponse Verif2FL(VerifyTwoFactorLoginRequest ll);
        // Test is a fail
    AuthResponse verifyTwoFactorLogin(VerifyTwoFactorLoginRequest request);
    AuthResponse completeStaffTwoFactorSetup(VerifyTwoFactorLoginRequest request);
    AuthResponse loginOrRegisterOAuth(String email, String firstName, String lastName, String provider, String providerId);
    AuthResponse refreshToken(String refreshToken);
    void revokeToken(String refreshToken);
    void revokeAllUserTokens( Long userId);
    void requestPasswordReset(ForgotPasswordRequest request);
    void resetPassword (ResetPasswordRequest request);
        // heck if UserDto or request is correct

    UserDto getCurrentUser(Long userId);

    // Lisatud Autemtimise eetodid: 
    TwoFactorSetupResponse setupTwoFactor(Long userId);
    void verifyAndEnableTwoFactor(Long userId, VerifyTwoFactorRequest request);
    void disableTwoFactor(Long userId);

    void deleteAccount (Long userId);
}





