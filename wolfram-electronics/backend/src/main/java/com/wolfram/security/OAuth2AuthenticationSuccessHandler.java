package com.wolfram.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfram.dto.AuthResponse;
import com.wolfram.service.UserService;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.util.Map;

@Component
public class OAuth2AuthenticationSuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private static final Logger logger = LoggerFactory.getLogger(OAuth2AuthenticationSuccessHandler.class);
    private final UserService userService;
    private final ObjectMapper objectMapper;

    public OAuth2AuthenticationSuccessHandler(UserService userService, ObjectMapper objectMapper) {
        this.userService = userService;
        this.objectMapper = objectMapper;
        setDefaultTargetUrl("/oauth2/success");
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException, ServletException {
        
        OAuth2User oauth2User = (OAuth2User) authentication.getPrincipal();
        Map<String, Object> attributes = oauth2User.getAttributes();
        
        String email = (String) attributes.get("email");
        String firstName = (String) attributes.get("given_name");
        String lastName = (String) attributes.get("family_name");
        String providerId = (String) attributes.get("sub");
        String provider = "google";

        if (email == null || providerId == null) {
            String frontendUrl = System.getenv().getOrDefault("FRONTEND_URL", "http://localhost");
            response.sendRedirect(frontendUrl + "/login?error=oauth_missing_data");
            return;
        }

        try {
            // Create or get user wit hOAuth: 
            AuthResponse authResponse = userService.loginOrRegisterOAuth(
                email,
                firstName != null ? firstName : "User",
                lastName != null ? lastName : "",
                provider,
                providerId
            );

            // Redirect to frontend with tokens : 
            
            String userJson = objectMapper.writeValueAsString(authResponse.user());
            
            String frontendUrl = System.getenv().getOrDefault("FRONTEND_URL", "http://localhost");
            String redirectUrl = String.format(
                "%s/login?accessToken=%s&refreshToken=%s&user=%s",
                frontendUrl,
                java.net.URLEncoder.encode(authResponse.accessToken(), "UTF-8"),
                java.net.URLEncoder.encode(authResponse.refreshToken(), "UTF-8"),
                java.net.URLEncoder.encode(userJson, "UTF-8")
            );

            response.sendRedirect(redirectUrl);
        } catch (Exception e) {
            logger.error("Error during OAuth authentication", e);
            String frontendUrl = System.getenv().getOrDefault("FRONTEND_URL", "http://localhost");
            response.sendRedirect(frontendUrl + "/login?error=oauth_error");
        }
    }
}

