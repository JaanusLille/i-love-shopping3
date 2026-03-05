import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import { isNetworkError, NETWORK_ERROR_MESSAGE } from "../utils/networkError";
import UnavailableItemsPopup from "../components/UnavailableItemsPopup";
import "./CartPage.css";

const CHECKOUT_ORDER_ID_KEY = "wolfram-checkout-order-id";

const formatPrice = (price: number, currency: string) =>
    `${price.toFixed(2)} ${currency}`;

const CartPage: React.FC = () => {
    const navigate = useNavigate();
    const {
        items,
        removeItem,
        updateQuantity,
        clearCart,
        getTotalPrice,
        getTotalItems,
    } = useCart();

    const [isReserving, setIsReserving] = useState(false);
    const [showUnavailablePopup, setShowUnavailablePopup] = useState(false);
    const [unavailableItems, setUnavailableItems] = useState<Array<{
        productId: number;
        productName: string;
        requestedQuantity: number;
        availableQuantity: number;
    }>>([]);
    const [allUnavailable, setAllUnavailable] = useState(false);
    const [reservedOrderId, setReservedOrderId] = useState<number | null>(null);

    const handleProceedToCheckout = async () => {
        if (items.length === 0) return;
        setIsReserving(true);
        try {
            const reserveItems = items.map((item) => ({
                productId: item.id,
                quantity: item.quantity,
                priceCents: Math.round(item.price * 100),
                currency: item.currency,
            }));
            const response = await apiClient(buildApiUrl("orders/reserve"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ items: reserveItems }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const msg = (errorData.message ?? errorData.error ?? "") || "Reserve failed";
                const isAllUnavailable =
                    response.status === 409 ||
                    msg.includes("All items") ||
                    msg.includes("no longer available");
                if (isAllUnavailable) {
                    setAllUnavailable(true);
                    setUnavailableItems(
                        items.map((item) => ({
                            productId: item.id,
                            productName: item.name,
                            requestedQuantity: item.quantity,
                            availableQuantity: 0,
                        }))
                    );
                    setShowUnavailablePopup(true);
                } else {
                    throw new Error(msg);
                }
                setIsReserving(false);
                return;
            }

            const data = await response.json();

            if (data.unavailableItems && data.unavailableItems.length > 0) {
                setAllUnavailable(false);
                setUnavailableItems(
                    data.unavailableItems.map((u: { productId: number; productName: string; requestedQuantity: number; availableQuantity: number }) => ({
                        productId: u.productId,
                        productName: u.productName,
                        requestedQuantity: u.requestedQuantity,
                        availableQuantity: u.availableQuantity,
                    }))
                );
                setReservedOrderId(data.orderId);
                setShowUnavailablePopup(true);
                setIsReserving(false);
                return;
            }

            const orderId = data.orderId as number;
            sessionStorage.setItem(CHECKOUT_ORDER_ID_KEY, String(orderId));
            navigate("/checkout", { state: { orderId } });
        } catch (error) {
            const message = isNetworkError(error)
                ? NETWORK_ERROR_MESSAGE
                : error instanceof Error
                  ? error.message
                  : "Could not reserve items. Please try again.";
            if (message === "Reserve failed") {
                setAllUnavailable(true);
                setUnavailableItems(
                    items.map((item) => ({
                        productId: item.id,
                        productName: item.name,
                        requestedQuantity: item.quantity,
                        availableQuantity: 0,
                    }))
                );
                setShowUnavailablePopup(true);
            } else {
                alert(message);
            }
        } finally {
            setIsReserving(false);
        }
    };

    const handleUnavailablePopupClose = () => {
        setShowUnavailablePopup(false);
        setReservedOrderId(null);
        if (allUnavailable) {
            clearCart().then(() => {
                navigate("/cart");
                window.location.reload();
            });
        }
    };

    const handleUnavailablePopupContinue = () => {
        if (reservedOrderId == null) return;
        for (const u of unavailableItems) {
            removeItem(u.productId);
        }
        setShowUnavailablePopup(false);
        sessionStorage.setItem(CHECKOUT_ORDER_ID_KEY, String(reservedOrderId));
        setReservedOrderId(null);
        navigate("/checkout", { state: { orderId: reservedOrderId } });
    };

    if (items.length === 0) {
        // console.log(items.length);
        return (
            <main className="cart-page">
                <div className="cart-header">
                    <h1>Shopping Cart</h1>
                </div>
                <div className="empty-cart">
                    <p>Your cart is empty</p>
                    <button
                        type="button"
                        className="continue-shopping-button"
                        onClick={() => navigate("/")}
                    >
                        Continue Shopping
                    </button>
                </div>
            </main>
        );
    }

    const totalPrice = getTotalPrice();
    // console.log(totalPrice);
    // console.log(getTotalPrice());
    const totalItems = getTotalItems();
    // console.log(totalItems);
    // console.log(getTotalItems());
    const currency = items[0]?.currency || "EUR";
    // console.log(currency);
    // console.log(items[0]?);
    // console.log(items[0]?.currency || "EUR");

    return (
        <main className="cart-page">
            {showUnavailablePopup && (
                <UnavailableItemsPopup
                    unavailableItems={unavailableItems}
                    onClose={handleUnavailablePopupClose}
                    onContinue={allUnavailable ? undefined : handleUnavailablePopupContinue}
                    allUnavailable={allUnavailable}
                />
            )}
            <div className="cart-header">
                <h1>Shopping Cart</h1>
                <button
                    type="button"
                    className="clear-cart-button"
                    onClick={clearCart}
                >
                    Clear Cart
                </button>
            </div>

            <div className="cart-content">
                <div className="cart-items">
                    {items.map((item) => (
                        <div key={item.id} className="cart-item">
                            {item.imageUrl && (
                                <div
                                    className="cart-item-image"
                                    onClick={() => navigate(`/products/${item.slug ?? item.id}`)}
                                >
                                    <img src={item.imageUrl} alt={item.imageAlt} />
                                </div>
                            )}

                            {/* Siia tuleb hiljem toote pilt lisada */}


                            <div className="cart-item-info">
                                <h3
                                    className="cart-item-name"
                                    onClick={() => navigate(`/products/${item.slug ?? item.id}`)}
                                >
                                    {item.name}
                                </h3>
                                <div className="cart-item-price">
                                    {formatPrice(item.price, item.currency)}
                                </div>
                            </div>

                            <div className="cart-item-quantity">
                                <button
                                    type="button"
                                    className="quantity-button"
                                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                    disabled={item.quantity <= 1}
                                >
                                    −
                                </button>
                                <span className="quantity-value">{item.quantity}</span>
                                <button
                                    type="button"
                                    className="quantity-button"
                                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                    disabled={item.quantity >= item.stock}
                                >
                                    +
                                </button>
                            </div>

                            <div className="cart-item-total">
                                {formatPrice(item.price * item.quantity, item.currency)}
                            </div>

                            <button
                                type="button"
                                className="remove-item-button"
                                onClick={() => removeItem(item.id)}
                                aria-label="Remove item"
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>

                <div className="cart-summary">
                    <h2>Order Summary</h2>
                    <div className="summary-row">
                        {/* <span>Items ({totalItems}):</span>
                        <span>{formatPrice(totalPrice, currency)}</span> */}
                        <span>Items:</span>
                        <span>{totalItems}</span>
                    </div>
                    <div className="summary-row total">
                        <span>Total:</span>
                        <span>{formatPrice(totalPrice, currency)}</span>
                    </div>
                    <button
                        type="button"
                        className="checkout-button"
                        onClick={handleProceedToCheckout}
                        disabled={isReserving}
                    >
                        {isReserving ? "Reserving…" : "Proceed to Checkout"}
                    </button>
                    <button
                        type="button"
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

export default CartPage;



