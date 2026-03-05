package com.wolfram.controller;

import com.wolfram.dto.response.OrderDetailDto;
import com.wolfram.dto.response.OrderItemDetailDto;
import com.wolfram.model.Order;
import com.wolfram.model.User;
import com.wolfram.repository.OrderRepository;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.OrderService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;


@RestController
@RequestMapping("/admin/orders")
public class OrderManagementController {

    private static final Logger logger = LoggerFactory.getLogger(OrderManagementController.class);
    private static final Set<String> ALLOWED_ROLES = Set.of("ADMIN", "ORDER_MANAGER");

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final OrderService orderService;

    public OrderManagementController(OrderRepository orderRepository, UserRepository userRepository, OrderService orderService) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.orderService = orderService;
    }

    private void verifyAccess(Authentication authentication) {
        Long userId = (Long) authentication.getPrincipal();
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        if (!ALLOWED_ROLES.contains(user.getRole())) {
            logger.warn("Unauthorized order management access attempt by user {} (role: {})",
                user.getEmail(), user.getRole());
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You do not have permission to manage orders.");
        }
    }



    // Kõik tellimused
    @GetMapping
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listOrders(Authentication authentication) {
        verifyAccess(authentication);
        List<Order> orders = orderRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        return orders.stream().map(o -> {
            Map<String, Object> map = new java.util.LinkedHashMap<>();
            map.put("id", o.getId());
            map.put("orderAccessToken", o.getOrderAccessToken());
            map.put("customerFirstName", o.getCustomerFirstName());
            map.put("customerLastName", o.getCustomerLastName());
            map.put("customerEmail", o.getCustomerEmail());
            map.put("customerPhone", o.getCustomerPhone());
            map.put("totalCents", o.getTotalCents());
            map.put("currency", o.getCurrency());
            map.put("status", o.getStatus().name());
            map.put("paymentStatus", o.getPaymentStatus().name());
            map.put("itemCount", o.getItems().size());
            map.put("createdAt", o.getCreatedAt());
            map.put("processedAt", o.getProcessedAt());
            map.put("deliveredAt", o.getDeliveredAt());
            map.put("deliveryMethod", o.getDeliveryMethod());
            map.put("accountType", o.getUser() != null ? o.getUser().getRole() : "GUEST");
            return map;
        }).toList();
    }


    
    // Tellimuse detailid
    @GetMapping("/{id}")
    public OrderDetailDto getOrder(Authentication authentication, @PathVariable Long id) {
        verifyAccess(authentication);
        Order order = orderRepository.findByIdWithItems(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        return toDetailDto(order);
    }


    private static final Map<Order.OrderStatus, Set<Order.OrderStatus>> VALID_TRANSITIONS = Map.of(
        Order.OrderStatus.PENDING_PAYMENT, Set.of(Order.OrderStatus.CANCELED, Order.OrderStatus.EXPIRED),
        Order.OrderStatus.PAID, Set.of(Order.OrderStatus.PROCESSED, Order.OrderStatus.CANCELED),
        Order.OrderStatus.PROCESSED, Set.of(Order.OrderStatus.DELIVERED, Order.OrderStatus.CANCELED),
        Order.OrderStatus.DELIVERED, Set.of(),
        Order.OrderStatus.CANCELED, Set.of(),
        Order.OrderStatus.EXPIRED, Set.of() 
    );



    // Tellimuse staatuse muutmine
    @PatchMapping("/{id}/status")
    public Map<String, Object> changeOrderStatus(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        verifyAccess(authentication);

        String newStatusStr = body.get("status");
        if (newStatusStr == null || newStatusStr.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status is required");
        }

        Order.OrderStatus newStatus;
        try {
            newStatus = Order.OrderStatus.valueOf(newStatusStr);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status: " + newStatusStr);
        }

        Order order = orderRepository.findByIdWithItems(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        Order.OrderStatus currentStatus = order.getStatus();
        Set<Order.OrderStatus> allowed = VALID_TRANSITIONS.getOrDefault(currentStatus, Set.of());

        if (!allowed.contains(newStatus)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Cannot change status from " + currentStatus + " to " + newStatus
                    + ". Allowed transitions: " + (allowed.isEmpty() ? "none (terminal state)" : allowed));
        }

        Long staffId = (Long) authentication.getPrincipal();
        User staffUser = userRepository.findById(staffId).orElse(null);

        if (newStatus == Order.OrderStatus.CANCELED) {
            orderService.cancelOrderByStaff(id);
            logger.info("Order {} canceled (with refund/stock restore) by staff {} (role: {})", id,
                staffUser != null ? staffUser.getEmail() : staffId,
                staffUser != null ? staffUser.getRole() : "unknown");
        } else {



            order.setStatus(newStatus);
            if (newStatus == Order.OrderStatus.PROCESSED && order.getProcessedAt() == null) {
                order.setProcessedAt(Instant.now());
            }
            if (newStatus == Order.OrderStatus.DELIVERED && order.getDeliveredAt() == null) {
                order.setDeliveredAt(Instant.now());
            }
            orderRepository.save(order);
            logger.info("Order {} status changed from {} to {} by staff {} (role: {})", id,
                currentStatus, newStatus,
                staffUser != null ? staffUser.getEmail() : staffId,
                staffUser != null ? staffUser.getRole() : "unknown");
        }

        return Map.of(
            "message", "Order status changed to " + newStatus,
            "status", newStatus.name()
        );
    }



    // 
    private static final Set<Order.OrderStatus> EDITABLE_STATUSES =
        Set.of(Order.OrderStatus.PENDING_PAYMENT, Order.OrderStatus.PAID);



    // Tellimuse saatmise muutmine
    @PatchMapping("/{id}/shipping")
    public OrderDetailDto updateShippingInfo(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        verifyAccess(authentication);

        Order order = orderRepository.findByIdWithItems(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));

        if (!EDITABLE_STATUSES.contains(order.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Shipping info can only be edited for orders with status: " + EDITABLE_STATUSES
                    + ". Current status: " + order.getStatus());
        }


        if (body.containsKey("deliveryMethod")) {
            order.setDeliveryMethod(body.get("deliveryMethod"));
        }
        if (body.containsKey("shippingAddress")) {
            order.setShippingAddress(body.get("shippingAddress"));
        }
        if (body.containsKey("shippingPostalIndex")) {
            order.setShippingPostalIndex(body.get("shippingPostalIndex"));
        }
        if (body.containsKey("parcelMachine")) {
            order.setParcelMachine(body.get("parcelMachine"));
        }

        orderRepository.save(order);

        Long staffId = (Long) authentication.getPrincipal();
        User staffUser = userRepository.findById(staffId).orElse(null);
        logger.info("Order {} shipping info updated by staff {} (role: {})", id,
            staffUser != null ? staffUser.getEmail() : staffId,
            staffUser != null ? staffUser.getRole() : "unknown");

        return toDetailDto(order);
    }

    private OrderDetailDto toDetailDto(Order order) {
        List<OrderItemDetailDto> items = order.getItems().stream()
            .map(oi -> new OrderItemDetailDto(
                oi.getProduct().getId(),
                oi.getProduct().getName(),
                oi.getProduct().getSlug(),
                oi.getQuantity(),
                oi.getPriceCents(),
                oi.getCurrency(),
                oi.getPriceCents() * oi.getQuantity()
            ))
            .collect(Collectors.toList());

        return new OrderDetailDto(
            order.getId(),
            order.getOrderAccessToken(),
            order.getTotalCents(),
            order.getCurrency(),
            order.getStatus(),
            order.getPaymentStatus(),
            order.getCreatedAt(),
            order.getUpdatedAt(),
            order.getProcessedAt(),
            order.getDeliveredAt(),
            Boolean.TRUE.equals(order.getCustomerConfirmedDelivery()),
            order.getCustomerFirstName(),
            order.getCustomerLastName(),
            order.getCustomerEmail(),
            order.getCustomerPhone(),
            order.getShippingAddress(),
            order.getShippingPostalIndex(),
            order.getDeliveryMethod(),
            order.getParcelMachine(),
            order.isCancelable(),
            items
        );
    }
}
