package com.wolfram.security;

import com.wolfram.service.JwtService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.util.List;
import java.util.Collections;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger logger = LoggerFactory.getLogger(JwtAuthenticationFilter.class);
    private final JwtService jwtService;

    // Endpoints that dont require authentication
    private static final List<String> PUBLIC_ENDPOINTS = List.of(
        "/users/register",
        "/users/login",
        "/users/refresh",
        "/users/revoke",
        "/users/forgot-password",
        "/users/reset-password",
        "/login/oauth2"
    );
    // manuaaalne lähenemine

    public JwtAuthenticationFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        // Skip JWT processing for public endpoints that dont require any auth: 
        // Because we alredy secured them . 
        
        // @NonNull FilterChain filterChain_AAAAA

        String path = request.getServletPath();
        String method = request.getMethod();

        // logger.debug("Processing request.  Method: {}, Path: {}", method, path);

        if (isPublicEndpoint(path)) {
            // logger.debug("Public endpoint, skipping authentication");
            filterChain.doFilter(request, response);
            return;
        }

        final String authHeader = request.getHeader("Authorization");
        // logger.debug("Authorization header present: {}", authHeader != null);

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            // logger.warn("No valid Authorization header found for protected endpoint: {} {}", method, path);
            filterChain.doFilter(request, response);
            return;
        }

        try {
            final String jwt = authHeader.substring(7);
            // logger.info("Extracted JWT token (length: {}) for path: {}", jwt.length(), path);

            boolean isValid = jwtService.validateToken(jwt);
            // logger.info("Tokkken validation result: {} for path: {}", isValid, path);

            if (isValid) {
                try {
                    String email = jwtService.extractEmail(jwt);
                    Long userId = jwtService.extractUserId(jwt);
                    // logger.info("Tokkken validated successfully - Email: {}, UserId: {} for path: {}", email, userId, path);
                    // logger.info("Please do not disturb this developer as he has a migrane");

                    if (email != null) {
                        String role = jwtService.extractRole(jwt);
                        String grantedRole = "ROLE_" + role;
                        UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                            userId,
                            null,
                            Collections.singletonList(new SimpleGrantedAuthority(grantedRole))
                        );
                        authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(authToken);
                        // logger.info("Authentification tokkken set in security context for userId: {}", userId);
                        
                        // Verify authentification was set
                        var currentAuth = SecurityContextHolder.getContext().getAuthentication();
                        // logger.info("Current authentification in context: {}", currentAuth != null ? "PRESENT" : "NULL");
                        if (currentAuth != null) {
                            // logger.info("Authenticated principal: {}", currentAuth.getPrincipal());
                        }
                    } else {
                        // logger.warn("Email is null, cannot set authentification");
                    }
                } catch (Exception e) {
                    // logger.error("Error extracting user info from token for path: {}", path, e);
                }
            } else {
                // logger.warn("Token validation returned false for path: {} {}", method, path);
            }
        } catch (Exception e) {
            // Token is invalid, continue without authentification
            // logger.error("Exception during JWT processing for path: {} {} - {}", method, path, e.getMessage(), e);
        }

        // Check authentification before proceeding
        var auth = SecurityContextHolder.getContext().getAuthentication();
        // logger.info("Final check - Authentification before filter chain: {} for path: {}", auth != null ? "PRESENT (userId: " + auth.getPrincipal() + ")" : "NULL", path);
        
        filterChain.doFilter(request, response);
    }

    private boolean isPublicEndpoint(String path) {
        return PUBLIC_ENDPOINTS.stream().anyMatch(path::startsWith);
    }
}
