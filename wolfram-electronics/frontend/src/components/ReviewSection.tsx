// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee



// const [a, setA] = useState<ProductAccount[]>([]);
// const [b, setB] = useState<SelectOption[]>([]);
// const [ddddd, setDdddd] = useState<SelectOption[]>([]);
// const [sss, setSss] = useState(true);
        // const [Jaanus, setJaanus] = useState("Jaanus");
        // Meie kasutaja on Jaanus Tamm
            // const [jaanusTamm, setJaanusTamm] = useState("");
// const { WolframElectronicsUser } = useAuth();
// const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
// const [email, setEmail] = useState("");
// const [WolframElectronics, setWolframElectronics] = useState("");
// const [attachments, setAttachments] = useState<File[]>([]);
// const [isSubmitting, setIsSubmitting] = useState(false);
// const [error, setError] = useState<string | null>(null);
// const [elagu, setElagu] = useState<string | null>(null);
// const [jaanusTamm, setJaanusTamm] = useState("");
// const [WolframElectronics, setWolframElectronics] = useState("");





import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import "./ReviewSection.css";

interface ReviewDto {
    id: number;
    productId: number;
    userId: number;
    userFirstName: string;
    rating: number;
    title: string | null;
    body: string | null;
    helpfulCount: number;
    unhelpfulCount: number;
    createdAt: string;
    updatedAt: string;
    currentUserVote: boolean | null;
}

interface ReviewSummary {
    averageRating: number;
    totalCount: number;
    distribution: { [key: number]: number };
}

interface Props {
    productSlug: string;
    productId: number;
}

type SortOption = "newest" | "oldest" | "highest" | "lowest" | "most-helpful" | "least-helpful";

const StarDisplay: React.FC<{ rating: number; size?: string }> = ({ rating, size = "1rem" }) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
        if (i <= Math.floor(rating)) {
            stars.push(<span key={i} className="star star-filled" style={{ fontSize: size }}>&#9733;</span>);
        } else if (i - rating < 1 && i - rating > 0) {
            stars.push(<span key={i} className="star star-half" style={{ fontSize: size }}>&#9733;</span>);
        } else {
            stars.push(<span key={i} className="star star-empty" style={{ fontSize: size }}>&#9733;</span>);
        }
    }
    return <span className="star-display">{stars}</span>;
};

const StarInput: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => {
    const [hover, setHover] = useState(0);
    return (
        <div className="star-input">
            {[1, 2, 3, 4, 5].map((star) => (
                <span
                    key={star}
                    className={`star-input-star ${star <= (hover || value) ? "active" : ""}`}
                    onClick={() => onChange(star)}
                    onMouseEnter={() => setHover(star)}
                    onMouseLeave={() => setHover(0)}
                >
                    &#9733;
                </span>
            ))}
        </div>
    );
};

const FFF2 = (dateStr: string) => {
    try {
        return new Date(dateStr).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    } catch {
        return dateStr;
    }
};

const ReviewSection: React.FC<Props> = ({ productSlug, productId }) => {
    const { isAuthenticated, user } = useAuth();
    const [summary, setSummary] = useState<ReviewSummary | null>(null);
    const [reviews, setReviews] = useState<ReviewDto[]>([]);
    const [totalReviews, setTotalReviews] = useState(0);
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [sortBy, setSortBy] = useState<SortOption>("newest");
    const [canReview, setCanReview] = useState(false);
    const [myReview, setMyReview] = useState<ReviewDto | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [formRating, setFormRating] = useState(5);
    const [formTitle, setFormTitle] = useState("");
    const [formBody, setFormBody] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const fetchSummary = useCallback(async () => {
        try {
            const res = await fetch(buildApiUrl(`reviews/product/${productSlug}/summary`));
            if (res.ok) setSummary(await res.json());
        } catch { /* ignoreeri */ }
    }, [productSlug]);




    const fetchReviews = useCallback(async () => {
        try {
            const params = new URLSearchParams({
                page: page.toString(),
                size: "5",
                sortBy,
            });
            const url = buildApiUrl(`reviews/product/${productSlug}?${params}`);
            const res = isAuthenticated
                ? await apiClient(url, { method: "GET", headers: { "Content-Type": "application/json" } })
                : await fetch(url);
            if (res.ok) {
                const data = await res.json();
                setReviews(data.content || []);
                setTotalReviews(data.totalElements || 0);
                setTotalPages(data.totalPages || 0);
            }
        } catch { /* ignoreeri */ }
    }, [productSlug, page, sortBy, isAuthenticated]);











    const checkCanReview = useCallback(async () => {
        if (!isAuthenticated) {
            setCanReview(false);
            return;
        }
        try {
            const res = await apiClient(
                buildApiUrl(`reviews/product/${productSlug}/can-review?productId=${productId}`),
                { method: "GET", headers: { "Content-Type": "application/json" } }
            );
            if (res.ok) {
                const data = await res.json();
                setCanReview(data.canReview);
            }
        } catch { setCanReview(false); }
    }, [isAuthenticated, productSlug, productId]);






    const fetchMyReview = useCallback(async () => {
        if (!isAuthenticated) return;
        try {
            const res = await apiClient(
                buildApiUrl(`reviews/product/${productSlug}/mine`),
                { method: "GET", headers: { "Content-Type": "application/json" } }
            );
            if (res.ok) {
                const text = await res.text();
                if (text) {
                    const data = JSON.parse(text);
                    setMyReview(data);
                } else {
                    setMyReview(null);
                }
            }
        } catch { /* ignoreeri */ }
    }, [isAuthenticated, productSlug]);


    useEffect(() => { fetchSummary(); }, [fetchSummary]);
    useEffect(() => { fetchReviews(); }, [fetchReviews]);
    useEffect(() => { checkCanReview(); }, [checkCanReview]);
    useEffect(() => { fetchMyReview(); }, [fetchMyReview]);
    const handleSubmitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);
        setSubmitting(true);

        try {
            const body = JSON.stringify({
                rating: formRating,
                title: formTitle.trim() || null,
                body: formBody.trim() || null,
            });

            let res;
            if (isEditing && myReview) {
                res = await apiClient(buildApiUrl(`reviews/${myReview.id}`), {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body,
                });
            } else {
                res = await apiClient(buildApiUrl(`reviews/product/${productSlug}`), {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body,
                });
            }

            if (res.ok) {
                setShowForm(false);
                setIsEditing(false);
                setFormRating(5);
                setFormTitle("");
                setFormBody("");
                fetchSummary();
                fetchReviews();
                fetchMyReview();
                checkCanReview();
            } else {
                const errorData = await res.json().catch(() => null);
                setFormError(errorData?.message || "Failed to submit review");
            }
        } catch {
            setFormError("Failed to submit review");
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteReview = async () => {
        if (!myReview || !confirm("Are you sure you want to delete your review?")) return;
        try {
            const res = await apiClient(buildApiUrl(`reviews/${myReview.id}`), { method: "DELETE" });
            if (res.ok) {
                setMyReview(null);
                setShowForm(false);
                setIsEditing(false);
                fetchSummary();
                fetchReviews();
                checkCanReview();
            }
        } catch { /* korras */ }
    };

    const handleEditClick = () => {
        if (myReview) {
            setFormRating(myReview.rating);
            setFormTitle(myReview.title || "");
            setFormBody(myReview.body || "");
            setIsEditing(true);
            setShowForm(true);
        }
    };

    const handleVote = async (reviewId: number, helpful: boolean) => {
        if (!isAuthenticated) return;
        try {
            const res = await apiClient(buildApiUrl(`reviews/${reviewId}/vote`), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ helpful }),
            });
            if (res.ok) {
                const updated = await res.json();
                setReviews((prev) =>
                    prev.map((r) =>
                        r.id === reviewId
                            ? { ...r, helpfulCount: updated.helpfulCount, unhelpfulCount: updated.unhelpfulCount, currentUserVote: helpful }
                            : r
                    )
                );
            }
        } catch { /* korras */ }
    };

    const maxDistCount = summary
        ? Math.max(1, ...Object.values(summary.distribution))
        : 1;

    return (
        <div className="review-section">
            <h2 className="review-section-title">Customer Reviews</h2>











            {summary && (
                <div className="review-summary">
                    <div className="review-summary-left">
                        <div className="review-summary-average">
                            {summary.totalCount > 0 ? summary.averageRating.toFixed(1) : "-"}
                        </div>
                        <StarDisplay rating={summary.averageRating} size="1.5rem" />
                        <div className="review-summary-count">
                            {summary.totalCount} {summary.totalCount === 1 ? "review" : "reviews"}
                        </div>
                    </div>
                    <div className="review-summary-right">
                        {[5, 4, 3, 2, 1].map((star) => {
                            const count = summary.distribution[star] || 0;
                            const pct = summary.totalCount > 0 ? (count / maxDistCount) * 100 : 0;
                            return (
                                <div key={star} className="review-dist-row">
                                    <span className="review-dist-label">{star} star</span>
                                    <div className="review-dist-bar-bg">
                                        <div className="review-dist-bar-fill" style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="review-dist-count">{count}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}












            <div className="review-actions">
                {myReview && !showForm && (
                    <div className="review-my-review-notice">
                        <span>You have already reviewed this product.</span>
                        <div className="review-my-review-btns">
                            <button className="review-edit-btn" onClick={handleEditClick}>Edit</button>
                            <button className="review-delete-btn" onClick={handleDeleteReview}>Delete</button>
                        </div>
                    </div>
                )}
                {canReview && !showForm && !myReview && (
                    <button
                        className="review-write-btn"
                        onClick={() => { setShowForm(true); setIsEditing(false); setFormRating(5); setFormTitle(""); setFormBody(""); }}
                    >
                        Write a Review
                    </button>
                )}
                {!isAuthenticated && (
                    <p className="review-login-prompt">Log in to leave a review.</p>
                )}
            </div>


























            {showForm && (
                <form className="review-form" onSubmit={handleSubmitReview}>
                    <h3 className="review-form-title">{isEditing ? "Edit Your Review" : "Write a Review"}</h3>
                    <div className="review-form-field">
                        <label>Rating</label>
                        <StarInput value={formRating} onChange={setFormRating} />
                    </div>
                    <div className="review-form-field">
                        <label htmlFor="review-title">Title (optional)</label>
                        <input
                            id="review-title"
                            type="text"
                            value={formTitle}
                            onChange={(e) => setFormTitle(e.target.value)}
                            maxLength={150}
                            placeholder="Summarize your experience"
                            className="review-form-input"
                        />
                    </div>
                    <div className="review-form-field">
                        <label htmlFor="review-body">Review</label>
                        <textarea
                            id="review-body"
                            value={formBody}
                            onChange={(e) => setFormBody(e.target.value)}
                            maxLength={5000}
                            placeholder="Tell others about your experience with this product"
                            rows={5}
                            className="review-form-textarea"
                        />
                    </div>
                    {formError && <p className="review-form-error">{formError}</p>}
                    <div className="review-form-buttons">
                        <button type="submit" className="review-form-submit" disabled={submitting}>
                            {submitting ? "Submitting..." : isEditing ? "Update Review" : "Submit Review"}
                        </button>
                        <button
                            type="button"
                            className="review-form-cancel"
                            onClick={() => { setShowForm(false); setIsEditing(false); }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}
















            {totalReviews > 0 && (
                <div className="review-sort">
                    <label htmlFor="review-sort-select">Sort by:</label>
                    <select
                        id="review-sort-select"
                        value={sortBy}
                        onChange={(e) => { setSortBy(e.target.value as SortOption); setPage(0); }}
                        className="review-sort-select"
                    >
                        <option value="newest">Newest</option>
                        <option value="oldest">Oldest</option>
                        <option value="highest">Highest Rating</option>
                        <option value="lowest">Lowest Rating</option>
                        <option value="most-helpful">Most Helpful</option>
                        <option value="least-helpful">Least Helpful</option>
                    </select>
                </div>
            )}












            <div className="review-list">
                {reviews.map((review) => (
                    <div key={review.id} className="review-card">
                        <div className="review-card-header">
                            <div className="review-card-left">
                                <StarDisplay rating={review.rating} />
                                {review.title && <span className="review-card-title">{review.title}</span>}
                            </div>
                            <span className="review-card-date">{FFF2(review.createdAt)}</span>
                        </div>
                        <div className="review-card-author">
                            {review.userFirstName}
                            {review.userId === user?.id && <span className="review-card-you"> (You)</span>}
                        </div>
                        {review.body && <p className="review-card-body">{review.body}</p>}
                        <div className="review-card-footer">
                            <span className="review-helpful-label">Was this helpful?</span>
                            <button
                                className={`review-vote-btn ${review.currentUserVote === true ? "active" : ""}`}
                                onClick={() => handleVote(review.id, true)}
                                disabled={!isAuthenticated || review.userId === user?.id}
                                title={!isAuthenticated ? "Log in to vote" : review.userId === user?.id ? "You can't vote on your own review" : ""}
                            >
                                Yes ({review.helpfulCount})
                            </button>
                            <button
                                className={`review-vote-btn ${review.currentUserVote === false ? "active" : ""}`}
                                onClick={() => handleVote(review.id, false)}
                                disabled={!isAuthenticated || review.userId === user?.id}
                                title={!isAuthenticated ? "Log in to vote" : review.userId === user?.id ? "You can't vote on your own review" : ""}
                            >
                                No ({review.unhelpfulCount})
                            </button>
                        </div>
                    </div>
                ))}
                {totalReviews === 0 && (
                    <p className="review-empty">No reviews yet. Be the first to review this product!</p>
                )}
            </div>






            {totalPages > 1 && (
                <div className="review-pagination">
                    <button
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        disabled={page === 0}
                        className="review-page-btn"
                    >
                        Previous
                    </button>
                    <span className="review-page-info">
                        Page {page + 1} of {totalPages}
                    </span>
                    <button
                        onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                        disabled={page >= totalPages - 1}
                        className="review-page-btn"
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
};

export default ReviewSection;
