package com.wolfram.dto.response;

import com.wolfram.model.Order;

import java.time.Instant;

public record OrderListItemDto(
        Long id,
        String orderAccessToken,
        Integer totalCents,
        String currency,
        Order.OrderStatus status,
        Instant createdAt,
        Instant processedAt,
        Instant deliveredAt,
        int itemCount
) {}
