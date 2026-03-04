import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { buildApiUrl } from "../utils/apiConfig";
import "./LaptopsPage.css";

// Shape coming FROM backend
interface ServerImage {
    url: string;
    alt: string;
    sortOrder: number;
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
    averageRating?: number | null;
    ratingCount?: number | null;
    // ...other fields (sku, laptop, etc.) exist but we dont need them yet
}

// Shape used INSIDE UI
export interface Product {
    id: number;
    name: string;
    description?: string | null;
    price: number;          // in main currency units (EUR)
    currency: string;
    stock: number;
    reservedStock: number;
    imageUrl: string | null;
    imageAlt: string;
    averageRating: number;
    ratingCount: number;
}

type SortOption = "relevance" | "price" | "price-desc" | "rating";

const formatPrice = (price: number, currency: string) =>
    `${price.toFixed(2)} ${currency}`;

const formatRating = (rating: number, count: number) => {
    if (count === 0) return "No ratings";
    return `${rating.toFixed(1)} ⭐ (${count})`;
};

const LaptopsPage: React.FC = () => {
    const navigate = useNavigate();
    const { addItem, removeItem, getItemQuantity } = useCart();
    const [products, setProducts] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<SortOption>("relevance");
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);

    useEffect(() => {
        const fetchLaptops = async () => {
            try {
                setIsLoading(true);
                setError(null);

                const response = await fetch(
                    `${buildApiUrl("products")}?category=laptops&page=${page}&size=12&sortBy=${sortBy}`
                );

                if (!response.ok) {
                    throw new Error(`Request failed with status ${response.status}`);
                }

                const data = await response.json();
                // console.log("Laptops API response:", data);

                let serverProducts: ServerProduct[] = [];
                let totalPagesValue = 0;

                if (Array.isArray(data)) {
                    // Just in case you ever switch to returning List<Product>
                    serverProducts = data as ServerProduct[];
                } else if (Array.isArray(data.content)) {
                    // Current case: Spring Page<Product> with { content: [...], totalPages: ... }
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
                        // Convert cents to euros (or whatever your main unit is)
                        price: p.priceCents / 100,
                        currency: p.currency ?? "EUR",
                        stock: p.stock ?? 0,
                        reservedStock: p.reservedStock ?? 0,
                        imageUrl: firstImage?.url ?? null,
                        imageAlt: firstImage?.alt ?? p.name,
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

        fetchLaptops();
    }, [sortBy, page]);

    const handleSortChange = (newSort: SortOption) => {
        setSortBy(newSort);
        setPage(0);
    };

    return (
        <main className="products-page">
            <div className="products-header">
                <h1>Laptops</h1>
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

            {isLoading && <p>Loading laptops…</p>}

            {error && (
                <p className="error-message">
                    Something went wrong while loading laptops: {error}
                </p>
            )}

            {!isLoading && !error && products.length === 0 && (
                <p>No laptops found.</p>
            )}

            <section className="products-grid">
                {products.map((product) => (
                    <article
                        key={product.id}
                        className="product-card"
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
                            <h2 className="product-name">{product.name}</h2>

                            {product.description && (
                                <p className="product-description">{product.description}</p>
                            )}

                            {product.ratingCount > 0 && (
                                <div className="product-rating">
                                    {formatRating(product.averageRating, product.ratingCount)}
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

            {/* See on vist viimane komponent */}
            {/* Sa pead panema siia inglise nimed  */}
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

export default LaptopsPage;
