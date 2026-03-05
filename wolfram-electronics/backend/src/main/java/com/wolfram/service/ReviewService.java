package com.wolfram.service;

import com.wolfram.dto.request.CreateReviewRequest;
import com.wolfram.dto.request.ReviewVoteRequest;
import com.wolfram.dto.response.ReviewDto;
import com.wolfram.dto.response.ReviewSummaryDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ReviewService {
    ReviewDto createReview(Long userId, String productSlug, CreateReviewRequest request);
    ReviewDto updateReview(Long userId, Long reviewId, CreateReviewRequest request);
    void deleteReview(Long userId, Long reviewId);
    Page<ReviewDto> getReviewsForProduct(String productSlug, Long currentUserId, String sortBy, Pageable pageable);
    ReviewSummaryDto getReviewSummary(String productSlug);
    ReviewDto getMyReview(Long userId, String productSlug);
    ReviewDto voteOnReview(Long userId, Long reviewId, ReviewVoteRequest request);
    boolean canUserReviewProduct(Long userId, Long productId);
}
