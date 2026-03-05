package com.wolfram.config.seeders;

import com.wolfram.model.User;
import com.wolfram.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Set;


@Component
@Order(1)
public class StaffAccountSeeder implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(StaffAccountSeeder.class);

    private static final Set<String> VALID_STAFF_ROLES = Set.of(
        "ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"
    );

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public StaffAccountSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedStaffAccounts();
    }


    private void seedStaffAccounts() {

        // ADMIN 
        createStaffIfNotExists(
            "jaanus@wolfram.ee",
            "12345",
            "Jaanus",
            "Tamm",
            "ADMIN"
        );
        // createStaffIfNotExists("cust.manager@wolfram.ee", "Manager@123", "Customer", "Manager", "CUSTOMER_MANAGER");
        // createStaffIfNotExists("prod.manager@wolfram.ee", "Manager@123", "Product", "Manager", "PRODUCT_MANAGER");
        // createStaffIfNotExists("order.manager@wolfram.ee", "Manager@123", "Order", "Manager", "ORDER_MANAGER");
        // createStaffIfNotExists("review.manager@wolfram.ee", "Manager@123", "Review", "Manager", "REVIEW_MANAGER");
        // createStaffIfNotExists("sales@wolfram.ee", "Sales@123", "Sales", "Staff", "SALES");
        // createStaffIfNotExists("support@wolfram.ee", "Support@123", "Support", "Staff", "SUPPORT");
    }

    private void createStaffIfNotExists(String email, String password, String firstName, String lastName, String role) {
        // ROLLI VALIDEERIMINE
        if (!VALID_STAFF_ROLES.contains(role)) {
            logger.error("Invalid staff role '{}' for email '{}'. Valid roles are: {}. Account was NOT created.",
                role, email, VALID_STAFF_ROLES);
            return;
        }

        String normalizedEmail = email.toLowerCase().trim();

        // KAS SELLISE MEILIGA KONTO ON MEIL JUBA OLEMAS? 
        var existingUser = userRepository.findByEmail(normalizedEmail);
        if (existingUser.isPresent()) {
            User user = existingUser.get();
            if (role.equals(user.getRole())) {
                logger.info("{} account already exists: {}", role, normalizedEmail);
            } else {
                logger.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
                logger.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
                logger.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
                logger.warn("WARNING: Email '{}' is already registered as a {} account. "
                    + "{} account was NOT created. "
                    + "This person must use a different email for their {} account, "
                    + "or the existing account must be removed first.",
                    normalizedEmail, user.getRole(), role, role);
                logger.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
                logger.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
                logger.warn("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
            }
            return;
        }

        User staffUser = User.builder()
            .email(normalizedEmail)
            .passwordHash(passwordEncoder.encode(password))
            .firstName(firstName)
            .lastName(lastName)
            .role(role)
            .twoFactorEnabled(false)
            .build();

        userRepository.save(staffUser);
        logger.info("{} account created: {} (2FA setup required on first login)", role, normalizedEmail);
    }
}
