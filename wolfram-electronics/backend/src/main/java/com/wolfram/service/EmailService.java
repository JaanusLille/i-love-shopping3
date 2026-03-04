package com.wolfram.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.stereotype.Service;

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
}




