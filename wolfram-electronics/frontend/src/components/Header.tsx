import React, { useEffect, useState, useRef, useCallback } from "react";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { buildApiUrl } from "../utils/apiConfig";
import QuantityControls from "./QuantityControls";
import "./Header.css";

const formatPrice = (price: number, currency: string) =>
    `${price.toFixed(2)} ${currency}`;

const MAX_PREVIEW_ITEMS = 4;

interface ProductSuggestion {
    id: number;
    name: string;
    slug: string;
    brandName: string | null;
    categoryName: string | null;
    priceCents: number;
    currency: string;
    imageUrl: string | null;
}

const Header: React.FC = () => {
    const [searchParams] = useSearchParams();
    const [searchTerm, setSearchTerm] = useState("");
    const navigate = useNavigate();

    const [suggestions, setSuggestions] = useState<ProductSuggestion[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const searchWrapperRef = useRef<HTMLDivElement>(null);

    // Sync search input with URL when navigating to /products?search=...
    useEffect(() => {
        const urlSearch = searchParams.get("search");
        setSearchTerm(urlSearch ?? "");
        setShowSuggestions(false);
    }, [searchParams]);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);

        const trimmed = searchTerm.trim();
        if (trimmed.length < 2) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        debounceRef.current = setTimeout(async () => {
            try {
                const res = await fetch(
                    buildApiUrl(`products/suggestions?q=${encodeURIComponent(trimmed)}&limit=6`)
                );
                if (res.ok) {
                    const data: ProductSuggestion[] = await res.json();
                    setSuggestions(data);
                    setShowSuggestions(data.length > 0);
                    setHighlightedIndex(-1);
                }
            } catch {
                // silently ignore network errors for suggestions
            }
        }, 300);

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [searchTerm]);

    // Close suggestions when clicking outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleSuggestionClick = (slug: string) => {
        setShowSuggestions(false);
        navigate(`/products/${slug}`);
    };

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!showSuggestions || suggestions.length === 0) return;

        if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlightedIndex((prev) =>
                prev < suggestions.length - 1 ? prev + 1 : 0
            );
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlightedIndex((prev) =>
                prev > 0 ? prev - 1 : suggestions.length - 1
            );
        } else if (e.key === "Enter" && highlightedIndex >= 0) {
            e.preventDefault();
            handleSuggestionClick(suggestions[highlightedIndex].slug);
        } else if (e.key === "Escape") {
            setShowSuggestions(false);
        }
    };

    const { items, getTotalItems, getTotalPrice, clearCart } = useCart();
    const { user, logout, isAuthenticated } = useAuth();
    const cartItemCount = getTotalItems();

    const [cartPreviewOpen, setCartPreviewOpen] = useState(false);
    const [isHoverPreviewEnabled, setIsHoverPreviewEnabled] = useState(false);
    const cartPreviewTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
            setIsHoverPreviewEnabled(false);
            return;
        }

        const mediaQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
        const handleChange = () => {
            const enabled = mediaQuery.matches;
            setIsHoverPreviewEnabled(enabled);
            if (!enabled) {
                if (cartPreviewTimeout.current) {
                    clearTimeout(cartPreviewTimeout.current);
                    cartPreviewTimeout.current = null;
                }
                setCartPreviewOpen(false);
            }
        };

        handleChange();

        if (typeof mediaQuery.addEventListener === "function") {
            mediaQuery.addEventListener("change", handleChange);
            return () => mediaQuery.removeEventListener("change", handleChange);
        }

        mediaQuery.addListener(handleChange);
        return () => mediaQuery.removeListener(handleChange);
    }, []);

    const openCartPreview = useCallback(() => {
        if (!isHoverPreviewEnabled) return;
        if (cartPreviewTimeout.current) {
            clearTimeout(cartPreviewTimeout.current);
            cartPreviewTimeout.current = null;
        }
        setCartPreviewOpen(true);
    }, [isHoverPreviewEnabled]);

    const closeCartPreview = useCallback(() => {
        if (!isHoverPreviewEnabled) {
            setCartPreviewOpen(false);
            return;
        }
        cartPreviewTimeout.current = setTimeout(() => {
            setCartPreviewOpen(false);
        }, 200);
    }, [isHoverPreviewEnabled]);

    const handleLogout = () => {
        logout();
        navigate("/");
    };

    const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmed = searchTerm.trim();
        // Must laters wire this up to a proper search page when ready
        // If it ever getz ready
        // Ennem oleks vaja luua backend entity
        if (trimmed) {
            navigate(`/products?search=${encodeURIComponent(trimmed)}`);
        } else {
            navigate("/products");
        }
    };

    return (
        <header className="header">
            {/* Row 1 */}
            <div className="header-top">
                <NavLink to="/" className="logo">
                {/* Logo mark of Wolfram Electronics::  */}
                    <span className="logo-mark">⚡</span>
                    <span className="logo-text">Wolfram Electronics</span>
                    <span className="logo-mark">⚡</span>
                </NavLink>

                <div className="header-top-right">
                    {isAuthenticated && user && (
                        <div className="user-info">
                            You are logged in as <strong>{user.firstName} {user.lastName}</strong>
                        </div>
                    )}

                    <select
                        className="language-select"
                        defaultValue="en"
                        aria-label="Choose language"
                    >
                        <option value="et">EST</option>
                        <option value="en">ENG</option>
                    </select>

                    <div className="search-form-wrapper" ref={searchWrapperRef}>
                        <form className="search-form" onSubmit={handleSearchSubmit}>
                            <input
                                type="text"
                                placeholder="Search products"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                                onKeyDown={handleSearchKeyDown}
                                autoComplete="off"
                            />
                            <button type="submit">Search</button>
                        </form>

                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="search-suggestions">
                                {suggestions.map((s, idx) => (
                                    <li
                                        key={s.id}
                                        className={idx === highlightedIndex ? "suggestion-highlighted" : ""}
                                        onMouseDown={() => handleSuggestionClick(s.slug)}
                                        onMouseEnter={() => setHighlightedIndex(idx)}
                                    >
                                        {s.imageUrl ? (
                                            <img src={s.imageUrl} alt={s.name} />
                                        ) : (
                                            <div className="suggestion-no-image">
                                                <span>No img</span>
                                            </div>
                                        )}
                                        <div className="suggestion-info">
                                            <span className="suggestion-name">{s.name}</span>
                                            <span className="suggestion-meta">
                                                {s.brandName && <>{s.brandName} · </>}
                                                {(s.priceCents / 100).toFixed(2)} {s.currency}
                                            </span>
                                        </div>
                                    </li>
                                ))}
                                <li
                                    className="suggestion-view-all"
                                    onMouseDown={() => {
                                        setShowSuggestions(false);
                                        const trimmed = searchTerm.trim();
                                        if (trimmed) {
                                            navigate(`/products?search=${encodeURIComponent(trimmed)}`);
                                        }
                                    }}
                                >
                                    View all results for &ldquo;{searchTerm.trim()}&rdquo;
                                </li>
                            </ul>
                        )}
                    </div>

                    {isAuthenticated ? (
                        <>
                            <button
                                className="orders-button"
                                type="button"
                                onClick={() => navigate("/order-management")}
                            >
                                My Orders
                            </button>
                            <button 
                                className="account-button" 
                                type="button"
                                    onClick={() => navigate("/account")}
                            >
                                Account
                            </button>
                            <button 
                                className="logout-button" 
                                type="button"
                                onClick={handleLogout}
                            >
                                Log out
                            </button>
                        </>
                        // <div/> account
                    ) : (
                        <button 
                            className="login-button" 
                            type="button"
                            onClick={() => navigate("/login")}
                        >
                            Log in
                        </button>
                    )}

                    <div
                        className="cart-wrapper"
                        onMouseEnter={isHoverPreviewEnabled ? openCartPreview : undefined}
                        onMouseLeave={isHoverPreviewEnabled ? closeCartPreview : undefined}
                    >
                        <button
                            className="cart-button"
                            type="button"
                            aria-label="Shopping cart"
                            onClick={() => navigate("/cart")}
                        >
                            🛒
                            {cartItemCount > 0 && (
                                <span className="cart-badge">{cartItemCount}</span>
                            )}
                        </button>

                        {isHoverPreviewEnabled && cartPreviewOpen && (
                            <div className="cart-preview">
                                {items.length === 0 ? (
                                    <p className="cart-preview-empty">Your cart is empty</p>
                                ) : (
                                    <>
                                        <ul className="cart-preview-list">
                                            {items.slice(0, MAX_PREVIEW_ITEMS).map((item) => (
                                                <li key={item.id} className="cart-preview-item">
                                                    {item.imageUrl ? (
                                                        <img
                                                            src={item.imageUrl}
                                                            alt={item.imageAlt || item.name}
                                                            className="cart-preview-thumb"
                                                        />
                                                    ) : (
                                                        <div className="cart-preview-thumb cart-preview-no-image">
                                                            <span>No img</span>
                                                        </div>
                                                    )}
                                                    <div className="cart-preview-details">
                                                        <span className="cart-preview-name">{item.name}</span>
                                                        <div className="cart-preview-qty-row">
                                                            <QuantityControls
                                                                productId={item.id}
                                                                stock={item.stock}
                                                                size="compact"
                                                            />
                                                            <span className="cart-preview-qty-price">
                                                                &times; {formatPrice(item.price, item.currency)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                        {items.length > MAX_PREVIEW_ITEMS && (
                                            <p className="cart-preview-more">
                                                +{items.length - MAX_PREVIEW_ITEMS} more item{items.length - MAX_PREVIEW_ITEMS > 1 ? "s" : ""}
                                            </p>
                                        )}
                                        <div className="cart-preview-footer">
                                            <span className="cart-preview-total">
                                                Subtotal: {formatPrice(getTotalPrice(), items[0]?.currency ?? "EUR")}
                                            </span>
                                            <button
                                                type="button"
                                                className="cart-preview-clear-btn"
                                                onClick={() => {
                                                    clearCart();
                                                }}
                                            >
                                                Clear Cart
                                            </button>
                                            <button
                                                type="button"
                                                className="cart-preview-view-btn"
                                                onClick={() => {
                                                    setCartPreviewOpen(false);
                                                    navigate("/cart");
                                                }}
                                            >
                                                View Cart
                                            </button>
                                            <button
                                                type="button"
                                                className="cart-preview-checkout-btn"
                                                // onClick={handleProceedToCheckout}
                                                onClick={() => {
                                                    setCartPreviewOpen(false);
                                                    // Checkout requires a fresh reserve call from cart.
                                                    navigate("/cart");
                                                }}
                                            >
                                                Checkout
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Row 2 */}
            <nav className="header-bottom">
                <ul className="menu">
                    <li className="menu-item dropdown">
                        <button className="menu-button" type="button">
                            Products ▾
                        </button>
                        <div className="dropdown-menu">
                            <NavLink to="/products">All Products</NavLink>
                            {/* <NavLink to="/products/laptops">Laptops</NavLink>
                            <NavLink to="/products/monitors">Monitors</NavLink>
                            <NavLink to="/products/desktops">Desktops</NavLink> */}
                            <NavLink to="/laptops">Laptops</NavLink>
                            <NavLink to="/monitors">Monitors</NavLink>
                            <NavLink to="/desktops">Desktops</NavLink>
                        </div>
                    </li>

                    <li className="menu-item dropdown">
                        <button className="menu-button" type="button">
                            Services ▾
                        </button>
                        <div className="dropdown-menu">
                            {/* <NavLink to="/services/transport">Transport</NavLink>
                            <NavLink to="/services/warranty">Warranty</NavLink> */}
                            <NavLink to="/transport">Transport</NavLink>
                            <NavLink to="/warranty">Warranty</NavLink>
                        </div>
                    </li>

                    <li className="menu-item">
                        <NavLink to="/gift-cards" className="menu-link">
                            Gift Cards
                        </NavLink>
                    </li>

                    <li className="menu-item">
                        <NavLink to="/best-deals" className="menu-link">
                            Best Deals
                        </NavLink>
                    </li>
                    <li className="menu-item">
                        <NavLink to="/contact" className="menu-link">
                            Contact
                        </NavLink>
                    </li>
                    <li className="menu-item">
                        <NavLink to="/about" className="menu-link">
                            About
                        </NavLink>
                    </li>
                </ul>
            </nav>
        </header>
    );
};

export default Header;
