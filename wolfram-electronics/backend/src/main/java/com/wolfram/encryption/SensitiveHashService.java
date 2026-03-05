package com.wolfram.encryption;

import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;


@Component
public class SensitiveHashService {

    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private final SecretKey key;

    public SensitiveHashService(EncryptionProperties encryptionProperties) {
        this.key = encryptionProperties.getOrCreateKey();
    }

    public String hashForLookup(String rawValue) {
        if (rawValue == null || rawValue.isBlank()) {
            return null;
        }
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(key);
            byte[] digest = mac.doFinal(rawValue.getBytes(StandardCharsets.UTF_8));
            return toHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to hash sensitive value", e);
        }
    }

    private String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }
}
