package com.wolfram.config;

import com.wolfram.security.JwtAuthenticationFilter;
import com.wolfram.security.OAuth2AuthenticationSuccessHandler;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.http.HttpStatus;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final RateLimitFilter rateLimitFilter;
    private final OAuth2AuthenticationSuccessHandler oauth2SuccessHandler;
    private final ApplicationContext applicationContext;

    // OAUTH ei tööta kui lazyLoading ei tööta
    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            RateLimitFilter rateLimitFilter,
            @Lazy OAuth2AuthenticationSuccessHandler oauth2SuccessHandler,
            ApplicationContext applicationContext) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.rateLimitFilter = rateLimitFilter;
        this.oauth2SuccessHandler = oauth2SuccessHandler;
        this.applicationContext = applicationContext;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        String frontendUrl = System.getenv().getOrDefault("FRONTEND_URL", "http://localhost");
        configuration.setAllowedOriginPatterns(List.of(
                frontendUrl,
                "http://localhost",
                "https://localhost",
                "http://localhost:*",
                "https://localhost:*",
                "http://127.0.0.1",
                "https://127.0.0.1",
                "http://127.0.0.1:*",
                "https://127.0.0.1:*"
        ));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);
        configuration.setExposedHeaders(List.of("Authorization"));
        
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/users/register", "/users/login", "/users/login/verify-2fa", "/users/login/complete-2fa-setup", "/users/refresh", "/users/revoke").permitAll()
        // .requestMatchers("/users/forgot-password", "/users/reset-password").permitAll()
        // .requestMatchers("/users/default

                .requestMatchers("/users/forgot-password", "/users/reset-password").permitAll()
                .requestMatchers("/login/oauth2/**").permitAll() 

                // Spring Securitys default OAuth2 callback endpoint: 
                // 

                // -------------------------------------OAUTH:        ------------------

                // .requestMatchers(HttpMethod.GET, "/products/**", "/test-email").permitAll(); 
                .requestMatchers(HttpMethod.GET, "/products/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/reviews/product/*/summary").permitAll()
                .requestMatchers(HttpMethod.GET, "/reviews/product/*").permitAll()

                    // email needs yo go separate: 

                // Disabled test email endpoint:
                // .requestMatchers("/test-email").permitAll()
                
                // Allow access to static resources, like pictures
                .requestMatchers(HttpMethod.GET, "/static/**").permitAll()
                
                // Stripe webhook endpoint (must be public)
                .requestMatchers(HttpMethod.POST, "/orders/webhook").permitAll()
                // Reserve endpoint (allows both authenticated and guest checkout)
                .requestMatchers(HttpMethod.POST, "/orders/reserve").permitAll()
                // Checkout endpoint (allows both authenticated and guest checkout)
                .requestMatchers(HttpMethod.POST, "/orders/checkout").permitAll()
                // Cancel endpoint (allows both authenticated and guest checkout)
                .requestMatchers(HttpMethod.POST, "/orders/cancel").permitAll()
                // Public contact form endpoint
                .requestMatchers(HttpMethod.POST, "/support/contact").permitAll()
                // Order lookup by token (public, for email link. and the guest order tracking  system)
                .requestMatchers(HttpMethod.GET, "/orders/by-token").permitAll()
                .requestMatchers(HttpMethod.POST, "/orders/by-token/cancel").permitAll()

                // Allow error dispatch so actual error status codes (404, 400, etc.) are not
                // replaced with 401 by the authentication entry point
                .requestMatchers("/error").permitAll()

                .anyRequest().authenticated()
            )
            .exceptionHandling(exceptions -> exceptions
                // Return 401 if no work
                .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
            )
            .sessionManagement(session -> session
                .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterAfter(rateLimitFilter, JwtAuthenticationFilter.class);

        // Conditionally configure OAuth2 authentification only if ClientRegistrationRepository is available
        try {
            ClientRegistrationRepository clientRegistrationRepository = 
                applicationContext.getBean(ClientRegistrationRepository.class);
            if (clientRegistrationRepository != null) {
                http.oauth2Login(oauth2 -> oauth2
                    .successHandler(oauth2SuccessHandler)
                    .failureUrl(System.getenv().getOrDefault("FRONTEND_URL", "http://localhost") + "/login?error=oauth_failed")
                );
            }
        } catch (org.springframework.beans.factory.NoSuchBeanDefinitionException e) {
            // OAuth2 is not configured, skip OAuth2 configuration
        }

        return http.build();
    }
    // : -------------------------------------OAUTH        ------------------
}

