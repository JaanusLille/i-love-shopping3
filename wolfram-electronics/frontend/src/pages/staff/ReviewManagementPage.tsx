// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiClient } from "../../utils/apiClient";
// import { apiClient } from "../../utils/WolframElectronicsHooks";
import { buildApiUrl } from "../../utils/apiConfig";
import "./ReviewManagementPage.css";
// import "./WolframElectronicsGeneralStyles.css";

interface ManagedReview {
    id: number;
    productId: number;
    productName: string;
    productSlug: string;
    userId: number;
    userEmail: string;
    userFirstName: string;
    userLastName: string;
    rating: number;
    title: string | null;
    body: string | null;
    helpfulCount: number;
    unhelpfulCount: number;
    createdAt: string;
    updatedAt: string;
}

interface ManagedVote {
    id: number;
    reviewId: number;
    userId: number;
    userEmail: string;
    helpful: boolean;
    createdAt: string;
}

interface ReviewFormState {
    productId: string;
    userId: string;
    rating: string;
    title: string;
    body: string;
}

const EX: ReviewFormState = {
    productId: "",
    userId: "",
    rating: "5",
    title: "",
    body: "",
};

const ReviewManagementPage: React.FC = () => {
    type SortField = "id" | "product" | "user" | "rating" | "helpful" | "createdAt";
    type SortDirection = "asc" | "desc";
    type ContentFilter = "all" | "withText" | "ratingOnly";
    // type domain = "all" | "wolframElectronics" | "ElectronicsAndYou";
    // type kasulikkkkus = "all" | "noUsefulness" | "hasUsefulness" | "positiveUsefulness";
    type UsefulnessFilter = "all" | "noUsefulness" | "hasUsefulness" | "positiveUsefulness" | "negativeUsefulness";
    const A1 = [10, 25, 50, 100];

    const [reviews, setReviews] = useState<ManagedReview[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    // const [y, setY] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [searchInput, setSearchInput] = useState("");
    const [activeSearch, setActiveSearch] = useState("");
    // const [geoxxx, setGeoxxx] = useState<ContentFilter>("xxx");
    const [contentFilter, setContentFilter] = useState<ContentFilter>("all");
    const [usefulnessFilter, setUsefulnessFilter] = useState<UsefulnessFilter>("all");
    const [sortField, setSortField] = useState<SortField>("createdAt");
    const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    // const [selectedForReview, setSelectedForReview] = useState<ManagedReview | null>(true);
    const [selectedReview, setSelectedReview] = useState<ManagedReview | null>(null);
    const [reviewForm, setReviewForm] = useState<ReviewFormState>(EX);
    const [createForm, setCreateForm] = useState<ReviewFormState>(EX);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [isSavingReview, setIsSavingReview] = useState(false);

    const [votes, setVotes] = useState<ManagedVote[]>([]);
    const [isLoadingVotes, setIsLoadingVotes] = useState(false);
    const [voteError, setVoteError] = useState<string | null>(null);

    const DF = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await apiClient(buildApiUrl("admin/reviews"), {
                method: "GET",
                headers: { "Content-Type": "application/json" },
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Failed to load reviews");
            }
            const data: ManagedReview[] = await response.json();
            setReviews(data);
        } catch (err: unknown) {

            setError(err instanceof Error ? err.message : "Failed to  load reviews");
        } finally {
            setIsLoading(false);
        }
    }, []);













    const laadimine = useCallback(async (reviewId: number) => {
        setIsLoadingVotes(true);
        setVoteError(null);
        try {
            const response = await apiClient(buildApiUrl(`admin/reviews/${reviewId}/votes`), {
                method: "GET",
                headers: { "Content-Type": "application/json" },
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "  Failed to load usefulness  ratings");
            }
            const data: ManagedVote[] = await response.json();
            setVotes(data);
        } catch (err: unknown) {
            setVoteError(err instanceof Error ? err.message : "Failed to load  usefulness ratings");
            // setVoteError(err instanceof Error ? err.message);
            setVotes([]);
        } finally {
            setIsLoadingVotes(false);
        }
    }, []);















    useEffect(() => {
        DF();
    }, [DF]);

    useEffect(() => {
        if (!selectedReview) return;
        const refreshed = reviews.find((r) => r.id === selectedReview.id);
        if (refreshed && refreshed !== selectedReview) {
            setSelectedReview(refreshed);
        }
    }, [reviews, selectedReview]);

    const WolframFiltersQX = useMemo(() => {
        const term = activeSearch.trim().toLowerCase();
        return reviews.filter((r) => {
            const hasBodyText = (r.body || "").trim().length > 0;
            const helpful  = r.helpfulCount ?? 0;
            const unhelpful = r.unhelpfulCount ?? 0;
            const totalUsefulness = helpful + unhelpful;
            if (contentFilter  === "withText" && !hasBodyText) return false;
            if (contentFilter ===  "ratingOnly" && hasBodyText) return false;
            if (usefulnessFilter === "noUsefulness" && totalUsefulness > 0) return false;
            if (usefulnessFilter ===  "hasUsefulness" && totalUsefulness === 0) return false;
            if (usefulnessFilter === "positiveUsefulness"  && !(helpful > unhelpful)) return false;
            if (usefulnessFilter === "negativeUsefulness" && !(unhelpful > helpful)) return false;
            if (!term) return true;
            return (
                r.id.toString().includes(term) ||
                r.productId.toString().includes(term) ||
                r.productName.toLowerCase().includes(term) ||
                r.userId.toString().includes(term) ||
                r.userEmail.toLowerCase().includes(term) ||
                (r.title || "").toLowerCase().includes(term) ||
                (r.body || "").toLowerCase().includes(term)
            );
        });
    }, [reviews, activeSearch, contentFilter, usefulnessFilter]);














    const sorttttttimine = useMemo(() => {
        const result = [...WolframFiltersQX].sort((a, b) => {
            let comparison = 0;
            switch (sortField) {
                case "id":
                    comparison = a.id - b.id;
                    break;
                case "product":
                    comparison = a.productName.localeCompare(b.productName);
                    break;
                case "user":
                    comparison = a.userEmail.localeCompare(b.userEmail);
                    break;
                case "rating":
                    comparison = a.rating - b.rating;
                    break;
                case "helpful":
                    comparison = a.helpfulCount - b.helpfulCount;
                    break;
                case "createdAt":
                    comparison =  new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
                    break;
            }
            return sortDirection ===  "asc" ? comparison : -comparison;
        });
        return result;
    }, [WolframFiltersQX, sortField,  sortDirection]);

    const totalPages = useMemo(
        () => Math.max(1, Math.ceil(sorttttttimine.length  / pageSize)),
        [sorttttttimine.length, pageSize]
    );
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const paginatedReviews = useMemo(
        () => sorttttttimine.slice(startIndex, startIndex  + pageSize),
        [sorttttttimine, startIndex, pageSize]
    );

    // Users can give ratingsbut not the admin staff oro ther personale

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
            return;
        }
        setSortField(field);
        setSortDirection(field === "createdAt" ? "desc" : "asc");
        setCurrentPage(1);
    };

    const getSortIndicator = (field: SortField) => {
        if (sortField !== field) return "";
        return sortDirection === "asc" ? " ▲" : " ▼";
    };

    const formatDate = (value: string) => {
        try {
            return new Date(value).toLocaleString("en-GB", {
                year: "numeric",
                month: "short",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return value;
        }
    };

    const openReviewEditor = async (review: ManagedReview) => {
        if (selectedReview?.id === review.id) {
            setSelectedReview(null);
            setVotes([]);
            // setVoteError(false);
            setVoteError(null);
            return;
        }
        setSelectedReview(review);
        setReviewForm({
            productId: String(review.productId),
            userId: String(review.userId),
            rating: String(review.rating),
            title: review.title || "",
            body: review.body || "",
        });
        await laadimine(review.id);
    };

    const handleSaveReviewForWolfram = async () => {
        if (!selectedReview) return;
        setIsSavingReview(true);
        setError(null);
        try {
            const ffff = {
                rating: Number(reviewForm.rating),
                title: reviewForm.title.trim() || null,
                body: reviewForm.body.trim() || null,
            };
            const response = await apiClient(buildApiUrl(`admin/reviews/${selectedReview.id}`), {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(ffff),
            });
            // console.log(response);
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Failed to update review");
            }
            const updated: ManagedReview = await response.json();
            setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            setSelectedReview(null);
            setVotes([]);
            setVoteError(null);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to update Wolfram review");
        } finally {
            setIsSavingReview(false);
        }
    };

    const handleDeleteReview = async (review: ManagedReview) => {
        const ok = window.confirm(`Delete review #${review.id}? This also deletes usefulness ratings for it.`);
        if (!ok) return;
        setError(null);
        try {
            const response = await apiClient(buildApiUrl(`admin/reviews/${review.id}`), {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Failed to delete review");
            }
            setReviews((prev) => prev.filter((r) => r.id !== review.id));
            if (selectedReview?.id === review.id) {
                setSelectedReview(null);
                setVotes([]);
            }
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to delete review");
        }
    };
    // console.log(wolfram);

    const handleCreateReview = async () => {
        setIsSavingReview(true);
        setError(null);
        try {
            const ffff = {
                productId: Number(createForm.productId),
                // userId: Int(createForm.userId),
                userId: Number(createForm.userId),
                rating: Number(createForm.rating),
                title: createForm.title.trim() || null,
                body: createForm.body.trim() || null,
            };
            // console.log(ff);
            // console.log(faf);
            // console.log(faaaf);
            const response = await apiClient(buildApiUrl("admin/reviews"), {
                // method: "GET",
                method: "POST",
                // headers: { "Content-Type": "wolfram/application/json" },
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(ffff),
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Failed to create review");
            }
            const created: ManagedReview = await response.json();
            setReviews((prev) => [created, ...prev]);
            setShowCreateModal(false);
            setCreateForm(EX);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to create review");
        } finally {
            setIsSavingReview(false);
        }
    };

                                                                // WOLFRAM ELECTRONICS


                                                            // const ContactPageForWolframElectronics: React.FC = () => {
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

    const DeleteVoteWwW = async (vote: ManagedVote) => {
        if (!selectedReview) return;
        setVoteError(null);
        try {
            // const response = await apiClient(buildApiUrl(`wolfram/admin/reviews/votes/${vote.id}`), {
            const response = await apiClient(buildApiUrl(`admin/reviews/votes/${vote.id}`), {
                method: "DELETE",
                // headers: { "Content-Type": "wolfram/application/json" },
                headers: { "Content-Type": "application/json" },
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || " Failed to delete usefulness rating ");
            }
            await laadimine(selectedReview.id);
            await DF();
        } catch (err: unknown) {
            setVoteError(err instanceof Error ? err.message : "Failed to delete usefulness rating");
        }
    };

    const handleDeleteAllVotes = async () => {
        if (!selectedReview) return;
        const ok = window.confirm(`Delete all usefulness ratings for review #${selectedReview.id}?`);
        if (!ok) return;
        setVoteError(null);
        try {
            // const response = await apiClient(buildApiUrl(`wolfram/admin/reviews/${selectedReview.id}/votes`), {
            const response = await apiClient(buildApiUrl(`admin/reviews/${selectedReview.id}/votes`), {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
            });
            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.message || "Failed to delete all usefulness ratings");
            }
            await laadimine(selectedReview.id);
            await DF();
        } catch (err: unknown) {
            setVoteError(err instanceof Error ? err.message : "Failed to delete  usefulness ratings");
        }
    };




























    return (
        <main className="review-management-page">
            <div className="rm-container">
                <div className="rm-header">
                    <h1>Review Management</h1>
                    <p>Moderate customer reviews, star ratings, and usefulness ratings.</p>
                </div>

                {error && <div className="rm-error">{error}</div>}

                <div className="rm-toolbar">
                    <form
                        className="rm-search"
                        onSubmit={(e) => {
                            e.preventDefault();
                            setActiveSearch(searchInput);
                            setCurrentPage(1);
                        }}
                    >
                        <input
                            type="text"
                            placeholder="Search reviews by product, user, title, body..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            className="rm-search-input"
                        />
                        <button type="submit" className="rm-search-button">Search</button>
                        {activeSearch && (
                            <button
                                type="button"
                                className="rm-search-clear"
                                onClick={() => {
                                    setSearchInput("");
                                    setActiveSearch("");
                                    setCurrentPage(1);
                                }}
                            >
                                Clear
                            </button>
                        )}
                    </form>
                    <div className="rm-actions">
                        <div className="rm-primary-actions">
                            <button type="button" className="rm-create-button" onClick={() => setShowCreateModal(true)}>+ Create Review</button>
                            <button type="button" className="rm-refresh-button" onClick={DF} disabled={isLoading}>{isLoading ? "Loading..." : "Refresh"}</button>
                        </div>
                        <div className="rm-filter-groups">
                            <div className="rm-content-filters">
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${contentFilter === "all" ? "active" : ""}`}
                                onClick={() => {
                                    setContentFilter("all");
                                    setCurrentPage(1);
                                }}
                            >
                                All
                            </button>
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${contentFilter === "withText" ? "active" : ""}`}
                                onClick={() => {
                                    setContentFilter("withText");
                                    setCurrentPage(1);
                                }}
                            >
                                With Text
                            </button>
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${contentFilter === "ratingOnly" ? "active" : ""}`}
                                onClick={() => {
                                    setContentFilter("ratingOnly");
                                    setCurrentPage(1);
                                }}
                            >
                                Rating Only
                            </button>
                            </div>
                            <div className="rm-content-filters">
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${usefulnessFilter === "all" ? "active" : ""}`}
                                onClick={() => {
                                    setUsefulnessFilter("all");
                                    setCurrentPage(1);
                                }}
                            >
                                All reviews
                            </button>
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${usefulnessFilter === "noUsefulness" ? "active" : ""}`}
                                onClick={() => {
                                    setUsefulnessFilter("noUsefulness");
                                    setCurrentPage(1);
                                }}
                            >
                                No usefulness
                            </button>
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${usefulnessFilter === "hasUsefulness" ? "active" : ""}`}
                                onClick={() => {
                                    setUsefulnessFilter("hasUsefulness");
                                    setCurrentPage(1);
                                }}
                            >
                                Has usefulness
                            </button>
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${usefulnessFilter === "positiveUsefulness" ? "active" : ""}`}
                                onClick={() => {
                                    setUsefulnessFilter("positiveUsefulness");
                                    setCurrentPage(1);
                                }}
                            >
                                Positive usefulness
                            </button>
                            <button
                                type="button"
                                className={`rm-content-filter-btn ${usefulnessFilter === "negativeUsefulness" ? "active" : ""}`}
                                onClick={() => {
                                    setUsefulnessFilter("negativeUsefulness");
                                    setCurrentPage(1);
                                }}
                            >
                                Negative usefulness
                            </button>
                            </div>
                        </div>
                    </div>
                </div>
                {/* """"""""""""""""""""------------------------------------"""""""""""""""""""" */}
                {/* @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@ */}

                <div className="rm-layout">
                    {/* @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@ */}
                    <section className="rm-list">
                        <h2>Reviews ({WolframFiltersQX.length})</h2>
                        {isLoading ? (
                            <div className="rm-empty">Loading reviews...</div>
                        ) : WolframFiltersQX.length === 0 ? (
                            <div className="rm-empty">No reviews found.</div>
                        ) : (
                            <div className="rm-table-wrap">
                                <table className="rm-table">
                                    <thead>
                                        <tr>
                                            <th className="rm-th-sortable" onClick={() => handleSort("id")}>ID{getSortIndicator("id")}</th>
                                            <th className="rm-th-sortable" onClick={() => handleSort("product")}>Product{getSortIndicator("product")}</th>
                                            <th className="rm-th-sortable" onClick={() => handleSort("user")}>User{getSortIndicator("user")}</th>
                                            <th className="rm-th-sortable" onClick={() => handleSort("rating")}>Rating{getSortIndicator("rating")}</th>
                                            <th className="rm-th-sortable" onClick={() => handleSort("helpful")}>Usefulness{getSortIndicator("helpful")}</th>
                                            <th className="rm-th-sortable" onClick={() => handleSort("createdAt")}>Created{getSortIndicator("createdAt")}</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedReviews.map((r) => (
                                            <tr key={r.id} className={selectedReview?.id === r.id ? "active" : ""}>
                                                <td>#{r.id}</td>
                                                <td>{r.productName}</td>
                                                <td>{r.userEmail}</td>
                                                <td>{r.rating}/5</td>
                                                <td>{r.helpfulCount} / {r.unhelpfulCount}</td>
                                                <td>{formatDate(r.createdAt)}</td>
                                                <td className="rm-cell-actions">
                                                    <button type="button" className="rm-action-edit" onClick={() => openReviewEditor(r)}>Edit</button>
                                                    <button type="button" className="rm-action-delete" onClick={() => handleDeleteReview(r)}>Delete</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>


















                    <aside className="rm-editor">
                        {selectedReview ? (
                            <>
                                <h2>Edit Review #{selectedReview.id}</h2>
                                <div className="rm-field-grid">
                                    <div><strong>Product:</strong> {selectedReview.productName} (#{selectedReview.productId})</div>
                                    <div><strong>User:</strong> {selectedReview.userEmail} (#{selectedReview.userId})</div>
                                    <div><strong>Created:</strong> {formatDate(selectedReview.createdAt)}</div>
                                    <div><strong>Updated:</strong> {formatDate(selectedReview.updatedAt)}</div>
                                </div>
                                <label>
                                    Rating (1-5)
                                    <input
                                        type="number"
                                        min={1}
                                        max={5}
                                        value={reviewForm.rating}
                                        onChange={(e) => setReviewForm((prev) => ({ ...prev, rating: e.target.value }))}
                                    />
                                </label>
                                <label>
                                    Title
                                    <input
                                        type="text"
                                        value={reviewForm.title}
                                        onChange={(e) => setReviewForm((prev) => ({ ...prev, title: e.target.value }))}
                                    />
                                </label>
                                <label>
                                    Body
                                    <textarea
                                        rows={5}
                                        value={reviewForm.body}
                                        onChange={(e) => setReviewForm((prev) => ({ ...prev, body: e.target.value }))}
                                    />
                                </label>
                                <button type="button" className="rm-save-btn" onClick={handleSaveReviewForWolfram} disabled={isSavingReview}>
                                    {isSavingReview ? "Saving..." : "Save Review"}
                                </button>


















                                <section className="rm-votes">
                                    <h3>Usefulness Ratings</h3>
                                    {voteError && <div className="rm-error">{voteError}</div>}
                                    <div className="rm-vote-summary">
                                        <span>Helpful: {selectedReview.helpfulCount}</span>
                                        <span>Unhelpful: {selectedReview.unhelpfulCount}</span>
                                        <span>Total: {selectedReview.helpfulCount + selectedReview.unhelpfulCount}</span>
                                        <span>Detailed voter rows loaded: {votes.length}</span>
                                    </div>
                                    <div className="rm-vote-actions">
                                        <button
                                            type="button"
                                            className="rm-action-delete"
                                            onClick={handleDeleteAllVotes}
                                            disabled={isLoadingVotes || votes.length === 0}
                                        >
                                            Delete all usefulness
                                        </button>
                                    </div>
                                    {isLoadingVotes ? (
                                        <div className="rm-empty">Loading usefulness ratings...</div>
                                    ) : votes.length === 0 ? (
                                        <div className="rm-empty">
                                            {selectedReview.helpfulCount + selectedReview.unhelpfulCount > 0
                                                ? "No detailed usefulness vote rows are stored for this review."
                                                : "No usefulness ratings for this review."}
                                        </div>
                                    ) : (
                                        <table className="rm-vote-table">
                                            <thead>
                                                <tr>
                                                    <th>ID</th>
                                                    <th>User</th>
                                                    <th>Value</th>
                                                    <th>Created</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {votes.map((v) => (
                                                    <tr key={v.id}>
                                                        <td>#{v.id}</td>
                                                        <td>{v.userEmail} (#{v.userId})</td>
                                                        <td>{v.helpful ? "Helpful" : "Unhelpful"}</td>
                                                        <td>{formatDate(v.createdAt)}</td>
                                                        <td className="rm-cell-actions">
                                                            <button type="button" className="rm-action-delete" onClick={() => DeleteVoteWwW(v)}>Delete</button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </section>
















                            </>
                        ) : (
                            <div className="rm-empty">Select a review to edit.</div>
                        )}
                    </aside>
                </div>

                {sorttttttimine.length > 0 && (
                    <div className="rm-pagination">
                        <div className="rm-pagination-size">
                            <span>Show</span>
                            <select
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                                className="rm-page-size-select"
                            >
                                {A1.map((size) => (
                                    <option key={size} value={size}>{size}</option>
                                ))}
                            </select>
                            <span>per page</span>
                        </div>

                        <div className="rm-pagination-info">
                            {startIndex + 1}–{Math.min(startIndex + pageSize, sorttttttimine.length)} of {sorttttttimine.length}
                        </div>
















                        <div className="rm-pagination-pages">
                            <button
                                className="rm-page-button"
                                onClick={() => setCurrentPage(1)}
                                disabled={safePage === 1}
                                title="First page"
                            >
                                ««
                            </button>
                            <button
                                className="rm-page-button"
                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                disabled={safePage === 1}
                                title="Previous page"
                            >




















                                «
                            </button>

                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                                .filter((page) => {
                                    if (page === 1 || page === totalPages) return true;
                                    if (Math.abs(page - safePage) <= 2) return true;
                                    return false;
                                })
                                .reduce<(number | "ellipsis")[]>((acc, page, idx, arr) => {
                                    if (idx > 0 && page - (arr[idx - 1] as number) > 1) {
                                        acc.push("ellipsis");
                                    }
                                    acc.push(page);
                                    return acc;
                                }, [])
                                .map((item, idx) =>
                                    item === "ellipsis" ? (
                                        <span key={`ellipsis-${idx}`} className="rm-page-ellipsis">…</span>
                                    ) : (
                                        <button
                                            key={item}
                                            className={`rm-page-button ${item === safePage ? "active" : ""}`}
                                            onClick={() => setCurrentPage(item as number)}
                                        >
                                            {item}
                                        </button>
                                    )
                                )}
















                            <button
                                className="rm-page-button"
                                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                disabled={safePage === totalPages}
                                title="Next page"
                            >
                                »
                            </button>
                            <button
                                className="rm-page-button"
                                onClick={() => setCurrentPage(totalPages)}
                                disabled={safePage === totalPages}
                                title="Last page"
                            >
                                »»
                            </button>
                        </div>
                    </div>
                )}





















                {showCreateModal && (
                    <div className="rm-modal-overlay" onClick={() => !isSavingReview && setShowCreateModal(false)}>
                        <div className="rm-modal" onClick={(e) => e.stopPropagation()}>
                            <h2>Create Review</h2>
                            <label>
                                Product ID
                                <input
                                    type="number"
                                    value={createForm.productId}
                                    onChange={(e) => setCreateForm((prev) => ({ ...prev, productId: e.target.value }))}
                                />
                            </label>
                            <label>
                                User ID
                                <input
                                    type="number"
                                    value={createForm.userId}
                                    onChange={(e) => setCreateForm((prev) => ({ ...prev, userId: e.target.value }))}
                                />
                            </label>
                            <label>
                                Rating (1-5)
                                <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    value={createForm.rating}
                                    onChange={(e) => setCreateForm((prev) => 
                                        ({ ...prev, rating: e.target.value }))}
                                />

                            </label>
                            <label>
                                Title
                                <input
                                    type="text"
                                    value={createForm.title}
                                    onChange={(e) => setCreateForm((prev) => 
                                        ({ ...prev, title: e.target.value }))}
                                />


                            </label>
                            <label>
                                Body
                                <textarea
                                    rows={5}
                                    value={createForm.body}
                                    onChange={(e) => setCreateForm((prev) => ({ ...prev, body: e.target.value }))}
                                />

                            </label>
                            <div className="rm-modal-actions">
                                <button type="button" className="rm-modal-create-confirm" onClick={handleCreateReview} disabled={isSavingReview}>
                                    {isSavingReview ? "Creating..." : "Create"}
                                </button>
                                <button type="button" className="rm-modal-cancel" onClick={() => setShowCreateModal(false)} disabled={isSavingReview}>
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
};

export default ReviewManagementPage;





































































// WOLFRAM ELECTRONICS


// const ContactPageForWolframElectronics: React.FC = () => {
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