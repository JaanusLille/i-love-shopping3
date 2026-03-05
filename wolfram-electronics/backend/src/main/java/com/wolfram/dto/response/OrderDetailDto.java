package com.wolfram.dto.response;

import com.wolfram.model.Order;

import java.time.Instant;
import java.util.List;

public record OrderDetailDto(
        Long id,
        String orderAccessToken,
        Integer totalCents,
        String currency,
        Order.OrderStatus status,
        Order.PaymentStatus paymentStatus,
        Instant createdAt,
        Instant updatedAt,
        Instant processedAt,
        Instant deliveredAt,
        boolean customerConfirmedDelivery,
        String customerFirstName,
        String customerLastName,
        String customerEmail,
        String customerPhone,
        String shippingAddress,
        String shippingPostalIndex,
        String deliveryMethod,
        String parcelMachine,
        boolean cancelable,
        // List<OrderItemDetailsObject> items
        List<OrderItemDetailDto> items
) {}
