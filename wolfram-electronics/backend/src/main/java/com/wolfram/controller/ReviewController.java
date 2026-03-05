package com.wolfram.controller;

import com.wolfram.dto.request.CreateReviewRequest;
import com.wolfram.dto.request.ReviewVoteRequest;
import com.wolfram.dto.response.ReviewDto;
import com.wolfram.dto.response.ReviewSummaryDto;
import com.wolfram.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

// Siia asetada teistest failidest Arvustuste endpointid
// Meil on vaja eraldi endpointe eri tüüpi arvustuste jaoks

@RestController
@RequestMapping("/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping("/product/{slug}")
    public Page<ReviewDto> getReviews(
            @PathVariable String slug,
            @RequestParam(defaultValue = "newest") String sortBy,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            Authentication authentication) {
        Long currentUserId = authentication != null && authentication.isAuthenticated()
                ? (Long) authentication.getPrincipal() : null;
        return reviewService.getReviewsForProduct(slug, currentUserId, sortBy, PageRequest.of(page, size));
    }

    @GetMapping("/product/{slug}/summary")
    public ReviewSummaryDto getReviewSummary(@PathVariable String slug) {
        return reviewService.getReviewSummary(slug);
    }

    @GetMapping("/product/{slug}/mine")
    public ReviewDto getMyReview(
            Authentication authentication,
            @PathVariable String slug) {
        Long userId = (Long) authentication.getPrincipal();
        return reviewService.getMyReview(userId, slug);
    }

    @GetMapping("/product/{slug}/can-review")
    public Map<String, Boolean> canReview(
            Authentication authentication,
            @PathVariable String slug,
            @RequestParam Long productId) {
        Long userId = (Long) authentication.getPrincipal();
        return Map.of("canReview", reviewService.canUserReviewProduct(userId, productId));
    }

    @PostMapping("/product/{slug}")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewDto createReview(
            Authentication authentication,
            @PathVariable String slug,
            @Valid @RequestBody CreateReviewRequest request) {
        Long userId = (Long) authentication.getPrincipal();
        return reviewService.createReview(userId, slug, request);
    }

    @PutMapping("/{reviewId}")
    public ReviewDto updateReview(
            Authentication authentication,
            @PathVariable Long reviewId,
            @Valid @RequestBody CreateReviewRequest request) {
        Long userId = (Long) authentication.getPrincipal();
        return reviewService.updateReview(userId, reviewId, request);
    }

    @DeleteMapping("/{reviewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteReview(
            Authentication authentication,
            @PathVariable Long reviewId) {
        Long userId = (Long) authentication.getPrincipal();
        reviewService.deleteReview(userId, reviewId);
    }

    @PostMapping("/{reviewId}/vote")
    public ReviewDto voteOnReview(
            Authentication authentication,
            @PathVariable Long reviewId,
            @Valid @RequestBody ReviewVoteRequest request) {
        Long userId = (Long) authentication.getPrincipal();
        return reviewService.voteOnReview(userId, reviewId, request);
    }
}
