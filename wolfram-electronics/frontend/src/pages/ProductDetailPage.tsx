import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import QuantityControls from "../components/QuantityControls";
import ReviewSection from "../components/ReviewSection";
import { buildApiUrl } from "../utils/apiConfig";
import "./ProductDetailPage.css";

//  Here we can see the product details: 
// 

interface ProductImage {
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

interface LaptopDetails {
    ramGb?: number | null;
    storageGb?: number | null;
    displayWidthMm?: number | null;
    displayHeightMm?: number | null;
}

interface DesktopDetails {
    cpuModel?: string | null;
    ramGb?: number | null;
    storageGb?: number | null;
    gpuModel?: string | null;
    psuWattage?: number | null;
    formFactor?: string | null;
}

interface ProductDetail {
    id: number;
    sku: string;
    name: string;
    slug: string;
    description?: string | null;
    priceCents: number;
    currency: string;
    stock: number;
    reservedStock?: number;
    brandName?: string | null;
    categoryName?: string | null;
    images: ProductImage[];
    averageRating?: number;
    ratingCount?: number;
    weightGrams?: number | null;
    lengthMm?: number | null;
    widthMm?: number | null;
    heightMm?: number | null;
    weightLb?: number | null;
    lengthInches?: number | null;
    widthInches?: number | null;
    heightInches?: number | null;
    monitor?: MonitorDetails | null;
    laptop?: LaptopDetails | null;
    desktop?: DesktopDetails | null;
}
















interface ProductRecommendation {
    id: number;
    name: string;
    slug: string;
    brandName?: string | null;
    categoryName?: string | null;
    priceCents: number;
    currency: string;
    imageUrl?: string | null;
}














const formatPrice = (price: number, currency: string) =>
    `${price.toFixed(2)} ${currency}`;

const formatResolution = (width?: number | null, height?: number | null): string => {
    if (!width || !height) return "N/A";
    return `${width} × ${height}`;
};

const formatSize = (sizeInches?: number | null): string => {
    if (!sizeInches) return "N/A";
    return `${sizeInches}"`;
};

const formatDimensions = (length?: number | null, width?: number | null, height?: number | null): string => {
    const parts = [length, width, height].filter(d => d != null);
    if (parts.length === 0) return "N/A";
    return `${parts.join(" × ")} mm`;
};

const ProductDetailPage: React.FC = () => {
    const { slug } = useParams<{ slug: string }>();
    const navigate = useNavigate();
    const { addItem, removeItem, getItemQuantity } = useCart();
    const [product, setProduct] = useState<ProductDetail | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedImageIndex, setSelectedImageIndex] = useState(0);
    const [recommendations, setRecommendations] = useState<ProductRecommendation[]>([]);
    const [isRecommendationsLoading, setIsRecommendationsLoading] = useState(false);
    const [recommendationsError, setRecommendationsError] = useState<string | null>(null);

    useEffect(() => {
        const fetchProduct = async () => {
            // console.log(id);
            if (!slug) {
                setError("Product not found");
                return;
            }

            try {
                setIsLoading(true);
                setError(null);

                const response = await fetch(
                    buildApiUrl(`products/${slug}`)
                );

                if (!response.ok) {
                    if (response.status === 404) {
                        throw new Error("Product not found");
                    }
                    throw new Error(`Request failed with status ${response.status}`);
                }

                const data: ProductDetail = await response.json();
                setProduct(data);
            } catch (err: unknown) {
                const message = err instanceof Error ? err.message : "Unknown error";
                setError(message);
            } finally {
                setIsLoading(false);
            }
        };

        fetchProduct();
    }, [slug]);













    useEffect(() => {
        const fetchRecommendations = async () => {
            if (!slug) {
                setRecommendations([]);
                return;
            }

            try {
                setIsRecommendationsLoading(true);
                setRecommendationsError(null);

                const response = await fetch(
                    buildApiUrl(`products/${slug}/recommendations?limit=6`)
                );

                if (!response.ok) {
                    throw new Error(`Request failed with status ${response.status}`);
                }

                const data: ProductRecommendation[] = await response.json();
                setRecommendations(Array.isArray(data) ? data : []);
            } catch (err: unknown) {
                const message = err instanceof Error ? err.message : "Unknown error";
                setRecommendationsError(message);
                setRecommendations([]);
            } finally {
                setIsRecommendationsLoading(false);
            }
        };

        fetchRecommendations();
    }, [slug]);












    if (isLoading) {
        return (
            <main className="product-detail-page">
                <div className="loading-state">
                    <p>Loading product details…</p>
                </div>
            </main>
        );
    }

    if (error) {
        return (
            <main className="product-detail-page">
                <div className="error-state">
                    <p>{error}</p>
                    <button onClick={() => navigate(-1)} className="back-button">
                        Go Back
                    </button>
                </div>
            </main>
        );
    }

    if (!product) {
        return null;
    }

    const mainImage = product.images.length > 0 
        ? product.images[selectedImageIndex] 
        : null;
    // console.log(mainImage);
    const price = product.priceCents / 100;
    // console.log(price);

    return (
        <main className="product-detail-page">
            <button onClick={() => navigate(-1)} className="back-button">
                ← Back
            </button>

            <div className="product-detail-container">
                {/* Image Gallery */}
                <div className="product-images">
                    {mainImage ? (
                        <div className="main-image-wrapper">
                            <img
                                src={mainImage.url}
                                alt={mainImage.alt || product.name}
                                className="main-image"
                            />
                        </div>
                    ) : (
                        <div className="main-image-wrapper no-image">
                            <span>No image available</span>
                        </div>
                    )}

                    {product.images.length > 1 && (
                        <div className="image-thumbnails">
                            {product.images.map((img, index) => (
                                <button
                                    key={index}
                                    type="button"
                                    className={`thumbnail ${selectedImageIndex === index ? "active" : ""}`}
                                    onClick={() => setSelectedImageIndex(index)}
                                >
                                    <img src={img.url} alt={img.alt || product.name} />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Product Info */}
                <div className="product-info">
                    {product.brandName && (
                        <div className="product-brand">{product.brandName}</div>
                    )}

                    <h1 className="product-title">{product.name}</h1>

                    {product.sku && (
                        <div className="product-sku">SKU: {product.sku}</div>
                    )}

                    <div className="product-price-section">
                        <span className="product-price">
                            {formatPrice(price, product.currency)}
                        </span>
                        {(() => {
                            const available = product.stock - (product.reservedStock ?? 0);
                            return available > 0 ? (
                                <span className="stock-status in-stock">
                                    In Stock ({available} available)
                                </span>
                            ) : (
                                <span className="stock-status out-of-stock">
                                    Out of Stock
                                </span>
                            );
                        })()}
                    </div>

                    {product.description && (
                        <div className="product-description">
                            <h2>Description</h2>
                            <p>{product.description}</p>
                        </div>
                    )}

                    {/* Category-specific Details */}
                    {product.monitor && (
                        <div className="product-specs">
                            <h2>Monitor Specifications</h2>
                            <div className="specs-grid">
                                <div className="spec-item">
                                    <span className="spec-label">Screen Size:</span>
                                    <span className="spec-value">
                                        {formatSize(product.monitor.sizeInches)}
                                    </span>
                                </div>
                                <div className="spec-item">
                                    <span className="spec-label">Resolution:</span>
                                    <span className="spec-value">
                                        {formatResolution(
                                            product.monitor.resolutionWidth,
                                            product.monitor.resolutionHeight
                                        )}
                                    </span>
                                </div>
                                <div className="spec-item">
                                    <span className="spec-label">Refresh Rate:</span>
                                    <span className="spec-value">
                                        {product.monitor.refreshRateHz
                                            ? `${product.monitor.refreshRateHz} Hz`
                                            : "N/A"}
                                    </span>
                                </div>
                                {product.monitor.panelType && (
                                    <div className="spec-item">
                                        <span className="spec-label">Panel Type:</span>
                                        <span className="spec-value">
                                            {product.monitor.panelType}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {product.laptop && (
                        <div className="product-specs">
                            <h2>Laptop Specifications</h2>
                            <div className="specs-grid">
                                {product.laptop.ramGb && (
                                    <div className="spec-item">
                                        <span className="spec-label">RAM:</span>
                                        <span className="spec-value">
                                            {product.laptop.ramGb} GB
                                        </span>
                                    </div>
                                )}
                                {product.laptop.storageGb && (
                                    <div className="spec-item">
                                        <span className="spec-label">Storage:</span>
                                        <span className="spec-value">
                                            {product.laptop.storageGb} GB
                                        </span>
                                    </div>
                                )}
                                {product.laptop.displayWidthMm && product.laptop.displayHeightMm && (
                                    <div className="spec-item">
                                        <span className="spec-label">Display Size:</span>
                                        <span className="spec-value">
                                            {formatResolution(
                                                product.laptop.displayWidthMm,
                                                product.laptop.displayHeightMm
                                            )} mm
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {product.desktop && (
                        <div className="product-specs">
                            <h2>Desktop Specifications</h2>
                            <div className="specs-grid">
                                {product.desktop.cpuModel && (
                                    <div className="spec-item">
                                        <span className="spec-label">CPU:</span>
                                        <span className="spec-value">
                                            {product.desktop.cpuModel}
                                        </span>
                                    </div>
                                )}
                                {product.desktop.ramGb && (
                                    <div className="spec-item">
                                        <span className="spec-label">RAM:</span>
                                        <span className="spec-value">
                                            {product.desktop.ramGb} GB
                                        </span>
                                    </div>
                                )}
                                {product.desktop.storageGb && (
                                    <div className="spec-item">
                                        <span className="spec-label">Storage:</span>
                                        <span className="spec-value">
                                            {product.desktop.storageGb} GB
                                        </span>
                                    </div>
                                )}
                                {product.desktop.gpuModel && (
                                    <div className="spec-item">
                                        <span className="spec-label">GPU:</span>
                                        <span className="spec-value">
                                            {product.desktop.gpuModel}
                                        </span>
                                    </div>
                                )}
                                {product.desktop.psuWattage && (
                                    <div className="spec-item">
                                        <span className="spec-label">PSU:</span>
                                        <span className="spec-value">
                                            {product.desktop.psuWattage} W
                                        </span>
                                    </div>
                                )}
                                {product.desktop.formFactor && (
                                    <div className="spec-item">
                                        <span className="spec-label">Form Factor:</span>
                                        <span className="spec-value">
                                            {product.desktop.formFactor}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Physical Dimensions */}
                    {(product.lengthMm || product.widthMm || product.heightMm || product.weightGrams) && (
                        <div className="product-specs">
                            <h2>Physical Specifications</h2>
                            <div className="specs-grid">
                                {(product.lengthMm || product.widthMm || product.heightMm) && (
                                    <div className="spec-item">
                                        <span className="spec-label">Dimensions:</span>
                                        <span className="spec-value">
                                            {formatDimensions(
                                                product.lengthMm,
                                                product.widthMm,
                                                product.heightMm
                                            )}
                                        </span>
                                    </div>
                                )}
                                {product.weightGrams && (
                                    <div className="spec-item">
                                        <span className="spec-label">Weight:</span>
                                        <span className="spec-value">
                                            {product.weightGrams} g
                                            {product.weightLb && ` (${product.weightLb.toFixed(2)} lbs)`}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Add to Cart Section */}
                    <div className="product-actions">
                        {(() => {
                            const quantity = getItemQuantity(product.id);
                            const firstImage = product.images.length > 0 
                                ? product.images[0] 
                                : null;
                            
                            const available = product.stock - (product.reservedStock ?? 0);
                            return quantity > 0 ? (









                                <>
                                    <QuantityControls
                                        productId={product.id}
                                        stock={available}
                                        size="large"
                                    />
                                    <button
                                        type="button"
                                        className="remove-from-cart-button-large"
                                        onClick={() => {
                                            removeItem(product.id);
                                        }}
                                    >
                                        Remove from Cart
                                    </button>
                                </>










                            ) : (
                                <button
                                    type="button"
                                    className="add-to-cart-button-large"
                                    disabled={available <= 0}
                                    onClick={() => {
                                        if (available > 0) {
                                            addItem({
                                                id: product.id,
                                                name: product.name,
                                                slug: product.slug,
                                                price: price,
                                                currency: product.currency,
                                                imageUrl: firstImage?.url ?? null,
                                                imageAlt: firstImage?.alt ?? product.name,
                                                stock: available,
                                            });
                                        }
                                    }}
                                >
                                    {available > 0 ? "Add to Cart" : "Out of Stock"}
                                </button>
                            );
                        })()}
                    </div>
                </div>
            </div>













            <section className="recommended-products-section">
                <h2>Recommended Products</h2>

                {isRecommendationsLoading && (
                    <p className="recommended-products-message">Loading recommendations...</p>
                )}

                {!isRecommendationsLoading && recommendationsError && (
                    <p className="recommended-products-message">
                        Could not load recommendations right now.
                    </p>
                )}

                {!isRecommendationsLoading && !recommendationsError && recommendations.length === 0 && (
                    <p className="recommended-products-message">No recommendations available.</p>
                )}

                {!isRecommendationsLoading && recommendations.length > 0 && (
                    <div className="recommended-products-grid">
                        {recommendations.map((item) => (
                            <article
                                key={item.id}
                                className="recommended-product-card"
                                onClick={() => navigate(`/products/${item.slug}`)}
                            >
                                <div className="recommended-product-image-wrapper">
                                    {item.imageUrl ? (
                                        <img
                                            src={item.imageUrl}
                                            alt={item.name}
                                            className="recommended-product-image"
                                        />
                                    ) : (
                                        <div className="recommended-product-no-image">No image</div>
                                    )}
                                </div>
                                <div className="recommended-product-body">
                                    {item.brandName && (
                                        <div className="recommended-product-brand">{item.brandName}</div>
                                    )}
                                    <h3 className="recommended-product-name">{item.name}</h3>
                                    {item.categoryName && (
                                        <div className="recommended-product-category">{item.categoryName}</div>
                                    )}
                                    <div className="recommended-product-footer">
                                        <span className="recommended-product-price">
                                            {formatPrice(item.priceCents / 100, item.currency)}
                                        </span>
                                        <button
                                            type="button"
                                            className="recommended-product-view-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                navigate(`/products/${item.slug}`);
                                            }}
                                        >
                                            View
                                        </button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {/* Reviews Section */}
            <ReviewSection productSlug={product.slug} productId={product.id} />









            
        </main>
    );
};

export default ProductDetailPage;

