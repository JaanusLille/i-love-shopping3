package com.wolfram;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfram.service.EmailService;
import com.wolfram.service.PaymentStatusPublisher;
import com.wolfram.service.RecaptchaService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityRegressionIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private RecaptchaService recaptchaService;

    @MockBean
    private EmailService emailService;

    @MockBean
    private PaymentStatusPublisher paymentStatusPublisher;

    @Test
    @DisplayName("Rejects unauthenticated access to protected cart endpoint")
    void unauthenticatedCartAccessIsRejected() throws Exception {
        MvcResult result = mockMvc.perform(post("/cart/items")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("productId", 1, "quantity", 1))))
                .andReturn();

        int statusCode = result.getResponse().getStatus();
        assertThat(statusCode).isIn(401, 403);
    }

    @Test
    @DisplayName("Rejects non-staff user access to admin endpoint")
    void regularUserCannotAccessAdminEndpoint() throws Exception {
        when(recaptchaService.verifyToken(anyString())).thenReturn(true);

        String email = "security-" + System.currentTimeMillis() + "@example.ee";
        Map<String, Object> registerBody = Map.of(
                "email", email,
                "password", "password123",
                "firstName", "Sec",
                "lastName", "User",
                "recaptchaToken", "test-token"
        );

        mockMvc.perform(post("/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(registerBody)))
                .andExpect(status().isCreated());

        MvcResult loginResult = mockMvc.perform(post("/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "password123"
                        ))))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String accessToken = loginJson.get("accessToken").asText();

        mockMvc.perform(get("/admin/orders")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Rejects webhook request with invalid signature")
    void invalidWebhookSignatureIsRejected() throws Exception {
        assertThatThrownBy(() -> mockMvc.perform(post("/orders/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("Stripe-Signature", "invalid_signature")
                        .content("{\"type\":\"checkout.session.completed\"}")))
                .hasMessageContaining("Invalid webhook signature");
    }
}
