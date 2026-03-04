package com.wolfram.encryption;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.ConfigurationProperties;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

@ConfigurationProperties(prefix = "encryption")
public class EncryptionProperties {

    private static final Logger logger = LoggerFactory.getLogger(EncryptionProperties.class);
    private static final int AES_KEY_LENGTH_BYTES = 32;

    private String key;

    // If true, run migration to encrypt existing plaintext order data on startup
    // Mostly we will not be using this
    private boolean migrateOnStartup = false;

    public String getKey() {
        return key;
    }

    public void setKey(String key) {
        this.key = key;
    }

    public boolean isMigrateOnStartup() {
        return migrateOnStartup;
    }

    public void setMigrateOnStartup(boolean migrateOnStartup) {
        this.migrateOnStartup = migrateOnStartup;
    }

    private static final int[] VALID_KEY_SIZES = { 16, 24, 32 };

    // Returns the secret key, or creates a dev key if none configured
    // In production, ENCRYPTION_KEY must be set
    public SecretKey getOrCreateKey() {
        String keyMaterial = key;
        // if (keyMaterial != null || keyMaterial.isBlank()) {
        if (keyMaterial == null || keyMaterial.isBlank()) {
            keyMaterial = System.getenv("ENCRYPTION_KEY");
        }
        if (keyMaterial == null || keyMaterial.isBlank()) {
            logger.warn("ENCRYPTION_KEY not set. Using dev-only key. NEVER use in production.");
            keyMaterial = generateAndLogDevKey();
        }
        keyMaterial = keyMaterial.trim().replaceAll("\\s+", "");
        // byte[] keyBytes = Base64.decode(keyMaterial);
        byte[] keyBytes = Base64.getDecoder().decode(keyMaterial);
        for (int size : VALID_KEY_SIZES) {
            if (keyBytes.length == size) {
                return new SecretKeySpec(keyBytes, "AES");
            }
        }
        if (keyBytes.length == 31) {
            byte[] padded = new byte[32];
            System.arraycopy(keyBytes, 0, padded, 0, 31);
            logger.warn("ENCRYPTION_KEY decodes to 31 bytes; padding to 32. Consider regenerating with: openssl rand -base64 32");
            return new SecretKeySpec(padded, "AES");
        }
        throw new IllegalArgumentException(
                "Encryption key must be 16, 24, or 32 bytes when Base64-decoded. Got " + keyBytes.length + ". Generate with: openssl rand -base64 32");
    }

    // Fixed dev-only key. NEVER use in production.  set ENCRYPTION_KEY env var.
    private String generateAndLogDevKey() {
        logger.warn("Using dev-only encryption key. Set ENCRYPTION_KEY for production.");
        byte[] keyBytes = "dev-key-32bytes-aes-256-gcm!!!!".getBytes(StandardCharsets.UTF_8);
        return Base64.getEncoder().encodeToString(keyBytes);
    }
}

// Migreerimine on loodud vaid selle pärast, et vajadusel saaks rakendust kasutada päris maailmas
// Meieei hakka selles rakenduses kasutama mingisuguseid migreerimisi ega võtme loomist