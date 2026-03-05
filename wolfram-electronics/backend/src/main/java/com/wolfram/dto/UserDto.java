package com.wolfram.dto;

import com.wolfram.model.User;

import java.time.Instant;

public record UserDto(
                // võta parameetriteks kõik kasytajaandmed
                Long id,
                String email,
                String firstName,
                String lastName,
                String phoneNumber,
                String role,
                Instant createdAt,
                Instant updatedAt,
                Boolean twoFactorEnabled) {


    public static UserDto from(User user) {
        return new UserDto(
                    user.getId(),
                    user.getEmail(),
                    user.getFirstName(),
                    user.getLastName(),
                    user.getPhoneNumber(),
                    user.getRole() != null ? user.getRole() : "CUSTOMER",
                    user.getCreatedAt(),
                    user.getUpdatedAt(),
                    user.getTwoFactorEnabled() != null ? user.getTwoFactorEnabled() : false
                ); 
    }

}


// Kustuta ära sõelujafunktsioon

// if (user.getTwoFactorEnabled() != null) {    








