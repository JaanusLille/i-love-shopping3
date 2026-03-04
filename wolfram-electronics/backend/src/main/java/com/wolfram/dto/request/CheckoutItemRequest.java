package com.wolfram.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record CheckoutItemRequest(
    @NotNull(message = "Product ID is required")
    Long productId,
    
    @NotNull(message = "Quantity is required")
    @Min(value = 1, message = "Quantity must be at least 1")
    Integer quantity,
    
    @NotNull(message = "Price in cents is required")
    @Min(value = 0, message = "Price must be non-negative")
    Integer priceCents,
    
    @NotNull(message = "Currency is required")
    String currency
) {}
