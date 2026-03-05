package com.wolfram.model;

import com.wolfram.encryption.EncryptedStringConverter;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(nullable = true, length = 255)
    private String passwordHash;
    // Nullable for OAUTH  users

    @Column(nullable = false, length = 100)
    @Convert(converter = EncryptedStringConverter.class)
    private String firstName;

    @Column(nullable = false, length = 100)
    @Convert(converter = EncryptedStringConverter.class)
    private String lastName;

    @Column(length = 50)
    @Convert(converter = EncryptedStringConverter.class)
    private String phoneNumber;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String role = "CUSTOMER";

    @Column(length = 50)
    private String provider; 
    // google, null for email/password

    @Column(length = 255)
    private String providerId; 
    //  Here is OAUTH providers user ID

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;


    
        // ----------------------   Reset Token: ----------------------------------

        //  Add the token logic into the  readme later       

    @Convert(converter = EncryptedStringConverter.class)
    @Column(length = 255)
    private String resetToken;

    @Column(length = 64)
    private String resetTokenHash;
    @Column
    private Instant resetTokenExpiry;

    // TWO FACTOR AUTH:: ----------------------------------  

    // @Column(length = 51 )
    @Column(length = 255)
    @Convert(converter = EncryptedStringConverter.class)

    // Autentimise võti:  
    private String twoFactorSecret;
    
    @Column(nullable = false)
    @Builder.Default

    // See näitab et kas Autent. juba töötab: 
    private Boolean twoFactorEnabled = false; 

    // @GeneratedValue(strategy = GenerationType.IDENTITY)

}
















    // @CreationTimestamp
    // @Column(nullable = true, updatable = false)
    // private Instant createdAt;

    // @UpdateTimestamp
    // @Column(nullable = false)
    // private Instant updatedAt;