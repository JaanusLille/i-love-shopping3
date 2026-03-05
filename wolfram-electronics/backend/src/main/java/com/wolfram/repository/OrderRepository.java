package com.wolfram.repository;

import com.wolfram.model.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {
    Optional<Order> findByStripeSessionId(String stripeSessionId);

    Optional<Order> findByStripePaymentIntentId(String stripePaymentIntentId);

    Optional<Order> findByOrderAccessTokenHash(String orderAccessTokenHash);

    Optional<Order> findByOrderAccessToken(String orderAccessToken);

    // Fetch order with items and products eagerly
    @EntityGraph(attributePaths = { "items", "items.product" })
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdWithItems(@Param("id") Long id);

    @EntityGraph(attributePaths = { "items", "items.product" })
    @Query("SELECT o FROM Order o WHERE o.orderAccessTokenHash = :tokenHash")
    Optional<Order> findByOrderAccessTokenHashWithItems(@Param("tokenHash") String tokenHash);

    @EntityGraph(attributePaths = { "items", "items.product" })
    @Query("SELECT o FROM Order o WHERE o.orderAccessToken = :token")
    Optional<Order> findByOrderAccessTokenWithItems(@Param("token") String token);

    @Query("SELECT o FROM Order o WHERE o.user.id = :userId")
    Page<Order> findByUserId(@Param("userId") Long userId, Pageable pageable);

    @Query("SELECT o FROM Order o WHERE o.status = 'PAID' AND o.processedAt IS NULL " +
           "AND o.createdAt <= :cutoff")
    List<Order> findPaidOrdersReadyForProcessing(@Param("cutoff") Instant cutoff);

    @Query("SELECT o FROM Order o WHERE o.status = 'PROCESSED' AND o.deliveredAt IS NULL " +
           "AND o.processedAt <= :cutoff")
    List<Order> findProcessedOrdersReadyForDelivery(@Param("cutoff") Instant cutoff);

    @EntityGraph(attributePaths = { "items", "items.product" })
    @Query("SELECT o FROM Order o WHERE o.user.id = :userId AND o.status = 'DELIVERED' " +
           "AND o.customerConfirmedDelivery = false")
    List<Order> findPendingDeliveryConfirmations(@Param("userId") Long userId);

    @Query("SELECT COUNT(o) > 0 FROM Order o JOIN o.items oi " +
           "WHERE o.user.id = :userId AND oi.product.id = :productId " +
           "AND o.customerConfirmedDelivery = true")
    boolean hasConfirmedDeliveryForProduct(@Param("userId") Long userId, @Param("productId") Long productId);

    boolean existsByItemsProductId(Long productId);
}
