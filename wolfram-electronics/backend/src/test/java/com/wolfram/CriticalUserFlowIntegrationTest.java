package com.wolfram;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfram.dto.request.CheckoutItemRequest;
import com.wolfram.dto.request.ReserveRequest;
import com.wolfram.model.Product;
import com.wolfram.repository.ProductRepository;
import com.wolfram.service.EmailService;
import com.wolfram.service.PaymentStatusPublisher;
import com.wolfram.service.RecaptchaService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// Critical user flow tests: registration and checkout (reserve) via HTTP.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CriticalUserFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductRepository productRepository;

    @MockBean
    private RecaptchaService recaptchaService;

    @MockBean
    private EmailService emailService;

    @MockBean
    private PaymentStatusPublisher paymentStatusPublisher;

    private static final String REGISTER_EMAIL = "flowtest-" + System.currentTimeMillis() + "@example.ee";
    private static final String REGISTER_PASSWORD = "password123";
    private static final String REGISTER_FIRST = "Flow";
    private static final String REGISTER_LAST = "Test";

    @Nested
    @DisplayName("Registration flow")
    class RegistrationFlow {

        // Registers a new user and logs in, verifying that access and refresh tokens are returned
        @Test
        @DisplayName("POST register then login returns tokens")
        void registerThenLoginSucceeds() throws Exception {
            when(recaptchaService.verifyToken(anyString())).thenReturn(true);

            Map<String, Object> registerBody = Map.of(
                    "email", REGISTER_EMAIL,
                    "password", REGISTER_PASSWORD,
                    "firstName", REGISTER_FIRST,
                    "lastName", REGISTER_LAST,
                    "recaptchaToken", "test-token"
            );

            mockMvc.perform(post("/users/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(registerBody)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.accessToken").exists())
                    .andExpect(jsonPath("$.refreshToken").exists())
                    .andExpect(jsonPath("$.user.email").value(REGISTER_EMAIL));

            Map<String, Object> loginBody = Map.of(
                    "email", REGISTER_EMAIL,
                    "password", REGISTER_PASSWORD
            );

            mockMvc.perform(post("/users/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(loginBody)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.accessToken").exists())
                    .andExpect(jsonPath("$.refreshToken").exists());
        }

        // Registers the same email twice and expects a 409 Conflict response
        @Test
        @DisplayName("POST register with duplicate email returns 409")
        void registerDuplicateEmailReturnsConflict() throws Exception {
            when(recaptchaService.verifyToken(anyString())).thenReturn(true);
            String email = "dup-" + System.currentTimeMillis() + "@example.ee";
            Map<String, Object> body = Map.of(
                    "email", email,
                    "password", "pass123",
                    "firstName", "A",
                    "lastName", "B",
                    "recaptchaToken", "token"
            );

            mockMvc.perform(post("/users/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isCreated());

            mockMvc.perform(post("/users/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isConflict());
        }
    }

    @Nested
    @DisplayName("Checkout flow (reserve)")
    class CheckoutFlow {

        // Full checkout flow: register, login, add product to cart, and reserve an order
        @Test
        @DisplayName("Register, login, add to cart, reserve returns orderId")
        void fullCheckoutReserveFlow() throws Exception {
            when(recaptchaService.verifyToken(anyString())).thenReturn(true);
            String email = "checkout-" + System.currentTimeMillis() + "@example.ee";
            Map<String, Object> registerBody = Map.of(
                    "email", email,
                    "password", REGISTER_PASSWORD,
                    "firstName", REGISTER_FIRST,
                    "lastName", REGISTER_LAST,
                    "recaptchaToken", "test-token"
            );

            mockMvc.perform(post("/users/register")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(registerBody)))
                    .andExpect(status().isCreated());

            String loginJson = objectMapper.writeValueAsString(Map.of("email", email, "password", REGISTER_PASSWORD));
            ResultActions loginResult = mockMvc.perform(post("/users/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(loginJson))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.accessToken").exists());

            String accessToken = objectMapper.readTree(loginResult.andReturn().getResponse().getContentAsString())
                    .get("accessToken").asText();

            // Create a product so we can add to cart and reserve
            Product product = Product.builder()
                    .sku("FLOW-TEST-" + System.currentTimeMillis())
                    .name("Flow Test Product")
                    .description("For checkout flow test")
                    .priceCents(9999)
                    .currency("EUR")
                    .stock(5)
                    .reservedStock(0)
                    .build();
            product = productRepository.save(product);
            Long productId = product.getId();

            // Add to cart (returns 201 Created)
            mockMvc.perform(post("/cart/items")
                            .header("Authorization", "Bearer " + accessToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("productId", productId, "quantity", 1))))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.items").isArray())
                    .andExpect(jsonPath("$.items.length()").value(1));

            // Reserve (checkout) - returns 201 Created
            ReserveRequest reserveRequest = new ReserveRequest(List.of(
                    new CheckoutItemRequest(productId, 1, 9999, "EUR")
            ));
            mockMvc.perform(post("/orders/reserve")
                            .header("Authorization", "Bearer " + accessToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(reserveRequest)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.orderId").exists())
                    .andExpect(jsonPath("$.orderId").isNumber())
                    .andExpect(jsonPath("$.unavailableItems").isEmpty());
        }
    }
}
