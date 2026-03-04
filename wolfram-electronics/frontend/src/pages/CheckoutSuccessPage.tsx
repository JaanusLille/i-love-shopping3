import React, { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import "./CheckoutSuccessPage.css";

const CheckoutSuccessPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const sessionId = searchParams.get("session_id");
    const { clearCart } = useCart();
    const { isAuthenticated } = useAuth();
    const hasClearedCart = useRef(false);

    useEffect(() => {
        if (sessionId && !hasClearedCart.current) {
            console.log("Payment successful for session:", sessionId);
            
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

    return (
        <main className="checkout-success-page">
            <div className="success-container">
                <div className="success-icon">✓</div>
                <h1>Order Placed Successfully!</h1>
                <p>Thank you for your purchase. Your order has been confirmed.</p>
                {sessionId && (
                    <p className="session-id">Session ID: {sessionId}</p>
                )}
                <div className="success-actions">
                    {isAuthenticated && (
                        <button
                            className="view-orders-button"
                            onClick={() => navigate("/order-management")}
                        >
                            View My Orders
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
