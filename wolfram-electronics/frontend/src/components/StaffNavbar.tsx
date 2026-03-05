// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./StaffNavbar.css";

// Seda lehte näeb vaid staffff
const STAFF_NAV_ITEMS = [
    { path: "/staff/staff-management",    label: "Staff Management",    roles: ["ADMIN"] },
    { path: "/staff/customer-management", label: "Customer Management", roles: ["ADMIN", "CUSTOMER_MANAGER"] },
    { path: "/staff/product-management",  label: "Product Management",  roles: ["ADMIN", "PRODUCT_MANAGER"] },
    { path: "/staff/order-management",    label: "Order Management",    roles: ["ADMIN", "ORDER_MANAGER"] },
    { path: "/staff/review-management",   label: "Review Management",   roles: ["ADMIN", "REVIEW_MANAGER"] },
    { path: "/staff/sales-management",    label: "Sales",               roles: ["ADMIN", "SALES"] },
    { path: "/staff/support-management",  label: "Support",             roles: ["ADMIN", "SUPPORT"] },
];

// 
const STAFF_ROLES = ["ADMIN", "CUSTOMER_MANAGER", "PRODUCT_MANAGER", "ORDER_MANAGER", "REVIEW_MANAGER", "SALES", "SUPPORT"];

const StaffNavbar: React.FC = () => {
    const { user } = useAuth();

    if (!user || !STAFF_ROLES.includes(user.role)) {
        return null;
    }

    const visibleItems = STAFF_NAV_ITEMS.filter(item => item.roles.includes(user.role));

    if (visibleItems.length === 0) {
        return null;
    }









    return (
        <nav className="staff-navbar">
            <div className="staff-navbar-inner">
                <span className="staff-navbar-label">Staff Panel</span>
                <ul className="staff-navbar-links">
                    {visibleItems.map(item => (
                        <li key={item.path}>
                            <NavLink
                                to={item.path}
                                className={({ isActive }) =>
                                    `staff-nav-link ${isActive ? "active" : ""}`
                                }
                            >
                                {item.label}
                            </NavLink>
                        </li>
                    ))}
                </ul>
            </div>
        </nav>
    );
};

export default StaffNavbar;
