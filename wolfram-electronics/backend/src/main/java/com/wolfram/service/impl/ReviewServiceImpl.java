package com.wolfram.service.impl;

import com.wolfram.dto.request.CreateReviewRequest;
import com.wolfram.dto.request.ReviewVoteRequest;
import com.wolfram.dto.response.ReviewDto;
import com.wolfram.dto.response.ReviewSummaryDto;
import com.wolfram.model.Product;
import com.wolfram.model.Review;
import com.wolfram.model.ReviewVote;
import com.wolfram.model.User;
import com.wolfram.repository.*;
import com.wolfram.service.ReviewService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class ReviewServiceImpl implements ReviewService {
    private static final Logger logger = LoggerFactory.getLogger(ReviewServiceImpl.class);

    private final ReviewRepository reviewRepository;
    private final ReviewVoteRepository reviewVoteRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;

    public ReviewServiceImpl(ReviewRepository reviewRepository,
                             ReviewVoteRepository reviewVoteRepository,
                             ProductRepository productRepository,
                             UserRepository userRepository,
                             OrderRepository orderRepository) {
        this.reviewRepository = reviewRepository;
        this.reviewVoteRepository = reviewVoteRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
    }

    @Override
    @Transactional
    public ReviewDto createReview(Long userId, String productSlug, CreateReviewRequest request) {
        Product product = productRepository.findWithAllBySlug(productSlug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (!orderRepository.hasConfirmedDeliveryForProduct(userId, product.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You can only review products from orders you have confirmed receiving");
        }

        if (reviewRepository.existsByProductIdAndUserId(product.getId(), userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "You have already reviewed this product");
        }

        Review review = Review.builder()
                .product(product)
                .user(user)
                .rating(request.rating())
                .title(request.title())
                .body(request.body())
                .build();

        review = reviewRepository.save(review);
        recalculateProductRating(product.getId());
        logger.info("User {} created review for product {} (rating: {})", userId, product.getId(), request.rating());

        return toDto(review, null);
    }

    @Override
    @Transactional
    public ReviewDto updateReview(Long userId, Long reviewId, CreateReviewRequest request) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));

        if (!review.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only edit your own reviews");
        }

        review.setRating(request.rating());
        review.setTitle(request.title());
        review.setBody(request.body());

        review = reviewRepository.save(review);
        recalculateProductRating(review.getProduct().getId());
        logger.info("User {} updated review {}", userId, reviewId);

        return toDto(review, null);
    }

    @Override
    @Transactional
    public void deleteReview(Long userId, Long reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));

        if (!review.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only delete your own reviews");
        }

        Long productId = review.getProduct().getId();
        reviewRepository.delete(review);
        recalculateProductRating(productId);
        logger.info("User {} deleted review {}", userId, reviewId);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ReviewDto> getReviewsForProduct(String productSlug, Long currentUserId, String sortBy, Pageable pageable) {
        Product product = productRepository.findWithAllBySlug(productSlug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

        Sort sort = buildReviewSort(sortBy);
        Pageable sortedPageable = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), sort);
        Page<Review> reviews = reviewRepository.findByProductId(product.getId(), sortedPageable);

        return reviews.map(review -> {
            Boolean currentUserVote = null;
            if (currentUserId != null) {
                Optional<ReviewVote> vote = reviewVoteRepository.findByReviewIdAndUserId(review.getId(), currentUserId);
                currentUserVote = vote.map(ReviewVote::getHelpful).orElse(null);
            }
            return toDto(review, currentUserVote);
        });
    }

    @Override
    @Transactional(readOnly = true)
    public ReviewSummaryDto getReviewSummary(String productSlug) {
        Product product = productRepository.findWithAllBySlug(productSlug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

        Double average = reviewRepository.computeAverageRating(product.getId());
        Long total = reviewRepository.countByProductId(product.getId());
        List<Object[]> distRows = reviewRepository.getRatingDistribution(product.getId());

        Map<Integer, Long> distribution = new LinkedHashMap<>();
        for (int i = 5; i >= 1; i--) distribution.put(i, 0L);
        for (Object[] row : distRows) {
            Integer rating = (Integer) row[0];
            Long count = (Long) row[1];
            distribution.put(rating, count);
        }

        return new ReviewSummaryDto(
                average != null ? Math.round(average * 10.0) / 10.0 : 0.0,
                total,
                distribution
        );
    }

    @Override
    @Transactional(readOnly = true)
    public ReviewDto getMyReview(Long userId, String productSlug) {
        Product product = productRepository.findWithAllBySlug(productSlug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found"));

        return reviewRepository.findByProductIdAndUserId(product.getId(), userId)
                .map(review -> toDto(review, null))
                .orElse(null);
    }

    @Override
    @Transactional
    public ReviewDto voteOnReview(Long userId, Long reviewId, ReviewVoteRequest request) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Review not found"));

        if (review.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You cannot vote on your own review");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Optional<ReviewVote> existingVote = reviewVoteRepository.findByReviewIdAndUserId(reviewId, userId);

        if (existingVote.isPresent()) {
            ReviewVote vote = existingVote.get();
            if (vote.getHelpful().equals(request.helpful())) {
                return toDto(review, vote.getHelpful());
            }
            vote.setHelpful(request.helpful());
            reviewVoteRepository.save(vote);
        } else {
            ReviewVote vote = ReviewVote.builder()
                    .review(review)
                    .user(user)
                    .helpful(request.helpful())
                    .build();
            reviewVoteRepository.save(vote);
        }

        long helpfulCount = reviewVoteRepository.countByReviewIdAndHelpful(reviewId, true);
        long unhelpfulCount = reviewVoteRepository.countByReviewIdAndHelpful(reviewId, false);
        review.setHelpfulCount((int) helpfulCount);
        review.setUnhelpfulCount((int) unhelpfulCount);
        review = reviewRepository.save(review);

        logger.info("User {} voted {} on review {}", userId, request.helpful() ? "helpful" : "unhelpful", reviewId);
        return toDto(review, request.helpful());
    }

    @Override
    @Transactional(readOnly = true)
    public boolean canUserReviewProduct(Long userId, Long productId) {
        if (reviewRepository.existsByProductIdAndUserId(productId, userId)) {
            return false;
        }
        return orderRepository.hasConfirmedDeliveryForProduct(userId, productId);
    }

    private void recalculateProductRating(Long productId) {
        Double average = reviewRepository.computeAverageRating(productId);
        Long count = reviewRepository.countByProductId(productId);

        Product product = productRepository.findById(productId).orElse(null);
        if (product != null) {
            product.setAverageRating(average != null ? Math.round(average * 100.0) / 100.0 : 0.0);
            product.setRatingCount(count != null ? count.intValue() : 0);
            productRepository.save(product);
            logger.info("Recalculated rating for product {}: avg={}, count={}", productId, product.getAverageRating(), product.getRatingCount());
        }
    }

    private Sort buildReviewSort(String sortBy) {
        if (sortBy == null) return Sort.by(Sort.Direction.DESC, "createdAt");
        return switch (sortBy) {
            case "newest" -> Sort.by(Sort.Direction.DESC, "createdAt");
            case "oldest" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "highest" -> Sort.by(Sort.Direction.DESC, "rating");
            case "lowest" -> Sort.by(Sort.Direction.ASC, "rating");
            case "most-helpful" -> Sort.by(Sort.Direction.DESC, "helpfulCount");
            case "least-helpful" -> Sort.by(Sort.Direction.ASC, "helpfulCount");
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };
    }

    private ReviewDto toDto(Review review, Boolean currentUserVote) {
        return new ReviewDto(
                review.getId(),
                review.getProduct().getId(),
                review.getUser().getId(),
                review.getUser().getFirstName(),
                review.getRating(),
                review.getTitle(),
                review.getBody(),
                review.getHelpfulCount(),
                review.getUnhelpfulCount(),
                review.getCreatedAt(),
                review.getUpdatedAt(),
                currentUserVote
        );
    }
}
