package com.wolfram.dto.response;

import java.util.Map;

public record ReviewSummaryDto(
        Double averageRating,
        Long totalCount,
        Map<Integer, Long> distribution) {
}
