package com.wolfram.dto.request;

import jakarta.validation.constraints.NotBlank;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Email;


public record ForgotPasswordRequest(
        @NotBlank(message = "Email is required") @Email(message = "Email must be valid") String email) {

}
