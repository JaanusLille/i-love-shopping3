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


@Component
@Order(2) // Run after StaffAccountSeeder
public class CustomerAccountSeeder implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(CustomerAccountSeeder.class);

    private static final String DEFAULT_PASSWORD = "password123";

    private static final String[] FIRST_NAMES = {
        "Jaanus", "Andres", "Mati", "Toomas", "Peeter",
        "Mart", "Jüri", "Tiit", "Ants", "Raivo",
        "Urmas", "Kalev", "Madis", "Priit", "Siim",
        "Rein", "Margus", "Aivar", "Lauri", "Indrek",
        "Hanno", "Taavi", "Rain", "Tõnu", "Meelis",
        "Mari", "Katrin", "Piret", "Kersti", "Liina",
        "Kadri", "Kristiina", "Tiina", "Riina", "Helen",
        "Marika", "Heli", "Sirje", "Karin", "Pille",
        "Liis", "Laura", "Anna", "Triin", "Kairi",
        "Annika", "Merle", "Eva", "Eha", "Maris"
    };

    private static final String[] LAST_NAMES = {
        "Tamm", "Sepp", "Kask", "Mägi", "Ilves",
        "Rebane", "Kukk", "Saar", "Põld", "Lepik",
        "Kivi", "Pärn", "Raud", "Lepp", "Lill",
        "Vaher", "Sild", "Rand", "Kalda", "Nurk",
        "Ots", "Teder", "Kuusk", "Koppel", "Allik",
        "Pärt", "Kikas", "Luik", "Sokk", "Kuusik",
        "Laas", "Lõhmus", "Org", "Aru", "Kull",
        "Põder", "Kirs", "Roos", "Mitt", "Tomson",
        "Valk", "Toom", "Aas", "Kurg", "Kangur",
        "Kaasik", "Vahtra", "Pilliroog", "Õun", "Nigul"
    };

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public CustomerAccountSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        String hashedPassword = passwordEncoder.encode(DEFAULT_PASSWORD);
        int created = 0;
        int skipped = 0;

        for (int i = 0; i < 50; i++) {
            String firstName = FIRST_NAMES[i % FIRST_NAMES.length];
            String lastName = LAST_NAMES[i % LAST_NAMES.length];

            // Unikaalsete meilide looja
            String emailBase = (firstName + "." + lastName).toLowerCase()
                .replace("ü", "u")
                .replace("õ", "o")
                .replace("ä", "a")
                .replace("ö", "o")
                .replace("š", "s")
                .replace("ž", "z");
            String email = emailBase + "@mail.ee";

            if (userRepository.findByEmail(email).isPresent()) {
                email = emailBase + (i + 1) + "@mail.ee";
            }

            if (userRepository.findByEmail(email).isPresent()) {
                skipped++;
                continue;
            }

            User customer = User.builder()
                .email(email)
                .passwordHash(hashedPassword)
                .firstName(firstName)
                .lastName(lastName)
                .role("CUSTOMER")
                .twoFactorEnabled(false)
                .build();

            userRepository.save(customer);
            created++;
        }

        if (created > 0) {
            logger.info("Customer seeder: created {} customer accounts (password: {})", created, DEFAULT_PASSWORD);
        }
        if (skipped > 0) {
            logger.info("Customer seeder: skipped {} accounts (already exist)", skipped);
        }
        if (created == 0 && skipped > 0) {
            logger.info("Customer seeder: all 50 customer accounts already exist");
        }
    }
}
