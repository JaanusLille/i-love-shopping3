package com.wolfram.dto;

public record AuthResponse(
    UserDto user,
    String accessToken,
    String refreshToken
) {}



