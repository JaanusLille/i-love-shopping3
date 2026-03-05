package com.wolfram.service.impl;

import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.CreateUserRequest;
import com.wolfram.dto.request.UpdateUserRequest;
import com.wolfram.encryption.SensitiveHashService;
import com.wolfram.model.User;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.EmailService;
import com.wolfram.service.UserManagementService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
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
public class UserManagementServiceImpl implements UserManagementService {

    private static final Logger logger = LoggerFactory.getLogger(UserManagementServiceImpl.class);

    private static final Set<String> STAFF_ROLES = Set.of(
        "ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"
    );

    private static final int TEMP_PASSWORD_LENGTH = 24;
    private static final int RESET_TOKEN_LENGTH = 32;
    private static final long RESET_TOKEN_EXPIRY_HOURS = 72;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final SensitiveHashService sensitiveHashService;
    private final SecureRandom secureRandom = new SecureRandom();

    public UserManagementServiceImpl(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService,
            SensitiveHashService sensitiveHashService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
        this.sensitiveHashService = sensitiveHashService;
    }

    private static boolean isStaffRole(String role) {
        return role != null && STAFF_ROLES.contains(role);
    }

    // Teeme kindlaks et päringu tegija on ADMIN
    private User verifyAdminAccess(Long adminUserId) {
        User admin = userRepository.findById(adminUserId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Admin user not found"
            ));

        if (!"ADMIN".equals(admin.getRole())) {
            logger.warn("Unauthorized access attempt to user management by user {} (role: {})",
                admin.getEmail(), admin.getRole());
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Only administrators can manage user accounts."
            );
        }

        return admin;
    }

    @Override
    public UserDto createUser(Long adminUserId, CreateUserRequest request) {
        User admin = verifyAdminAccess(adminUserId);

        String email = request.email().toLowerCase().trim();

        if (userRepository.findByEmail(email).isPresent()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Email '" + email + "' is already in use by another account."
            );
        }

        // Loome ajutise parooli
        byte[] passwordBytes = new byte[TEMP_PASSWORD_LENGTH];
        secureRandom.nextBytes(passwordBytes);
        String temporaryPassword = Base64.getUrlEncoder().withoutPadding().encodeToString(passwordBytes);

        User user = User.builder()
            .email(email)
            .passwordHash(passwordEncoder.encode(temporaryPassword))
            .firstName(request.firstName().trim())
            .lastName(request.lastName().trim())
            .phoneNumber(request.phoneNumber() != null ? request.phoneNumber().trim() : null)
            .role(request.role())
            .twoFactorEnabled(false)
            .build();

        userRepository.save(user);

        logger.info("User {} (ID: {}, role: {}) created by admin {} (ID: {})",
            user.getEmail(), user.getId(), user.getRole(), admin.getEmail(), admin.getId());

        // Parooli resettimise tokkkeni loomine
        byte[] tokenBytes = new byte[RESET_TOKEN_LENGTH];
        secureRandom.nextBytes(tokenBytes);
        String resetToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        String resetTokenHash = sensitiveHashService.hashForLookup(resetToken);

        user.setResetToken(resetToken);
        user.setResetTokenHash(resetTokenHash);
        user.setResetTokenExpiry(Instant.now().plusSeconds(RESET_TOKEN_EXPIRY_HOURS * 3600));
        userRepository.save(user);

        // Meili saatmine
        String resetUrl = "http://localhost/reset-password?token=" + resetToken;

        String roleInfo = isStaffRole(user.getRole())
            ? String.format("You have been assigned the %s role. Two-factor authentication will be required on your first login.\n\n", user.getRole().replace("_", " "))
            : "";

        String emailBody = String.format(
            "Hello %s,\n\n" +
            "An account has been created for you at Wolfram Electronics.\n\n" +
            "%s" +
            "Please click the following link to set your password:\n%s\n\n" +
            "This link will expire in %d hours.\n\n" +
            "If you did not expect this email, please ignore it.\n\n" +
            "Best regards,\n" +
            "Wolfram Electronics",
            user.getFirstName(),
            roleInfo,
            resetUrl,
            RESET_TOKEN_EXPIRY_HOURS
        );

        try {
            emailService.sendSimpleEmail(
                user.getEmail(),
                "Welcome to Wolfram Electronics - Set Your Password",
                emailBody
            );
            logger.info("Welcome email sent to: {}", user.getEmail());
        } catch (Exception e) {
            logger.error("Failed to send welcome email to: {}. Account was still created.", user.getEmail(), e);
        }

        return UserDto.from(user);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserDto> listUsers(Long adminUserId) {
        verifyAdminAccess(adminUserId);
        List<User> users = userRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
        return users.stream().map(UserDto::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public UserDto getUser(Long adminUserId, Long userId) {
        verifyAdminAccess(adminUserId);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "User not found"
            ));
        return UserDto.from(user);
    }

    @Override
    public UserDto updateUser(Long adminUserId, Long userId, UpdateUserRequest request) {
        User admin = verifyAdminAccess(adminUserId);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "User not found"
            ));

        String oldRole = user.getRole();
        String newRole = request.role();

        // Sa ei saa oma rolli ise muuta
        if (admin.getId().equals(user.getId()) && !oldRole.equals(newRole)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "You cannot change your own role. Ask another administrator."
            );
        }

        // Kõige viimast ADMIN kontot ei saa kustutada
        if ("ADMIN".equals(oldRole) && !"ADMIN".equals(newRole)) {
            long adminCount = userRepository.findByRoleOrderByIdAsc("ADMIN").size();
            if (adminCount <= 1) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot change the role of the last administrator. Promote another user to ADMIN first."
                );
            }
        }

        if (!isStaffRole(oldRole) && isStaffRole(newRole)) {
            if (user.getProvider() != null) {
                logger.info("Clearing OAuth provider for user {} (ID: {}) due to promotion to staff role {}",
                    user.getEmail(), user.getId(), newRole);
                user.setProvider(null);
                user.setProviderId(null);
            }
        }

        // Kas meil on unikaalne? 
        String newEmail = request.email().toLowerCase().trim();
        if (!user.getEmail().equals(newEmail)) {
            var existingUser = userRepository.findByEmail(newEmail);
            if (existingUser.isPresent() && !existingUser.get().getId().equals(userId)) {
                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email '" + newEmail + "' is already in use by another account."
                );
            }
        }

        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(newEmail);
        user.setPhoneNumber(request.phoneNumber() != null ? request.phoneNumber().trim() : null);
        user.setRole(newRole);

        userRepository.save(user);

        if (!oldRole.equals(newRole)) {
            logger.info("User {} (ID: {}) role changed from {} to {} by admin {} (ID: {})",
                user.getEmail(), user.getId(), oldRole, newRole, admin.getEmail(), admin.getId());
        } else {
            logger.info("User {} (ID: {}) updated by admin {} (ID: {})",
                user.getEmail(), user.getId(), admin.getEmail(), admin.getId());
        }

        return UserDto.from(user);
    }

    @Override
    public void deleteUser(Long adminUserId, Long userId) {
        User admin = verifyAdminAccess(adminUserId);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "User not found"
            ));

        // Sa ei saa iseennast kustutada
        if (admin.getId().equals(user.getId())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "You cannot delete your own account."
            );
        }
        if ("ADMIN".equals(user.getRole())) {
            long adminCount = userRepository.findByRoleOrderByIdAsc("ADMIN").size();
            if (adminCount <= 1) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot delete the last administrator account."
                );
            }
        }

        userRepository.delete(user);

        logger.info("User {} (ID: {}, role: {}) deleted by admin {} (ID: {})",
            user.getEmail(), user.getId(), user.getRole(), admin.getEmail(), admin.getId());
    }
}
