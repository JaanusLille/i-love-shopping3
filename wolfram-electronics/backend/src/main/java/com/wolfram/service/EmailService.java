package com.wolfram.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.mail.javamail.MimeMessageHelper;

import java.util.List;

@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final String fromEmail;

    public EmailService(JavaMailSender mailSender,
                       @Value("${SPRING_MAIL_USERNAME}") String fromEmail) {
        this.mailSender = mailSender;
        this.fromEmail = fromEmail;
    }
        
         // this.mailer = mailer;
        //  }
    public void sendSimpleEmail(String to, String subject, String text) {
        //  Where is adressaat? 

        SimpleMailMessage message = new SimpleMailMessage();
        // Must change email Later 
        // message.setFrom("TESTEMAIL@gmail.com");     
        message.setFrom(fromEmail);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        mailSender.send(message);
// 
    }

    public void sendEmailWithAttachments(
            String to,
            String subject,
            String text,
            List<EmailAttachment> attachments
    ) throws MessagingException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setFrom(fromEmail);
        helper.setTo(to);
        helper.setSubject(subject);
        helper.setText(text, false);

        if (attachments != null) {
            for (EmailAttachment attachment : attachments) {
                ByteArrayResource resource = new ByteArrayResource(attachment.content());
                helper.addAttachment(attachment.fileName(), resource, attachment.contentType());
            }
        }

        mailSender.send(message);
    }

    public record EmailAttachment(String fileName, byte[] content, String contentType) {
    }
}




