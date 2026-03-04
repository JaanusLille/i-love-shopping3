package com.wolfram.dto.response;

public record UnavailableItemResponse(
    Long productId,
    String productName,
    Integer requestedQuantity,
    Integer availableQuantity
) {}
