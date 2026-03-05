package com.wolfram.repository;

import com.wolfram.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    Optional<User> findByProviderAndProviderId(String provider, String providerId);

    // ---------- RESET TOKEN : ----------------------------
    // Optional<User> findByToken(String token );

    Optional<User> findByResetTokenHash(String resetTokenHash);

    Optional<User> findByResetToken(String resetToken);

    // ---------- : - :: RESET TOKEN ----------------------------

    // Find all users with a specific role (e.g. "CUSTOMER")
    List<User> findByRoleOrderByIdAsc(String role);
}



