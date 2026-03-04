import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { buildApiUrl } from "../utils/apiConfig";
import "./MonitorsPage.css";

// Shape coming FROM backend
interface ServerImage {
    url: string;
    alt: string;
    sortOrder: number;
}

interface MonitorDetails {
    sizeInches?: number | null;
    resolutionWidth?: number | null;
    resolutionHeight?: number | null;
    refreshRateHz?: number | null;
    panelType?: string | null;
}

interface ServerProduct {
    id: number;
    name: string;
    description?: string | null;
    priceCents: number;
    currency: string;
    stock: number;
    reservedStock?: number;
    images?: ServerImage[];
    monitor?: MonitorDetails | null;
    brandName?: string | null;
    averageRating?: number | null;
    ratingCount?: number | null;
}

// Shape used INSIDE UI
export interface Product {
    id: number;
    name: string;
    description?: string | null;
    price: number;

    // in main currency units (EUR)

    currency: string;
    stock: number;
    reservedStock: number;
    imageUrl: string | null;
    imageAlt: string;
    brandName?: string | null;
    monitor?: MonitorDetails | null;
    averageRating: number;
    ratingCount: number;
}

type SortOption = "relevance" | "price" | "price-desc" | "rating";

const formatPrice = (price: number, currency: string) =>
    `${price.toFixed(2)} ${currency}`;

const formatResolution = (width?: number | null, height?: number | null): string => {
    if (!width || !height) return "N/A";
    return `${width} × ${height}`;
};

// Uuri et kuidas × märk välja näeb
//  Ja ⭐

const formatSize = (sizeInches?: number | null): string => {
    if (!sizeInches) return "N/A";
    return `${sizeInches}"`;
};

const formatRating = (rating: number, count: number) => {
    if (count === 0) return "No ratings";
    return `${rating.toFixed(1)} ⭐ (${count})`;
};

const MonitorsPage: React.FC = () => {
    const navigate = useNavigate();
    const { addItem, removeItem, getItemQuantity } = useCart();
    const [products, setProducts] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<SortOption>("relevance");
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    useEffect(() => {
        const fetchMonitors = async () => {
            try {
                setIsLoading(true);
                setError(null);

                const response = await fetch(
                    `${buildApiUrl("products")}?category=monitors&page=${page}&size=12&sortBy=${sortBy}`
                );

                if (!response.ok) {
                    throw new Error(`Request failed with status ${response.status}`);
                }

                const data = await response.json();
                // console.log("Monitors API response:", data);

                let serverProducts: ServerProduct[] = [];
                let totalPagesValue = 0;

                if (Array.isArray(data)) {
                    serverProducts = data as ServerProduct[];
                } else if (Array.isArray(data.content)) {
                    serverProducts = data.content as ServerProduct[];
                    totalPagesValue = data.totalPages || 0;
                } else {
                    console.error("Unexpected data format from /api/products:", data);
                }

                const items: Product[] = serverProducts.map((p) => {
                    const firstImage =
                        p.images && p.images.length > 0 ? p.images[0] : undefined;

                    return {
                        id: p.id,
                        name: p.name,
                        description: p.description ?? "",
                        price: p.priceCents / 100,
                        currency: p.currency ?? "EUR",
                        stock: p.stock ?? 0,
                        reservedStock: p.reservedStock ?? 0,
                        imageUrl: firstImage?.url ?? null,
                        imageAlt: firstImage?.alt ?? p.name,
                        brandName: p.brandName ?? null,
                        monitor: p.monitor ?? null,
                        averageRating: p.averageRating ?? 0,
                        ratingCount: p.ratingCount ?? 0,
                    };
                });

                setProducts(items);
                setTotalPages(totalPagesValue);
            } catch (err: unknown) {
                const message = err instanceof Error ? err.message : "Unknown error";
                setError(message);
            } finally {
                setIsLoading(false);
            }
        };

        fetchMonitors();
    }, [sortBy, page]);

    const handleSortChange = (newSort: SortOption) => {
        setSortBy(newSort);
        setPage(0); // Reset to first page when sorting changes
    };

    return (
        <main className="products-page monitors-page">
            <div className="products-header">
                <div className="page-header">
                    <h1>Monitors</h1>
                    <p className="page-subtitle">Discover our selection of high-quality displays</p>
                </div>
                <div className="sort-controls">
                    <label htmlFor="sort-select">Sort by:</label>
                    <select
                        id="sort-select"
                        value={sortBy}
                        onChange={(e) => handleSortChange(e.target.value as SortOption)}
                        className="sort-select"
                    >
                        <option value="relevance">Relevance</option>
                        <option value="price">Price: Low to High</option>
                        <option value="price-desc">Price: High to Low</option>
                        <option value="rating">Rating: Highest First</option>
                    </select>
                </div>
            </div>

            {isLoading && (
                <div className="loading-state">
                    <p>Loading monitors…</p>
                </div>
            )}

            {error && (
                <div className="error-message">
                    <p>Something went wrong while loading monitors: {error}</p>
                </div>
            )}

            {!isLoading && !error && products.length === 0 && (
                <div className="empty-state">
                    <p>No monitors found.</p>
                </div>
            )}

            <section className="products-grid">
                {products.map((product) => (
                    <article 
                        key={product.id} 
                        className="product-card monitor-card"
                        onClick={() => navigate(`/products/${product.id}`)}
                    >
                        {product.imageUrl && (
                            <div className="product-image-wrapper">
                                <img
                                    src={product.imageUrl}
                                    alt={product.imageAlt}
                                    className="product-image"
                                />
                            </div>
                        )}

                        <div className="product-body">
                            {product.brandName && (
                                <div className="product-brand">{product.brandName}</div>
                            )}
                            <h2 className="product-name">{product.name}</h2>

                            {product.description && (
                                <p className="product-description">{product.description}</p>
                            )}

                            {product.ratingCount > 0 && (
                                <div className="product-rating">
                                    {formatRating(product.averageRating, product.ratingCount)}
                                </div>
                                // 
                            )}

                            {product.monitor && (
                                <div className="monitor-specs">
                                    <div className="spec-row">
                                        <span className="spec-label">Size:</span>
                                        <span className="spec-value">
                                            {formatSize(product.monitor.sizeInches)}
                                        </span>
                                    </div>
                                    <div className="spec-row">
                                        <span className="spec-label">Resolution:</span>
                                        <span className="spec-value">
                                            {formatResolution(
                                                product.monitor.resolutionWidth,
                                                product.monitor.resolutionHeight
                                            )}
                                        </span>
                                    </div>
                                    <div className="spec-row">
                                        <span className="spec-label">Refresh Rate:</span>
                                        <span className="spec-value">
                                            {product.monitor.refreshRateHz
                                                ? `${product.monitor.refreshRateHz} Hz`
                                                : "N/A"}
                                        </span>
                                    </div>
                                    {product.monitor.panelType && (
                                        <div className="spec-row">
                                            <span className="spec-label">Panel:</span>
                                            <span className="spec-value">
                                                {product.monitor.panelType}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="product-footer">
                                <span className="product-price">
                                    {formatPrice(product.price, product.currency)}
                                </span>
                                {(() => {
                                    const inCart = getItemQuantity(product.id) > 0;
                                    return inCart ? (
                                        <button 
                                            type="button" 
                                            className="remove-from-cart-button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeItem(product.id);
                                            }}
                                        >
                                            Remove from cart
                                        </button>
                                    ) : (
                                        <button 
                                            type="button" 
                                            className="add-to-cart-button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const available = product.stock - product.reservedStock;
                                                if (available > 0) {
                                                    addItem({
                                                        id: product.id,
                                                        name: product.name,
                                                        price: product.price,
                                                        currency: product.currency,
                                                        imageUrl: product.imageUrl,
                                                        imageAlt: product.imageAlt,
                                                        stock: available,
                                                    });
                                                }
                                            }}
                                            disabled={product.stock - product.reservedStock <= 0}
                                        >
                                            {product.stock - product.reservedStock > 0 ? "Add to cart" : "Out of Stock"}
                                        </button>
                                    );
                                })()}
                            </div>
                        </div>
                    </article>
                ))}
            </section>

            {totalPages > 1 && (
                <div className="pagination">
                    <button
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                        disabled={page === 0}
                        className="pagination-button"
                    >
                        Previous
                    </button>
                    <span className="pagination-info">
                        Page {page + 1} of {totalPages}
                    </span>
                    <button
                        onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                        disabled={page >= totalPages - 1}
                        className="pagination-button"
                    >
                        Next
                    </button>
                </div>
            )}
        </main>
    );
};

export default MonitorsPage;
