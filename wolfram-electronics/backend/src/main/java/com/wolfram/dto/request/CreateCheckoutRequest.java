package com.wolfram.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateCheckoutRequest(
    @NotBlank(message = "First name is required")
    @Size(max = 100, message = "First name must not exceed 100 characters")
    String firstName,

    @NotBlank(message = "Last name is required")
    @Size(max = 100, message = "Last name must not exceed 100 characters")
    String lastName,

    @NotBlank(message = "Email is required")
    @Email(message = "Email must be valid")
    @Size(max = 255, message = "Email must not exceed 255 characters")
    String email,

    String phone,

    // Shipping address (normalized Estonian address from In-ADS)
    String address,  
    // Full normalized address
    String postalIndex,  
    // sihtnumber from In-ADS

    @NotBlank(message = "Delivery method is required")
    String deliveryMethod,

    String parcelMachine,

    // Cart items (required for guest checkout)
    @NotEmpty(message = "Cart items are required")
    @Valid
    List<CheckoutItemRequest> items
) {}
