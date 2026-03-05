package com.wolfram.service;

import com.wolfram.dto.request.CompleteCheckoutRequest;
import com.wolfram.dto.request.ReserveRequest;
import com.wolfram.dto.response.CheckoutSessionResponse;
import com.wolfram.dto.response.OrderDetailDto;
import com.wolfram.dto.response.OrderListResponse;
import com.wolfram.dto.response.ReserveResponse;
import com.wolfram.model.Order;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface OrderService {
    ReserveResponse reserve(Long userId, ReserveRequest request);
    CheckoutSessionResponse createStripeSessionForOrder(Long userId, CompleteCheckoutRequest request);
    void handleStripeWebhook(String payload, String signature);
    void cancelOrderBySessionId(String stripeSessionId);
    OrderListResponse listOrdersForUser(Long userId, Order.OrderStatus statusFilter,
            java.time.Instant dateFrom, java.time.Instant dateTo,
            String sortBy, String sortDir, Pageable pageable);
    OrderDetailDto getOrderByIdForUser(Long userId, Long orderId);
    OrderDetailDto getOrderByToken(String orderAccessToken);
    void cancelOrderByIdForUser(Long userId, Long orderId);
    void cancelOrderByToken(String orderAccessToken);
    void processOrdersReadyForShipping();
    void deliverOrdersReady();
    void cancelOrderByStaff(Long orderId);
    void confirmDelivery(Long userId, Long orderId);
    List<OrderDetailDto> getPendingDeliveryConfirmations(Long userId);
}
