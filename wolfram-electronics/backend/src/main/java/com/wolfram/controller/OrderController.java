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
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Map;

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
        Long userId = extractUserId(authentication, "reserve", false);
        logger.info("Reserve request received. Authenticated userId: {}", userId);
        return orderService.reserve(userId, request);
    }

    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    public CheckoutSessionResponse createCheckout(
            Authentication authentication,
            @Valid @RequestBody CompleteCheckoutRequest request) {
        Long userId = extractUserId(authentication, "checkout", false);
        // Lisada console log ka frontendi sisse sellel teemal
        logger.info("Checkout session request received for order {}. Authenticated userId: {}", request.orderId(), userId);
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
        Long userId = extractUserId(authentication, "listMyOrders", true);
        return orderService.listOrdersForUser(userId, status, dateFrom, dateTo,
                sortBy, sortDir, PageRequest.of(page, size));
    }

    @GetMapping("/{id}")
    public OrderDetailDto getOrderById(
            Authentication authentication,
            @PathVariable Long id) {
        Long userId = extractUserId(authentication, "getOrderById", true);
        return orderService.getOrderByIdForUser(userId, id);
    }

    @PostMapping("/{id}/cancel")
    @ResponseStatus(HttpStatus.OK)
    public void cancelOrderById(
            Authentication authentication,
            @PathVariable Long id) {
        Long userId = extractUserId(authentication, "cancelOrderById", true);
        orderService.cancelOrderByIdForUser(userId, id);
    }

    // Kliendilt küsitakse et kas ta on kauba kätte saanud

    @GetMapping("/pending-confirmation")
    public List<OrderDetailDto> getPendingConfirmations(Authentication authentication) {
        Long userId = extractUserId(authentication, "pending-confirmation", true);
        logger.info("Pending delivery confirmation check requested for user {}", userId);
        List<OrderDetailDto> pending = orderService.getPendingDeliveryConfirmations(userId);
        logger.info("Pending delivery confirmation check result for user {}: {} order(s)", userId, pending.size());
        return pending;
    }

    @PostMapping("/{id}/confirm-delivery")
    public Map<String, Object> confirmDelivery(
            Authentication authentication,
            @PathVariable Long id) {
        Long userId = extractUserId(authentication, "confirm-delivery", true);
        orderService.confirmDelivery(userId, id);
        return Map.of("message", "Delivery confirmed", "orderId", id);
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

    private Long extractUserId(Authentication authentication, String endpoint, boolean required) {
        if (authentication == null || !authentication.isAuthenticated()) {
            if (required) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
            }
            return null;
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof Long userId) {
            return userId;
        }
        if (principal instanceof Integer userIdInt) {
            return userIdInt.longValue();
        }
        if (principal instanceof String principalStr) {
            try {
                return Long.parseLong(principalStr);
            } catch (NumberFormatException ignored) {
            }
        }

        logger.warn("Unexpected authentication principal type on {}: {}",
                endpoint,
                principal == null ? "null" : principal.getClass().getName());
        if (required) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication principal is invalid");
        }
        return null;
    }
}
