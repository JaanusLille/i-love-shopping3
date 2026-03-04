import React from "react";
import "./UnavailableItemsPopup.css";

interface UnavailableItem {
    // productId: Integer;
    productId: number;
    productName: string;
    requestedQuantity: number;
    availableQuantity: number;
}

interface UnavailableItemsPopupProps {
    unavailableItems: UnavailableItem[];
    onClose: () => void;
    onContinue?: () => void;
    allUnavailable?: boolean;
}

const UnavailableItemsPopup: React.FC<UnavailableItemsPopupProps> = ({
    unavailableItems,
    onClose,
    onContinue,
    allUnavailable = false,
}) => {
    return (
        <div className="popup-overlay" onClick={onClose}>
            <div className="popup-content" onClick={(e) => e.stopPropagation()}>
                <div className="popup-header">
                    <h2>
                        {allUnavailable
                            ? "We're sorry, but these items are no longer available"
                            : "Some items are no longer available"}
                    </h2>
                    <button className="popup-close" onClick={onClose}>
                        ×
                    </button>
                </div>
                <div className="popup-body">
                    {allUnavailable ? (
                        <p>The following items are no longer available:</p>
                    ) : (
                        <p>The following items are no longer available:</p>
                    )}
                    <ul className="unavailable-items-list">
                        {unavailableItems.map((item) => (
                            <li key={item.productId}>
                                <strong>{item.productName}</strong>
                                {item.availableQuantity > 0 && (
                                    <span className="available-info">
                                        {" "}
                                        (Available: {item.availableQuantity}, Requested: {item.requestedQuantity})
                                    </span>
                                )}
                                {item.availableQuantity === 0 && (
                                    <span className="out-of-stock"> (Out of Stock)</span>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="popup-footer">
                    {allUnavailable ? (
                        <button className="popup-button primary" onClick={onClose}>
                            Return to Cart
                        </button>
                    ) : (
                        <>
                            <button className="popup-button secondary" onClick={onClose}>
                                Cancel
                            </button>
                            <button className="popup-button primary" onClick={onContinue}>
                                Continue with Remaining Items
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default UnavailableItemsPopup;
