import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { buildApiUrl } from "../utils/apiConfig";
import "./CheckoutCancelPage.css";

const CheckoutCancelPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    // const [cancellingSession, setCancellingSession] = useState(false);
    const [isCanceling, setIsCanceling] = useState(false);
    const [hasCanceled, setHasCanceled] = useState(false);

    useEffect(() => {
        const cancelOrder = async () => {
            let sessionId = searchParams.get('session_id');
            
            if (!sessionId) {
                sessionId = sessionStorage.getItem('stripe_session_id');
            }

            // If we have  a session ID, cancel the order
            if (sessionId && !hasCanceled) {
                setIsCanceling(true);
                try {
                    const response = await fetch(buildApiUrl(`orders/cancel?sessionId=${encodeURIComponent(sessionId)}`), {
                        method: 'POST',
                    });

                    if (response.ok) {
                        setHasCanceled(true);
                        // Clean up sessionStorage
                        sessionStorage.removeItem('stripe_session_id');
                    } else {
                        console.log('Order cancel request completed with status:', response.status);
                    }
                } catch (error) {
                    console.error('Error canceling order:', error);
                } finally {
                    setIsCanceling(false);
                }
            }
        };

        cancelOrder();
    }, [searchParams, hasCanceled]);

    return (
        <main className="checkout-cancel-page">
            <div className="cancel-container">
                <h1>Payment Cancelled</h1>
                <p>Your payment was cancelled. No charges have been made.</p>
                {isCanceling && <p className="canceling-message">Processing cancellation...</p>}
                <div className="button-group">
                    <button
                        className="back-to-cart-button"
                        onClick={() => navigate("/cart")}
                    >
                        Back to Cart
                    </button>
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

export default CheckoutCancelPage;
