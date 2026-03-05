// Wolfram Electronics
// www.wolfram-electronics.ee
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import "./CheckoutSuccessPage.css";

const CHECKOUT_ORDER_ID_KEY = "wolfram-checkout-order-id";

interface OrderItemDetail {
    productId: number;
    productName: string;
    quantity: number;
    currency: string;
    lineTotalCents: number;
}

interface OrderDetail {
    id: number;
    totalCents: number;
    currency: string;
    createdAt: string;
    processedAt: string | null;
    deliveryMethod: string | null;
    items: OrderItemDetail[];
}




const HIND = (cents: number, currency: string) =>
    `${(cents / 100).toFixed(2)} ${currency}`;

// Peab lisama funktsiooni Päevade formatideerimiseks
const KK = (dateStr: string) => {
    try {
        return new Date(dateStr).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    } catch {
        return dateStr;
    }
};

const addBusinessDays = (start: Date, days: number) => {
    const d = new Date(start);
    let added = 0;
    while (added < days) {
        d.setDate(d.getDate() + 1);
        const day = d.getDay();
        if (day !== 0 && day !== 6) {
            added += 1;
        }
    }
    return d;
};

const deliveryLabel = (deliveryMethod: string | null) => {
    if (deliveryMethod === "parcel-machine") return "Parcel Machine";
    if (deliveryMethod === "courier") return "Courier";
    return "Standard Delivery";
};

const estimateDeliveryRange = (order: OrderDetail) => {
    const baseDate = new Date(order.processedAt ?? order.createdAt);
    if (Number.isNaN(baseDate.getTime())) {
        return null;
    }

    const [minDays, maxDays] =
        order.deliveryMethod === "parcel-machine" ? [1, 3] : [2, 5];
    const earliest = addBusinessDays(baseDate, minDays);
    const latest = addBusinessDays(baseDate, maxDays);
    return `${KK(earliest.toISOString())} - ${KK(latest.toISOString())}`;
};

// Stripe sessioooni võti on nüüd korralikult implementeeritud

const CheckoutSuccessPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const sessionId = searchParams.get("session_id");
    const orderIdParam = searchParams.get("order_id");
    const orderToken = searchParams.get("order_token");
    const { clearCart } = useCart();
    const { isAuthenticated } = useAuth();
    const hasClearedCart = useRef(false);
    const [order, setOrder] = useState<OrderDetail | null>(null);
    const [orderLoading, setOrderLoading] = useState(false);
    const [orderError, setOrderError] = useState<string | null>(null);

    const orderId = useMemo(() => {
        if (!orderIdParam) return null;
        const parsed = Number(orderIdParam);
        return Number.isFinite(parsed) ? parsed : null;
    }, [orderIdParam]);

    useEffect(() => {
        if (sessionId && !hasClearedCart.current) {
            console.log("Payment successful for session:", sessionId);
            sessionStorage.removeItem(CHECKOUT_ORDER_ID_KEY);
            sessionStorage.removeItem("stripe_session_id");
            
            (async () => {
                try {
                    await clearCart();
                    console.log("Cart cleared successfully");
                } catch (error: unknown) {
                    console.error("Error clearing cart:", error);
                }
            })();
            hasClearedCart.current = true;
        }
    }, [sessionId]); 










    useEffect(() => {
        let mounted = true;
        const fetchOrder = async () => {
            const shouldFetchById = isAuthenticated && orderId != null;
            const shouldFetchByToken = !shouldFetchById && !!orderToken;

            if (!shouldFetchById && !shouldFetchByToken) {
                if (mounted) {
                    setOrder(null);
                    setOrderError(null);
                    setOrderLoading(false);
                }
                return;
            }

            setOrderLoading(true);
            setOrderError(null);
            try {
                const url = shouldFetchById
                    ? buildApiUrl(`orders/${orderId}`)
                    : buildApiUrl(`orders/by-token?token=${encodeURIComponent(orderToken!)}`);
                const response = shouldFetchById
                    ? await apiClient(url, {
                        method: "GET",
                        headers: { "Content-Type": "application/json" },
                    })
                    : await fetch(url);

                if (!response.ok) {
                    throw new Error("Could not load order confirmation details.");
                }
                const data = await response.json();
                if (mounted) {
                    setOrder(data);
                }
            } catch (error) {
                if (mounted) {
                    const message = error instanceof Error ? error.message : "Could not load order details.";
                    setOrderError(message);
                }
            } finally {
                if (mounted) {
                    setOrderLoading(false);
                }
            }
        };

        fetchOrder();
        return () => {
            mounted = false;
        };
    }, [isAuthenticated, orderId, orderToken]);

    const estimatedDelivery = order ? estimateDeliveryRange(order) : null;














    return (
        <main className="checkout-success-page">
            <div className="success-container">
                <div className="success-icon">✓</div>
                <h1>Order Placed Successfully!</h1>
                <p>Thank you for your purchase. Your order has been confirmed.</p>


















                {orderLoading && (
                    <p className="confirmation-loading">Loading your order confirmation...</p>
                )}

                {order && (
                    <section className="confirmation-summary">
                        <h2>Order confirmation</h2>
                        <div className="confirmation-row">
                            <span>Reference number</span>
                            <strong>Order #{order.id}</strong>
                        </div>
                        <div className="confirmation-row">
                            <span>Delivery method</span>
                            <strong>{deliveryLabel(order.deliveryMethod)}</strong>
                        </div>
                        <div className="confirmation-row">
                            <span>Estimated delivery</span>
                            <strong>{estimatedDelivery ?? "To be confirmed"}</strong>
                        </div>
                        <div className="confirmation-items">
                            {order.items.map((item) => (
                                <div key={item.productId} className="confirmation-item">
                                    <span>{item.productName} x{item.quantity}</span>
                                    <strong>{HIND(item.lineTotalCents, item.currency)}</strong>
                                </div>
                            ))}
                        </div>
                        <div className="confirmation-total">
                            <span>Total</span>
                            <strong>{HIND(order.totalCents, order.currency)}</strong>
                        </div>
                    </section>
                )}

                {orderError && <p className="confirmation-error">{orderError}</p>}












                <div className="success-actions">
                    {isAuthenticated && (
                        <button
                            className="view-orders-button"
                            onClick={() => navigate("/order-management")}
                        >
                            View All My Orders
                        </button>
                    )}
                    <button
                        className="continue-shopping-button"
                        onClick={() => navigate("/")}
                    >
                        Continue Shopping
                    </button>
                </div>
            </div>
        </main>
    );
};

export default CheckoutSuccessPage;
