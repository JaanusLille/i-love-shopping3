package com.wolfram.dto;
// oki. Loome eraldi dto et hallata kasutaja sisselogimisi

public record LoginResponse(
        boolean requiresTwoFactor,
        boolean requiresTwoFactorSetup,
        UserDto user,
        String accessToken,
        String refreshToken,
        String twoFactorQrCode,
        String twoFactorSecret) {
}












