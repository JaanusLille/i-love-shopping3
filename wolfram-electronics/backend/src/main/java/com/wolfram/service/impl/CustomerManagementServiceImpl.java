package com.wolfram.service.impl;

import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.CreateCustomerRequest;
import com.wolfram.dto.request.UpdateCustomerRequest;
import com.wolfram.encryption.SensitiveHashService;
import com.wolfram.model.User;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.CustomerManagementService;
import com.wolfram.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class CustomerManagementServiceImpl implements CustomerManagementService {

    private static final Logger logger = LoggerFactory.getLogger(CustomerManagementServiceImpl.class);

    private static final Set<String> ALLOWED_ROLES = Set.of("ADMIN", "CUSTOMER_MANAGER");

    private static final int TEMP_PASSWORD_LENGTH = 24;
    private static final int RESET_TOKEN_LENGTH = 32;
    private static final long RESET_TOKEN_EXPIRY_HOURS = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final SensitiveHashService sensitiveHashService;
    private final SecureRandom secureRandom = new SecureRandom();

    public CustomerManagementServiceImpl(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService,
            SensitiveHashService sensitiveHashService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.sensitiveHashService = sensitiveHashService;
    }


    // Kontrollime üle et kasutaja on admin
    private User verifyStaffAccess(Long staffUserId) {
        User staffUser = userRepository.findById(staffUserId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Staff user not found"
            ));

        if (!ALLOWED_ROLES.contains(staffUser.getRole())) {
            logger.warn("Unauthorized access attempt to customer management by user {} (role: {})",
                staffUser.getEmail(), staffUser.getRole());
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "You do not have permission to manage customer accounts."
            );
        }

        return staffUser;
    }

    // Teeme kindlaks et kasutaja on CUSTOMER
    private User fetchCustomer(Long customerId) {
        User customer = userRepository.findById(customerId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Customer not found"
            ));

        if (!"CUSTOMER".equals(customer.getRole())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "The specified account is not a customer account."
            );
        }

        return customer;
    }

    @Override
    public UserDto createCustomer(Long staffUserId, CreateCustomerRequest request) {
        User staffUser = verifyStaffAccess(staffUserId);

        String email = request.email().toLowerCase().trim();

        // Kontrollime et seda meili meil veel pole
        if (userRepository.findByEmail(email).isPresent()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Email '" + email + "' is already in use by another account."
            );
        }

        // Ajutise parooli loomine
        byte[] passwordBytes = new byte[TEMP_PASSWORD_LENGTH];
        secureRandom.nextBytes(passwordBytes);
        String temporaryPassword = Base64.getUrlEncoder().withoutPadding().encodeToString(passwordBytes);

        // CUSTOMER konto loomine
        User customer = User.builder()
            .email(email)
            .passwordHash(passwordEncoder.encode(temporaryPassword))
            .firstName(request.firstName().trim())
            .lastName(request.lastName().trim())
            .phoneNumber(request.phoneNumber() != null ? request.phoneNumber().trim() : null)
            .role("CUSTOMER")
            .twoFactorEnabled(false)
            .build();

        userRepository.save(customer);

        logger.info("Customer {} (ID: {}) created by staff {} (role: {})",
            customer.getEmail(), customer.getId(), staffUser.getEmail(), staffUser.getRole());

        // Parooli resettimine
        byte[] tokenBytes = new byte[RESET_TOKEN_LENGTH];
        secureRandom.nextBytes(tokenBytes);
        String resetToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        String resetTokenHash = sensitiveHashService.hashForLookup(resetToken);

        customer.setResetToken(resetToken);
        customer.setResetTokenHash(resetTokenHash);
        customer.setResetTokenExpiry(Instant.now().plusSeconds(RESET_TOKEN_EXPIRY_HOURS * 3600));
        userRepository.save(customer);

        //  "Set your password" meil
        String resetUrl = "http://localhost/reset-password?token=" + resetToken;
        String emailBody = String.format(
            "Hello %s,\n\n" +
            "An account has been created for you at Wolfram Electronics.\n\n" +
            "Please click the following link to set your password:\n%s\n\n" +
            "This link will expire in %d hours.\n\n" +
            "If you did not expect this email, please ignore it.\n\n" +
            "Best regards,\n" +
            "Wolfram Electronics",
            customer.getFirstName(),
            resetUrl,
            RESET_TOKEN_EXPIRY_HOURS
        );

        try {
            emailService.sendSimpleEmail(
                customer.getEmail(),
                "Welcome to Wolfram Electronics - Set Your Password",
                emailBody
            );
            logger.info("Welcome email with password setup link sent to: {}", customer.getEmail());
        } catch (Exception e) {
            logger.error("Failed to send welcome email to: {}. Account was still created.", customer.getEmail(), e);
        }

        return UserDto.from(customer);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserDto> listCustomers(Long staffUserId) {
        verifyStaffAccess(staffUserId);

        List<User> customers = userRepository.findByRoleOrderByIdAsc("CUSTOMER");
        return customers.stream().map(UserDto::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public UserDto getCustomer(Long staffUserId, Long customerId) {
        verifyStaffAccess(staffUserId);
        User customer = fetchCustomer(customerId);
        return UserDto.from(customer);
    }

    @Override
    public UserDto updateCustomer(Long staffUserId, Long customerId, UpdateCustomerRequest request) {
        User staffUser = verifyStaffAccess(staffUserId);
        User customer = fetchCustomer(customerId);

        String newEmail = request.email().toLowerCase().trim();

        if (!customer.getEmail().equals(newEmail)) {
            var existingUser = userRepository.findByEmail(newEmail);
            if (existingUser.isPresent() && !existingUser.get().getId().equals(customerId)) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email '" + newEmail + "' is already in use by another account."
                );
            }
        }

        customer.setFirstName(request.firstName().trim());
        customer.setLastName(request.lastName().trim());
        customer.setEmail(newEmail);
        customer.setPhoneNumber(request.phoneNumber() != null ? request.phoneNumber().trim() : null);

        userRepository.save(customer);

        logger.info("Customer {} (ID: {}) updated by staff {} (role: {})",
            customer.getEmail(), customer.getId(), staffUser.getEmail(), staffUser.getRole());

        return UserDto.from(customer);
    }

    @Override
    public void deleteCustomer(Long staffUserId, Long customerId) {
        User staffUser = verifyStaffAccess(staffUserId);
        User customer = fetchCustomer(customerId);

        userRepository.delete(customer);

        logger.info("Customer {} (ID: {}) deleted by staff {} (role: {})",
            customer.getEmail(), customer.getId(), staffUser.getEmail(), staffUser.getRole());
    }
}
