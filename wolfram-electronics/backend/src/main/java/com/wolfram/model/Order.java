package com.wolfram.model;

import com.wolfram.encryption.EncryptedStringConverter;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import com.wolfram.encryption.EncryptedStringConverter;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Order {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Secure token for guest order  lookup (link in email). Not guessable like order ID. 
    @Convert(converter = EncryptedStringConverter.class)
    @Column(unique = true, nullable = false, columnDefinition = "text")
    private String orderAccessToken;

    @Column(unique = true, nullable = false, length = 64)
    private String orderAccessTokenHash;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = true)
    private User user;  
    // Nullable for guest checkout

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<OrderItem> items = new ArrayList<>();

    @Column(nullable = false)
    private Integer totalCents;

    @Column(nullable = false, length = 3)
    @Builder.Default
    private String currency = "EUR";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private OrderStatus status = OrderStatus.PENDING_PAYMENT;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    // When order became "processed" (shipped). Null = not yet processed
    @Column
    private Instant processedAt;

    @Column
    private Instant deliveredAt;

    @Column(nullable = false)
    @Builder.Default
    private Boolean customerConfirmedDelivery = false;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(nullable = false, columnDefinition = "text")
    private String customerFirstName;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(nullable = false, columnDefinition = "text")
    private String customerLastName;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(nullable = false, columnDefinition = "text")
    private String customerEmail;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(columnDefinition = "text")
    private String customerPhone;





    // Shipping address
    // normalized Estonian address from In-ADS
    // encrypted at rest

    @Convert(converter = EncryptedStringConverter.class)
    @Column(columnDefinition = "text")
    private String shippingAddress;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(columnDefinition = "text")
    private String shippingPostalIndex;

    // Delivery method
    @Convert(converter = EncryptedStringConverter.class)
    @Column(columnDefinition = "text")
    private String deliveryMethod;

    @Convert(converter = EncryptedStringConverter.class)
    @Column(columnDefinition = "text")
    private String parcelMachine;

    // Stripe identifiers
    //  not encrypted because they are  required for lookup by session/intent ID
    @Column(length = 255)
    private String stripeSessionId;

    @Column(length = 255)
    private String stripePaymentIntentId;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    public enum OrderStatus {
        PENDING_PAYMENT,
        PAID,
        PROCESSED,
        DELIVERED,
        CANCELED,
        EXPIRED
    }

    public enum PaymentStatus {
        PENDING,
        SUCCESS,
        FAILURE
    }

    // Returns true if order can still be canceled
    public boolean isCancelable() {
        return status == OrderStatus.PENDING_PAYMENT || status == OrderStatus.PAID || status == OrderStatus.PROCESSED;
    }

    private static PaymentStatus paymentStatusFrom(OrderStatus s) {
        return switch (s) {
            case PENDING_PAYMENT -> PaymentStatus.PENDING;
            case PAID, PROCESSED, DELIVERED -> PaymentStatus.SUCCESS;
            case CANCELED, EXPIRED -> PaymentStatus.FAILURE;
        };
    }

    @PrePersist
    @PreUpdate
    void syncPaymentStatus() {
        this.paymentStatus = paymentStatusFrom(this.status);
    }
}
