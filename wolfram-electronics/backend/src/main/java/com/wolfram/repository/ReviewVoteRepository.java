package com.wolfram.repository;

import com.wolfram.model.ReviewVote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ReviewVoteRepository extends JpaRepository<ReviewVote, Long> {
    Optional<ReviewVote> findByReviewIdAndUserId(Long reviewId, Long userId);
    List<ReviewVote> findByReviewId(Long reviewId);
    boolean existsByReviewIdAndUserId(Long reviewId, Long userId);
    long countByReviewIdAndHelpful(Long reviewId, Boolean helpful);
    void deleteByReviewId(Long reviewId);
}
