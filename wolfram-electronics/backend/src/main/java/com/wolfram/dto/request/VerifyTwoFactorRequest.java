package com.wolfram.dto.request;

import jakarta.validation.constraints.NotBlank;

public record VerifyTwoFactorRequest(
        @NotBlank(message = "Code is required") String code) {
}

// public record VerifyTwoFactorLoginRequest(
//         @NotBlank(message = "Email is required") @Email(message = "Email must be valid") String email,

//         @NotBlank(message = "Code is required") String code) {
// }