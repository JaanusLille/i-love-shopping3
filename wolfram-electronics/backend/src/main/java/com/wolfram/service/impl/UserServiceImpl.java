package com.wolfram.service.impl;

import com.wolfram.dto.AuthResponse;
import com.wolfram.dto.LoginResponse;
import com.wolfram.dto.TwoFactorSetupResponse;
import com.wolfram.dto.UserDto;
import com.wolfram.dto.request.ForgotPasswordRequest;
import com.wolfram.dto.request.LoginRequest;
import com.wolfram.dto.request.RegisterRequest;
import com.wolfram.dto.request.ResetPasswordRequest;
import com.wolfram.dto.request.VerifyTwoFactorLoginRequest;
import com.wolfram.dto.request.VerifyTwoFactorRequest;
import com.wolfram.encryption.SensitiveHashService;
import com.wolfram.model.RefreshToken;
import com.wolfram.model.User;
import com.wolfram.repository.RefreshTokenRepository;
import com.wolfram.repository.UserRepository;
import com.wolfram.service.EmailService;
import com.wolfram.service.JwtService;
import com.wolfram.service.RecaptchaService;
import com.wolfram.service.TwoFactorService;
import com.wolfram.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.Set;

@Service
@Transactional
public class UserServiceImpl implements UserService {

    private static final Logger logger = LoggerFactory.getLogger(UserServiceImpl.class);

    // Kõikidel staff kontodel on 2FA
    private static final Set<String> STAFF_ROLES = Set.of(
        "ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"
    );
    
    private static boolean isStaffRole(String role) {
        return role != null && STAFF_ROLES.contains(role);
    }

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RecaptchaService recaptchaService;
    private final EmailService emailService;
    private final TwoFactorService twoFactorService;
    private final SensitiveHashService sensitiveHashService;
    private static final SecureRandom secureRandom = new SecureRandom();
    private static final int RESET_TOKEN_LENGTH = 32;
    private static final long RESET_TOKEN_EXPIRY_HOURS = 1; 
    // 1 hour expirey , 
    private static final String TWO_FACTOR_ISSUER = "Wolfram Electronics";

    public UserServiceImpl(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            RecaptchaService recaptchaService,
            EmailService emailService,
            TwoFactorService twoFactorService,
            SensitiveHashService sensitiveHashService) {
                // change services leter 
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.recaptchaService = recaptchaService;
        this.emailService = emailService;
        this.twoFactorService = twoFactorService;
        this.sensitiveHashService = sensitiveHashService;
    }           

    @Override
    public AuthResponse register(RegisterRequest request) {
        logger.info("Registration attempt for Email: ", request.email());
        // ! 
        // logger.warn("Registration detected:   ", request.email ());
        
        // Verify CAPTCHA token : 
        
        logger.info("Verifying CAPTCHA token for registration ");
        boolean recaptchaValid = recaptchaService.verifyToken(request.recaptchaToken());
        
        if (!recaptchaValid) {
            logger.warn("Registration BLOCKED -   CAPTCHA verification failed for Email: ", request.email());
            throw new ResponseStatusException(
                
                HttpStatus.BAD_REQUEST,
                // 
                 "CAPTCHA verification failed. Please try again." 
            );
        }
        



        logger.info("CAPTCHA verification passed, proceeding with registration ");


        // Check if user with this email already exists
        if (userRepository.existsByEmail(request.email())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "User with this email already exists"
            );
        }

        // Create new user
        User user = User.builder()
            .email(request.email().toLowerCase().trim())
            .passwordHash(passwordEncoder.encode(request.password()))
            .firstName(request.firstName().trim())
            .lastName(request.lastName().trim())
            .phoneNumber(request.phoneNumber() != null && !request.phoneNumber().trim().isEmpty() 
                ? request.phoneNumber().trim() : null)
            .role("CUSTOMER")
            .build();


        User savedUser = userRepository.save(user);
        
        // Generate tokens
        String accessToken = jwtService.generateAccessToken(savedUser);
        String refreshToken = createRefreshToken(savedUser);
        
        return new AuthResponse(
            UserDto.from(savedUser),
            accessToken,
            refreshToken
        );
    }

    @Override
    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email().toLowerCase().trim())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
            ));

        // Check if user is OAuth-only
        //       If OAUTH only then no password   
        if (user.getPasswordHash() == null) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "This account uses OAuth authentication. Please sign in with your OAuth provider."
            );
        }

        // Verify password

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
            );
        }

        // Check if 2FA is enabled and already set up
        if (user.getTwoFactorEnabled() != null && user.getTwoFactorEnabled()) {
            // Return response indicating 2FA verification is required
            return new LoginResponse(
                true,
                false,
                null,
                null,
                null,
                null,
                null
            );
        }

        // Kontrollime et kas sisselogitud staff konto vajab 2FA ülesse seadmist
        if (isStaffRole(user.getRole()) && user.getTwoFactorSecret() == null) {
            // Loome 2FA secreti ja QR koodi
            String secret = twoFactorService.generateSecret();
            String qrCodeDataUri = twoFactorService.generateQrCodeDataUri(
                secret,
                user.getEmail(),
                TWO_FACTOR_ISSUER
            );

            // Haldame secretit
            user.setTwoFactorSecret(secret);
            userRepository.save(user);

            // 2FA on vajalik!!! 
            return new LoginResponse(
                false,
                true,
                null,
                null,
                null,
                qrCodeDataUri,
                secret
            );
        }

        // Generate tokens (2FA not enabled)
        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = createRefreshToken(user);
        
        return new LoginResponse(
            false,
            false,
            UserDto.from(user),
            accessToken,
            refreshToken,
            null,
            null
        );
    }

    @Override
    public AuthResponse verifyTwoFactorLogin(VerifyTwoFactorLoginRequest request) {
        User user = userRepository.findByEmail(request.email().toLowerCase().trim())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or code"
            ));

        // Check if 2FA is enabled
        if (user.getTwoFactorEnabled() == null || !user.getTwoFactorEnabled()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Two-factor authentication is not enabled for this account"
            );
        }

        // Verify 2FA code
        if (user.getTwoFactorSecret() == null || 
            !twoFactorService.verifyCode(request.code(), user.getTwoFactorSecret())) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid verification code"
            );
        }

        // Generate tokens
        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = createRefreshToken(user);
        
        return new AuthResponse(
            UserDto.from(user),
            accessToken,
            refreshToken
        );
    }

    @Override
    public AuthResponse completeStaffTwoFactorSetup(VerifyTwoFactorLoginRequest request) {
        User user = userRepository.findByEmail(request.email().toLowerCase().trim())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or code"
            ));

        // Staff kontodele
        if (!isStaffRole(user.getRole())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "This endpoint is only for staff accounts"
            );
        }

        // Secret peab olema juba genereeritud
        if (user.getTwoFactorSecret() == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Two-factor authentication setup has not been initiated. Please log in first."
            );
        }

        if (user.getTwoFactorEnabled() != null && user.getTwoFactorEnabled()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Two-factor authentication is already enabled for this account"
            );
        }

        // Võrdleme secretit ja koodi
        if (!twoFactorService.verifyCode(request.code(), user.getTwoFactorSecret())) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid verification code. Please try again."
            );
        }

        // Seame 2FA jäädavalt ülesssse
        user.setTwoFactorEnabled(true);
        userRepository.save(user);
        logger.info("Staff 2FA setup completed for: {} (role: {})", user.getEmail(), user.getRole());

        // Tokkkkkenid
        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = createRefreshToken(user);

        return new AuthResponse(
            UserDto.from(user),
            accessToken,
            refreshToken
        );
    }

    @Override
    public AuthResponse loginOrRegisterOAuth(String email, String firstName, String lastName, String provider, String providerId) {
        // First, try to find user by provider and providerID

        Optional<User> existingOAuthUser = userRepository.findByProviderAndProviderId(provider, providerId);
        
        if (existingOAuthUser.isPresent()) {
            User user = existingOAuthUser.get();

            // Staff kontod ei või kasutada OAUTH-i
            if (isStaffRole(user.getRole())) {
                throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Staff accounts must use email/password with 2FA. OAuth login is not allowed for staff accounts."
                );
            }

            // Tokkkenite väljastamine 
            String accessToken = jwtService.generateAccessToken(user);
            String refreshToken = createRefreshToken(user);
            return new AuthResponse(
                UserDto.from(user),
                accessToken,
                refreshToken
            );
        }

        // Check if user with this email already exists in our database   :             
        Optional<User> existingEmailUser = userRepository.findByEmail(email.toLowerCase().trim());
        
        if (existingEmailUser.isPresent()) {
            User user = existingEmailUser.get();

            // Staff kontod ei või kasutada OAUTH meetodeid
            if (isStaffRole(user.getRole())) {
                throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Staff accounts must use email/password with 2FA. OAuth login is not allowed for staff accounts."
                );
            }
            
            // If user exists but doesnt have OAuth linked, link it: 
            if (user.getProvider() == null) {
                user.setProvider(provider);
                user.setProviderId(providerId);
                user = userRepository.save(user);
            }
            
            // Generate tokens

            String accessToken = jwtService.generateAccessToken(user);
            String refreshToken = createRefreshToken(user);
            return new AuthResponse(
                UserDto.from(user),
                accessToken,
                refreshToken
            );
        }

        // Create new CUSTOMER with OAuth here

        User newUser = User.builder()
            .email(email.toLowerCase().trim())
            .passwordHash(null) 
            // OAuth users dont have passwords

            .firstName(firstName.trim())
            .lastName(lastName.trim())
            .provider(provider)
            .providerId(providerId)
            .role("CUSTOMER")
            .build();

        User savedUser = userRepository.save(newUser);
        
        // Generate tokens
        String accessToken = jwtService.generateAccessToken(savedUser);
        String refreshToken = createRefreshToken(savedUser);
        
        return new AuthResponse(
            UserDto.from(savedUser),
            accessToken,
            refreshToken
        );
    }

    @Override
    public AuthResponse refreshToken(String refreshTokenString) {
        // logger.info("Tokkkenit Värskendatakse");
        // logger.info("RefreshTokkkeni stringi pikkus =  {}", refreshTokenString != null ? refreshTokenString.length() : 0);
        
        if (refreshTokenString == null || refreshTokenString.trim().isEmpty()) {
            // logger.warn("RefreshTokkken on kas null või seda ei ole");
            // throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sul on vaja RefreshTokkkenit");
        }

        // logger.info("Palun Oota. Sinu RefreshTokkkenit valideeritakse");
        boolean isValidJWT = jwtService.validateToken(refreshTokenString);
        // logger.info("Valideerimise tulemus : {}", isValidJWT);
        
        if (!isValidJWT) {
            // logger.warn("JJWT RefreshTokkkeni valideerimine ebaõnnestus");
            // throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Vale Refresh Tokkken. JWT Valideeerimine ebaõnnestus ");
        }

        // logger.info("Kontrollime et kas RefreshTokkken on andmebaasis olemas");
        String refreshTokenHash = sensitiveHashService.hashForLookup(refreshTokenString);
        Optional<RefreshToken> tokenOpt = refreshTokenRepository.findByTokenHash(refreshTokenHash);
        if (tokenOpt.isEmpty()) {
            tokenOpt = refreshTokenRepository.findByToken(refreshTokenString);
            tokenOpt.ifPresent(token -> {
                token.setTokenHash(refreshTokenHash);
                refreshTokenRepository.save(token);
            });
        }
        
        if (tokenOpt.isEmpty()) {
            // logger.warn("RefreshTokkken ei ole andmebaasis");
            // logger.warn("TOKKKKKEN (esimesed 20 tähte): {}", refreshTokenString.substring(0, Math.min(20, refreshTokenString.length())));
            // throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "RefreshTokkken ei ole andmebaasis");
        }

        RefreshToken refreshToken = tokenOpt.get();
        // logger.info("RefreshTokkken on andmebaasis olemas. ID: {}, User ID: {}", refreshToken.getId(), refreshToken.getUser().getId());
        
        if (refreshToken.getRevoked()) {
            // logger.warn("RefreshTokkken on ära võetud.  ID: {}, User ID: {}", refreshToken.getId(), refreshToken.getUser().getId());
            // throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"RefreshTokkken on ära võetud");
        }

        Instant expiresAt = refreshToken.getExpiresAt();
        Instant now = Instant.now();
        // logger.info("Tokkken aegub : {}, Praegu on : {}, Aegunud : {}", expiresAt, now, expiresAt.isBefore(now));
        
        if (expiresAt.isBefore(now)) {
            // logger.warn("Sinu RefreshTokkken on aegunud. ID: {}, User ID: {}, Aegumise hetk : {}", refreshToken.getId(), refreshToken.getUser().getId(), expiresAt);
            // throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sinu RefreshTokkken on aegunud");
        }

        User user = refreshToken.getUser();
        // logger.info("Tokkken kehtib. Algab lehe värskendamine.  ID: {}, Email: {}", user.getId(), user.getEmail());

        // logger.info("Võtame ära sinu vana tokkkeni");
        refreshTokenRepository.revokeTokenByHash(refreshTokenHash);

        // logger.info("Loome sulle uue RefreshTokkkeni ja uue AcccesssTokkkeni");
        String newAccessToken = jwtService.generateAccessToken(user);
        String newRefreshToken = createRefreshToken(user);
        // logger.info("Lõime sulle uued tokkkenid. Accesstokkeni pikkus : {}, RefreshTokkeni pikkus : {}",newAccessToken.length(), newRefreshToken.length());

        // logger.info("Tokkken värskendatud edukalt. ID: {}", user.getId());
        return new AuthResponse(
            UserDto.from(user),
            newAccessToken,
            newRefreshToken
        );
    }

    @Override
    public void revokeToken(String refreshTokenString) {
        String refreshTokenHash = sensitiveHashService.hashForLookup(refreshTokenString);
        RefreshToken refreshToken = refreshTokenRepository.findByTokenHash(refreshTokenHash)
            .or(() -> refreshTokenRepository.findByToken(refreshTokenString))
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Refresh token not found"
            ));

        if (refreshToken.getTokenHash() == null) {
            refreshToken.setTokenHash(refreshTokenHash);
            refreshTokenRepository.save(refreshToken);
        }
        refreshTokenRepository.revokeTokenByHash(refreshTokenHash);
    }

    @Override
    public void revokeAllUserTokens(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "User not found"
            ));

        refreshTokenRepository.deleteAllByUser(user);
    }

    private String createRefreshToken(User user) {
        // Generate JWT for the refresh token
        // Retry up to 3 times in case of duplicate token (very rare but possible)
        // With UUID jti claim, duplicates should be extremely rare
        int maxRetries = 3;
        for (int attempt = 0; attempt < maxRetries; attempt++) {
            String jwtRefreshToken = jwtService.generateRefreshToken(user);
            String refreshTokenHash = sensitiveHashService.hashForLookup(jwtRefreshToken);
            
            // Check if token already exists
            if (refreshTokenRepository.findByTokenHash(refreshTokenHash).isPresent()) {
                // Token already exists, so retry (should be extremely rare now with UUID)
                if (attempt < maxRetries - 1) {
                    continue;
                }
            }
            
            // Store in database with expiration 
            Instant expiresAt = Instant.now().plusMillis(jwtService.getRefreshTokenExpiration());
            
            RefreshToken refreshToken = RefreshToken.builder()
                .token(jwtRefreshToken)
                .tokenHash(refreshTokenHash)
                .user(user)
                .expiresAt(expiresAt)
                .revoked(false)
                .build();
            
            try {
                refreshTokenRepository.save(refreshToken);
                return jwtRefreshToken;
            } catch (DataIntegrityViolationException e) {
                // Handle unique constraint violation (should be extremely rare with UUID)
                if (attempt < maxRetries - 1) {
                    continue;
                }
                throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to create refresh token after multiple attempts: " + e.getMessage()
                );
            }
        }
        
        throw new ResponseStatusException(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "Failed to create refresh token"
        );
    }

    @Override
    public void requestPasswordReset(ForgotPasswordRequest request) {
        logger.info("Password reset request for email: ", request.email());
        
        User user = userRepository.findByEmail(request.email().toLowerCase().trim())
            .orElse(null);
        
        //  Dont reveal if user excists or not 


        if (user == null || user.getPasswordHash() == null) {
            // OAuth only users or non existent users:   SILENTLTLY SUCCEEED
            logger.info("Password reset requested for nonexistent or OAuth user:  ", request.email());
            return;
        }
        
        // Generate secure reset token: ------- ------------


        byte[]  tokenBytes = new byte [RESET_TOKEN_LENGTH];
        secureRandom.nextBytes(tokenBytes);
        String resetToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        String resetTokenHash = sensitiveHashService.hashForLookup(resetToken);
        
        // Set token and expirey (1 hour from no)
        user.setResetToken(resetToken);
        user.setResetTokenHash(resetTokenHash);
        user.setResetTokenExpiry(Instant.now().plusSeconds(RESET_TOKEN_EXPIRY_HOURS * 3600));
        userRepository.save(user);
        
        // Send reset Email
        // String resetUrl = "http://localhost:5173/reset-password?token="  + resetToken;
        String resetUrl = "http://localhost/reset-password?token="  + resetToken;
        String emailBody = String.format(
            "Hello %s,\n\n" +
            "You requested a password reset for your account.\n\n" +
            "Click the following link to reset your password:\n%s\n\n" +
            "This link will expire in 1 hour.\n\n" +
            "If you didnt request this, please ignore this email.\n\n" +
            "Best regards,\n" +
            "Wolfram Electronics",
            user.getFirstName(),
            resetUrl
        );
        
        try {
            emailService.sendSimpleEmail(
                user.getEmail(), 
                "Password Reset Request",
                // userId, 
                emailBody
            );
            logger.info("Password reset email sent to: " , user.getEmail());
        } catch (Exception e) {
            logger.error("Failed to send password reset email to: ", user.getEmail(), e);
            // Clear the Token if Email fails: 

            user.setResetToken(null);
            user.setResetTokenHash(null);
            user.setResetTokenExpiry(null);
            userRepository.save(user);
            throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Failed to send password reset email"  
            );
        }
    }

    @Override
    public void resetPassword(ResetPasswordRequest request) {
        logger.info("Password reset attempt with Token "); 
        
        if (request.token() == null || request.token().trim().isEmpty()) { 
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Reset Token is required"); 
        }
        
        String resetTokenHash = sensitiveHashService.hashForLookup(request.token());
        User user = userRepository.findByResetTokenHash(resetTokenHash)
            .or(() -> userRepository.findByResetToken(request.token()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expiried reset Token"));
        if (user.getResetTokenHash() == null && user.getResetToken() != null) {
            user.setResetTokenHash(resetTokenHash);
        }
        
        // Check if token is expired:
        if (user.getResetTokenExpiry() == null || user.getResetTokenExpiry().isBefore(Instant.now())) {
            // Clear expired token: 
            user.setResetToken(null);
            user.setResetTokenHash(null);
            user.setResetTokenExpiry(null);
            userRepository.save(user);
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Reset token has expiried"
            );
        }
        
        // Update password: 
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setResetToken(null);
        user.setResetTokenHash(null);
        user.setResetTokenExpiry(null);
        userRepository.save(user);
        
        logger.info("Password reset successful for user: ", user.getEmail());
    }

    @Override
    public UserDto getCurrentUser(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "User not found"
            ));
        
        return UserDto.from(user);
    }

    @Override
    public TwoFactorSetupResponse setupTwoFactor(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "User not found"
            ));

        // Generate new secret: 
        // Delete comm
        String secret = twoFactorService.generateSecret();
        // Generate QR code: 
        String qrCodeDataUri = twoFactorService.generateQrCodeDataUri(
                                                                        secret,
                                                                        user.getEmail(),
                                                                        TWO_FACTOR_ISSUER
                                                                    );
        // oki. returni secret
        user.setTwoFactorSecret(secret);
        userRepository.save(user);
        // @Override
        // return TwoFactorSetupResponse(secret, user.qrCodeDataUri);
        return new TwoFactorSetupResponse(secret, qrCodeDataUri);
    }

    @Override
    public void verifyAndEnableTwoFactor(Long userId, VerifyTwoFactorRequest request) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                // HttpStatus.BAD_REQUEST,
                "User Not Found"
            ));
            // Returni kas logisõnum või loo uus exeption
        // try{ 
        if (user.getTwoFactorSecret() == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Two Factor autentication setup not initiated. please set up 2FA firts"
            );
        }

        // Verify code
        // @Override 
        if (!twoFactorService.verifyCode(request.code(), user.getTwoFactorSecret())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Verification code not good. Please try again."
            );
        }
        // {
        // enable 2FA: 
        user.setTwoFactorEnabled(true);
        userRepository.save(user);
        // logger.error("Two Factor authentification enabled for User: {}", user.getEmail());
        logger.info("Two Factor authentification enabled for User: {}", user.getEmail());
    }

    @Override
    public void disableTwoFactor(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "User not found"
            ));
        if (isStaffRole(user.getRole())) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Staff accounts must have two-factor authentication enabled at all times. It cannot be disabled."
            );
        }

        user.setTwoFactorEnabled(false);
        user.setTwoFactorSecret(null);
        userRepository.save(user);
        logger.info("Two Factor authentification disabled for User: {}", user.getEmail());
        // return; 
    }

    @Override
    public void deleteAccount(Long userId) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "User not found"
            ));

        if (isStaffRole(user.getRole())) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Staff accounts cannot be deleted through self-service. Contact an administrator."
            );
        }
        
        // Revoke all tokens for this user: 
        revokeAllUserTokens(userId);
        
        // Delete thes user: 
        // userRepository.delete(userId);
        userRepository.delete(user);
        
        logger.info("Account deleted for User: ", user.getEmail());
        // logger.info("Account deleted for User: ", user.getUserId());
    }
}

// Vaadata hiljem et kas database peab muutuma