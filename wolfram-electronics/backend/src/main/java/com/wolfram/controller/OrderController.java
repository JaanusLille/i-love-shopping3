package com.wolfram.controller;

import com.wolfram.dto.request.CompleteCheckoutRequest;
import com.wolfram.dto.request.ReserveRequest;
import com.wolfram.dto.response.CheckoutSessionResponse;
import com.wolfram.dto.response.OrderDetailDto;
import com.wolfram.dto.response.OrderListResponse;
import com.wolfram.dto.response.ReserveResponse;
import com.wolfram.model.Order;
import com.wolfram.service.OrderService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/orders")
public class OrderController {
    private static final Logger logger = LoggerFactory.getLogger(OrderController.class);

    // Ostukorvi kontroller

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/reserve")
    @ResponseStatus(HttpStatus.CREATED)
    public ReserveResponse reserve(
            Authentication authentication,
            @Valid @RequestBody ReserveRequest request) {
        Long userId = null;
        if (authentication != null && authentication.isAuthenticated()) {
            userId = (Long) authentication.getPrincipal();
        }
        return orderService.reserve(userId, request);
    }

    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    public CheckoutSessionResponse createCheckout(
            Authentication authentication,
            @Valid @RequestBody CompleteCheckoutRequest request) {
        Long userId = null;
        // if (authentication == null) {
        if (authentication != null && authentication.isAuthenticated()) {
            userId = (Long) authentication.getPrincipal();
        }
        return orderService.createStripeSessionForOrder(userId, request);
    }

    @PostMapping("/webhook")
    @ResponseStatus(HttpStatus.OK)
    public void handleWebhook(
            @RequestBody String payload,
            @RequestHeader("Stripe-Signature") String signature) {
        orderService.handleStripeWebhook(payload, signature);
    }

    @PostMapping("/cancel")
    @ResponseStatus(HttpStatus.OK)
    public void cancelOrder(@RequestParam String sessionId) {
        orderService.cancelOrderBySessionId(sessionId);
    }

    //  Order Management (account-based, requires auth) 

    @GetMapping
    public OrderListResponse listMyOrders(
            Authentication authentication,
            @RequestParam(required = false) Order.OrderStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant dateTo,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            // @RequestParam(defaultValue = "asc") String sortDir,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        Long userId = (Long) authentication.getPrincipal();
        return orderService.listOrdersForUser(userId, status, dateFrom, dateTo,
                sortBy, sortDir, PageRequest.of(page, size));
    }

    @GetMapping("/{id}")
    public OrderDetailDto getOrderById(
            Authentication authentication,
            @PathVariable Long id) {
        Long userId = (Long) authentication.getPrincipal();
        return orderService.getOrderByIdForUser(userId, id);
    }

    @PostMapping("/{id}/cancel")
    @ResponseStatus(HttpStatus.OK)
    public void cancelOrderById(
            Authentication authentication,
            @PathVariable Long id) {
        Long userId = (Long) authentication.getPrincipal();
        orderService.cancelOrderByIdForUser(userId, id);
    }

    // Order lookup by token (public, for email link) 

    @GetMapping("/by-token")
    public OrderDetailDto getOrderByToken(@RequestParam String token) {
        return orderService.getOrderByToken(token);
    }

    @PostMapping("/by-token/cancel")
    @ResponseStatus(HttpStatus.OK)
    public void cancelOrderByToken(@RequestParam String token) {
        orderService.cancelOrderByToken(token);
    }
}
