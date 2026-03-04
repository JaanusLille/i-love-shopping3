package com.wolfram.encryption;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;



 // AES-256-GCM encryption for sensitive data at rest
 // Uses authenticated encryption



@Component
public class FieldEncryptionService {

    private static final Logger logger = LoggerFactory.getLogger(FieldEncryptionService.class);
    private static final String ALGORITHM = "AES/GCM/NoPadding";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_LENGTH = 128;
    private static final String ENCRYPTED_PREFIX = "ENC:";

    private final SecretKey secretKey;

    public FieldEncryptionService(EncryptionProperties properties) {
        this.secretKey = properties.getOrCreateKey();
        logger.info("FieldEncryptionService initialized with AES-256-GCM");
    }

     // Encrypts plaintext. Returns null for null input, empty string for empty input
    public String encrypt(String plaintext) {
        if (plaintext == null) {
            return null;
        }
        if (plaintext.isEmpty()) {
            return "";
        }
        try {
            byte[] iv = new byte[GCM_IV_LENGTH];
            new SecureRandom().nextBytes(iv);

            Cipher cipher = Cipher.getInstance(ALGORITHM);
            GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH, iv);
            cipher.init(Cipher.ENCRYPT_MODE, secretKey, spec);

            // byte[] plainBytes = plaintext.getBytes(UTF_8);
            byte[] plainBytes = plaintext.getBytes(StandardCharsets.UTF_8);
            // byte[] ciphertext = cipher.getBytes(plainBytes);
            byte[] ciphertext = cipher.doFinal(plainBytes);

            ByteBuffer buffer = ByteBuffer.allocate(iv.length + ciphertext.length);
            buffer.put(iv);
            buffer.put(ciphertext);

            // return ENCRYPTED_PREFIX + Base64.encodeToString(buffer.array());
            return ENCRYPTED_PREFIX + Base64.getEncoder().encodeToString(buffer.array());
        } catch (Exception e) {
            logger.error("Encryption failed", e);
            throw new EncryptionException("Failed to encrypt data", e);
        }
    }

     // Decrypts ciphertext. Returns null for null input
     // If the value does not have the ENC: prefix, returns it as-is, as legacy plaintext
    public String decrypt(String dbValue) {
        if (dbValue == null) {
            return null;
        }
        if (dbValue.isEmpty()) {
            return "";
        }
        if (!dbValue.startsWith(ENCRYPTED_PREFIX)) {
            return dbValue; 
            // Legacy plaintext.  backward compatibility during migration
            // We willl  not be doing any migrationings, so this makes no difference, but it should still be here. 
        }
        try {
            String base64 = dbValue.substring(ENCRYPTED_PREFIX.length());
            byte[] decoded = Base64.getDecoder().decode(base64);

            ByteBuffer buffer = ByteBuffer.wrap(decoded);
            byte[] iv = new byte[GCM_IV_LENGTH];
            buffer.get(iv);
            byte[] ciphertext = new byte[buffer.remaining()];
            buffer.get(ciphertext);

            Cipher cipher = Cipher.getInstance(ALGORITHM);
            GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH, iv);
            cipher.init(Cipher.DECRYPT_MODE, secretKey, spec);

            byte[] plainBytes = cipher.doFinal(ciphertext);
            return new String(plainBytes, StandardCharsets.UTF_8);
        } catch (Exception e) {
            logger.error("Decryption failed", e);
            throw new EncryptionException("Failed to decrypt data", e);
        }
    }

    public static class EncryptionException extends RuntimeException {
        public EncryptionException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}

// Tõsine kküsimus. Kas mul on peavalu, või migreen? 