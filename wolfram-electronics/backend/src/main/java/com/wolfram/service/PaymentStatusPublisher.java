package com.wolfram.service;

import com.wolfram.config.RabbitMQConfig;
import com.wolfram.dto.message.PaymentStatusUpdateMessage;
import com.wolfram.model.Order;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;


@Service
public class PaymentStatusPublisher {
    private static final Logger logger = LoggerFactory.getLogger(PaymentStatusPublisher.class);
    
    private final RabbitTemplate rabbitTemplate;
    
    public PaymentStatusPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }
    

    public void publishPaymentStatusUpdate(Order order, String errorCode, String errorMessage) {
        try {
            PaymentStatusUpdateMessage message = PaymentStatusUpdateMessage.fromOrder(order, errorCode, errorMessage);
            
            rabbitTemplate.convertAndSend(
                RabbitMQConfig.PAYMENT_STATUS_EXCHANGE,
                RabbitMQConfig.PAYMENT_STATUS_ROUTING_KEY,
                message
            );
            
            logger.info("Published payment status update for order {}: {} (PaymentStatus: {})", 
                order.getId(), order.getStatus(), order.getPaymentStatus());
        } catch (Exception e) {
            logger.error("Failed to publish payment status update for order {}", order.getId(), e);
        }
    }
}

// Logisid on piisavalt