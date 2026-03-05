// import React from "react";
import React, { createContext, useContext, useState, useEffect, useRef, type ReactNode, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { apiClient } from "../utils/apiClient";
import { buildApiUrl } from "../utils/apiConfig";
import { getTotalPrice as calcTotalPrice, getTotalItems as calcTotalItems } from "../utils/cartCalculations";

export interface CartItem {
    id: number;
    cartItemId?: number;
    name: string;
    slug?: string;
    price: number;
    currency: string;
    imageUrl: string | null;
    imageAlt: string;
    quantity: number;
    stock: number;
}

interface CartContextType {
    items: CartItem[];
    addItem: (item: Omit<CartItem, "quantity">) => void;
    removeItem: (id: number) => void;
    updateQuantity: (id: number, quantity: number) => void;
    clearCart: () => Promise<void>;
    getTotalPrice: () => number;
    getTotalItems: () => number;
    getItemQuantity: (id: number) => number;
    isLoading: boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "wolfram-electronics-cart";

// manages the shopping cart state
export const CartProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { pathname } = useLocation();
    const { isAuthenticated, user, accessToken } = useAuth();
    const [items, setItems] = useState<CartItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);
    const prevAuthStateRef = useRef<boolean | null>(null); 
    // Start as null, will be set on first run
    const loadCartRef = useRef<(() => Promise<void>) | undefined>(undefined);
    const hasHandledLogoutRef = useRef(false);
    // When true, next loadCart completion must not overwrite state (e.g. after clear on success page)
    const skipNextLoadRef = useRef(false);

    // Load cart from backend when authentificated, or from localStorage when not
    const loadCart = useCallback(async () => {
        // For authenticated users, ensure we have an access token AND refresh token before loading
        const refreshToken = localStorage.getItem("wolfram-electronics-refresh-token");
        if (isAuthenticated && user && accessToken && refreshToken) {
            // console.log("Loading from backend, user:", user.id);
            // Load from backend
            setIsLoading(true);
            try {
                const localCartStr = localStorage.getItem(CART_STORAGE_KEY);
                const localCart: CartItem[] = localCartStr ? JSON.parse(localCartStr) : [];

                const response = await apiClient(buildApiUrl("cart"), {
                    method: "GET",
                });

                if (response.ok) {
                    const data = await response.json();
                    const mappedItems: CartItem[] = data.items.map((item: any) => ({
                        id: item.productId,
                        cartItemId: item.id,
                        name: item.productName,
                        price: item.priceCents / 100,
                        currency: item.currency,
                        imageUrl: item.imageUrl,
                        imageAlt: item.imageAlt,
                        quantity: item.quantity,
                        stock: item.stock,
                    }));

                    let finalItems = mappedItems;
                    if (localCart.length > 0) {
                        // console.log("Merging", localCart.length, "items from localStorage with backend cart");
                        let needsReload = false;
                        for (const localItem of localCart) {
                            const existingItem = mappedItems.find((item) => item.id === localItem.id);
                            if (!existingItem) {
                                // Item only in localStorage, add it to backend
                                // console.log("Adding item from localStorage to backend:", localItem.id);
                                try {
                                    const mergeResponse = await apiClient(buildApiUrl("cart/items"), {
                                        method: "POST",
                                        headers: {
                                            "Content-Type": "application/json",
                                        },
                                        body: JSON.stringify({
                                            productId: localItem.id,
                                            quantity: localItem.quantity,
                                        }),
                                    });
                                    if (mergeResponse.ok) {
                                        needsReload = true;
                                    } else {
                                        // console.error("Failed to merge item, status:", mergeResponse.status);
                                    }
                                } catch (error) {
                                    // console.error("Error merging cart item from localStorage:", error);
                                }
                            } else {
                                // console.log("Item already in backend cart, skipping merge:", localItem.id);
                            }
                        }
                        
                        // Reload cart after merging
                        if (needsReload) {
                            // console.log("Reloading cart after merge");
                            const reloadResponse = await apiClient(buildApiUrl("cart"), {
                                method: "GET",
                            });
                            if (reloadResponse.ok) {
                                const reloadData = await reloadResponse.json();
                                finalItems = reloadData.items.map((item: any) => ({
                                    id: item.productId,
                                    cartItemId: item.id,
                                    name: item.productName,
                                    price: item.priceCents / 100,
                                    currency: item.currency,
                                    imageUrl: item.imageUrl,
                                    imageAlt: item.imageAlt,
                                    quantity: item.quantity,
                                    stock: item.stock,
                                }));
                            }
                        }
                        // Clear localStorage after merge attempt (success or failure)
                        // console.log("Clearing localStorage after merge");
                        localStorage.removeItem(CART_STORAGE_KEY);
                    }
                    
                    if (skipNextLoadRef.current) {
                        skipNextLoadRef.current = false;
                    } else {
                        setItems(finalItems);
                    }

                    // For authenticated users, dont save to localStorage as backup
                    // This prevents sync issues and ensures backend is the source of truth
                    // localStorage is only used for guest users
                } else {
                    // console.error("Failed to load cart from backend:", response.status);
                    if (response.status === 401) {
                        // console.warn("Got 401 loading cart. Tokken may not be ready yet. Authentification is still ongoing. ");
                        if (!skipNextLoadRef.current) setItems([]);
                        else skipNextLoadRef.current = false;
                    } else {
                        loadCartFromLocalStorage();
                    }
                }
            } catch (error) {
                // console.error("Error loading cart from backend:", error);
                // Dont try to load from localStorage on error
                if (!skipNextLoadRef.current) setItems([]);
                else skipNextLoadRef.current = false;
            } finally {
                setIsLoading(false);
                setIsInitialized(true);
            }
        } else {
            // Load from localStorage when not authenticated
            loadCartFromLocalStorage();
            setIsInitialized(true);
        }
    }, [isAuthenticated, user, accessToken]);

    // Keep ref updated with latest loadCart function
    useEffect(() => {
        loadCartRef.current = loadCart;
    }, [loadCart]);

    const loadCartFromLocalStorage = () => {
        // When skipping, do NOT clear skipNextLoadRef - leave it for backend loadCart to skip too
        if (skipNextLoadRef.current) return;
        try {
            const stored = localStorage.getItem(CART_STORAGE_KEY);
            if (stored) {
                setItems(JSON.parse(stored));
            } else {
                setItems([]);
            }
        } catch (error) {
            // console.error("Failed to load cart from localStorage:", error);
            setItems([]);
        }
    };

    // Handle authentication state changes and cart loading
    useEffect(() => {
        const wasAuthenticated = prevAuthStateRef.current;
        // Only consider user authenticated if they have BOTH user AND accessToken
        const isNowAuthenticated = isAuthenticated && user !== null && accessToken !== null;
        // Mirror guest flow on success page: dont load cart from backend; only clear (via CheckoutSuccessPage)
        const onSuccessPage = pathname === "/checkout/success";

        if (wasAuthenticated && !isNowAuthenticated && !hasHandledLogoutRef.current) {
            // console.log("User logged out, clearing cart");
            // Clear cart immediately on logout





            setItems([]);
            setIsInitialized(true);
            // Mark as initialized (empty cart) to prevent reload loop
            prevAuthStateRef.current = false;
            hasHandledLogoutRef.current = true;
            // Mark logout as handled
            return;
        }

        // Reset logout flag when user logs in
        if (isNowAuthenticated) {
            hasHandledLogoutRef.current = false;
        }

        // Handles initial load
        if (wasAuthenticated === null) {
            prevAuthStateRef.current = isNowAuthenticated;
            if (!isInitialized) {
                // For authenticated users, only load if BOTH access token AND refresh token are available
                // Token refresh happens asyncronousely on page load, so we MUST wait
                if (isNowAuthenticated) {
                    const refreshToken = localStorage.getItem("wolfram-electronics-refresh-token");
                    if (accessToken && refreshToken && !onSuccessPage && loadCartRef.current) {
                        // Both tokens are ready, load (skip on success page-we only clear there)
                        loadCartRef.current();
                    } else if (!accessToken || !refreshToken) {
                        // Tokens not ready yet  DO NOT LOAD YET!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
                        // The effect will runned again when tokens become available after token refresh
                        // Because attempting to load now would cause 401 errors and logout
                        // console.log("Tokens not ready yet (accessToken:", !!accessToken, "refreshToken:", !!refreshToken, "), waiting for token refresh to complete");
                    }
                } else {
                    // For non-authentificated users, load from localStorage (skip on success page)
                    if (!onSuccessPage && loadCartRef.current) {
                        loadCartRef.current();
                    }
                }
            }
            return;
        }

        if (!wasAuthenticated && isNowAuthenticated) {
            prevAuthStateRef.current = true;
            setIsInitialized(false); 
            const refreshToken = localStorage.getItem("wolfram-electronics-refresh-token");
            if (accessToken && refreshToken && !onSuccessPage && loadCartRef.current) {
                loadCartRef.current();
            } else if (!accessToken || !refreshToken) {
                // Tokkens not ready yet; effect will re-run when they become available
            }
            return;
        }

        if (!isInitialized) {
            prevAuthStateRef.current = isNowAuthenticated;
            if (!onSuccessPage && loadCartRef.current) {
                loadCartRef.current();
            }
            return;
        }

        if (wasAuthenticated !== isNowAuthenticated) {
            prevAuthStateRef.current = isNowAuthenticated;
        }
        
        if (isNowAuthenticated && !isInitialized && !onSuccessPage && loadCartRef.current) {
            loadCartRef.current();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated, user, isInitialized, accessToken, pathname]); 
    // Added accessToken to dependencies

    // Sync to localStorage for non-authentificated users
    useEffect(() => {
        if (!isAuthenticated) {
            // Always sync to localStorage for guest users
            // even when cart is empty
            // This ensures removals and updates are persisted
            try {
                if (items.length > 0) {
                    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
                } else {
                    localStorage.removeItem(CART_STORAGE_KEY);
                }
            } catch (error) {
                // console.error("Failed to save cart to localStorage:", error);
            }
        }
    }, [items, isAuthenticated]);

    // adds a product to the cart or increases its quantity if already present. The stock validation prevents overselling
    const addItem = async (item: Omit<CartItem, "quantity">) => {
        // console.log("addItem called - isAuthenticated:", isAuthenticated, "user:", user);
        // console.log("addItem - productId:", item.id, "productName:", item.name);
        
        if (isAuthenticated && user) {
            // Sync with backend
            try {
                const url = buildApiUrl("cart/items");
                const requestBody = {
                    productId: item.id,
                    quantity: 1,
                };
                // console.log("Making POST request to:", url);
                // console.log("Request body:", requestBody);
                
                const response = await apiClient(url, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(requestBody),
                });

                // console.log("Response status:", response.status, response.statusText);
                // console.log("Response headers:", Object.fromEntries(response.headers.entries()));

                if (response.ok) {
                    const data = await response.json();
                    // console.log("Cart updated successfully, items count:", data.items?.length ?? 0);
                    const mappedItems: CartItem[] = data.items.map((cartItem: any) => ({
                        id: cartItem.productId,
                        cartItemId: cartItem.id,
                        name: cartItem.productName,
                        price: cartItem.priceCents / 100,
                        currency: cartItem.currency,
                        imageUrl: cartItem.imageUrl,
                        imageAlt: cartItem.imageAlt,
                        quantity: cartItem.quantity,
                        stock: cartItem.stock,
                    }));
                    setItems(mappedItems);
                } else {
                    // const errorText1 = await response.text();
                    // console.error("Failed to add item to cart - Status:", response.status);
                    // console.error("Error response body:", errorText1);
                    alert(`Failed to add item to cart (Status: ${response.status}). Please try again.`);
                }
            } catch (error) {
                // console.error("Exception adding item to cart:", error);
                if (error instanceof Error) {
                    // console.error("Error message:", error.message);
                    // console.error("Error stack:", error.stack);
                }
                alert("Failed to add item to cart. Please try again.");
            }
        } else {
            // Update local state for non-authenticated users
            setItems((prevItems) => {
                const existingItem = prevItems.find((i) => i.id === item.id);
                
                if (existingItem) {
                    // If item already exists, increase quantity (But no exceed Stock)
                    const newQuantity = Math.min(
                        existingItem.quantity + 1,
                        item.stock
                    );
                    return prevItems.map((i) =>
                        i.id === item.id
                            ? { ...i, quantity: newQuantity }
                            : i
                    );
                } else {
                    // Add new item with quantity 1
                    return [...prevItems, { ...item, quantity: 1 }];
                }
            });
        }
    };

    // removes product from cart. No refresh needed. Just press the - button
    const removeItem = async (id: number) => {
        // console.log("removeItem called - isAuthenticated:", isAuthenticated, "user:", user?.id, "productId:", id);
        
        if (isAuthenticated && user) {
            // CRITICAL: Ensure we have both access token and refresh token before making request
            const refreshToken = localStorage.getItem("wolfram-electronics-refresh-token");
            if (!accessToken || !refreshToken) {
                // console.warn("removeItem ------------------   Missing tokens (accessToken:", !!accessToken, "refreshToken:", !!refreshToken, "), cannot remove item");
                alert("Authentification error. Please refresh the page and try again.");
                return;
            }

            // Find the cart item using product ID
            const cartItem = items.find((i) => i.id === id);
            if (!cartItem || !cartItem.cartItemId) {
                // console.warn("removeItem ------------------   Cart item not found or missing cartItemId", { cartItem, id });
                return;
            }

            // console.log("removeItem ------------------   Found cart item, cartItemId:", cartItem.cartItemId);
            const deleteUrl = buildApiUrl(`cart/items/${cartItem.cartItemId}`);
            // console.log("removeItem ------------------   Making DELETE request to:", deleteUrl);

            // Optimistically remove from UI immediately
            const previousItems = items;
            setItems((prevItems) => prevItems.filter((i) => i.id !== id));

            try {
                const deleteResponse = await apiClient(deleteUrl, {
                    method: "DELETE",
                });
                
                // console.log("removeItem ------------------   Response status:", deleteResponse.status, deleteResponse.statusText);
                // console.log("removeItem ------------------   Response headers:", Object.fromEntries(deleteResponse.headers.entries()));

                if (deleteResponse.ok) {
                    const updatedData = await deleteResponse.json();
                    // console.log("removeItem ------------------   Item removed successfully, updated items count:", updatedData.items?.length ?? 0);
                    const mappedItems: CartItem[] = updatedData.items.map((item: any) => ({
                        id: item.productId,
                        cartItemId: item.id,
                        name: item.productName,
                        price: item.priceCents / 100,
                        currency: item.currency,
                        imageUrl: item.imageUrl,
                        imageAlt: item.imageAlt,
                        quantity: item.quantity,
                        stock: item.stock,
                    }));
                    setItems(mappedItems);
                } else {
                    // Restore previous state on failure
                    setItems(previousItems);
                    // const errorText2 = await deleteResponse.text().catch(() => "Unable to read error response");
                    // console.error("removeItem ------------------   Failed to remove item from cart - Status:", deleteResponse.status);
                    // console.error("removeItem ------------------   Error response body:", errorText2);
                    // console.error("removeItem ------------------   Reloading cart to sync with backend...");
                    
                    // Reload cart to get actual state from backend
                    if (loadCartRef.current) {
                        await loadCartRef.current();
                    }
                    
                    alert(`Failed to remove item from cart (Status: ${deleteResponse.status}). Please try again.`);
                }
            } catch (error) {
                // Restore previous state on error
                setItems(previousItems);
                // console.error("removeItem ------------------   Error removing item from cart:", error);
                // console.error("removeItem ------------------   Error details:", error instanceof Error ? error.message : String(error));
                // console.error("removeItem ------------------   Reloading cart to sync with backend...");
                
                // Reload cart to get actual state from backend
                if (loadCartRef.current) {
                    await loadCartRef.current();
                }
                
                alert("Failed to remove item from cart. Please try again.");
            }
        } else {
            // Update local state for non-authenticated users
            // console.log("removeItem ------------------   Not authenticated, removing from local state");
            setItems((prevItems) => prevItems.filter((i) => i.id !== id));
        }
    };

    // changes the number of a product in the cart, with stock validation. Just press the + button
    const updateQuantity = async (id: number, quantity: number) => {
        if (quantity <= 0) {
            removeItem(id);
            return;
        }

        if (isAuthenticated && user) {
            // Find the cart item using product ID
            const cartItem = items.find((i) => i.id === id);
            if (!cartItem || !cartItem.cartItemId) return;

            const newQuantity = Math.min(quantity, cartItem.stock);

            try {
                const updateResponse = await apiClient(buildApiUrl(`cart/items/${cartItem.cartItemId}`), {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        quantity: newQuantity,
                    }),
                });
                if (updateResponse.ok) {
                    const updatedData = await updateResponse.json();
                    const mappedItems: CartItem[] = updatedData.items.map((item: any) => ({
                        id: item.productId,
                        cartItemId: item.id,
                        name: item.productName,
                        price: item.priceCents / 100,
                        currency: item.currency,
                        imageUrl: item.imageUrl,
                        imageAlt: item.imageAlt,
                        quantity: item.quantity,
                        stock: item.stock,
                    }));
                    setItems(mappedItems);
                } else {
                    // const errorText3 = await updateResponse.text();
                    // console.error("Failed to update cart item quantity:", errorText3);

                    // Hiljem kustuta ära kõik errorText-id
                    // Kui ostukorv valmis saab, ei ole neid enam vaja
                    // Vist
                    
                    alert("Failed to update quantity. Please try again.");
                }
            } catch (error) {
                // console.error("Error updating cart item quantity:", error);
                alert("Failed to update quantity. Please try again.");
            }
        } else {
            // Update local state for non-authenticated users
            setItems((prevItems) => {
                return prevItems.map((item) => {
                    if (item.id === id) {
                        // No allow quantity to exceed stock
                        const newQuantity = Math.min(quantity, item.stock);
                        return { ...item, quantity: newQuantity };
                    }
                    return item;
                });
            });
        }
    };

    // removes all items from the cart, resetting it to empty state
    const clearCart = async () => {
        skipNextLoadRef.current = true;
        // Always clear UI immediately (optimistic) so cart is empty regardless of DELETE result
        setItems([]);
        if (isAuthenticated && user) {
            // Siia lisada hiljem meetod, et olla sünkroniseeritud backendiga 
            try {
                const response = await apiClient(buildApiUrl("cart"), {
                    method: "DELETE",
                });
                if (!response.ok) {
                    // Keep skipNextLoadRef true so any in-flight load wont overwrite; log only
                    // console.error("Failed to clear cart on backend");
                }
            } catch (error) {
                // Keep skipNextLoadRef true; backend may still be cleared by webhook
                // console.error("Error clearing cart:", error);
            }
        } else {
            localStorage.removeItem(CART_STORAGE_KEY);
        }
    };

    // calculates the total cost of all items in the cart
    const getTotalPrice = (): number => calcTotalPrice(items);

    // counts the total number of itemsin the cart.
    const getTotalItems = (): number => calcTotalItems(items);

    // returns the number of specific product in the cart
    const getItemQuantity = (id: number): number => {
        const item = items.find((i) => i.id === id);
        // console.log(item);
        return item ? item.quantity : 0;
    };

    return (
        <CartContext.Provider
            value={{
                items,
                addItem,
                removeItem,
                updateQuantity,
                clearCart,
                getTotalPrice,
                getTotalItems,
                getItemQuantity,
                isLoading,
            }}
        >
            {children}
        </CartContext.Provider>
    );
};

// enables any component in the application to access and modify the cart state. 
export const useCart = () => {
    // const context = useContext(null);
    const context = useContext(CartContext);
    // console.log(context);
    if (context === undefined) {
        throw new Error("useCart must be used within a CartProvider");
    }
    return context;
};















// export const useCart = () => {
//     // const context = useContext(null);
//     const context = useContext(CartContext);
//     // console.log(context);
//     return context;
// };