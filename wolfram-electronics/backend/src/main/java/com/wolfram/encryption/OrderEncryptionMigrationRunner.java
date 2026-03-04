package com.wolfram.encryption;

import com.wolfram.model.Order;
import com.wolfram.repository.OrderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Component;


import java.util.List;


@Component
@org.springframework.core.annotation.Order(100)
public class OrderEncryptionMigrationRunner implements CommandLineRunner {

    private static final Logger logger = LoggerFactory.getLogger(OrderEncryptionMigrationRunner.class);

    private final OrderRepository orderRepository;
    private final EncryptionProperties encryptionProperties;

    public OrderEncryptionMigrationRunner(OrderRepository orderRepository,
                                          EncryptionProperties encryptionProperties) {
        this.orderRepository = orderRepository;
        this.encryptionProperties = encryptionProperties;
    }

    @Override
    public void run(String... args) {
        if (!encryptionProperties.isMigrateOnStartup()) {
            return;
        }
        // logger.info("Starting order encryption migration");
        migrateOrders();
        // logger.info("Order encryption migration completed.");
    }

    @Transactional
    protected void migrateOrders() {
        List<Order> orders = orderRepository.findAll();
        int migrated = 0;
        for (Order order : orders) {
            orderRepository.save(order); 
            // Re-persist triggers encryption via the new  converter

            migrated++;
            if (migrated % 100 == 0) {
                logger.info("Migrated {} orders", migrated);
            }
        }
        logger.info("Encryption migration: processed {} orders", migrated);
    }
}


// Kuskil on viga. Aga kus? 
// Vaja on rohkem logisid








    // protected void migrateOrders() {
    //     List<Order> orders = orderRepository.findAll();
    //     int migrated = 0;
    //     for (Order order : orders) {
    //         orderRepository.save(order); 

    //         migrated++;
    //         if (migrated % 100 == 0) {
    //         }
    //     }
    // }