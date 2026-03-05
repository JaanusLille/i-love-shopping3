package com.wolfram.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.stripe.Stripe;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.PaymentIntent;
import com.stripe.model.Refund;
import com.stripe.model.StripeError;
import com.stripe.model.StripeObject;
import com.stripe.model.checkout.Session;
import com.stripe.net.Webhook;
import com.stripe.param.RefundCreateParams;
import com.stripe.param.checkout.SessionCreateParams;
import com.stripe.param.checkout.SessionListParams;
import com.stripe.param.checkout.SessionRetrieveParams;
import com.wolfram.dto.request.CheckoutItemRequest;
import com.wolfram.encryption.SensitiveHashService;
import com.wolfram.repository.ProductRepository;
import com.wolfram.repository.ProductRepository;
import com.wolfram.dto.request.CompleteCheckoutRequest;
import com.wolfram.dto.request.ReserveRequest;
import com.wolfram.dto.response.CheckoutSessionResponse;
import com.wolfram.dto.response.OrderDetailDto;
import com.wolfram.dto.response.OrderItemDetailDto;
import com.wolfram.dto.response.OrderListItemDto;
import org.slf4j.LoggerFactory;
import com.wolfram.dto.response.OrderListResponse;
import com.wolfram.dto.response.ReserveResponse;
import com.wolfram.dto.response.UnavailableItemResponse;
import com.wolfram.exception.InsufficientStockException;
import com.wolfram.model.*;
import com.wolfram.repository.OrderRepository;
import com.wolfram.repository.ProductRepository;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.CartService;
import org.springframework.data.domain.Pageable;
import com.wolfram.service.EmailService;
import com.wolfram.service.OrderService;
import com.wolfram.service.PaymentStatusPublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import jakarta.persistence.criteria.Predicate;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class OrderServiceImpl implements OrderService {
    private static final Logger logger = LoggerFactory.getLogger(OrderServiceImpl.class);

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final CartService cartService;
    private final EmailService emailService;
    private final PaymentStatusPublisher paymentStatusPublisher;
    private final SensitiveHashService sensitiveHashService;
    private final String stripeSecretKey;
    private final String stripeWebhookSecret;
    private final String frontendUrl;
    private final int orderProcessingMinutes;
    private final int orderDeliveryMinutes;
    private final ObjectMapper objectMapper;

    public OrderServiceImpl(
            OrderRepository orderRepository,
            UserRepository userRepository,
            ProductRepository productRepository,
            CartService cartService,
            EmailService emailService,
            PaymentStatusPublisher paymentStatusPublisher,
            SensitiveHashService sensitiveHashService,
            @Value("${STRIPE_SECRET_KEY}") String stripeSecretKey,
            @Value("${STRIPE_WEBHOOK_SECRET}") String stripeWebhookSecret,
            @Value("${FRONTEND_URL}") String frontendUrl,
            @Value("${order.processing.minutes:10}") int orderProcessingMinutes,
            @Value("${order.delivery.minutes:4}") int orderDeliveryMinutes) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.cartService = cartService;
        this.emailService = emailService;
        this.paymentStatusPublisher = paymentStatusPublisher;
        this.sensitiveHashService = sensitiveHashService;
        this.stripeSecretKey = stripeSecretKey;
        this.stripeWebhookSecret = stripeWebhookSecret;
        this.frontendUrl = frontendUrl;
        this.orderProcessingMinutes = orderProcessingMinutes;
        this.orderDeliveryMinutes = orderDeliveryMinutes;
        this.objectMapper = new ObjectMapper();
        Stripe.apiKey = stripeSecretKey;
    }

    private static final String PLACEHOLDER_FIRST = "Pending";
    private static final String PLACEHOLDER_LAST = "Pending";
    private static final String PLACEHOLDER_EMAIL = "pending@checkout.local";

    @Override
    @Transactional
    public ReserveResponse reserve(Long userId, ReserveRequest request) {
        if (request.items().isEmpty()) {
            throw new IllegalArgumentException("Cart items are required");
        }

        User user = null;
        if (userId != null) {
            user = userRepository.findById(userId)
                    .orElseThrow(() -> new IllegalArgumentException("User not found"));
            var cartResponse = cartService.getCart(userId);
            if (cartResponse.items().isEmpty()) {
                throw new IllegalArgumentException("Cart is empty");
            }
        }

        List<CheckoutItemRequest> availableItems = new ArrayList<>();
        List<UnavailableItemResponse> unavailableItems = new ArrayList<>();

        for (var checkoutItem : request.items()) {
            Product product = productRepository.findByIdWithLock(checkoutItem.productId())
                    .orElseThrow(() -> new IllegalArgumentException("Product not found: " + checkoutItem.productId()));

            int availableStock = product.getStock() - (product.getReservedStock() != null ? product.getReservedStock() : 0);

            if (availableStock < checkoutItem.quantity()) {
                unavailableItems.add(new UnavailableItemResponse(
                    product.getId(),
                    product.getName(),
                    checkoutItem.quantity(),
                    Math.max(0, availableStock)
                ));
                logger.warn("Product {} has insufficient stock. Available: {}, Requested: {}",
                    product.getName(), availableStock, checkoutItem.quantity());
            } else {
                int newReservedStock = (product.getReservedStock() != null ? product.getReservedStock() : 0) + checkoutItem.quantity();
                product.setReservedStock(newReservedStock);
                productRepository.save(product);
                availableItems.add(checkoutItem);
                logger.info("Reserved {} units of product {} (available: {}, reserved: {})",
                    checkoutItem.quantity(), product.getName(), availableStock, newReservedStock);
            }
        }

        if (availableItems.isEmpty()) {
            throw new InsufficientStockException("All items in your cart are no longer available");
        }

        int totalCents = availableItems.stream()
                .mapToInt(item -> item.priceCents() * item.quantity())
                .sum();

        String orderAccessToken = UUID.randomUUID().toString();
        Order order = Order.builder()
                .orderAccessToken(orderAccessToken)
                .orderAccessTokenHash(sensitiveHashService.hashForLookup(orderAccessToken))
                .user(user)
                .totalCents(totalCents)
                .currency(request.items().get(0).currency())
                .status(Order.OrderStatus.PENDING_PAYMENT)
                .customerFirstName(PLACEHOLDER_FIRST)
                .customerLastName(PLACEHOLDER_LAST)
                .customerEmail(PLACEHOLDER_EMAIL)
                .customerPhone(null)
                .shippingAddress(null)
                .shippingPostalIndex(null)
                .deliveryMethod(null)
                .parcelMachine(null)
                .build();

        for (var checkoutItem : availableItems) {
            Product product = productRepository.findById(checkoutItem.productId())
                    .orElseThrow(() -> new IllegalArgumentException("Product not found: " + checkoutItem.productId()));
            if (!product.getPriceCents().equals(checkoutItem.priceCents())) {
                logger.warn("Price mismatch for product {}: expected {}, got {}",
                    checkoutItem.productId(), product.getPriceCents(), checkoutItem.priceCents());
            }
            OrderItem orderItem = OrderItem.builder()
                    .order(order)
                    .product(product)
                    .quantity(checkoutItem.quantity())
                    .priceCents(product.getPriceCents())
                    .currency(checkoutItem.currency())
                    .build();
            order.getItems().add(orderItem);
        }

        totalCents = order.getItems().stream()
                .mapToInt(item -> item.getPriceCents() * item.getQuantity())
                .sum();
        order.setTotalCents(totalCents);
        order = orderRepository.save(order);

        return new ReserveResponse(order.getId(), unavailableItems);
    }

    @Override
    @Transactional
    public CheckoutSessionResponse createStripeSessionForOrder(Long userId, CompleteCheckoutRequest request) {
        Order order = orderRepository.findByIdWithItems(request.orderId())
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + request.orderId()));

        if (order.getStatus() != Order.OrderStatus.PENDING_PAYMENT) {
            throw new IllegalStateException("Order is not in PENDING_PAYMENT status");
        }
        if (order.getStripeSessionId() != null && !order.getStripeSessionId().isEmpty()) {
            throw new IllegalStateException("Order already has a Stripe session");
        }
        if (order.getUser() != null && !order.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Order does not belong to current user");
        }

        order.setCustomerFirstName(request.firstName());
        order.setCustomerLastName(request.lastName());
        order.setCustomerEmail(request.email());
        order.setCustomerPhone(request.phone());
        order.setShippingAddress(request.address());
        order.setShippingPostalIndex(request.postalIndex());
        order.setDeliveryMethod(request.deliveryMethod());
        order.setParcelMachine(request.parcelMachine());
        orderRepository.save(order);

        try {
            List<SessionCreateParams.LineItem> lineItems = order.getItems().stream()
                    .map(item -> SessionCreateParams.LineItem.builder()
                            .setQuantity((long) item.getQuantity())
                            .setPriceData(SessionCreateParams.LineItem.PriceData.builder()
                                    .setCurrency(item.getCurrency().toLowerCase())
                                    .setUnitAmount((long) item.getPriceCents())
                                    .setProductData(SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                            .setName(item.getProduct().getName())
                                            .build())
                                    .build())
                            .build())
                    .collect(Collectors.toList());

            SessionCreateParams params = SessionCreateParams.builder()
                    .setMode(SessionCreateParams.Mode.PAYMENT)
                    .setClientReferenceId(order.getId().toString())
                    .setCustomerEmail(request.email())
                    .setSuccessUrl(frontendUrl + "/checkout/success?session_id={CHECKOUT_SESSION_ID}&order_id=" + order.getId() + "&order_token=" + order.getOrderAccessToken())
                    .setCancelUrl(frontendUrl + "/checkout/cancel")
                    .addAllLineItem(lineItems)
                    .build();

            Session session = Session.create(params);

            String paymentIntentId = session.getPaymentIntent();
            if (paymentIntentId == null || paymentIntentId.isEmpty()) {
                Session expanded = Session.retrieve(
                    session.getId(),
                    SessionRetrieveParams.builder().addExpand("payment_intent").build(),
                    null
                );
                paymentIntentId = expanded.getPaymentIntent();
            }
            if (paymentIntentId != null && !paymentIntentId.isEmpty()) {
                order.setStripePaymentIntentId(paymentIntentId);
            }

            order.setStripeSessionId(session.getId());
            orderRepository.save(order);

            return new CheckoutSessionResponse(
                session.getUrl(),
                order.getId(),
                session.getId(),
                Collections.emptyList()
            );
        } catch (StripeException e) {
            logger.error("Error creating Stripe checkout session", e);
            throw new RuntimeException("Failed to create checkout session", e);
        }
    }

    @Override
    @Transactional
    public void handleStripeWebhook(String payload, String signature) {
        logger.info("Received Stripe webhook");
        Event event;

        try {
            event = Webhook.constructEvent(payload, signature, stripeWebhookSecret);
            logger.info("Webhook event type: {}", event.getType());
        } catch (SignatureVerificationException e) {
            logger.error("Webhook signature verification failed", e);
            throw new RuntimeException("Invalid webhook signature", e);
        }

        // Handle the event
        if ("checkout.session.completed".equals(event.getType())) {
            Session session = null;
            try {
                // Try safe deserialization first
                var deserializer = event.getDataObjectDeserializer();
                var maybeObject = deserializer.getObject();
                
                if (maybeObject.isPresent() && maybeObject.get() instanceof Session) {
                    session = (Session) maybeObject.get();
                    logger.info("Session deserialized successfully via safe method");
                } else {
                    // Fall back to unsafe deserialization if safe method fails
                    logger.warn("Safe deserialization failed, trying unsafe deserialization");
                    com.stripe.model.StripeObject unsafeObject = deserializer.deserializeUnsafe();
                    if (unsafeObject instanceof Session) {
                        session = (Session) unsafeObject;
                        logger.info("Session deserialized successfully via unsafe method");
                    } else {
                        // Last resort: retrieve session by ID from raw JSON
                        logger.warn("Unsafe deserialization failed, trying to retrieve session by ID");
                        try {
                            String rawJson = deserializer.getRawJson();
                            JsonNode jsonNode = objectMapper.readTree(rawJson);
                            String sessionId = jsonNode.get("id").asText();
                            session = Session.retrieve(sessionId);
                            logger.info("Session retrieved successfully via API");
                        } catch (Exception e3) {
                            logger.error("Failed to retrieve session by ID from raw JSON", e3);
                        }
                    }
                }
                
                if (session != null) {
                    logger.info("Checkout session completed. Payment status: {}", session.getPaymentStatus());
                    if ("paid".equals(session.getPaymentStatus())) {
                        handleCheckoutSessionCompleted(session);
                    } else {
                        logger.info("Session completed but payment status is not 'paid': {}", session.getPaymentStatus());
                    }
                } else {
                    logger.error("Failed to get session object from checkout.session.completed event");
                }
            } catch (Exception e) {
                logger.error("Error processing checkout.session.completed event", e);
            }
        } else if ("checkout.session.expired".equals(event.getType())) {
            try {
                var deserializer = event.getDataObjectDeserializer();
                var maybeObject = deserializer.getObject();
                Session session;
                
                if (maybeObject.isPresent() && maybeObject.get() instanceof Session) {
                    session = (Session) maybeObject.get();
                } else {
                    com.stripe.model.StripeObject unsafeObject = deserializer.deserializeUnsafe();
                    if (unsafeObject instanceof Session) {
                        session = (Session) unsafeObject;
                    } else {
                        try {
                            String rawJson = deserializer.getRawJson();
                            JsonNode jsonNode = objectMapper.readTree(rawJson);
                            String sessionId = jsonNode.get("id").asText();
                            session = Session.retrieve(sessionId);
                        } catch (Exception e2) {
                            logger.error("Failed to retrieve expired session by ID", e2);
                            return; // Can't process if we can't get session
                        }
                    }
                }
                handleCheckoutSessionExpired(session);
            } catch (Exception e) {
                logger.error("Error processing checkout.session.expired event", e);
            }
        } else if ("payment_intent.payment_failed".equals(event.getType())) {
            logger.info("Processing payment_intent.payment_failed webhook event");
            try {
                PaymentIntent paymentIntent = null;
                var deserializer = event.getDataObjectDeserializer();
                var maybeObject = deserializer.getObject();

                if (maybeObject.isPresent() && maybeObject.get() instanceof PaymentIntent) {
                    paymentIntent = (PaymentIntent) maybeObject.get();
                    logger.info("PaymentIntent deserialized successfully via safe method. PaymentIntent ID: {}", paymentIntent.getId());
                } else {
                    StripeObject unsafeObject = deserializer.deserializeUnsafe();
                    if (unsafeObject instanceof PaymentIntent) {
                        paymentIntent = (PaymentIntent) unsafeObject;
                        logger.info("PaymentIntent deserialized successfully via unsafe method. PaymentIntent ID: {}", paymentIntent.getId());
                    } else {
                        try {
                            String rawJson = deserializer.getRawJson();
                            JsonNode jsonNode = objectMapper.readTree(rawJson);
                            String piId = jsonNode.get("id").asText();
                            logger.info("Retrieving PaymentIntent {} from Stripe API", piId);
                            paymentIntent = PaymentIntent.retrieve(piId);
                            logger.info("PaymentIntent retrieved successfully via API. PaymentIntent ID: {}", paymentIntent.getId());
                        } catch (Exception e2) {
                            logger.error("Failed to get PaymentIntent from payment_intent.payment_failed event", e2);
                            return;
                        }
                    }
                }

                if (paymentIntent != null) {
                    logger.info("Calling handlePaymentIntentFailed for PaymentIntent {}", paymentIntent.getId());
                    handlePaymentIntentFailed(paymentIntent);
                } else {
                    logger.error("Failed to get PaymentIntent object from payment_intent.payment_failed event");
                }
            } catch (Exception e) {
                logger.error("Error processing payment_intent.payment_failed event", e);
            }
        } else {
            logger.info("Unhandled event type: {}", event.getType());
        }
    }

    private void handleCheckoutSessionCompleted(Session session) {
        String orderIdStr = session.getClientReferenceId();
        if (orderIdStr == null) {
            logger.warn("Checkout session completed but no client_reference_id found");
            return;
        }

        Long orderId = Long.parseLong(orderIdStr);
        logger.info("Processing payment for order: {}", orderId);
        
        // Fetch order with items and products eagerly to avoid LazyInitializationException
        Order order = orderRepository.findByIdWithItems(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + orderId));

        logger.info("Found order {} with {} items", orderId, order.getItems().size());

        order.setStatus(Order.OrderStatus.PAID);
        order.setStripePaymentIntentId(session.getPaymentIntent());
        orderRepository.save(order);
        logger.info("Order {} status updated to PAID", orderId);
        
        // Publish payment status update to message queue
        paymentStatusPublisher.publishPaymentStatusUpdate(order, null, null);

        // Decrease stock and release reservations for all products in the order
        for (OrderItem orderItem : order.getItems()) {
            Product product = orderItem.getProduct();
            int oldStock = product.getStock();
            int oldReservedStock = product.getReservedStock() != null ? product.getReservedStock() : 0;
            
            // Decrease actual stock
            int newStock = oldStock - orderItem.getQuantity();
            
            // Prevent negative stock (safety check)
            if (newStock < 0) {
                logger.warn("Stock would go negative for product {} (order {}). Current stock: {}, ordered: {}", 
                    product.getId(), orderId, oldStock, orderItem.getQuantity());
                newStock = 0;
            }
            
            // Release reservation (decrease reserved_stock)
            int newReservedStock = Math.max(0, oldReservedStock - orderItem.getQuantity());
            
            product.setStock(newStock);
            product.setReservedStock(newReservedStock);
            productRepository.save(product);
            logger.info("Decreased stock for product {} from {} to {} and released reservation from {} to {} (ordered quantity: {})", 
                product.getId(), oldStock, newStock, oldReservedStock, newReservedStock, orderItem.getQuantity());
        }

        // Clear the cart after successful payment (only for authenticated users)
        if (order.getUser() != null) {
            logger.info("Clearing cart for user: {}", order.getUser().getId());
            cartService.clearCart(order.getUser().getId());
            logger.info("Cart cleared for user: {}", order.getUser().getId());
        } else {
            logger.info("Order {} is a guest order, cart will be cleared on frontend", orderId);
        }

        // Send order confirmation email
        try {
            sendOrderConfirmationEmail(order);
            logger.info("Order confirmation email sent for order: {}", orderId);
        } catch (Exception e) {
            // Log error but dont fail the payment processing
            logger.error("Failed to send order confirmation email for order: {}", orderId, e);
        }

        logger.info("Order {} marked as paid and stock updated", orderId);
    }

    private void handleCheckoutSessionExpired(Session session) {
        String orderIdStr = session.getClientReferenceId();
        if (orderIdStr == null) {
            logger.warn("Checkout session expired but no client_reference_id found");
            return;
        }

        Long orderId = Long.parseLong(orderIdStr);
        orderRepository.findByIdWithItems(orderId).ifPresent(order -> {
            order.setStatus(Order.OrderStatus.EXPIRED);
            orderRepository.save(order);
            logger.info("Order {} marked as expired", orderId);
            
            // Release reservations for all items in the expired order
            for (OrderItem orderItem : order.getItems()) {
                Product product = orderItem.getProduct();
                int oldReservedStock = product.getReservedStock() != null ? product.getReservedStock() : 0;
                int newReservedStock = Math.max(0, oldReservedStock - orderItem.getQuantity());
                
                product.setReservedStock(newReservedStock);
                productRepository.save(product);
                logger.info("Released reservation for product {} (order {}): reserved stock from {} to {}", 
                    product.getId(), orderId, oldReservedStock, newReservedStock);
            }
            
            // Publish payment status update to message queue
            paymentStatusPublisher.publishPaymentStatusUpdate(order, "expired", "Checkout session expired");
        });
    }

    private void handlePaymentIntentFailed(PaymentIntent paymentIntent) {
        String piId = paymentIntent.getId();
        var orderOpt = orderRepository.findByStripePaymentIntentId(piId);
        
        // Fallback: if PaymentIntent ID not stored, find order via Checkout Session
        if (orderOpt.isEmpty()) {
            logger.info("payment_intent.payment_failed: PaymentIntent {} not found in orders, searching Sessions", piId);
            try {
                // Search for Sessions that reference this PaymentIntent
                SessionListParams listParams = SessionListParams.builder()
                    .setPaymentIntent(piId)
                    .setLimit(1L)
                    .build();
                var sessions = Session.list(listParams);
                if (sessions != null && !sessions.getData().isEmpty()) {
                    Session session = sessions.getData().get(0);
                    String orderIdStr = session.getClientReferenceId();
                    if (orderIdStr != null) {
                        Long orderId = Long.parseLong(orderIdStr);
                        orderOpt = orderRepository.findById(orderId);
                        if (orderOpt.isPresent()) {
                            // Store PaymentIntent ID for future lookups
                            Order order = orderOpt.get();
                            order.setStripePaymentIntentId(piId);
                            orderRepository.save(order);
                            logger.info("Found order {} via Session lookup, stored PaymentIntent ID", orderId);
                        }
                    }
                }
            } catch (Exception e) {
                logger.error("Failed to search Sessions for PaymentIntent {}", piId, e);
            }
        }
        
        if (orderOpt.isEmpty()) {
            logger.warn("payment_intent.payment_failed: no order found for PaymentIntent {} (tried PaymentIntent ID and Session lookup)", piId);
            return;
        }
        Order order = orderOpt.get();
        if (order.getStatus() != Order.OrderStatus.PENDING_PAYMENT) {
            logger.info("payment_intent.payment_failed: order {} already in status {}, skipping failure email",
                order.getId(), order.getStatus());
            return;
        }

        // Release reservations for all items in the failed payment order
        Order orderWithItems = orderRepository.findByIdWithItems(order.getId())
            .orElse(order);
        for (OrderItem orderItem : orderWithItems.getItems()) {
            Product product = orderItem.getProduct();
            int oldReservedStock = product.getReservedStock() != null ? product.getReservedStock() : 0;
            int newReservedStock = Math.max(0, oldReservedStock - orderItem.getQuantity());
            
            product.setReservedStock(newReservedStock);
            productRepository.save(product);
            logger.info("Released reservation for product {} (order {}): reserved stock from {} to {}", 
                product.getId(), order.getId(), oldReservedStock, newReservedStock);
        }

        String errorCode = null;
        String declineCode = null;
        String errorMessage = null;
        StripeError lastError = paymentIntent.getLastPaymentError();
        if (lastError != null) {
            errorCode = lastError.getCode();
            declineCode = lastError.getDeclineCode();
            errorMessage = lastError.getMessage();
            logger.info("PaymentIntent {} failed with error code: {}, decline_code: {}, message: {}", 
                piId, errorCode, declineCode, errorMessage);
        } else {
            logger.warn("PaymentIntent {} failed but no lastPaymentError found", piId);
        }
        
        // Use decline_code for more specific error messages (e.g., insufficient_funds vs generic card_declined)
        // Fall back to error code if decline_code is not available
        String codeForMapping = (declineCode != null && !declineCode.isEmpty()) ? declineCode : errorCode;
        if (codeForMapping == null) codeForMapping = "unknown";
        if (errorMessage == null) errorMessage = "The payment could not be processed.";

        logger.info("Attempting to send payment failure email for order {} to {} (using code: {})", 
            order.getId(), order.getCustomerEmail(), codeForMapping);
        try {
            sendPaymentFailureEmail(order, codeForMapping, errorMessage);
            logger.info("Payment failure email sent successfully for order {} (PaymentIntent {})", order.getId(), piId);
        } catch (Exception e) {
            logger.error("Failed to send payment failure email for order {} to {}", order.getId(), order.getCustomerEmail(), e);
        }
        
        // Publish payment status update to message queue
        paymentStatusPublisher.publishPaymentStatusUpdate(order, codeForMapping, errorMessage);
    }

    @Override
    @Transactional
    public void cancelOrderBySessionId(String stripeSessionId) {
        logger.info("Canceling order with Stripe session ID: {}", stripeSessionId);
        
        Order order = orderRepository.findByStripeSessionId(stripeSessionId)
                .orElseThrow(() -> new IllegalArgumentException("Order not found for session ID: " + stripeSessionId));
        
        // Only cancel if still in PENDING_PAYMENT status
        if (order.getStatus() != Order.OrderStatus.PENDING_PAYMENT) {
            logger.warn("Order {} is in status {}, cannot cancel. Only PENDING_PAYMENT orders can be canceled.", 
                order.getId(), order.getStatus());
            throw new IllegalStateException("Order cannot be canceled. Current status: " + order.getStatus());
        }
        
        // Release reservations for all items in the canceled order
        Order orderWithItems = orderRepository.findByIdWithItems(order.getId())
            .orElse(order);
        for (OrderItem orderItem : orderWithItems.getItems()) {
            Product product = orderItem.getProduct();
            int oldReservedStock = product.getReservedStock() != null ? product.getReservedStock() : 0;
            int newReservedStock = Math.max(0, oldReservedStock - orderItem.getQuantity());
            
            product.setReservedStock(newReservedStock);
            productRepository.save(product);
            logger.info("Released reservation for product {} (order {}): reserved stock from {} to {}", 
                product.getId(), order.getId(), oldReservedStock, newReservedStock);
        }
        
        order.setStatus(Order.OrderStatus.CANCELED);
        orderRepository.save(order);
        logger.info("Order {} canceled successfully", order.getId());
        
        // Publish payment status update to message queue
        paymentStatusPublisher.publishPaymentStatusUpdate(order, "canceled", "Order canceled by user");
    }

    @Override
    @Transactional(readOnly = true)
    public OrderListResponse listOrdersForUser(Long userId, Order.OrderStatus statusFilter,
                                               Instant dateFrom, Instant dateTo,
                                               String sortBy, String sortDir, Pageable pageable) {
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        String sortField = (sortBy != null && !sortBy.isBlank()) ? sortBy : "createdAt";
        Pageable p = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(),
                Sort.by(direction, sortField));

        Specification<Order> spec = (root, query, cb) -> {
            var predicates = new java.util.ArrayList<Predicate>();
            predicates.add(cb.equal(root.get("user").get("id"), userId));
            if (statusFilter != null) {
                predicates.add(cb.equal(root.get("status"), statusFilter));
            }
            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), dateFrom));
            }
            if (dateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), dateTo));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
        Page<Order> orderPage = orderRepository.findAll(spec, p);

        Page<OrderListItemDto> dtoPage = orderPage.map(o -> new OrderListItemDto(
                o.getId(),
                o.getOrderAccessToken(),
                o.getTotalCents(),
                o.getCurrency(),
                o.getStatus(),
                o.getCreatedAt(),
                o.getProcessedAt(),
                o.getDeliveredAt(),
                o.getItems().size()
        ));
        return OrderListResponse.from(dtoPage);
    }

    @Override
    @Transactional(readOnly = true)
    public OrderDetailDto getOrderByIdForUser(Long userId, Long orderId) {
        Order order = orderRepository.findByIdWithItems(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + orderId));
        if (order.getUser() == null || !order.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Order not found or access denied");
        }
        return toOrderDetailDto(order);
    }

    @Override
    @Transactional(readOnly = true)
    public OrderDetailDto getOrderByToken(String orderAccessToken) {
        String accessTokenHash = sensitiveHashService.hashForLookup(orderAccessToken);
        Order order = orderRepository.findByOrderAccessTokenHashWithItems(accessTokenHash)
                .or(() -> orderRepository.findByOrderAccessTokenWithItems(orderAccessToken))
                .orElseThrow(() -> new IllegalArgumentException("Order not found"));
        return toOrderDetailDto(order);
    }

    @Override
    @Transactional
    public void cancelOrderByIdForUser(Long userId, Long orderId) {
        Order order = orderRepository.findByIdWithItems(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + orderId));
        if (order.getUser() == null || !order.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Order not found or access denied");
        }
        performCancel(order);
    }

    @Override
    @Transactional
    public void cancelOrderByToken(String orderAccessToken) {
        String accessTokenHash = sensitiveHashService.hashForLookup(orderAccessToken);
        Order order = orderRepository.findByOrderAccessTokenHashWithItems(accessTokenHash)
                .or(() -> orderRepository.findByOrderAccessTokenWithItems(orderAccessToken))
                .orElseThrow(() -> new IllegalArgumentException("Order not found"));
        if (order.getOrderAccessTokenHash() == null) {
            order.setOrderAccessTokenHash(accessTokenHash);
            orderRepository.save(order);
        }
        performCancel(order);
    }

    @Override
    @Transactional
    public void cancelOrderByStaff(Long orderId) {
        Order order = orderRepository.findByIdWithItems(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + orderId));
        performCancel(order);
    }

    private void performCancel(Order order) {
        if (!order.isCancelable()) {
            throw new IllegalStateException("Order cannot be canceled. Current status: " + order.getStatus() +
                    (order.getProcessedAt() != null ? " (already processed/shipped)" : ""));
        }

        if (order.getStatus() == Order.OrderStatus.PAID || order.getStatus() == Order.OrderStatus.PROCESSED) {
            // Refund via Stripe
            String piId = order.getStripePaymentIntentId();
            if (piId != null && !piId.isEmpty()) {
                try {
                    Refund.create(RefundCreateParams.builder()
                            .setPaymentIntent(piId)
                            .setReason(RefundCreateParams.Reason.REQUESTED_BY_CUSTOMER)
                            .build());
                    logger.info("Stripe refund created for order {}", order.getId());
                    try {
                        sendRefundConfirmationEmail(order);
                        logger.info("Refund confirmation email sent for order {}", order.getId());
                    } catch (Exception e) {
                        logger.error("Failed to send refund confirmation email for order {}", order.getId(), e);
                    }
                } catch (StripeException e) {
                    logger.error("Failed to create Stripe refund for order {}", order.getId(), e);
                    throw new RuntimeException("Failed to process refund", e);
                }
            }
            // Restore stock
            for (OrderItem orderItem : order.getItems()) {
                Product product = orderItem.getProduct();
                product.setStock(product.getStock() + orderItem.getQuantity());
                productRepository.save(product);
            }
        } else {
            // PENDING_PAYMENT: release reservations
            for (OrderItem orderItem : order.getItems()) {
                Product product = orderItem.getProduct();
                int oldReserved = product.getReservedStock() != null ? product.getReservedStock() : 0;
                product.setReservedStock(Math.max(0, oldReserved - orderItem.getQuantity()));
                productRepository.save(product);
            }
        }

        order.setStatus(Order.OrderStatus.CANCELED);
        orderRepository.save(order);
        logger.info("Order {} canceled successfully", order.getId());
        paymentStatusPublisher.publishPaymentStatusUpdate(order, "canceled", "Order canceled by customer");
    }

    @Override
    @Transactional
    public void processOrdersReadyForShipping() {
        Instant cutoff = Instant.now().minusSeconds((long) orderProcessingMinutes * 60);
        List<Order> orders = orderRepository.findPaidOrdersReadyForProcessing(cutoff);
        for (Order order : orders) {
            order.setProcessedAt(Instant.now());
            order.setStatus(Order.OrderStatus.PROCESSED);
            orderRepository.save(order);
            logger.info("Order {} marked as PROCESSED (shipped)", order.getId());
            paymentStatusPublisher.publishPaymentStatusUpdate(order, null, null);
        }
    }

    @Override
    @Transactional
    public void deliverOrdersReady() {
        Instant cutoff = Instant.now().minusSeconds((long) orderDeliveryMinutes * 60);
        List<Order> orders = orderRepository.findProcessedOrdersReadyForDelivery(cutoff);
        for (Order order : orders) {
            order.setDeliveredAt(Instant.now());
            order.setStatus(Order.OrderStatus.DELIVERED);
            orderRepository.save(order);
            logger.info("Order {} marked as DELIVERED", order.getId());
        }
    }

    @Override
    @Transactional
    public void confirmDelivery(Long userId, Long orderId) {
        Order order = orderRepository.findByIdWithItems(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Order not found: " + orderId));
        if (order.getUser() == null || !order.getUser().getId().equals(userId)) {
            throw new IllegalArgumentException("Order not found or access denied");
        }
        if (order.getStatus() != Order.OrderStatus.DELIVERED && order.getStatus() != Order.OrderStatus.PROCESSED) {
            throw new IllegalStateException("Order is not in a deliverable status");
        }
        if (order.getStatus() == Order.OrderStatus.PROCESSED) {
            order.setStatus(Order.OrderStatus.DELIVERED);
        }
        if (order.getDeliveredAt() == null) {
            order.setDeliveredAt(Instant.now());
        }
        order.setCustomerConfirmedDelivery(true);
        orderRepository.save(order);
        logger.info("Customer {} confirmed delivery of order {}", userId, orderId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderDetailDto> getPendingDeliveryConfirmations(Long userId) {
        List<Order> orders = orderRepository.findPendingDeliveryConfirmations(userId);
        logger.info("Found {} pending delivery confirmation order(s) for user {}: {}",
                orders.size(),
                userId,
                orders.stream().map(Order::getId).collect(Collectors.toList()));
        return orders.stream().map(this::toOrderDetailDto).collect(Collectors.toList());
    }

    private OrderDetailDto toOrderDetailDto(Order order) {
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












// #################################################################################################
// #################################################################################################
// #################################################################################################

// emailide meetodid: 

// #################################################################################################
// #################################################################################################
// #################################################################################################


















    private void sendOrderConfirmationEmail(Order order) {
        String recipientEmail = order.getCustomerEmail();
        String subject = "Order Confirmation #" + order.getId() + " - Wolfram Electronics";
        
        StringBuilder emailBody = new StringBuilder();
        emailBody.append("Dear ").append(order.getCustomerFirstName()).append(" ").append(order.getCustomerLastName()).append(",\n\n");
        emailBody.append("Thank you for your order! Your payment has been successfully processed.\n\n");
        
        emailBody.append("ORDER DETAILS\n");
        emailBody.append("____________________________________\n");
        // emailBody.append("Order ID: #").append(order.getId()).append("\n");
        
        // Format order date in a readable format
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MMMM dd, yyyy 'at' HH:mm", Locale.ENGLISH)
                .withZone(ZoneId.systemDefault());
        String formattedDate = formatter.format(order.getCreatedAt());
        emailBody.append("Order Date: ").append(formattedDate).append("\n");
        emailBody.append("Status: ").append(order.getStatus()).append("\n\n");
        
        emailBody.append("ITEMS ORDERED\n");
        emailBody.append("____________________________________\n");
        for (OrderItem item : order.getItems()) {
            String productName = item.getProduct().getName();
            int quantity = item.getQuantity();
            double price = item.getPriceCents() / 100.0;
            double lineTotal = price * quantity;
            emailBody.append(String.format("- %s (x%d) - %.2f %s each = %.2f %s\n", 
                productName, quantity, price, item.getCurrency(), lineTotal, item.getCurrency()));
        }
        
        double totalAmount = order.getTotalCents() / 100.0;
        emailBody.append("\n").append("Total: ").append(String.format("%.2f %s", totalAmount, order.getCurrency())).append("\n\n");
        
        emailBody.append("SHIPPING ADDRESS\n");
        emailBody.append("____________________________________\n");
        emailBody.append(order.getCustomerFirstName()).append(" ").append(order.getCustomerLastName()).append("\n");
        if (order.getShippingAddress() != null && !order.getShippingAddress().isEmpty()) {
            emailBody.append(order.getShippingAddress());
            if (order.getShippingPostalIndex() != null && !order.getShippingPostalIndex().isEmpty()) {
                emailBody.append(" (").append(order.getShippingPostalIndex()).append(")");
            }
            emailBody.append("\n");
        }
        emailBody.append("\n");
        
        if (order.getDeliveryMethod() != null && !order.getDeliveryMethod().isEmpty()) {
            emailBody.append("Delivery Method: ").append(order.getDeliveryMethod()).append("\n");
            if (order.getParcelMachine() != null && !order.getParcelMachine().isEmpty()) {
                emailBody.append("Parcel Machine: ").append(order.getParcelMachine()).append("\n");
            }
            emailBody.append("\n");
        }
        
        emailBody.append("We will send you another email once your order has been shipped.\n\n");
        String orderTrackingUrl = frontendUrl + "/orders/view?token=" + order.getOrderAccessToken();
        emailBody.append("Track your order: ").append(orderTrackingUrl).append("\n\n");
        emailBody.append("If you have any questions, please contact our support team.\n\n");
        emailBody.append("Best regards,\n");
        emailBody.append("Wolfram Electronics Team\n");
        
        emailService.sendSimpleEmail(recipientEmail, subject, emailBody.toString());
    }


























    private void sendRefundConfirmationEmail(Order order) {
        String recipientEmail = order.getCustomerEmail();
        String subject = "Refund processed – Order #" + order.getId() + " – Wolfram Electronics";

        double totalAmount = order.getTotalCents() / 100.0;
        String totalFormatted = String.format("%.2f %s", totalAmount, order.getCurrency());

        StringBuilder emailBody = new StringBuilder();
        emailBody.append("Dear ").append(order.getCustomerFirstName()).append(" ").append(order.getCustomerLastName()).append(",\n\n");
        emailBody.append("Your order #").append(order.getId()).append(" has been cancelled and a refund has been processed.\n\n");
        emailBody.append("REFUND DETAILS\n");
        emailBody.append("____________________________________\n");
        emailBody.append("Order number: #").append(order.getId()).append("\n");
        emailBody.append("Refund amount: ").append(totalFormatted).append("\n\n");
        emailBody.append("The refund will be credited to the payment method you used, typically within 5–10 business days.\n\n");
        emailBody.append("If you have any questions, please contact our support team.\n\n");
        emailBody.append("Best regards,\n");
        emailBody.append("Wolfram Electronics Team\n");

        emailService.sendSimpleEmail(recipientEmail, subject, emailBody.toString());
    }




























    private void sendPaymentFailureEmail(Order order, String errorCode, String rawMessage) {
        String recipientEmail = order.getCustomerEmail();
        String subject = "Payment could not be processed – Order #" + order.getId() + " – Wolfram Electronics";

        logger.info("Preparing payment failure email for order {} to email: {}", order.getId(), recipientEmail);

        String friendlyMessage = friendlyPaymentError(errorCode, rawMessage);
        double totalAmount = order.getTotalCents() / 100.0;
        String totalFormatted = String.format("%.2f %s", totalAmount, order.getCurrency());

        StringBuilder emailBody = new StringBuilder();
        emailBody.append("Dear ").append(order.getCustomerFirstName()).append(" ").append(order.getCustomerLastName()).append(",\n\n");
        emailBody.append("We were unable to process your payment for Order #").append(order.getId()).append(" ");
        emailBody.append("(total: ").append(totalFormatted).append(").\n\n");
        emailBody.append("PAYMENT ERROR\n");
        emailBody.append("____________________________________\n");
        emailBody.append(friendlyMessage).append("\n\n");
        emailBody.append("You can try again with another card or payment method by returning to checkout: ");
        emailBody.append(frontendUrl).append("/checkout\n\n");
        emailBody.append("If you continue to experience issues, please contact our support team.\n\n");
        emailBody.append("Best regards,\n");
        emailBody.append("Wolfram Electronics Team\n");

        logger.info("Sending payment failure email to {} for order {}", recipientEmail, order.getId());
        emailService.sendSimpleEmail(recipientEmail, subject, emailBody.toString());
        logger.info("Payment failure email sent successfully to {} for order {}", recipientEmail, order.getId());
    }





















    private static String friendlyPaymentError(String code, String rawMessage) {
        if (code == null) code = "unknown";
        return switch (code) {
            // Decline codes 
            // more specific than error codes
            case "insufficient_funds" -> "Your card has insufficient funds.";
            case "lost_card" -> "Your card was declined because it has been reported lost.";
            case "stolen_card" -> "Your card was declined because it has been reported stolen.";
            case "pickup_card" -> "Your card was declined. Please contact your bank.";
            case "restricted_card" -> "Your card was declined due to restrictions.";
            case "security_violation" -> "Your card was declined due to a security violation.";
            case "service_not_allowed" -> "Your card was declined. The service is not allowed.";
            case "stop_payment_order" -> "Your card was declined due to a stop payment order.";
            case "testmode_decline" -> "Your card was declined (test mode).";
            case "withdrawal_count_limit_exceeded" -> "Your card was declined. Withdrawal count limit exceeded.";
            // Error codes
            case "card_declined" -> "Your card was declined.";
            case "expired_card" -> "Your card has expired.";
            case "incorrect_cvc" -> "The security code (CVC) is incorrect.";
            case "incorrect_number" -> "The card number is incorrect.";
            case "invalid_expiry_month", "invalid_expiry_year" -> "The card expiry date is invalid.";
            case "processing_error" -> "An error occurred while processing your card.";
            case "generic_decline" -> "Your card was declined for an unknown reason.";
            default -> (rawMessage != null && !rawMessage.isBlank()) ? rawMessage : "The payment could not be processed.";
        };
    }
}
