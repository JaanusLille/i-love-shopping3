package com.wolfram.service.impl;

import com.wolfram.dto.CartResponse;
import com.wolfram.dto.CartItemDto;
import com.wolfram.dto.request.CheckoutItemRequest;
import com.wolfram.dto.request.CompleteCheckoutRequest;
import com.wolfram.dto.request.ReserveRequest;
import com.wolfram.encryption.SensitiveHashService;
import com.wolfram.exception.InsufficientStockException;
import com.wolfram.model.Order;
import com.wolfram.model.OrderItem;
import com.wolfram.model.Product;
import com.wolfram.model.User;
import com.wolfram.repository.OrderRepository;
import com.wolfram.repository.ProductRepository;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.CartService;
import com.wolfram.service.EmailService;
import com.wolfram.service.PaymentStatusPublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceImplTest {

    private static final Long USER_ID = 1L;
    private static final Long PRODUCT_1_ID = 10L;
    private static final Long PRODUCT_2_ID = 20L;
    private static final int PRICE_1_CENTS = 10000;
    private static final int PRICE_2_CENTS = 25000;

    @Mock
    private OrderRepository orderRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private CartService cartService;
    @Mock
    private EmailService emailService;
    @Mock
    private PaymentStatusPublisher paymentStatusPublisher;
    @Mock
    private SensitiveHashService sensitiveHashService;

    private OrderServiceImpl orderService;

    private User user;
    private Product product1;
    private Product product2;

    @BeforeEach
    void setUp() {
        lenient().when(sensitiveHashService.hashForLookup(anyString()))
                .thenAnswer(inv -> "hash-" + inv.getArgument(0, String.class));

        orderService = new OrderServiceImpl(
                orderRepository,
                userRepository,
                productRepository,
                cartService,
                emailService,
                paymentStatusPublisher,
                sensitiveHashService,
                "sk_test_dummy",
                "whsec_dummy",
                "http://localhost:3000",
                2,
                4
        );

        user = User.builder()
                .id(USER_ID)
                .email("user@test.com")
                .firstName("Test")
                .lastName("User")
                .build();

        product1 = Product.builder()
                .id(PRODUCT_1_ID)
                .name("Product 1")
                .priceCents(PRICE_1_CENTS)
                .currency("EUR")
                .stock(5)
                .reservedStock(0)
                .images(new ArrayList<>())
                .build();

        product2 = Product.builder()
                .id(PRODUCT_2_ID)
                .name("Product 2")
                .priceCents(PRICE_2_CENTS)
                .currency("EUR")
                .stock(3)
                .reservedStock(0)
                .images(new ArrayList<>())
                .build();
    }

    @Nested
    @DisplayName("reserve")
    class Reserve {

        // Verifies the order total is correctly calculated as the sum of price * quantity for each item
        @Test
        @DisplayName("calculates order total as sum of priceCents * quantity for all items")
        void orderTotalEqualsSumOfLineItems() {
            List<CheckoutItemRequest> items = List.of(
                    new CheckoutItemRequest(PRODUCT_1_ID, 2, PRICE_1_CENTS, "EUR"),
                    new CheckoutItemRequest(PRODUCT_2_ID, 1, PRICE_2_CENTS, "EUR")
            );
            ReserveRequest request = new ReserveRequest(items);

            when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
            when(cartService.getCart(USER_ID)).thenReturn(new CartResponse(1L, List.of(
                    new CartItemDto(1L, PRODUCT_1_ID, "Product 1", PRICE_1_CENTS, "EUR", null, "Product 1", 2, 5),
                    new CartItemDto(2L, PRODUCT_2_ID, "Product 2", PRICE_2_CENTS, "EUR", null, "Product 2", 1, 3)
            )));
            when(productRepository.findByIdWithLock(PRODUCT_1_ID)).thenReturn(Optional.of(product1));
            when(productRepository.findByIdWithLock(PRODUCT_2_ID)).thenReturn(Optional.of(product2));
            when(productRepository.findById(PRODUCT_1_ID)).thenReturn(Optional.of(product1));
            when(productRepository.findById(PRODUCT_2_ID)).thenReturn(Optional.of(product2));
            when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

            orderService.reserve(USER_ID, request);

            ArgumentCaptor<Order> orderCaptor = ArgumentCaptor.forClass(Order.class);
            verify(orderRepository).save(orderCaptor.capture());
            Order savedOrder = orderCaptor.getValue();

            int expectedTotal = (PRICE_1_CENTS * 2) + (PRICE_2_CENTS * 1);
            assertThat(savedOrder.getTotalCents()).isEqualTo(expectedTotal);
            assertThat(savedOrder.getItems()).hasSize(2);
            assertThat(savedOrder.getItems().get(0).getPriceCents()).isEqualTo(PRICE_1_CENTS);
            assertThat(savedOrder.getItems().get(0).getQuantity()).isEqualTo(2);
            assertThat(savedOrder.getItems().get(1).getPriceCents()).isEqualTo(PRICE_2_CENTS);
            assertThat(savedOrder.getItems().get(1).getQuantity()).isEqualTo(1);
        }

        // Throws an error when trying to reserve with an empty items list
        @Test
        @DisplayName("throws when items list is empty")
        void throwsWhenItemsEmpty() {
            ReserveRequest request = new ReserveRequest(List.of());

            assertThatThrownBy(() -> orderService.reserve(null, request))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("Cart items are required");
        }

        // Throws an InsufficientStockException when all requested items are out of stock
        @Test
        @DisplayName("throws InsufficientStockException when all items have insufficient stock")
        void throwsWhenAllItemsInsufficientStock() {
            product1.setStock(0);
            product1.setReservedStock(0);
            List<CheckoutItemRequest> items = List.of(
                    new CheckoutItemRequest(PRODUCT_1_ID, 1, PRICE_1_CENTS, "EUR")
            );
            ReserveRequest request = new ReserveRequest(items);

            when(productRepository.findByIdWithLock(PRODUCT_1_ID)).thenReturn(Optional.of(product1));

            assertThatThrownBy(() -> orderService.reserve(null, request))
                    .isInstanceOf(InsufficientStockException.class)
                    .hasMessageContaining("All items in your cart are no longer available");
        }

        // Reserves only available items and returns a list of unavailable products
        @Test
        @DisplayName("reserves partial items and returns unavailable list when some products lack stock")
        void partialReserveReturnsUnavailableItems() {
            product1.setStock(5);
            product2.setStock(0);
            List<CheckoutItemRequest> items = List.of(
                    new CheckoutItemRequest(PRODUCT_1_ID, 1, PRICE_1_CENTS, "EUR"),
                    new CheckoutItemRequest(PRODUCT_2_ID, 1, PRICE_2_CENTS, "EUR")
            );
            ReserveRequest request = new ReserveRequest(items);

            when(productRepository.findByIdWithLock(PRODUCT_1_ID)).thenReturn(Optional.of(product1));
            when(productRepository.findByIdWithLock(PRODUCT_2_ID)).thenReturn(Optional.of(product2));
            when(productRepository.findById(PRODUCT_1_ID)).thenReturn(Optional.of(product1));
            when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
                Order o = inv.getArgument(0);
                o.setId(1L);
                return o;
            });

            var response = orderService.reserve(null, request);

            assertThat(response.orderId()).isEqualTo(1L);
            assertThat(response.unavailableItems()).hasSize(1);
            assertThat(response.unavailableItems().get(0).productId()).isEqualTo(PRODUCT_2_ID);
            assertThat(response.unavailableItems().get(0).requestedQuantity()).isEqualTo(1);
            assertThat(response.unavailableItems().get(0).availableQuantity()).isEqualTo(0);

            ArgumentCaptor<Order> orderCaptor = ArgumentCaptor.forClass(Order.class);
            verify(orderRepository).save(orderCaptor.capture());
            Order savedOrder = orderCaptor.getValue();
            assertThat(savedOrder.getTotalCents()).isEqualTo(PRICE_1_CENTS * 1);
            assertThat(savedOrder.getItems()).hasSize(1);
        }
    }

    @Nested
    @DisplayName("Payment integration (createStripeSessionForOrder)")
    class PaymentCreateCheckoutSession {

        private CompleteCheckoutRequest validCheckoutRequest() {
            return new CompleteCheckoutRequest(
                    1L,
                    "Jaanus",
                    "Tamm",
                    "jaanus@test.ee",
                    "+1234567890",
                    "Tartu Põik 5",
                    "12345",
                    "Standard delivery",
                    null
            );
        }

        // Throws an error when the order does not exist
        @Test
        @DisplayName("throws when order not found")
        void throwsWhenOrderNotFound() {
            when(orderRepository.findByIdWithItems(1L)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> orderService.createStripeSessionForOrder(USER_ID, validCheckoutRequest()))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("Order not found");
        }

        // Throws an error when the order is not in PENDING_PAYMENT status
        @Test
        @DisplayName("throws when order is not in PENDING_PAYMENT status")
        void throwsWhenOrderNotPendingPayment() {
            Order order = buildOrderWithUser(Order.OrderStatus.PAID, null);

            when(orderRepository.findByIdWithItems(1L)).thenReturn(Optional.of(order));

            assertThatThrownBy(() -> orderService.createStripeSessionForOrder(USER_ID, validCheckoutRequest()))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("not in PENDING_PAYMENT status");
        }

        // Throws an error when the order already has a Stripe checkout session
        @Test
        @DisplayName("throws when order already has a Stripe session")
        void throwsWhenOrderAlreadyHasStripeSession() {
            Order order = buildOrderWithUser(Order.OrderStatus.PENDING_PAYMENT, "cs_existing_session");

            when(orderRepository.findByIdWithItems(1L)).thenReturn(Optional.of(order));

            assertThatThrownBy(() -> orderService.createStripeSessionForOrder(USER_ID, validCheckoutRequest()))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("already has a Stripe session");
        }

        // Throws an error when the order belongs to a different user
        @Test
        @DisplayName("throws when order belongs to a different user")
        void throwsWhenOrderBelongsToDifferentUser() {
            User otherUser = User.builder().id(999L).email("other@test.com").firstName("O").lastName("U").build();
            Order order = buildOrderWithUser(Order.OrderStatus.PENDING_PAYMENT, null, otherUser);

            when(orderRepository.findByIdWithItems(1L)).thenReturn(Optional.of(order));

            assertThatThrownBy(() -> orderService.createStripeSessionForOrder(USER_ID, validCheckoutRequest()))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("does not belong to current user");
        }

        private Order buildOrderWithUser(Order.OrderStatus status, String stripeSessionId) {
            return buildOrderWithUser(status, stripeSessionId, user);
        }

        private Order buildOrderWithUser(Order.OrderStatus status, String stripeSessionId, User orderUser) {
            Order order = Order.builder()
                    .id(1L)
                    .orderAccessToken("token-123")
                    .user(orderUser)
                    .totalCents(9999)
                    .currency("EUR")
                    .status(status)
                    .customerFirstName("Eesmini")
                    .customerLastName("Perekonnanimi")
                    .customerEmail("kasutaja@test.ee")
                    .stripeSessionId(stripeSessionId)
                    .items(new ArrayList<>())
                    .build();
            OrderItem item = OrderItem.builder()
                    .order(order)
                    .product(product1)
                    .quantity(1)
                    .priceCents(PRICE_1_CENTS)
                    .currency("EUR")
                    .build();
            order.getItems().add(item);
            return order;
        }
    }

    @Nested
    @DisplayName("Payment integration (handleStripeWebhook)")
    class PaymentWebhook {

        // Throws an error when the Stripe webhook signature is invalid
        @Test
        @DisplayName("throws when webhook signature is invalid")
        void throwsWhenWebhookSignatureInvalid() {
            String invalidPayload = "{\"type\":\"checkout.session.completed\"}";
            String invalidSignature = "invalid_signature";

            assertThatThrownBy(() -> orderService.handleStripeWebhook(invalidPayload, invalidSignature))
                    .isInstanceOf(RuntimeException.class)
                    .hasMessageContaining("Invalid webhook signature");
        }
    }
}
