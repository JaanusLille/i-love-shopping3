import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import "./OrderManagementPage.css";

// type OrderStatus = "PENDING_PAYMENT" | "PAID" | "PROCESSED" | "CANCELED" | "EXPIRED";
type OrderStatus = "PENDING_PAYMENT" | "PAID" | "PROCESSED" | "DELIVERED" | "CANCELED" | "EXPIRED";

interface OrderListItem {
    id: number;
    orderAccessToken: string;
    totalCents: number;
    currency: string;
    status: OrderStatus;
    createdAt: string;
    processedAt: string | null;
    itemCount: number;
}

interface OrderListResponse {
    orders: OrderListItem[];
    totalPages: number;
    totalElements: number;
    currentPage: number;
    pageSize: number;
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
    { value: "", label: "All statuses" },
    { value: "PENDING_PAYMENT", label: "Pending Payment" },
    { value: "PAID", label: "Paid" },
    { value: "PROCESSED", label: "Processed/Shipped" },
    { value: "DELIVERED", label: "Delivered" },
    { value: "CANCELED", label: "Canceled" },
    { value: "EXPIRED", label: "Expired" },
];

const formatPrice = (cents: number, currency: string) =>
    `${(cents / 100).toFixed(2)} ${currency}`;

const formatDate = (dateStr: string) => {
    try {
        return new Date(dateStr).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return dateStr;
    }
};

const statusLabel = (s: OrderStatus) =>
    s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const OrderManagementPage: React.FC = () => {
    const navigate = useNavigate();
    const { isAuthenticated, accessToken, refreshAccessToken } = useAuth();
    const [orders, setOrders] = useState<OrderListResponse | null>(null);
    const [loading, setLoading] = useState(true);
    // const [isError, setIsError] = useState<string | null>(null);
    // const [sort, setSort] = useState<string>("asc");
    const [error, setError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<string>("");
    const [sortBy] = useState<string>("totalCents");
    const [sortDir, setSortDir] = useState<string>("desc");
    const [page, setPage] = useState(0);
    const pageSize = 10;
    // console.log(pageSize);

    useEffect(() => {
        if (!isAuthenticated) {
            // console.log(isAuthenticated);
            navigate("/login");
            return;
        }
        fetchOrders();
    }, [isAuthenticated, navigate, statusFilter, sortDir, page]);

    const fetchOrders = async () => {
        setLoading(true);
        setError(null);
        try {
            let token = accessToken;
            if (!token) token = await refreshAccessToken();
            if (!token) throw new Error("Not authenticated");

            const params = new URLSearchParams({
                page: String(page),
                size: String(pageSize),
                sortBy,
                sortDir,
            });
            if (statusFilter) params.set("status", statusFilter);

            const url = buildApiUrl(`orders?${params.toString()}`);
            const headers: HeadersInit = {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            };

            const response = await apiClient(url, {
                method: "GET",
                headers,
            });

            if (response.status === 401) {
                const newToken = await refreshAccessToken();
                if (newToken) {
                    const retry = await apiClient(url, {
                        // method: "POST",
                        method: "GET",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${newToken}`,
                        },
                    });
                    if (!retry.ok) throw new Error("Failed to load orders");
                    const data = await retry.json();
                    // console.log(date);
                    setOrders(data);
                } else {
                    navigate("/login");
                }
                return;
            }

            if (!response.ok) throw new Error("Failed to load orders");
            const data = await response.json();
            setOrders(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load orders");
        } finally {
            setLoading(false);
        }
    };
    // console.log(isAuthenticated);
    if (!isAuthenticated) return null;

    return (
        <main className="order-management-page">
            <div className="order-management-container">
                <div className="order-management-header">
                    <h1>My Orders</h1>
                    <p>View and manage your order history</p>
                </div>

                {error && (
                    <div className="error-message">
                        <p>{error}</p>
                        {/* <button onClick={orders} className="retry-button"> */}
                        <button onClick={fetchOrders} className="retry-button">
                            Retry
                        </button>
                    </div>
                )}

                <div className="order-filters">
                    <div className="filter-group">
                        <label htmlFor="status-filter">Status</label>
                        <select
                            id="status-filter"
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(0);
                            }}
                        >
                            {STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value || "all"} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="filter-group">
                        <label htmlFor="sort-by">Sort by Total</label>
                        <select
                            id="sort-by"
                            value={sortDir}
                            onChange={(e) => {
                                setSortDir(e.target.value);
                                setPage(0);
                            }}
                        >
                            <option value="desc">Highest total first</option>
                            <option value="asc">Lowest total first</option>
                        </select>
                    </div>
                    <div className="filter-group">
                        <label htmlFor="sort-dir">Sort by Date</label>
                        <select
                            id="sort-dir"
                            value={sortDir}
                            onChange={(e) => {
                                setSortDir(e.target.value);
                                setPage(0);
                            }}
                        >
                            <option value="desc">Newest first</option>
                            <option value="asc">Oldest first</option>
                        </select>
                    </div>
                </div>















                {loading ? (
                    <div className="loading">Loading orders...</div>
                ) : orders && orders.orders.length > 0 ? (
                    <>
                        <div className="order-list">
                            {orders.orders.map((order) => (
                                <div
                                    key={order.id}
                                    className="order-card"
                                    onClick={() =>
                                        navigate(`/orders/${order.id}`)
                                    }
                                >
                                    <div className="order-card-main">
                                        <div className="order-id">
                                            Order #{order.id}
                                        </div>
                                        <div className="order-meta">
                                            <span
                                                className={`status-badge status-${order.status.toLowerCase()}`}
                                            >
                                                {statusLabel(order.status)}
                                            </span>
                                            <span className="order-date">
                                                {formatDate(order.createdAt)}
                                            </span>
                                        </div>
                                        <div className="order-summary">
                                            {order.itemCount} item
                                            {order.itemCount !== 1 ? "s" : ""}{" "}
                                            · {formatPrice(order.totalCents, order.currency)}
                                        </div>
                                    </div>
                                    <div className="order-card-arrow">→</div>
                                </div>
                            ))}
                        </div>

                        {orders.totalPages > 1 && (
                            <div className="pagination">
                                <button
                                    disabled={page === 0}
                                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                                >
                                    Previous
                                </button>
                                <span>
                                    Page {orders.currentPage + 1} of{" "}
                                    {orders.totalPages}
                                </span>
                                <button
                                    disabled={page >= orders.totalPages - 1}
                                    onClick={() =>
                                        setPage((p) =>
                                            Math.min(orders.totalPages - 1, p + 1)
                                        )
                                    }
                                >
                                    Next
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="empty-state">
                        <p>You have no orders yet.</p>
                        <button
                            className="shop-button"
                            onClick={() => navigate("/products")}
                        >
                            Browse Products
                        </button>
                    </div>
                )}















            </div>
        </main>
    );
};

export default OrderManagementPage;
