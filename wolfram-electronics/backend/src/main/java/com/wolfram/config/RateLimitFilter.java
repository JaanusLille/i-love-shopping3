package com.wolfram.config;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.Refill;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    
    private static final List<EndpointPolicy> ENDPOINT_POLICIES = List.of(
            new EndpointPolicy("POST", "/users/login", 5, Duration.ofMinutes(1), KeyMode.IP_AND_EMAIL),
            new EndpointPolicy("POST", "/users/register", 5, Duration.ofMinutes(1), KeyMode.IP_AND_EMAIL),
            new EndpointPolicy("POST", "/users/forgot-password", 3, Duration.ofMinutes(15), KeyMode.IP_AND_EMAIL),
            new EndpointPolicy("POST", "/users/refresh", 30, Duration.ofMinutes(1), KeyMode.IP_ONLY),
            new EndpointPolicy("POST", "/support/contact", 5, Duration.ofHours(1), KeyMode.IP_AND_EMAIL),
            new EndpointPolicy("POST", "/orders/reserve", 20, Duration.ofMinutes(1), KeyMode.AUTH_OR_IP),
            new EndpointPolicy("POST", "/orders/checkout", 10, Duration.ofMinutes(1), KeyMode.AUTH_OR_IP),
            new EndpointPolicy("GET", "/orders/by-token", 20, Duration.ofMinutes(1), KeyMode.IP_ONLY),
            new EndpointPolicy("POST", "/orders/by-token/cancel", 10, Duration.ofMinutes(1), KeyMode.IP_ONLY)
    );

    // Hiljem lisada sinna ka email-test

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        EndpointPolicy policy = matchPolicy(request.getMethod(), request.getServletPath());
        if (policy == null) {
            filterChain.doFilter(request, response);
            return;
        }

        HttpServletRequest requestToUse = request;
        if (policy.keyMode == KeyMode.IP_AND_EMAIL && isJsonRequest(request)) {
            requestToUse = new CachedBodyHttpServletRequest(request);
        }

        String clientKey = buildRateLimitKey(policy, requestToUse);
        // String bucketKey = policy.method + ":" + policy.path;
        String bucketKey = policy.method + ":" + policy.path + ":" + clientKey;
        Bucket bucket = buckets.computeIfAbsent(bucketKey, key -> newBucket(policy));
        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);

        response.setHeader("X-RateLimit-Limit", String.valueOf(policy.capacity));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(probe.getRemainingTokens()));

        if (!probe.isConsumed()) {
            long retryAfterSeconds = Math.max(1L, Duration.ofNanos(probe.getNanosToWaitForRefill()).toSeconds());
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"message\":\"Too many requests. Please try again later.\"}");
            return;
        }

        filterChain.doFilter(requestToUse, response);
    }

    private static Bucket newBucket(EndpointPolicy policy) {
        Bandwidth limit = Bandwidth.classic(
                policy.capacity,
                // Refill.greedy(policy.capacity)
                Refill.greedy(policy.capacity, policy.refillPeriod)
        );
        return Bucket.builder().addLimit(limit).build();
    }

    private static EndpointPolicy matchPolicy(String method, String path) {
        for (EndpointPolicy policy : ENDPOINT_POLICIES) {
            if (policy.method.equals(method) && policy.path.equals(path)) {
                return policy;
            }
        }
        return null;
    }

    private static boolean isJsonRequest(HttpServletRequest request) {
        String contentType = request.getContentType();
        // return contentType != null && contentType.toLowerCase(Locale.ROOT);
        return contentType != null && contentType.toLowerCase(Locale.ROOT).contains(MediaType.APPLICATION_JSON_VALUE);
    }

    private static String buildRateLimitKey(EndpointPolicy policy, HttpServletRequest request) throws IOException {
        String ip = extractClientIp(request);
        return switch (policy.keyMode) {
            // case IP_ONLY -> factor;
            case IP_ONLY -> ip;
            case AUTH_OR_IP -> {
                Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
                if (authentication != null && authentication.isAuthenticated() && authentication.getPrincipal() != null) {
                    yield "user:" + authentication.getPrincipal();
                }
                yield ip;
            }
            case IP_AND_EMAIL -> {
                String email = extractEmail(request);
                if (email == null || email.isBlank()) {
                    yield ip;
                }
                yield ip + "|email:" + email.trim().toLowerCase(Locale.ROOT);
            }
        };
    }

    private static String extractEmail(HttpServletRequest request) throws IOException {
        String paramEmail = request.getParameter("email");
        if (paramEmail != null && !paramEmail.isBlank()) {
            return paramEmail;
        }
        if (!isJsonRequest(request)) {
            return null;
        }
        if (request instanceof CachedBodyHttpServletRequest cachedRequest) {
            String body = cachedRequest.getCachedBodyAsString();
            if (body == null || body.isBlank()) {
                return null;
            }
            JsonNode root = OBJECT_MAPPER.readTree(body);
            JsonNode emailNode = root.get("email");
            return emailNode == null ? null : emailNode.asText();
        }
        return null;
    }

    private static String extractClientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            String firstHop = forwardedFor.split(",")[0].trim();
            if (!firstHop.isBlank()) {
                return firstHop;
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }
        return Objects.toString(request.getRemoteAddr(), "unknown");
    }

    private record EndpointPolicy(
            String method,
            String path,
            long capacity,
            Duration refillPeriod,
            KeyMode keyMode
    ) {
    }

    private enum KeyMode {
        IP_ONLY,
        IP_AND_EMAIL,
        AUTH_OR_IP
    }

    private static final class CachedBodyHttpServletRequest extends HttpServletRequestWrapper {
        private final byte[] cachedBody;

        private CachedBodyHttpServletRequest(HttpServletRequest request) throws IOException {
            super(request);
            this.cachedBody = StreamUtils.copyToByteArray(request.getInputStream());
        }

        private String getCachedBodyAsString() {
            return new String(cachedBody, StandardCharsets.UTF_8);
        }

        @Override
        public ServletInputStream getInputStream() {
            ByteArrayInputStream byteArrayInputStream = new ByteArrayInputStream(cachedBody);
            return new ServletInputStream() {
                @Override
                public int read() {
                    return byteArrayInputStream.read();
                }

                @Override
                public boolean isFinished() {
                    return byteArrayInputStream.available() == 0;
                }

                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void setReadListener(ReadListener listener) {
                }
            };
        }

        @Override
        public BufferedReader getReader() {
            return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
        }
    }
}
