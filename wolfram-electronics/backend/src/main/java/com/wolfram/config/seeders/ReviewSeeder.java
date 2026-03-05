package com.wolfram.config.seeders;

import com.wolfram.encryption.SensitiveHashService;
import com.wolfram.model.*;
import com.wolfram.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;


@Component
@org.springframework.core.annotation.Order(4)
public class ReviewSeeder implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(ReviewSeeder.class);

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final SensitiveHashService sensitiveHashService;

    // {sku, reviewerIdx, rating, title, body, helpfulCount, unhelpfulCount}
    private static final Object[][] TEXT_REVIEWS = {
        {"MON-0001", 0, 5, "Stunning display",
         "The colors on this monitor are incredible. 144Hz makes everything buttery smooth. Perfect for both gaming and work.", 7, 0},
        {"MON-0001", 1, 5, "Best monitor at this price",
         "QHD resolution on a 27-inch IPS panel looks amazing. Gaming and productivity are both a joy on this screen.", 5, 1},
        {"MON-0001", 2, 4, "Great gaming monitor",
         "Smooth gameplay at 144Hz. Colors are accurate out of the box. The stand could be better but at this price, can't complain.", 3, 0},
        {"MON-0001", 3, 4, "Very pleased",
         "Sharp image, no dead pixels, great refresh rate. Highly recommend for any gaming setup.", 4, 1},
        {"MON-0001", 4, 1, "Arrived with issues",
         "Had backlight bleed in the corners and one stuck pixel right in the center. Returned it immediately.", 2, 4},

        {"DESK-0001", 0, 5, "Beast of a machine",
         "Runs everything at high settings. The RTX 4060 handles modern games effortlessly. Surprisingly quiet too.", 8, 0},
        {"DESK-0001", 1, 5, "Perfect gaming PC",
         "Exactly what I needed. Plays everything I throw at it. Fast SSD, plenty of RAM. Could not be happier.", 6, 0},
        {"DESK-0001", 2, 4, "Great performance",
         "Solid gaming desktop. Handles AAA titles well. Would have preferred more storage but that is easy to add later.", 3, 1},
        {"DESK-0001", 3, 2, "Too loud",
         "Fans are constantly spinning at full speed during gaming. The noise is unbearable without headphones.", 3, 2},
        {"DESK-0001", 4, 1, "Problems from day one",
         "The system kept crashing during games. Had to return it after a week of troubleshooting.", 1, 3},

        {"LAP-0001", 0, 5, "Great everyday laptop",
         "Perfect for my daily needs. Fast enough for work and browsing, lightweight, and the battery lasts all day.", 6, 1},
        {"LAP-0001", 1, 4, "Good value for money",
         "Solid laptop for the price. Screen is nice, keyboard is comfortable. Only wish it had a better trackpad.", 4, 0},
        {"LAP-0001", 2, 5, "Excellent for students",
         "Bought this for university and it handles everything I throw at it. Great battery life and very lightweight.", 5, 0},
        {"LAP-0001", 3, 4, "Reliable workhorse",
         "Been using it for 3 months now. No complaints at all. Does everything I need for work.", 3, 1},
        {"LAP-0001", 4, 2, "Disappointed",
         "Feels cheap for the price. The trackpad is not great and it gets warm quickly during light use.", 2, 3},

        {"LAP-0002", 0, 4, "Nice slim design",
         "Love how thin and light it is. The backlit keyboard is a nice touch. Performance is good for everyday tasks.", 4, 0},
        {"LAP-0002", 1, 5, "Exceeded expectations",
         "Was not expecting much at this price but it has been fantastic. Runs smoothly and looks premium.", 6, 1},
        {"LAP-0002", 2, 4, "Solid budget option",
         "Good laptop for the money. Build quality feels solid and the screen is decent for the price range.", 3, 0},
        {"LAP-0002", 3, 4, "Happy with purchase",
         "Does exactly what I need. Web browsing, office work, and even light photo editing works fine on it.", 2, 0},
        {"LAP-0002", 4, 2, "Not what I expected",
         "The 8GB RAM is not enough for multitasking. Slows down with just a few browser tabs and a document open.", 3, 2},
    };

    // Rating Only
    private static final Object[][] RATING_ONLY_REVIEWS = {
        {"LAP-0003", 0, 4}, {"LAP-0003", 1, 5},
        {"LAP-0004", 0, 5}, {"LAP-0004", 1, 4}, {"LAP-0004", 2, 4},
        {"LAP-0005", 1, 3}, {"LAP-0005", 2, 4},
        {"LAP-0006", 2, 3}, {"LAP-0006", 3, 4},
        {"LAP-0007", 0, 5}, {"LAP-0007", 3, 4},
        {"LAP-0008", 1, 5}, {"LAP-0008", 4, 5},
        {"LAP-0009", 2, 4}, {"LAP-0009", 3, 3},
        {"LAP-0010", 3, 4}, {"LAP-0010", 4, 5},
        {"ACC-0001", 0, 5}, {"ACC-0001", 1, 4}, {"ACC-0001", 2, 5},
        {"ACC-0002", 3, 4}, {"ACC-0002", 4, 3},
        {"ACC-0003", 0, 4}, {"ACC-0003", 4, 4},
        {"ACC-0004", 1, 3}, {"ACC-0004", 3, 4},
        {"LAP-0011", 2, 5}, {"LAP-0011", 4, 4},
        {"LAP-0012", 0, 4}, {"LAP-0012", 3, 3},
        {"LAP-0013", 1, 4}, {"LAP-0013", 2, 5},
        {"LAP-0014", 3, 5}, {"LAP-0014", 4, 4},
    };

    private static final String[] ADDRESSES = {
        "Narva mnt 25, Tallinn", "Tartu mnt 83, Tallinn",
        "Viru väljak 4, Tallinn", "Riia 142, Tartu", "Küüni 5, Tartu"
    };
    private static final String[] POSTAL_CODES = {"10117", "10127", "10111", "51007", "51003"};

    public ReviewSeeder(ReviewRepository reviewRepository,
                        ProductRepository productRepository,
                        UserRepository userRepository,
                        OrderRepository orderRepository,
                        SensitiveHashService sensitiveHashService) {
        this.reviewRepository = reviewRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
        this.sensitiveHashService = sensitiveHashService;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (reviewRepository.count() > 0) {
            logger.info("Review seeder: reviews already exist, skipping");
            return;
        }

        List<User> customers = userRepository.findByRoleOrderByIdAsc("CUSTOMER");
        if (customers.size() < 5) {
            logger.warn("Review seeder: need at least 5 customers, found {}, skipping", customers.size());
            return;
        }
        List<User> reviewers = customers.subList(0, 5);

        Set<String> allSkus = new LinkedHashSet<>();
        for (Object[] r : TEXT_REVIEWS) allSkus.add((String) r[0]);
        for (Object[] r : RATING_ONLY_REVIEWS) allSkus.add((String) r[0]);

        Map<String, Product> productMap = new HashMap<>();
        for (String sku : allSkus) {
            productRepository.findBySku(sku).ifPresent(p -> productMap.put(sku, p));
        }

        if (productMap.size() < allSkus.size()) {
            logger.warn("Review seeder: some products not found (expected {}, got {})",
                allSkus.size(), productMap.size());
        }

        Map<Integer, Set<Product>> reviewerProducts = new HashMap<>();
        for (int i = 0; i < 5; i++) reviewerProducts.put(i, new LinkedHashSet<>());

        for (Object[] r : TEXT_REVIEWS) {
            Product p = productMap.get((String) r[0]);
            if (p != null) reviewerProducts.get((int) r[1]).add(p);
        }
        for (Object[] r : RATING_ONLY_REVIEWS) {
            Product p = productMap.get((String) r[0]);
            if (p != null) reviewerProducts.get((int) r[1]).add(p);
        }

        Instant baseTime = Instant.now().minus(25, ChronoUnit.DAYS);
        int ordersCreated = 0;
        for (int i = 0; i < 5; i++) {
            User reviewer = reviewers.get(i);
            Set<Product> products = reviewerProducts.get(i);
            if (products.isEmpty()) continue;

            Instant createdAt = baseTime.plus(i, ChronoUnit.DAYS);
            Instant processedAt = createdAt.plus(3, ChronoUnit.HOURS);
            Instant deliveredAt = processedAt.plus(2, ChronoUnit.DAYS);

            String orderAccessToken = UUID.randomUUID().toString();
            Order order = Order.builder()
                .orderAccessToken(orderAccessToken)
                .orderAccessTokenHash(sensitiveHashService.hashForLookup(orderAccessToken))
                .user(reviewer)
                .status(Order.OrderStatus.DELIVERED)
                .customerFirstName(reviewer.getFirstName())
                .customerLastName(reviewer.getLastName())
                .customerEmail(reviewer.getEmail())
                .customerPhone("+372 5" + (2000000 + i * 111111))
                .deliveryMethod("COURIER")
                .shippingAddress(ADDRESSES[i])
                .shippingPostalIndex(POSTAL_CODES[i])
                .totalCents(0)
                .currency("EUR")
                .build();

            order.setProcessedAt(processedAt);
            order.setDeliveredAt(deliveredAt);
            order.setCustomerConfirmedDelivery(true);

            int totalCents = 0;
            for (Product product : products) {
                OrderItem item = OrderItem.builder()
                    .order(order)
                    .product(product)
                    .quantity(1)
                    .priceCents(product.getPriceCents())
                    .currency("EUR")
                    .build();
                order.getItems().add(item);
                totalCents += product.getPriceCents();
            }
            order.setTotalCents(totalCents);

            order.setStripeSessionId("seed_rv_cs_" + UUID.randomUUID().toString().substring(0, 8));
            order.setStripePaymentIntentId("seed_rv_pi_" + UUID.randomUUID().toString().substring(0, 8));

            orderRepository.save(order);
            ordersCreated++;
        }

        // Loome tekstiga arvustused
        int textCount = 0;
        for (Object[] r : TEXT_REVIEWS) {
            Product product = productMap.get((String) r[0]);
            if (product == null) continue;

            Review review = Review.builder()
                .product(product)
                .user(reviewers.get((int) r[1]))
                .rating((int) r[2])
                .title((String) r[3])
                .body((String) r[4])
                .helpfulCount((int) r[5])
                .unhelpfulCount((int) r[6])
                .build();
            reviewRepository.save(review);
            textCount++;
        }

        int ratingOnlyCount = 0;
        for (Object[] r : RATING_ONLY_REVIEWS) {
            Product product = productMap.get((String) r[0]);
            if (product == null) continue;

            Review review = Review.builder()
                .product(product)
                .user(reviewers.get((int) r[1]))
                .rating((int) r[2])
                .build();
            reviewRepository.save(review);
            ratingOnlyCount++;
        }


        // Keskmine rating kõikidele toodetele
        for (Product product : productMap.values()) {
            Long productId = product.getId();
            Double average = reviewRepository.computeAverageRating(productId);
            Long count = reviewRepository.countByProductId(productId);
            product.setAverageRating(average != null ? Math.round(average * 100.0) / 100.0 : 0.0);
            product.setRatingCount(count != null ? count.intValue() : 0);
            productRepository.save(product);
        }

        logger.info("Review seeder: created {} DELIVERED orders, {} text reviews, {} rating-only reviews across {} products",
            ordersCreated, textCount, ratingOnlyCount, productMap.size());
    }
}
