package com.wolfram.controller;

import com.wolfram.dto.request.ResetPasswordRequest;
import org.springframework.security.core.Authentication;
import com.wolfram.dto.LoginResponse;
import com.wolfram.dto.TwoFactorSetupResponse;
import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.ForgotPasswordRequest;
// Võta hiljem ära WireService

import com.wolfram.dto.AuthResponse;
import com.wolfram.dto.request.LoginRequest;
import com.wolfram.dto.request.RefreshTokenRequest;
import com.wolfram.dto.request.RegisterRequest;
import com.wolfram.dto.request.VerifyTwoFactorLoginRequest;
import com.wolfram.dto.request.VerifyTwoFactorRequest;
import com.wolfram.service.UserService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/users")
public class UserController {

    private static final Logger logger = LoggerFactory.getLogger(UserController.class);
    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return userService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return userService.login(request);
    }
    // kahe faktoriline autentimine
    @PostMapping("/login/verify-2fa")
    public AuthResponse verifyTwoFactorLogin(@Valid @RequestBody VerifyTwoFactorLoginRequest request) {
        return userService.verifyTwoFactorLogin(request);
    }

    @PostMapping("/login/complete-2fa-setup")
    public AuthResponse completeStaffTwoFactorSetup(@Valid @RequestBody VerifyTwoFactorLoginRequest request) {
        return userService.completeStaffTwoFactorSetup(request);
    }

    @PostMapping("/refresh")
    public AuthResponse refreshToken(@Valid @RequestBody RefreshTokenRequest request) {
        // logger.info("refreshToken endpoint on käivitatud");
        // logger.info("refreshToken request saabus, Tokkkeni Pikkus: {}", request.refreshToken() != null ? request.refreshToken().length() : 0);
        try {
            AuthResponse response = userService.refreshToken(request.refreshToken());
            // logger.info("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // logger.info("refreshToken õnnestus. Uued Tokkkenid on teel sinu poole");
            return response;
        } catch (Exception e) {
            // logger.info("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // logger.info("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // logger.error("ERRRRROR!!!!! refreshTokeni endpoint teeb midagi valesti: {}", e.getMessage(), e);
            // logger.info("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            // logger.info("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            throw e;
        }
    }

    @PostMapping("/revoke")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeToken(@Valid @RequestBody RefreshTokenRequest request) {
        userService.revokeToken(request.refreshToken());
    }

    // FORGOT PASSWORD BUTTON:::::------------------------------------------

    @PostMapping("/forgot-password")
    // @ResponseStatus(HttpStatus.(getOkCode())))
    @ResponseStatus(HttpStatus.OK)
    public void forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        userService.requestPasswordReset(request);

        // lisa if loop hiljem
    }

    @PostMapping("/reset-password")

    @ResponseStatus(HttpStatus.OK)
    public void resetPassword(@Valid @RequestBody ResetPasswordRequest Request) {
        userService.resetPassword(Request);
    }

    @GetMapping("/me")
    public UserDto getCurrentUser(Authentication authentication) {
        Long userId = (Long) authentication.getPrincipal();
        return userService.getCurrentUser(userId);
    }

    @DeleteMapping("/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(Authentication authentication) {
        Long userId = (Long) authentication.getPrincipal();
        userService.deleteAccount(userId);
    }

    // kahe faktoriline autentimine: -----------:

    @PostMapping("/me/2fa/setup")
    public TwoFactorSetupResponse setupTwoFactor(Authentication authentication) {
        // Long userId = (Long) authentication.getId();
        Long userId = (Long) authentication.getPrincipal();
        return userService.setupTwoFactor(userId);
    }

    // @GetMapping("/me/2fa/verify")
    @PostMapping("/me/2fa/verify")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void verifyAndEnableTwoFactor(Authentication authentication, @Valid @RequestBody VerifyTwoFactorRequest request) {
        Long userId = (Long) authentication.getPrincipal();
        // userService.determine2Factor(request);
        userService.verifyAndEnableTwoFactor(userId, request);
    }

    @DeleteMapping("/me/2fa")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void disableTwoFactor(Authentication authentication) {
        Long userId = (Long) authentication.getPrincipal();
        userService.disableTwoFactor(userId);
    }
    
}









// Muuda determine2Factor ära

