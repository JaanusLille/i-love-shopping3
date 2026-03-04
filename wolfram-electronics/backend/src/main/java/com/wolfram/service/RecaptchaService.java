package com.wolfram.service;

import com.fasterxml.jackson.annotation.JsonProperty;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

@Service
public class RecaptchaService {

    private static final Logger logger = LoggerFactory.getLogger(RecaptchaService.class);


    private static final String RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

    private final String secretKey;

    public RecaptchaService(@Value("${recaptcha.secret-key:}") String secretKey) {
        this.secretKey = secretKey == null ? "" : secretKey.trim();
        
        if (this.secretKey != null && !this.secretKey.isEmpty()) {
            logger.info("CAPTCHA SECRET KEY DETECTED - Verification is ENABLED");
            logger.info("CAPTCHA verification will be performed for all registration requests");
        } else {
            logger.warn("CAPTCHA SECRET KEY NOT DETECTED - Verification is DISABLED");
            logger.warn("Set RECAPTCHA_SECRET_KEY environment variable or recaptcha.secret-key property (in the properties file ) to enable");
            logger.warn("Registration requests will bypass CAPTCHA verification"); 
            // development mode  (no captcha needed)

        }
    }

    public boolean verifyToken(String token, String remoteIp) {
        if (secretKey == null || secretKey.isEmpty()) {
            logger.debug("CAPTCHA verification skipped - Secret key not configured");
            return true;
        }

        if (token == null || token.isEmpty()) {
            logger.warn("CAPTCHA verification failed - token is null or empty");
            return false;
        }

        logger.info("Starting CAPTCHA verification");
        logger.debug("Token length: {} characters", token.length());
        if (remoteIp != null && !remoteIp.isEmpty()) {
            logger.debug("Remote IP: {}", remoteIp);
        }

        try {
            RestTemplate restTemplate = new RestTemplate();
            

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

            // MultiValueMap 


            MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
            body.add("secret", secretKey);
            body.add("response", token);
            if (remoteIp != null && !remoteIp.isEmpty()) {
                body.add("remoteip", remoteIp);
            }

            HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(body, headers);

            logger.debug("Sending verification request to Google CAPTCHA API");
            ResponseEntity<RecaptchaResponse> response = restTemplate.postForEntity(
                RECAPTCHA_VERIFY_URL,
                request,
                RecaptchaResponse.class
            );

            if (response.getBody() != null && response.getBody().success) {

                //  Score will be "null"
                // threshold 0.50

                if (response.getBody().score != null) {
                    double score = response.getBody().score;
                    boolean passed = score >= 0.5;
                    
                    if (passed) {
                        logger.info("CAPTCHA verification PASSED - Score: {} (threshold: 0.50)", String.format("%.2f", score));
                    } else {
                        logger.warn("CAPTCHA verification FAILED - Score: {} is below threshold (0.50)", String.format("%.2f", score));
                        logger.warn("This request seams to be suspiscious or bot-like");
                    }
                    return passed;
                } else {

            // CAPTCHA v2 (no score): 
                    logger.info("CAPTCHA verification PASSED (v2 - no score)");
                    return true;
                }
            } else {
                logger.warn("CAPTCHA verification FAILED - Google API returned success=false");
                if (response.getBody() != null && response.getBody().errorCodes != null) {
                    logger.warn(" Error codes: {}", String.join(", ", response.getBody().errorCodes));
                }
                return false;
            }
        } catch (RestClientException e) {

            logger.error("CAPTCHA verification FAILED - Network error: {}", e.getMessage());
            logger.debug("Network error details:", e);
            return false;

        } catch (Exception e) {

            logger.error("CAPTCHA verification FAILED - Unexpected error: {}", e.getMessage());
            logger.debug("Error details:", e);
            return false;

        }
    }
 

     // Verifies a CAPTCHA token (without IP  address):   

    public boolean verifyToken(String token) {
        return verifyToken(token, null);
    }

    // Response DTO for CAPTCHA API:  

    private static class RecaptchaResponse {
        @JsonProperty("success")
        boolean success;


        @JsonProperty("challenge_ts")
        String challengeTs;

        @JsonProperty("hostname")
        String hostname;

        @JsonProperty("score")
        Double score; 
        // score is  only present for v3

        @JsonProperty("error-codes")
        String[] errorCodes;
    }
}



        // "score" is  only present for v3
    // }
