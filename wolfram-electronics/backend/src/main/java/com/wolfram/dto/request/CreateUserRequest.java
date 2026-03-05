package com.wolfram.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;


public record CreateUserRequest(
    @NotBlank(message = "First name is required")
    @Size(min = 2, max = 100, message = "First name must be between 2 and 100 characters")
    String firstName,

    @NotBlank(message = "Last name is required")
    @Size(min = 2, max = 100, message = "Last name must be between 2 and 100 characters")
    String lastName,

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    String email,

    String phoneNumber,

    @NotBlank(message = "Role is required")
    @Pattern(
        regexp = "CUSTOMER|CUSTOMER_MANAGER|PRODUCT_MANAGER|ORDER_MANAGER|REVIEW_MANAGER|SALES|SUPPORT|ADMIN",
        message = "Invalid role. Must be one of: CUSTOMER, CUSTOMER_MANAGER, PRODUCT_MANAGER, ORDER_MANAGER, REVIEW_MANAGER, SALES, SUPPORT, ADMIN"
    )
    String role
) {}
