package com.wolfram.controller;

import com.wolfram.dto.request.ContactRequest;
import com.wolfram.service.EmailService;
import com.wolfram.service.RecaptchaService;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/support")
public class SupportController {

    private static final int MAX_ATTACHMENTS = 3;
    private static final long MAX_ATTACHMENT_SIZE_BYTES = 5L * 1024L * 1024L;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "image/png",
            "image/jpeg",
            "text/plain",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    private final EmailService emailService;
    private final RecaptchaService recaptchaService;
    private final Validator validator;
    private final String supportRecipientEmail;

    public SupportController(
            EmailService emailService,
            RecaptchaService recaptchaService,
            Validator validator,
            @Value("${support.contact.recipient:${SPRING_MAIL_USERNAME:}}") String supportRecipientEmail
    ) {
        this.emailService = emailService;
        this.recaptchaService = recaptchaService;
        this.validator = validator;
        this.supportRecipientEmail = supportRecipientEmail == null ? "" : supportRecipientEmail.trim();
    }

    @PostMapping("/contact")
    @ResponseStatus(HttpStatus.OK)
    public Map<String, String> sendContactMessage(
            @RequestParam("subject") String subject,
            @RequestParam("email") String email,
            @RequestParam("message") String message,
            @RequestParam(value = "recaptchaToken", required = false, defaultValue = "") String recaptchaToken,
            @RequestParam(value = "attachments", required = false) List<MultipartFile> attachments
    ) {
        ContactRequest request = new ContactRequest(subject, email, message, recaptchaToken);
        validateRequest(request);

        if (supportRecipientEmail.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Support recipient email is not configured"
            );
        }

        boolean captchaValid = recaptchaService.verifyToken(request.recaptchaToken());
        if (!captchaValid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Captcha verification failed");
        }

        List<MultipartFile> safeAttachments = attachments == null ? List.of() : attachments;
        validateAttachments(safeAttachments);

        String body = buildEmailBody(request, safeAttachments);
        List<EmailService.EmailAttachment> emailAttachments = toEmailAttachments(safeAttachments);

        try {
            emailService.sendEmailWithAttachments(
                    supportRecipientEmail,
                    "[Contact] " + request.subject().trim(),
                    body,
                    emailAttachments
            );
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to send contact message");
        }

        return Map.of("message", "Contact message sent successfully");
    }

    private void validateRequest(ContactRequest request) {
        Set<ConstraintViolation<ContactRequest>> violations = validator.validate(request);
        if (!violations.isEmpty()) {
            String message = violations.iterator().next().getMessage();
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }

    private void validateAttachments(List<MultipartFile> attachments) {
        if (attachments.size() > MAX_ATTACHMENTS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You can attach up to " + MAX_ATTACHMENTS + " files"
            );
        }

        for (MultipartFile file : attachments) {
            if (file.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attachment cannot be empty");
            }

            if (file.getSize() > MAX_ATTACHMENT_SIZE_BYTES) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Attachment exceeds max size of 5 MB"
                );
            }

            String contentType = file.getContentType();
            if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attachment type is not allowed");
            }
        }
    }

    private List<EmailService.EmailAttachment> toEmailAttachments(List<MultipartFile> attachments) {
        List<EmailService.EmailAttachment> result = new ArrayList<>();
        for (MultipartFile file : attachments) {
            try {
                String safeFilename = sanitizeFilename(file.getOriginalFilename());
                result.add(new EmailService.EmailAttachment(
                        safeFilename,
                        file.getBytes(),
                        file.getContentType() == null ? "application/octet-stream" : file.getContentType()
                ));
            } catch (IOException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read attachment");
            }
        }
        return result;
    }

    private String buildEmailBody(ContactRequest request, List<MultipartFile> attachments) {
        StringBuilder body = new StringBuilder();
        body.append("New contact form submission\n\n");
        body.append("Submitted at: ")
                .append(DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(OffsetDateTime.now()))
                .append("\n");
        body.append("Subject: ").append(request.subject().trim()).append("\n");
        body.append("From email: ").append(request.email().trim()).append("\n");

        if (attachments.isEmpty()) {
            body.append("Attachments: none\n");
        } else {
            body.append("Attachments: ").append(attachments.size()).append("\n");
            for (MultipartFile file : attachments) {
                body.append(" - ").append(sanitizeFilename(file.getOriginalFilename()))
                        .append(" (").append(file.getSize()).append(" bytes)")
                        .append("\n");
            }
        }

        body.append("\nMessage:\n");
        body.append(request.message().trim());
        return body.toString();
    }

    private String sanitizeFilename(String filename) {
        if (filename == null || filename.isBlank()) {
            return "attachment";
        }
        String sanitized = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        return sanitized.isBlank() ? "attachment" : sanitized;
    }
}
