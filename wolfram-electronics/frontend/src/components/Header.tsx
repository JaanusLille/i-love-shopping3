import React, { useEffect, useState } from "react";
import { NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import "./Header.css";

const Header: React.FC = () => {
    const [searchParams] = useSearchParams();
    const [searchTerm, setSearchTerm] = useState("");
    const navigate = useNavigate();

    // Sync search input with URL when navigating to /products?search=...
    useEffect(() => {
        const urlSearch = searchParams.get("search");
        setSearchTerm(urlSearch ?? "");
    }, [searchParams]);
    const { getTotalItems } = useCart();
    const { user, logout, isAuthenticated } = useAuth();
    const cartItemCount = getTotalItems();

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
                <NavLink to="/" end className="logo">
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

                    <form className="search-form" onSubmit={handleSearchSubmit}>
                        <input
                            type="text"
                            placeholder="Search products"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        <button type="submit">Search</button>
                    </form>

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
                </ul>
            </nav>
        </header>
    );
};

export default Header;
