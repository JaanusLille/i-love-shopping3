package com.wolfram.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record ReserveRequest(
    @NotEmpty(message = "Cart items are required")
    @Valid
    List<CheckoutItemRequest> items
) {}
