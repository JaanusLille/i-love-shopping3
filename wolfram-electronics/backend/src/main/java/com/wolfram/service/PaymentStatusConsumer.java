package com.wolfram.service;

import com.wolfram.dto.message.PaymentStatusUpdateMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Service;

@Service
public class PaymentStatusConsumer {
    private static final Logger logger = LoggerFactory.getLogger(PaymentStatusConsumer.class);
    
    @RabbitListener(queues = "${spring.rabbitmq.queue.payment-status:payment.status.queue}")
    public void handlePaymentStatusUpdate(PaymentStatusUpdateMessage message) {
        logger.info("Received payment status update: Order {} - Status: {} (PaymentStatus: {})", 
            message.orderId(), message.orderStatus(), message.paymentStatus());
        
        
        if (message.errorCode() != null) {
            logger.warn("Payment failed for order {}: {} - {}", 
                message.orderId(), message.errorCode(), message.errorMessage());
        } else {
            logger.info("Payment succeeded for order {}", message.orderId());
        }
    }
}
