package com.wolfram.dto.response;

import java.time.Instant;

public record ReviewDto(
        Long id,
        Long productId,
        Long userId,
        String userFirstName,
        Integer rating,
        String title,
        String body,
        Integer helpfulCount,
        Integer unhelpfulCount,
        Instant createdAt,
        Instant updatedAt,
        Boolean currentUserVote) {
}
