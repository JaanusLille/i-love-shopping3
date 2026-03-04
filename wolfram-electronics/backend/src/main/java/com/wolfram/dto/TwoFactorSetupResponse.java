package com.wolfram.dto;

public record TwoFactorSetupResponse(
                    String secret,
                    String qrCodeDataUri) {
}

//  siitkaudu hakkab käima kahefaktoriline autentimine








            