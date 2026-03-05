package com.wolfram.controller;

import com.wolfram.model.Product;
import com.wolfram.model.Review;
import com.wolfram.model.ReviewVote;
import com.wolfram.model.User;
import com.wolfram.repository.ProductRepository;
import com.wolfram.repository.ReviewRepository;
import com.wolfram.repository.ReviewVoteRepository;
import com.wolfram.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

// Arvustuste modereerimise endpointid
// Millalgi luua ka uus service fail

@RestController
@RequestMapping("/admin/reviews")
public class ReviewManagementController {

    private static final Logger logger = LoggerFactory.getLogger(ReviewManagementController.class);
    private static final Set<String> ALLOWED_ROLES = Set.of("ADMIN", "REVIEW_MANAGER");

    private final ReviewRepository reviewRepository;
    private final ReviewVoteRepository reviewVoteRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    public ReviewManagementController(ReviewRepository reviewRepository,
                                      ReviewVoteRepository reviewVoteRepository,
                                      ProductRepository productRepository,
                                      UserRepository userRepository) {
        this.reviewRepository = reviewRepository;
        this.reviewVoteRepository = reviewVoteRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
    }

    private Long extractUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        Object principal = authentication.getPrincipal();
        if (principal instanceof Long userId) return userId;
        if (principal instanceof Integer userIdInt) return userIdInt.longValue();
        if (principal instanceof String principalStr) {
            try {
                return Long.parseLong(principalStr);
            } catch (NumberFormatException ignored) {
                // XXXXXXXXXXXXXXXXXXXX
            }
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication principal is invalid");
    }

    private User verifyAccess(Authentication authentication) {
        Long userId = extractUserId(authentication);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        if (!ALLOWED_ROLES.contains(user.getRole())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to manage reviews.");
        }
        return user;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listReviews(Authentication authentication) {
        verifyAccess(authentication);
        List<Review> reviews = reviewRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
        return reviews.stream().map(this::toReviewMap).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createReview(Authentication authentication, @RequestBody Map<String, Object> body) {
        User actor = verifyAccess(authentication);
        Long productId = asLong(body.get("productId"), "productId");
        Long userId = asLong(body.get("userId"), "userId");
        Integer rating = asInt(body.get("rating"), "rating");
        validateRating(rating);

        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (reviewRepository.existsByProductIdAndUserId(productId, userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This user already has a review for this product.");
        }

        String title = asNullableString(body.get("title"));
        String reviewBody = asNullableString(body.get("body"));

        Review review = Review.builder()
                .product(product)
                .user(user)
                .rating(rating)
                .title(title)
                .body(reviewBody)
                .helpfulCount(0)
                .unhelpfulCount(0)
                .build();

        review = reviewRepository.save(review);
        recalculateProductRating(productId);
        logger.info("Review {} created by {} for product {} and user {}", review.getId(), actor.getEmail(), productId, userId);
        return toReviewMap(review);
    }

    @PutMapping("/{reviewId}")
    @Transactional
    public Map<String, Object> updateReview(Authentication authentication,
                                            @PathVariable Long reviewId,
                                            @RequestBody Map<String, Object> body) {
        User actor = verifyAccess(authentication);
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));

        if (body.containsKey("rating")) {
            Integer rating = asInt(body.get("rating"), "rating");
            validateRating(rating);
            review.setRating(rating);
        }
        if (body.containsKey("title")) {
            review.setTitle(asNullableString(body.get("title")));
        }
        if (body.containsKey("body")) {
            review.setBody(asNullableString(body.get("body")));
        }

        review = reviewRepository.save(review);
        recalculateProductRating(review.getProduct().getId());
        logger.info("Review {} updated by {}", reviewId, actor.getEmail());
        return toReviewMap(review);
    }

    @DeleteMapping("/{reviewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteReview(Authentication authentication, @PathVariable Long reviewId) {
        User actor = verifyAccess(authentication);
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));
        Long productId = review.getProduct().getId();

        reviewVoteRepository.deleteByReviewId(reviewId);
        reviewRepository.delete(review);
        recalculateProductRating(productId);
        logger.info("Review {} deleted by {}", reviewId, actor.getEmail());
    }

    @GetMapping("/{reviewId}/votes")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> listVotesForReview(Authentication authentication, @PathVariable Long reviewId) {
        verifyAccess(authentication);
        if (!reviewRepository.existsById(reviewId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found");
        }
        return reviewVoteRepository.findByReviewId(reviewId).stream().map(this::toVoteMap).toList();
    }

    @DeleteMapping("/votes/{voteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteVote(Authentication authentication, @PathVariable Long voteId) {
        User actor = verifyAccess(authentication);
        ReviewVote vote = reviewVoteRepository.findById(voteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vote not found"));
        Long reviewId = vote.getReview().getId();
        reviewVoteRepository.delete(vote);
        recalculateReviewVoteCounts(reviewId);
        logger.info("Review vote {} deleted by {}", voteId, actor.getEmail());
    }

    @DeleteMapping("/{reviewId}/votes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteAllVotesForReview(Authentication authentication, @PathVariable Long reviewId) {
        User actor = verifyAccess(authentication);
        if (!reviewRepository.existsById(reviewId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found");
        }
        reviewVoteRepository.deleteByReviewId(reviewId);
        recalculateReviewVoteCounts(reviewId);
        logger.info("All review votes deleted by {} for review {}", actor.getEmail(), reviewId);
    }

    private Map<String, Object> toReviewMap(Review review) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", review.getId());
        map.put("productId", review.getProduct().getId());
        map.put("productName", review.getProduct().getName());
        map.put("productSlug", review.getProduct().getSlug());
        map.put("userId", review.getUser().getId());
        map.put("userEmail", review.getUser().getEmail());
        map.put("userFirstName", review.getUser().getFirstName());
        map.put("userLastName", review.getUser().getLastName());
        map.put("rating", review.getRating());
        map.put("title", review.getTitle());
        map.put("body", review.getBody());
        map.put("helpfulCount", review.getHelpfulCount());
        map.put("unhelpfulCount", review.getUnhelpfulCount());
        map.put("createdAt", review.getCreatedAt());
        map.put("updatedAt", review.getUpdatedAt());
        return map;
    }

    private Map<String, Object> toVoteMap(ReviewVote vote) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", vote.getId());
        map.put("reviewId", vote.getReview().getId());
        map.put("userId", vote.getUser().getId());
        map.put("userEmail", vote.getUser().getEmail());
        map.put("helpful", vote.getHelpful());
        map.put("createdAt", vote.getCreatedAt());
        return map;
    }

    private void recalculateProductRating(Long productId) {
        Double average = reviewRepository.computeAverageRating(productId);
        Long count = reviewRepository.countByProductId(productId);
        Product product = productRepository.findById(productId).orElse(null);
        if (product != null) {
            product.setAverageRating(average != null ? Math.round(average * 100.0) / 100.0 : 0.0);
            product.setRatingCount(count != null ? count.intValue() : 0);
            productRepository.save(product);
        }
    }

    private void recalculateReviewVoteCounts(Long reviewId) {
        Review review = reviewRepository.findById(reviewId).orElse(null);
        if (review == null) return;
        long helpfulCount = reviewVoteRepository.countByReviewIdAndHelpful(reviewId, true);
        long unhelpfulCount = reviewVoteRepository.countByReviewIdAndHelpful(reviewId, false);
        review.setHelpfulCount((int) helpfulCount);
        review.setUnhelpfulCount((int) unhelpfulCount);
        reviewRepository.save(review);
    }

    private Long asLong(Object value, String field) {
        if (value == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        if (value instanceof Number n) return n.longValue();
        if (value instanceof String s) {
            try {
                return Long.parseLong(s);
            } catch (NumberFormatException ignored) {
                // SELLEGA TEGELEME ALLPOOL
            }
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be a number");
    }

    private Integer asInt(Object value, String field) {
        if (value == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        if (value instanceof Number n) return n.intValue();
        if (value instanceof String s) {
            try {
                return Integer.parseInt(s);
            } catch (NumberFormatException ignored) {}
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be a number");
    }

    private Boolean asBoolean(Object value, String field) {
        if (value == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        if (value instanceof Boolean b) return b;
        if (value instanceof String s) {
            if ("true".equalsIgnoreCase(s)) return true;
            if ("false".equalsIgnoreCase(s)) return false;
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be true or false");
    }

    private String asNullableString(Object value) {
        if (value == null) return null;
        String s = String.valueOf(value).trim();
        return s.isEmpty() ? null : s;
    }

    private void validateRating(Integer rating) {
        if (rating == null || rating < 1 || rating > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "rating must be between 1 and 5");
        }
    }
}
