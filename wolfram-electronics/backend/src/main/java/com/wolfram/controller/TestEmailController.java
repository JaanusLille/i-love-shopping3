package com.wolfram.controller;

// import com.wolfram.service.EmailService;
// import org.springframework.web.bind.annotation.GetMapping;
// import org.springframework.web.bind.annotation.RestController;

// @RestController
// public class TestEmailController {

//     private final EmailService emailService;

//     public TestEmailController(EmailService emailService) {
//         this.emailService = emailService;
//     }

//     @GetMapping("/test-email")
//     public String sendTestEmail() {
//         String to = "testemail@gmail.com"; // or any address you want to test with

//         emailService.sendSimpleEmail(
//                 to,
//                 "Test email from Spring Boot",
//                 "If you see this, Gmail SMTP is working!"
//         );

//         return "Test email sent (if configuration is correct).";
//     }
// }


import org.springframework.web.bind.annotation.RestController;

import com.wolfram.service.EmailService;
import org.springframework.web.bind.annotation.GetMapping;

@RestController

public class TestEmailController {

    private final EmailService emailService;

    public TestEmailController(EmailService emailService) {
        this.emailService = emailService;
        // this.wireService = wireService;
    }

    // @GetMapping("/test-email")
    // public String sendTestEmail() {
    //     System.out.println(" ::: --- :::  /api/test-email endpoint was called!!! ");
    //
    //     try {
    //         emailService.sendSimpleEmail(
    //                 "TESTEMAIL@gmail.com",
    //                 "Test email from Spring Boot",
    //                 "If you see this, Gmail SMTP is working!"
    //         );
    //         System.out.println("::: --- :::  emailService.sendSimpleEmail() finished without exception! !!");
    //
    //         return "TEST EMAIL SENT (if Configuration is correct! )  ";
    //
    //     } catch (Exception e) {
    //         System.out.println("::: --- :::  Exception while sending email");
    //
    //         // System.out.println("::: --- :::  EMAIL METHOD WORKING!!!");
    //
    //         e.printStackTrace();
    //         return "Error sending email: " + e.getMessage();
    //     }
    // }
}
