import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import QuantityControls from "../components/QuantityControls";
import { buildApiUrl } from "../utils/apiConfig";
import "../styles/product-common.css";

// Shape coming FROM backend
interface ServerImage {
  url: string;
  alt: string;
  sortOrder: number;
}

interface ServerProduct {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  priceCents: number;
  currency: string;
  stock: number;
  reservedStock?: number;
  images?: ServerImage[];
  brandName?: string | null;
  averageRating?: number | null;
  ratingCount?: number | null;
}

// Shape used INSIDE UI
export interface Product {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  price: number;
  currency: string;
  stock: number;
  reservedStock: number;
  imageUrl: string | null;
  imageAlt: string;
  brandName: string | null;
  averageRating: number;
  ratingCount: number;
}

type SortOption = "relevance" | "price" | "price-desc" | "rating" | "rating-asc";
type ViewMode = "grid" | "list";

const formatPrice = (price: number, currency: string) =>
  `${price.toFixed(2)} ${currency}`;

const formatRating = (rating: number, count: number) => {
  // console.log("⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐");
  // Miks tähed rohelisekd ei lähe? 
  if (count === 0) return "No ratings";
  return `${rating.toFixed(1)} ⭐ (${count})`;
};
// ⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐
// ⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐
// ⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐
// ⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐

const DesktopsPage: React.FC = () => {
  const navigate = useNavigate();
  const { addItem, getItemQuantity } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("relevance");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const PAGE_SIZE_OPTIONS = [12, 24, 48];
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    const fetchDesktops = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await fetch(
          `${buildApiUrl("products")}?category=desktops&page=${page}&size=${pageSize}&sortBy=${sortBy}`
        );

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json();
        // console.log("Desktops API response:", data);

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
            slug: p.slug,
            description: p.description ?? "",
            price: p.priceCents / 100,
            // eurod. mitte sendid. 
            currency: p.currency ?? "EUR",
            stock: p.stock ?? 0,
            reservedStock: p.reservedStock ?? 0,
            imageUrl: firstImage?.url ?? null,
            imageAlt: firstImage?.alt ?? p.name,
            brandName: p.brandName ?? null,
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

    fetchDesktops();
  }, [sortBy, page, pageSize]);

  const handleSortChange = (newSort: SortOption) => {
    setSortBy(newSort);
    setPage(0);
  };

  return (
    <main className="products-page">
      <div className="products-header">











        <div className="page-header">
          <h1>Desktops</h1>
          <p className="page-subtitle">Explore our desktop computer collection</p>
        </div>
        <div className="products-header-right">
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
              <option value="rating-asc">Rating: Lowest First</option>
            </select>
          </div>
          <div className="sort-controls">
            <label htmlFor="view-select">View:</label>
            <select
              id="view-select"
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as ViewMode)}
              className="sort-select"
            >
              <option value="grid">Grid</option>
              <option value="list">List</option>
            </select>
          </div>








        </div>
      </div>

      {isLoading && <p>Loading desktops…</p>}

      {error && (
        <p className="error-message">
          Something went wrong while loading desktops: {error}
        </p>
      )}

      {!isLoading && !error && products.length === 0 && (
        <p>No desktops found.</p>
      )}

      <section className={viewMode === "grid" ? "products-grid" : "products-list"}>
        {products.map((product) => (
          <article
            key={product.id}
            className={`product-card${viewMode === "list" ? " product-card--list" : ""}`}
            onClick={() => navigate(`/products/${product.slug}`)}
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

              {/* Siia lisada reitingud */}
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







                  const quantity = getItemQuantity(product.id);
                  const available = product.stock - product.reservedStock;
                  return quantity > 0 ? (
                    <QuantityControls
                      productId={product.id}
                      stock={available}
                    />






                  ) : (
                    <button
                      type="button"
                      className="add-to-cart-button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (available > 0) {
                          addItem({
                            id: product.id,
                            name: product.name,
                            slug: product.slug,
                            price: product.price,
                            currency: product.currency,
                            imageUrl: product.imageUrl,
                            imageAlt: product.imageAlt,
                            stock: available,
                          });
                        }
                      }}
                      disabled={available <= 0}
                    >
                      {available > 0 ? "Add to cart" : "Out of Stock"}
                    </button>
                  );
                })()}
              </div>
            </div>
          </article>
        ))}
      </section>

      {totalPages > 0 && (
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





          <div className="pagination-size-selector">
            <label htmlFor="page-size-select">Show:</label>
            <select
              id="page-size-select"
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
              className="page-size-select"
            >
              {PAGE_SIZE_OPTIONS.map(s => <option key={s} value={s}>{s} per page</option>)}
            </select>
          </div>


          
        </div>
      )}
    </main>
  );
};

export default DesktopsPage;
