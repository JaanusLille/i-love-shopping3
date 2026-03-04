package com.wolfram.dto.request;

// Lise dto-sse meil ja autentimisekood
// Hiljem on vist veel midagi vaja
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record VerifyTwoFactorLoginRequest(
        @NotBlank(message = "Email is required") @Email(message = "Email must be valid") String email,

        @NotBlank(message = "Code is required") String code) {
}









// 