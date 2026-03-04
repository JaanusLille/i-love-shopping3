package com.wolfram.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;



@Component
public class OrderProcessingScheduler {
    private static final Logger logger = LoggerFactory.getLogger(OrderProcessingScheduler.class);

    private final OrderService orderService;

    public OrderProcessingScheduler(OrderService orderService) {
        this.orderService = orderService;
    }

    @Scheduled(fixedRate = 60_000) // Every minute
    public void processOrdersReadyForShipping() {
        try {
            orderService.processOrdersReadyForShipping();
        } catch (Exception e) {
            logger.error("Error in order processing scheduler", e);
        }
    }
}
