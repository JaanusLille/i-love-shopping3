// WOLFRAM ELECTRONICS
// www.wolfram-electronics.ee
import React from "react";
import { useCart } from "../context/CartContext";
import "./QuantityControls.css";

interface QuantityControlsProps {
    productId: number;
    stock: number;
    size?: "compact" | "default" | "large";
}

const QuantityControls: React.FC<QuantityControlsProps> = ({ productId, stock, size = "default" }) => {
    const { getItemQuantity, updateQuantity } = useCart();
    const quantity = getItemQuantity(productId);

    if (quantity <= 0) return null;

    return (
        <div
            className={`qty-controls qty-controls-${size}`}
            onClick={(e) => e.stopPropagation()}
        >
            <button
                type="button"
                className="qty-btn"
                onClick={() => updateQuantity(productId, quantity - 1)}
            >
                −
            </button>
            <span className="qty-val">{quantity}</span>
            <button
                type="button"
                className="qty-btn"
                onClick={() => updateQuantity(productId, quantity + 1)}
                disabled={quantity >= stock}
            >
                +
            </button>
        </div>
    );
};

export default QuantityControls;
