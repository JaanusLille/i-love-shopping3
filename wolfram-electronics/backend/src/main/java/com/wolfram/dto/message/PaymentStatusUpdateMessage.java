package com.wolfram.dto.message;

import com.wolfram.model.Order;
import java.time.Instant;



// Message DTO for the publishing of payment status updates to RabbitMQ.
// Because this allows decoupling payment processing from downstreame actions like: 
// email notifications, analytics, and external system inegrations.

public record PaymentStatusUpdateMessage(
    Long orderId,
    String stripeSessionId,
    String stripePaymentIntentId,
    Order.OrderStatus orderStatus,
    Order.PaymentStatus paymentStatus,
    String customerEmail,
    Instant timestamp,
    String errorCode,
    // nullable, for failures
    String errorMessage
    // nullable for failures
) {
    public static PaymentStatusUpdateMessage fromOrder(Order order, String errorCode, String errorMessage) {
        return new PaymentStatusUpdateMessage(
            order.getId(),
            order.getStripeSessionId(),
            order.getStripePaymentIntentId(),
            order.getStatus(),
            order.getPaymentStatus(),
            order.getCustomerEmail(),
            Instant.now(),
            errorCode,
            errorMessage
        );
    }
}
