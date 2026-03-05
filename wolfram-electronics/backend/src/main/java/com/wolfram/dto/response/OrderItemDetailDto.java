package com.wolfram.dto.response;

public record OrderItemDetailDto(
        Long productId,
        String productName,
        String productSlug,
        int quantity,
        int priceCents,
        String currency,
        int lineTotalCents
) {}
