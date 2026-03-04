package com.wolfram.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// RabbitMQ configuration for payment status updates

@Configuration
public class RabbitMQConfig {
    
    public static final String PAYMENT_STATUS_EXCHANGE = "payment.status.exchange";
    public static final String PAYMENT_STATUS_QUEUE = "payment.status.queue";
    public static final String PAYMENT_STATUS_ROUTING_KEY = "payment.status.update";


    // Topic Exchange
    // Maksestaatuse sõnumite routing:

    
    @Bean
    public TopicExchange paymentStatusExchange() {
        return new TopicExchange(PAYMENT_STATUS_EXCHANGE, true, false);
    }
    
    @Bean
    public Queue paymentStatusQueue() {
        return QueueBuilder.durable(PAYMENT_STATUS_QUEUE).build();
    }
    
    @Bean
    public Binding paymentStatusBinding() {
        return BindingBuilder
            .bind(paymentStatusQueue())
            .to(paymentStatusExchange())
            .with(PAYMENT_STATUS_ROUTING_KEY);
    }
    
    @Bean
    public MessageConverter jsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
    
    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory) {
        RabbitTemplate template = new RabbitTemplate(connectionFactory);
        template.setMessageConverter(jsonMessageConverter());
        return template;
    }
}
