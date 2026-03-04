import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import FacetFilter from "../components/FacetFilter";
import type { Facets, FacetFilters } from "../components/FacetFilter";
import { buildApiUrl } from "../utils/apiConfig";
import "./ProductsPage.css";

// backend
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

}

export interface Product {
    id: number;
    name: string;
    description?: string | null;
    price: number;
    currency: string;
    stock: number;
    reservedStock: number;
    imageUrl: string | null;
    imageAlt: string;
    averageRating: number;
    ratingCount: number;
}
// const SortOptions = 

type SortOption = "relevance" | "price" | "price-desc" | "rating";

const formatPrice = (price: number, currency: string) =>
    `${price.toFixed(2)} ${currency}`;

const formatRating = (rating: number, count: number) => {
    if (count === 0) return "No ratings";
    // Siia lisame tähe emoji
    // See teeb ssama välja kui et lisada .svg
    // ⭐ 
    return `${rating.toFixed(1)} ⭐ (${count})`;
};

const ProductsPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const searchFromUrl = searchParams.get("search")?.trim() ?? "";
    const { addItem, removeItem, getItemQuantity } = useCart();

    // Reset to page 0 when search term changes
    useEffect(() => {
        setPage(0);
    }, [searchFromUrl]);
    const [products, setProducts] = useState<Product[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState<SortOption>("relevance");
    // const [sortByPop, setSortByPop] = useState<SortOption>("popularity");
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [facets, setFacets] = useState<Facets>({
        brands: [],
        categories: [],
        minPriceCents: null,
        maxPriceCents: null,
    });
    const [filters, setFilters] = useState<FacetFilters>({
        brands: [],
        categories: [],
        minPriceCents: null,
        maxPriceCents: null,
    });


    // Võtame populaarsuse ära


    useEffect(() => {
        const fetchProducts = async () => {
            try {
                setIsLoading(true);
                setError(null);

                // Query parameetrid: 
                const params = new URLSearchParams();
                params.append("page", page.toString());
                params.append("size", "12");
                params.append("sortBy", sortBy);

                if (searchFromUrl) {
                    params.append("search", searchFromUrl);
                }
                if (filters.brands.length > 0) {
                    filters.brands.forEach(brand => params.append("brands", brand));
                }
                if (filters.categories.length > 0) {
                    filters.categories.forEach(category => params.append("categories", category));
                }
                if (filters.minPriceCents !== null) {
                    params.append("minPriceCents", filters.minPriceCents.toString());
                }
                if (filters.maxPriceCents !== null) {
                    params.append("maxPriceCents", filters.maxPriceCents.toString());
                }

                const response = await fetch(
                    `${buildApiUrl("products/search")}?${params.toString()}`
                    // Docker Update
                );

                if (!response.ok) {
                    throw new Error(`Request failed with status ${response.status}`);
                }

                const data = await response.json();
                // console.log("Faceted search API response:", data);

                let serverProducts: ServerProduct[] = [];
                let totalPagesValue = 0;

                if (data.products && Array.isArray(data.products.content)) {
                    serverProducts = data.products.content as ServerProduct[];
                    totalPagesValue = data.products.totalPages || 0;
                } else if (Array.isArray(data.content)) {
                    // Fallback to old format
                    serverProducts = data.content as ServerProduct[];
                    totalPagesValue = data.totalPages || 0;
                } else {
                    console.error("Unexpected data format from /api/products/search:", data);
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
                        averageRating: p.averageRating ?? 0,
                        ratingCount: p.ratingCount ?? 0,
                    };
                });

                setProducts(items);
                setTotalPages(totalPagesValue);

                if (data.facets) {
                    setFacets({
                        brands: data.facets.brands || [],
                        categories: data.facets.categories || [],
                        minPriceCents: data.facets.minPriceCents,
                        maxPriceCents: data.facets.maxPriceCents,
                    });
                }
            } catch (err: unknown) {
                const message = err instanceof Error ? err.message : "Unknown error";
                setError(message);
            } finally {
                setIsLoading(false);
            }
        };

        fetchProducts();
    }, [sortBy, page, filters, searchFromUrl]);

    const handleSortChange = (newSort: SortOption) => {
        setSortBy(newSort);
        setPage(0);
    };

    const handleFiltersChange = (newFilters: FacetFilters) => {
        setFilters(newFilters);
        setPage(0); 
    };

    return (
        <main className="products-page">
            <div className="products-header">
                <h1>All Products</h1>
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

            <div className="products-content">
                <FacetFilter
                    facets={facets}
                    filters={filters}
                    onFiltersChange={handleFiltersChange}
                />

                {isLoading && <p>Loading products</p>}

                {error && (
                    <p className="error-message">
                        Something went wrong while loading products: {error}
                    </p>
                )}

                {!isLoading && !error && products.length === 0 && (
                    <p>No products found.</p>
                )}
                {/* Kas see koht vajab veel error sõnumeid?  */}

                <section className="products-grid-wrapper">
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
            </div>
        </main>
    );
};

export default ProductsPage;
