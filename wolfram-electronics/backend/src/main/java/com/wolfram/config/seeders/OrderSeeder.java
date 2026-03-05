package com.wolfram.config.seeders;

import com.wolfram.encryption.SensitiveHashService;
import com.wolfram.model.Order;
import com.wolfram.model.OrderItem;
import com.wolfram.model.Product;
import com.wolfram.model.User;
import com.wolfram.repository.OrderRepository;
import com.wolfram.repository.ProductRepository;
import com.wolfram.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;


@Component
@org.springframework.core.annotation.Order(3)
public class OrderSeeder implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(OrderSeeder.class);

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final SensitiveHashService sensitiveHashService;

    private static final String[] ADDRESSES = {
        "Narva mnt 25, Tallinn",
        "Tartu mnt 83, Tallinn",
        "Viru väljak 4, Tallinn",
        "Riia 142, Tartu",
        "Küüni 5, Tartu",
        "Pikk 70, Tartu",
        "Tallinna mnt 20, Pärnu",
        "Rüütli 44, Pärnu",
        "Kesk 12, Narva",
        "Vaksali 17, Viljandi",
        "Lai 5, Haapsalu",
        "Karja 4, Kuressaare",
    };

    private static final String[] POSTAL_CODES = {
        "10117", "10127", "10111", "51007", "51003", "51005",
        "80010", "80011", "20307", "71003", "90502", "93812",
    };

    private static final String[] PARCEL_MACHINES = {
        "Tallinn Kristiine Prisma pakiautomaat",
        "Tallinn Ülemiste keskuse pakiautomaat",
        "Tallinn Lasnamäe Centrumi pakiautomaat",
        "Tartu Lõunakeskuse pakiautomaat",
        "Tartu Kaubamaja pakiautomaat",
        "Pärnu Keskuse pakiautomaat",
        "Narva Fama keskuse pakiautomaat",
        "Viljandi Centrum pakiautomaat",
    };

    private static final String[] GUEST_FIRST_NAMES = {
        "Kaarel", "Villem", "Enno", "Oskar", "Heino",
        "Laine", "Valve", "Aino", "Lehte", "Silvia",
    };

    private static final String[] GUEST_LAST_NAMES = {
        "Tamm", "Kask", "Paju", "Mänd", "Kuusk",
        "Vaher", "Lepp", "Saar", "Pärn", "Pihlak",
    };

    public OrderSeeder(OrderRepository orderRepository,
                       UserRepository userRepository,
                       ProductRepository productRepository,
                       SensitiveHashService sensitiveHashService) {
        this.orderRepository = orderRepository;
        this.userRepository = userRepository;
        this.productRepository = productRepository;
        this.sensitiveHashService = sensitiveHashService;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (orderRepository.count() > 0) {
            logger.info("Order seeder: orders already exist, skipping");
            return;
        }

        List<Product> products = productRepository.findAll();
        if (products.isEmpty()) {
            logger.warn("Order seeder: no products found, skipping order seeding");
            return;
        }

        List<User> customers = userRepository.findByRoleOrderByIdAsc("CUSTOMER");
        if (customers.isEmpty()) {
            logger.warn("Order seeder: no customer accounts found, skipping order seeding");
            return;
        }

        Random rng = new Random(42); 
        int created = 0;

        Object[][] scenarios = {
            // Delivered 
            { Order.OrderStatus.DELIVERED, 14, false },
            { Order.OrderStatus.DELIVERED, 12, false },
            { Order.OrderStatus.DELIVERED, 10, true },
            { Order.OrderStatus.DELIVERED, 9, false },
            // Processed/shipped 
            { Order.OrderStatus.PROCESSED, 7, false },
            { Order.OrderStatus.PROCESSED, 6, true },
            { Order.OrderStatus.PROCESSED, 5, false },
            { Order.OrderStatus.PROCESSED, 4, false },
            { Order.OrderStatus.PROCESSED, 3, false },
            { Order.OrderStatus.PROCESSED, 2, true },
            { Order.OrderStatus.PROCESSED, 1, false },
            // Canceled 
            { Order.OrderStatus.CANCELED, 11, false },
            { Order.OrderStatus.CANCELED, 8, true },
            { Order.OrderStatus.CANCELED, 3, false },
            // Expired 
            { Order.OrderStatus.EXPIRED, 13, false },
            { Order.OrderStatus.EXPIRED, 6, true },
            // Paid 
            { Order.OrderStatus.PAID, 0, false },
            { Order.OrderStatus.PAID, 0, false },
            { Order.OrderStatus.PAID, 0, true },
            // Pending payment 
            { Order.OrderStatus.PENDING_PAYMENT, 0, false },
            { Order.OrderStatus.PENDING_PAYMENT, 0, true },
        };

        int customerIndex = 0;
        int guestIndex = 0;

        for (Object[] scenario : scenarios) {
            Order.OrderStatus status = (Order.OrderStatus) scenario[0];
            int daysAgo = (int) scenario[1];
            boolean isGuest = (boolean) scenario[2];

            Instant createdAt = Instant.now().minus(daysAgo, ChronoUnit.DAYS)
                .minus(rng.nextInt(12), ChronoUnit.HOURS)
                .minus(rng.nextInt(60), ChronoUnit.MINUTES);

            String firstName, lastName, email, phone;
            User linkedUser = null;

            if (isGuest) {
                firstName = GUEST_FIRST_NAMES[guestIndex % GUEST_FIRST_NAMES.length];
                lastName = GUEST_LAST_NAMES[guestIndex % GUEST_LAST_NAMES.length];
                email = (firstName + "." + lastName).toLowerCase() + "@gmail.com";
                phone = "+372 5" + (1000000 + rng.nextInt(9000000));
                guestIndex++;
            } else {
                User customer = customers.get(customerIndex % customers.size());
                linkedUser = customer;
                firstName = customer.getFirstName();
                lastName = customer.getLastName();
                email = customer.getEmail();
                phone = "+372 5" + (1000000 + rng.nextInt(9000000));
                customerIndex++;
            }

            // Lisatud ka pakiautomaadid
            int addrIdx = rng.nextInt(ADDRESSES.length);
            boolean isParcelMachine = rng.nextBoolean();
            String deliveryMethod = isParcelMachine ? "PARCEL_MACHINE" : "COURIER";
            String address = isParcelMachine ? null : ADDRESSES[addrIdx];
            String postalCode = isParcelMachine ? null : POSTAL_CODES[addrIdx % POSTAL_CODES.length];
            String parcelMachine = isParcelMachine ? PARCEL_MACHINES[rng.nextInt(PARCEL_MACHINES.length)] : null;

            String orderAccessToken = UUID.randomUUID().toString();

            // See funktsioon loob tellimuse
            Order order = Order.builder()
                .orderAccessToken(orderAccessToken)
                .orderAccessTokenHash(sensitiveHashService.hashForLookup(orderAccessToken))
                .user(linkedUser)
                .status(status)
                .customerFirstName(firstName)
                .customerLastName(lastName)
                .customerEmail(email)
                .customerPhone(phone)
                .deliveryMethod(deliveryMethod)
                .shippingAddress(address)
                .shippingPostalIndex(postalCode)
                .parcelMachine(parcelMachine)
                .totalCents(0) 
                .currency("EUR")
                .build();




            // Valitakse 1 kuni 4 suvalist kaupa
            int itemCount = 1 + rng.nextInt(4);
            Set<Long> usedProductIds = new HashSet<>();
            int orderTotal = 0;

            for (int j = 0; j < itemCount; j++) {
                Product product;



                // Korduvate kaupade vältimine
                int attempts = 0;
                do {
                    product = products.get(rng.nextInt(products.size()));
                    attempts++;
                } while (usedProductIds.contains(product.getId()) && attempts < 20);

                if (usedProductIds.contains(product.getId())) continue;
                usedProductIds.add(product.getId());

                int qty = 1 + rng.nextInt(3);
                int priceCents = product.getPriceCents();

                OrderItem item = OrderItem.builder()
                    .order(order)
                    .product(product)
                    .quantity(qty)
                    .priceCents(priceCents)
                    .currency("EUR")
                    .build();

                order.getItems().add(item);
                orderTotal += priceCents * qty;
            }

            order.setTotalCents(orderTotal);

            if (status == Order.OrderStatus.PROCESSED || status == Order.OrderStatus.DELIVERED) {
                Instant processedAt = createdAt.plus(2 + rng.nextInt(6), ChronoUnit.HOURS);
                order.setProcessedAt(processedAt);
                if (status == Order.OrderStatus.DELIVERED) {
                    order.setDeliveredAt(processedAt.plus(1 + rng.nextInt(3), ChronoUnit.DAYS));
                    order.setCustomerConfirmedDelivery(false);
                }
            }

            if (status != Order.OrderStatus.PENDING_PAYMENT) {
                order.setStripeSessionId("seed_cs_" + UUID.randomUUID().toString().substring(0, 8));
                order.setStripePaymentIntentId("seed_pi_" + UUID.randomUUID().toString().substring(0, 8));
            }

            orderRepository.save(order);
            created++;
        }

        logger.info("Order seeder: created {} sample orders", created);
    }
}
