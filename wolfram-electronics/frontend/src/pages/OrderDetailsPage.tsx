import React, { useState, useEffect } from "react";
import { useNavigate, useParams, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import "./OrderDetailsPage.css";

type OrderStatus = "PENDING_PAYMENT" | "PAID" | "PROCESSED" | "DELIVERED" | "CANCELED" | "EXPIRED";

interface OrderItemDetail {
    productId: number;
    productName: string;
    productSlug: string;
    quantity: number;
    priceCents: number;
    currency: string;
    lineTotalCents: number;
}

interface OrderDetail {
    id: number;
    orderAccessToken: string;
    totalCents: number;
    currency: string;
    status: OrderStatus;
    paymentStatus: string;
    createdAt: string;
    updatedAt: string;
    processedAt: string | null;
    deliveredAt: string | null;
    customerConfirmedDelivery: boolean;
    customerFirstName: string;
    customerLastName: string;
    customerEmail: string;
    customerPhone: string | null;
    shippingAddress: string | null;
    shippingPostalIndex: string | null;
    deliveryMethod: string | null;
    parcelMachine: string | null;
    cancelable: boolean;
    items: OrderItemDetail[];
}

const formatPrice = (cents: number, currency: string) =>
    `${(cents / 100).toFixed(2)} ${currency}`;

const formatDate = (dateStr: string) => {
    try {
        return new Date(dateStr).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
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

const OrderDetailsPage: React.FC = () => {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token");
    const { accessToken, refreshAccessToken } = useAuth();

    // const [orderId, setOrderId] = useState<OrderDetail | null>(null);
    // const [loadingId, setLoadingId] = useState(true);
    const [order, setOrder] = useState<OrderDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [canceling, setCanceling] = useState(false);

    const isTokenView = !!token && !id;
    const isAccountView = !!id;

    useEffect(() => {
        if (isTokenView) {
            fetchOrderByToken();
        } else if (isAccountView) {
            fetchOrderById();
        } else if (!token && !id) {
            setError("Invalid order link");
            setLoading(false);
        }
    }, [id, token, isTokenView, isAccountView]);

    const fetchOrderByToken = async () => {
        if (!token) return;
        setLoading(true);
        setError(null);
        try {
            const response = await fetch(
                buildApiUrl(`orders/by-token?token=${encodeURIComponent(token)}`)
            );
            if (!response.ok) throw new Error("Order not found");
            const data = await response.json();
            setOrder(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Order not found");
        } finally {
            setLoading(false);
        }
    };

    const fetchOrderById = async () => {
        if (!id) return;
        setLoading(true);
        setError(null);
        try {
            let authToken = accessToken;
            if (!authToken) authToken = await refreshAccessToken();
            if (!authToken) {
                navigate("/login");
                return;
            }

            const response = await apiClient(buildApiUrl(`orders/${id}`), {
                method: "GET",
                headers: { "Content-Type": "application/json" },
            });

            if (response.status === 401) {
                const newToken = await refreshAccessToken();
                if (newToken) {
                    const retry = await apiClient(buildApiUrl(`orders/${id}`), {
                        method: "GET",
                        headers: { "Content-Type": "application/json" },
                    });
                    if (!retry.ok) throw new Error("Order not found");
                    const data = await retry.json();
                    setOrder(data);
                } else {
                    navigate("/login");
                }
                return;
            }

            if (!response.ok) throw new Error("Order not found");
            const data = await response.json();
            setOrder(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Order not found");
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = async () => {
        if (!order || !order.cancelable) return;
        if (!confirm("Are you sure you want to cancel this order? A refund will be processed."))
            return;

        setCanceling(true);
        setError(null);
        try {
            if (isTokenView) {
                const url = buildApiUrl(
                    `orders/by-token/cancel?token=${encodeURIComponent(order.orderAccessToken)}`
                );
                const response = await fetch(url, { method: "POST" });
                if (!response.ok) throw new Error("Failed to cancel order");
            } else {
                const response = await apiClient(
                    buildApiUrl(`orders/${order.id}/cancel`),
                    { method: "POST" }
                );
                if (!response.ok) throw new Error("Failed to cancel order");
            }
            setOrder((prev) =>
                prev ? { ...prev, status: "CANCELED" as OrderStatus, cancelable: false } : null
            );
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to cancel");
        } finally {
            setCanceling(false);
        }
    };

    if (loading) {
        return (
            <main className="order-details-page">
                <div className="order-details-container">
                    <div className="loading">Loading order...</div>
                </div>
            </main>
        );
    }

    if (error && !order) {
        return (
            <main className="order-details-page">
                <div className="order-details-container">
                    <div className="error-message">
                        <p>{error}</p>
                        <button
                            onClick={() =>
                                isTokenView ? fetchOrderByToken() : navigate("/order-management")
                            }
                        >
                            {isTokenView ? "Retry" : "Back to My Orders"}
                        </button>
                    </div>
                </div>
            </main>
        );
    }

    if (!order) return null;

    return (
        <main className="order-details-page">
            <div className="order-details-container">
                <div className="order-details-header">
                    <h1>Order #{order.id}</h1>
                    <span
                        className={`status-badge status-${order.status.toLowerCase()}`}
                    >
                        {statusLabel(order.status)}
                    </span>
                </div>

                {error && (
                    <div className="error-message">
                        <p>{error}</p>
                    </div>
                )}

                <div className="order-detail-section">
                    <h2>Order Details</h2>
                    <div className="detail-grid">
                        <div className="detail-row">
                            <span className="detail-label">Order Date</span>
                            <span className="detail-value">
                                {formatDate(order.createdAt)}
                            </span>
                        </div>
                        {order.processedAt && (
                            <div className="detail-row">
                                <span className="detail-label">Processed/Shipped</span>
                                <span className="detail-value">
                                    {formatDate(order.processedAt)}
                                </span>
                            </div>
                        )}




                        {order.deliveredAt && (
                            <div className="detail-row">
                                <span className="detail-label">Delivered</span>
                                <span className="detail-value">
                                    {formatDate(order.deliveredAt)}
                                </span>
                            </div>
                        )}




                        {order.status === "CANCELED" && (
                            <div className="detail-row">
                                <span className="detail-label">Cancelled</span>
                                <span className="detail-value">
                                    {formatDate(order.updatedAt)}
                                </span>
                            </div>
                        )}
                        <div className="detail-row">
                            <span className="detail-label">Total</span>
                            <span className="detail-value">
                                {formatPrice(order.totalCents, order.currency)}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="order-detail-section">
                    <h2>Items</h2>
                    <div className="items-list">
                        {order.items.map((item) => (
                            <div key={item.productId} className="item-row">
                                <div className="item-info">
                                    <span className="item-name">
                                        {item.productName} × {item.quantity}
                                    </span>
                                    <span className="item-price">
                                        {formatPrice(item.priceCents, item.currency)} each
                                    </span>
                                </div>



                                <div className="item-right">
                                    <span className="item-total">
                                        {formatPrice(item.lineTotalCents, item.currency)}
                                    </span>
                                    {order.customerConfirmedDelivery && isAccountView && (
                                        <Link
                                            to={`/products/${item.productSlug}`}
                                            className="write-review-link"
                                        >
                                            Write a review
                                        </Link>
                                    )}
                                </div>






                                
                            </div>
                        ))}
                    </div>
                </div>

                <div className="order-detail-section">
                    <h2>Shipping</h2>
                    <div className="detail-grid">
                        <div className="detail-row">
                            <span className="detail-label">Name</span>
                            <span className="detail-value">
                                {order.customerFirstName} {order.customerLastName}
                            </span>
                        </div>
                        <div className="detail-row">
                            <span className="detail-label">Email</span>
                            <span className="detail-value">{order.customerEmail}</span>
                        </div>
                        {order.shippingAddress && (
                            <div className="detail-row">
                                <span className="detail-label">Address</span>
                                <span className="detail-value">
                                    {order.shippingAddress}
                                    {order.shippingPostalIndex &&
                                        ` (${order.shippingPostalIndex})`}
                                </span>
                            </div>
                        )}
                        {order.deliveryMethod && (
                            <div className="detail-row">
                                <span className="detail-label">Delivery</span>
                                <span className="detail-value">
                                    {order.deliveryMethod}
                                    {order.parcelMachine && ` - ${order.parcelMachine}`}
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {order.cancelable && (
                    <div className="order-actions">
                        <button
                            className="cancel-order-button"
                            onClick={handleCancel}
                            disabled={canceling}
                        >
                            {canceling ? "Canceling..." : "Cancel Order"}
                        </button>
                        <p className="cancel-note">
                            You can cancel this order before it is processed. A full refund will be issued.
                        </p>
                    </div>
                )}

                <div className="back-link">
                    <button
                        className="back-button"
                        onClick={() =>
                            isAccountView
                                ? navigate("/order-management")
                                : navigate("/")
                        }
                    >
                        ← {isAccountView ? "Back to My Orders" : "Back to Home"}
                    </button>
                </div>
            </div>
        </main>
    );
};

export default OrderDetailsPage;
