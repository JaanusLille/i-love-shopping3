package com.wolfram.dto.response;

import java.util.List;

public record CheckoutSessionResponse(
    String sessionUrl,
    Long orderId,
    String sessionId,
    // Stripe session ID for canceling
    List<UnavailableItemResponse> unavailableItems
    // Items that could not be reserved
) {}
