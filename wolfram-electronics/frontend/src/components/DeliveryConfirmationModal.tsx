
// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./DeliveryConfirmationModal.css";

interface OrderItem {
    productId: number;
    productName: string;
    quantity: number;
    priceCents: number;
    currency: string;
    lineTotalCents: number;
}

interface PendingOrder {
    id: number;
    totalCents: number;
    currency: string;
    createdAt: string;
    items: OrderItem[];
}

interface Props {
    orders: PendingOrder[];
    onConfirm: (orderId: number) => Promise<void>;
    onDismiss: () => void;
}

const formatPrice = (cents: number, currency: string) =>
    `${(cents / 100).toFixed(2)} ${currency}`;

const formatDate = (dateStr: string) => {
    try {
        return new Date(dateStr).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    } catch {
        return dateStr;
    }
};

const DeliveryConfirmationModal: React.FC<Props> = ({ orders, onConfirm, onDismiss }) => {
    const navigate = useNavigate();
    const [currentIndex, setCurrentIndex] = useState(0);
    const [showReviewPrompt, setShowReviewPrompt] = useState(false);
    const [confirmedOrderId, setConfirmedOrderId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);

    const order = orders[currentIndex];
    if (!order) return null;

    const A3 = async () => {
        setLoading(true);
        try {
            await onConfirm(order.id);
            setConfirmedOrderId(order.id);
            setShowReviewPrompt(true);
        } catch {
        } finally {
            setLoading(false);
        }
    };

    const MitteVeel = () => {
        if (currentIndex < orders.length - 1) {
            setCurrentIndex(currentIndex + 1);
            setShowReviewPrompt(false);
            setConfirmedOrderId(null);
        } else {
            onDismiss();
        }
    };

    const kirjuteReview = () => {
        onDismiss();
        if (confirmedOrderId) {
            navigate(`/orders/${confirmedOrderId}`);
        }
    };

    const EiAitähhhhh = () => {
        if (currentIndex < orders.length - 1) {
            setCurrentIndex(currentIndex + 1);
            setShowReviewPrompt(false);
            setConfirmedOrderId(null);
        } else {
            onDismiss();
        }
    };

    return (
        <div className="delivery-modal-overlay" onClick={onDismiss}>
            <div className="delivery-modal" onClick={(e) => e.stopPropagation()}>
                {!showReviewPrompt ? (









                    <>
                        <h2 className="delivery-modal-title">Have you received your order?</h2>
                        <div className="delivery-modal-order">
                            <div className="delivery-modal-order-header">
                                <span className="delivery-modal-order-id">Order #{order.id}</span>
                                <span className="delivery-modal-order-date">{formatDate(order.createdAt)}</span>
                            </div>
                            <div className="delivery-modal-items">
                                {order.items.map((item) => (
                                    <div key={item.productId} className="delivery-modal-item">
                                        <span className="delivery-modal-item-name">
                                            {item.productName} x{item.quantity}
                                        </span>
                                        <span className="delivery-modal-item-price">
                                            {formatPrice(item.lineTotalCents, item.currency)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="delivery-modal-total">
                                Total: {formatPrice(order.totalCents, order.currency)}
                            </div>
                        </div>
                        <div className="delivery-modal-actions">
                            <button
                                className="delivery-modal-btn delivery-modal-btn-primary"
                                onClick={A3}
                                disabled={loading}
                            >
                                {loading ? "Confirming..." : "Yes, I received it"}
                            </button>
                            <button
                                className="delivery-modal-btn delivery-modal-btn-secondary"
                                onClick={MitteVeel}
                            >
                                Not yet
                            </button>
                        </div>
                        {orders.length > 1 && (
                            <div className="delivery-modal-counter">
                                Order {currentIndex + 1} of {orders.length}
                            </div>
                        )}
                    </>



                ) : (

















                    <>
                        <h2 className="delivery-modal-title">Delivery confirmed!</h2>
                        <p className="delivery-modal-text">
                            Would you like to leave a review for the products in this order?
                        </p>
                        <div className="delivery-modal-actions">
                            <button
                                className="delivery-modal-btn delivery-modal-btn-primary"
                                onClick={kirjuteReview}
                            >
                                Yes, write a review
                            </button>
                            <button
                                className="delivery-modal-btn delivery-modal-btn-secondary"
                                onClick={EiAitähhhhh}
                            >
                                No, thanks
                            </button>
                        </div>
                    </>



                )}
            </div>
        </div>
    );
};

export default DeliveryConfirmationModal;
