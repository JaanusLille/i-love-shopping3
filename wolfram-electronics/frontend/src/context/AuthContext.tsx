import { createContext, useContext, useState, useEffect, type ReactNode, useCallback } from "react";
import { buildApiUrl } from "../utils/apiConfig";
import { setAuthContext as setApiClientAuthContext } from "../utils/apiClient";

export interface User {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
    phoneNumber: string;
    role: string;
    createdAt: string;
    updatedAt: string;
}

interface AuthContextType {
    user: User | null;
    accessToken: string | null;
    login: (user: User, accessToken: string, refreshToken: string) => void;
    logout: () => void;
    refreshAccessToken: () => Promise<string | null>;
    isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const REFRESH_TOKEN_STORAGE_KEY = "wolfram-electronics-refresh-token";
const USER_STORAGE_KEY = "wolfram-electronics-user";
const CART_STORAGE_KEY = "wolfram-electronics-cart";

// Global Lock so that many tokken refresh processes cannot be activated at the sam etime
let refreshTokenPromise: Promise<string | null> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
    // Access token stored in memory only
    const [accessToken, setAccessToken] = useState<string | null>(null);
    
    // User data loaded from localStorage on init
    // const [user, setUser] = useState(() => {
    const [user, setUser] = useState<User | null>(() => {
        try {
            const stored = localStorage.getItem(USER_STORAGE_KEY);
            if (stored) {
                return JSON.parse(stored);
            }
        } catch (error) {
            console.error("Failed to load user from localStorage:", error);
        }
        return null;
    });

    const logout = useCallback(() => {
        const refreshToken = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
        
        // Revoke token on backend
        if (refreshToken) {
            fetch(buildApiUrl("users/revoke"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ refreshToken }),
            }).catch(console.error);
        }
        
        setUser(null);
        setAccessToken(null);
        localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
        
        // Clear local cart on logout for privacy/security
        // The cart in the database is preserved and will be loaded on next login
        localStorage.removeItem(CART_STORAGE_KEY);
    }, []);

    const refreshAccessToken = useCallback(async (): Promise<string | null> => {
        // console.log("refreshAccessToken called");
        
        // If there iss already a refresh in progress
        if (refreshTokenPromise) {
            // console.log("Token refresh already in progress, waiting for existing request");
            try {
                const result = await refreshTokenPromise;
                // console.log("Existing refresh completed, returning result");
                return result;
            } catch (error) {
                // console.log("Existing refresh failed. Time to try again");
            }
        }
        
        // Start new refresh attempt
        refreshTokenPromise = (async () => {
            const refreshToken = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
            if (!refreshToken) {
                // console.warn("No refresh token found in localStorage");
                return null;
            }

            // console.log("Refresh token found, length:", refreshToken.length);
            // console.log("Current user:", user?.id, user?.email);
            // console.log("Current accessToken exists:", accessToken !== null);

            try {
                const refreshUrl = buildApiUrl("users/refresh");
                // console.log("Attempting token refresh, URL:", refreshUrl);
                // console.log("Request body has refreshToken:", refreshToken ? "YES (length: " + refreshToken.length + ")" : "NO");
                
                const response = await fetch(refreshUrl, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ refreshToken }),
                });

                // console.log("Refresh response status:", response.status, response.statusText);
                // console.log("Refresh response headers:", Object.fromEntries(response.headers.entries()));

                if (!response.ok) {
                    const errorText = await response.text();
                    // console.error("Token refresh failed - Status:", response.status);
                    // console.error("Token refresh failed - Response body:", errorText);
                    // console.error("Refresh token that was used (first 20 chars):", refreshToken.substring(0, 20) + "...");
                    throw new Error(`Token refresh failed: ${response.status} - ${errorText}`);
                }

                const data = await response.json();
                // console.log("Token refresh successful");
                // console.log("New accessToken length:", data.accessToken?.length || 0);
                // console.log("New refreshToken length:", data.refreshToken?.length || 0);
                // console.log("User from response:", data.user?.id, data.user?.email);
                
                // Update Tokens and User
                setAccessToken(data.accessToken);
                localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, data.refreshToken);
                setUser(data.user);
                localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
                
                // console.log("Tokens and user updated successfully");
                return data.accessToken;
            } catch (error) {
                // console.error("Failed to refresh token - Error type:", error instanceof Error ? error.constructor.name : typeof error);
                // console.error("Failed to refresh token - Error message:", error instanceof Error ? error.message : String(error));
                // console.error("Failed to refresh token - Full error:", error);
                
                // Only logout if its not a network error and we have a refresh token
                if (error instanceof Error && !error.message.includes("Failed to fetch")) {
                    // console.warn("Refresh token failed with non-network error, calling logout");
                    logout();
                } else if (error instanceof Error && error.message.includes("Failed to fetch")) {
                    // console.warn("Refresh token failed with network error, NOT logging out");
                }
                throw error; 
            }
        })();

    // Hiljem tuleb need logid ära kustutada
    // Ja lisada ApiClient Context meetod
        
        try {
            const result = await refreshTokenPromise;
            refreshTokenPromise = null; 
            return result;
        } catch (error) {
            refreshTokenPromise = null; 
            return null;
        }
    }, [logout, user, accessToken]);

    const login = useCallback((userData: User, accessTokenValue: string, refreshToken: string) => {
        // console.log("login called - userId:", userData?.id, "token length:", accessTokenValue?.length);
        setUser(userData);
        setAccessToken(accessTokenValue);
        localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, refreshToken);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
        
        // update apiClient context after login
        const authContextValue = {
            user: userData,
            accessToken: accessTokenValue,
            login,
            logout,
            refreshAccessToken,
            isAuthenticated: true,
        };
        setApiClientAuthContext(authContextValue);
        // console.log("apiClient context updated the same second after login is finished");
    }, [logout, refreshAccessToken]);

    // Try to refresh token on mount if refresh token exists but no access token
    // This handles page refreshes where access token is lost from memory
    // We add a small delay to allow OAuth callbacks to complete first
    useEffect(() => {
        // Check if we are on the login page with OAuth tokens (OAuth callback in progress)
        const isOAuthCallback = window.location.pathname === "/login" && 
            (window.location.search.includes("accessToken=") || window.location.search.includes("refreshToken="));
        
        if (isOAuthCallback) {
            // Dont refresh if OAuth callback is in progress - let the LoginPage handle it
            return;
        }
        
        const refreshToken = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
        
        // Only refresh if:
        // 1. We have a refresh token
        // 2. We have a user (loaded from localStorage on mount, meaning we were logged in before)
        // 3. We dont have an access token in memory (it was lost on page reload)
        // Add a small delay to ensure OAuth callbacks complete first
        if (refreshToken && user && !accessToken) {
            const timeoutId = setTimeout(() => {
                console.log("Attempting to refresh token on mount (page reload detected)");
                refreshAccessToken().catch((error) => {
                    console.error("Failed to refresh token on mount:", error);
                    // logout() is called inside refreshAccessToken if needed
                });
            }, 100); 
            // Small delay to allow OAuth callbacks to complete
            
            return () => clearTimeout(timeoutId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Only run once on mount

    // Set auth context for apiClient
    useEffect(() => {
        const isAuth = user !== null && accessToken !== null;
        // console.log(@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@);
        // console.log(@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@);
        // console.log(@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@);
        // console.log("Updating apiClient context. user = ", user?.id, "hasToken = ", accessToken !== null, "isAuthenticated = ", isAuth);
        // console.log("%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%")
        // console.log("%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%")
        // console.log("%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%")
        const authContextValue = {
            user,
            accessToken,
            login,
            logout,
            refreshAccessToken,
            isAuthenticated: isAuth,
        };
        setApiClientAuthContext(authContextValue);
        // console.log("apiClient context updated");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user, accessToken]);

    return (
        <AuthContext.Provider
            value={{
                user,
                accessToken,
                login,
                logout,
                refreshAccessToken,
                isAuthenticated: user !== null && accessToken !== null,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}



// export const useAuth = () => {
//     const context = useContext(AuthContext);
//     if (context === undefined) {
//         throw new Error("useAuth must be used within an AuthProvider");
//     }
//     return context;
// };