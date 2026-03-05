package com.wolfram.service;

import com.wolfram.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.util.HashMap;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

@Service
public class JwtService {

    private static final Logger logger = LoggerFactory.getLogger(JwtService.class);

    private final SecretKey secretKey;
    private final long accessTokenExpiration;
    // private final int refreshTokenExpiration;
    private final long refreshTokenExpiration;

    public JwtService(
            @Value("${jwt.secret}") String secret,
            // @Value("${jwt.access-token-expiration}") int accessTokenExpiration,
            @Value("${jwt.access-token-expiration}") long accessTokenExpiration,
            @Value("${jwt.refresh-token-expiration}") long refreshTokenExpiration) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenExpiration = accessTokenExpiration;
        this.refreshTokenExpiration = refreshTokenExpiration;
    }

    public String generateAccessToken(User user) {
        Map<String, Object> claims = new HashMap<>();
        claims.put("userId", user.getId());
        claims.put("email", user.getEmail());
        claims.put("role", user.getRole() != null ? user.getRole() : "CUSTOMER");
        return generateToken(claims, user.getEmail(), accessTokenExpiration);
    }

    public String generateRefreshToken(User user) {
        Map<String, Object> claims = new HashMap<>();
        // claims.put("userId", getId());
        claims.put("userId", user.getId());
        claims.put("type", "refresh");
        // Add unique JWT ID (jti) claim to ensure uniqueness, even when generated at the same millisecond

        claims.put("jti", UUID.randomUUID().toString());
        return generateToken(claims, user.getEmail(), refreshTokenExpiration);
    }


    private String generateToken(Map<String, Object> claims, String subject, long expiration) {
        return Jwts.builder()
                .claims(claims)
                .subject(subject)
                .issuedAt(new Date(System.currentTimeMillis()))
                .expiration(new Date(System.currentTimeMillis() + expiration))
                .signWith(secretKey)
                .compact();
    }

    public String extractEmail(String token) {
        return extractClaim(token, Claims::getSubject);
    }





    // This method will extract userId as Long, in order to avoid any integer related errors
    public Long extractUserId(String token) {
        Claims claims = extractAllClaims(token);
        Object userId = claims.get("userId");
        if (userId instanceof Integer) {
            return ((Integer) userId).longValue();
        }
        return (Long) userId;
    }


    public String extractRole(String token) {
        Claims claims = extractAllClaims(token);
        Object role = claims.get("role");
        return role != null ? role.toString() : "CUSTOMER";
    }

    public Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }




    private Claims extractAllClaims(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(secretKey)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            // logger.debug("Successfullly extracted claims from token - userId: {}, email: {}", claims.get("userId"), claims.getSubject());
            return claims;
        } catch (Exception e) {
            // logger.error("Failed to extract claims from tokken: {} - {}", e.getClass().getSimpleName(), e.getMessage());
            throw e;
        }
    }

    public Boolean isTokenExpired(String token) {
        return extractExpiration(token).before(new Date());
    }


    public Boolean validateToken(String token) {
        try {
            // logger.debug("Validating tokken (length: {})", token != null ? token.length() : 0);
            Claims claims = extractAllClaims(token);
            boolean expired = isTokenExpired(token);
            // logger.debug("Tokken validation result = expired: {}", expired);
            if (expired) {
                // logger.warn("Tokken is expired");
            }
            return !expired;
        } catch (io.jsonwebtoken.security.SignatureException e) {
            // logger.error("Token validation failed. ---------- Signature not good: {}", e.getMessage());
            return false;
        } catch (io.jsonwebtoken.ExpiredJwtException e) {
            // logger.warn("Token validation failed. ---------- Tokken expired: {}", e.getMessage());
            return false;
        } catch (io.jsonwebtoken.MalformedJwtException e) {
            // logger.error("Token validation failed. ---------- Malformed tokken: {}", e.getMessage());
            return false;
        } catch (io.jsonwebtoken.UnsupportedJwtException e) {
            // logger.error("Token validation failed. ---------- Unsupported tokken: {}", e.getMessage());
            return false;
        } catch (IllegalArgumentException e) {
            // logger.error("Token validation failed. ---------- Stupid argument: {}", e.getMessage());
            return false;
        } catch (Exception e) {
            logger.error("Token validation failed: {} - {}", e.getClass().getSimpleName(), e.getMessage());
            logger.debug("Token validation exception details:", e);
            return false;
        }
    }



    public long getRefreshTokenExpiration() {
        return refreshTokenExpiration;
    }
}
