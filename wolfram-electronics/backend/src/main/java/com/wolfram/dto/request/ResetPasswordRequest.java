package com.wolfram.dto.request;
// import jakarta.validation.constraints.Email;
// import jakarta.validation.constraints.NotBlank;
// import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @NotBlank(message = "Reset token is required")  String token, @NotBlank(message = "Password is required") @Size(min = 6, message = "Password must be at least 6 charachters") String newPassword){
}
