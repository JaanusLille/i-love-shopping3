import { useAuth } from "../context/AuthContext";
import { isNetworkError, createNetworkError } from "./networkError";

let authContext: ReturnType<typeof useAuth> | null = null;

export const setAuthContext = (context: ReturnType<typeof useAuth>) => {
    authContext = context;
};

export const apiClient = async (
    url: string,
    options: RequestInit = {}
): Promise<Response> => {
    const getAuthContext = () => {
        // Try to get from window if available (for non-React contexts)
        if (typeof window !== 'undefined' && (window as any).__authContext) {
            return (window as any).__authContext;
        }
        // console.log(authContext);
        return authContext;
    };

    try {
        const context = getAuthContext();
    // console.log("Request URL:", url);
    // console.log("Auth context available:", context !== null);
    // console.log("User authenticated:", context?.isAuthenticated ?? false);

        let accessToken = context?.accessToken;
        // console.log("Access token present:", accessToken !== null && accessToken !== undefined);

        // If no access token, try to refresh
        if (!accessToken && context) {
            // console.log("No access token, attempting to refresh");
            accessToken = await context.refreshAccessToken();
            // console.log("After refresh, token present:", accessToken !== null && accessToken !== undefined);
        }

        // Add Authorization header if we have a token
        const headers = new Headers(options.headers);
        if (accessToken) {
            // console.log(accessToken);
            headers.set("Authorization", `Bearer ${accessToken}`);
            // console.log("Authorization header set, token length:", accessToken.length);
        }
        // console.log("Making request with headers:", Object.fromEntries(headers.entries()));
        let response = await fetch(url, {
            ...options,
            headers,
        });

        // If 401, try to refresh token and retry once
        if (response.status === 401 && context) {
            // console.log(response.status);
            // console.log(context);
            // console.log("401, attempting token refres");
            const newAccessToken = await context.refreshAccessToken();
            // console.log(newAccessToken);
            // console.log("Token refresh result - new token present:", newAccessToken !== null && newAccessToken !== undefined);
            if (newAccessToken) {
                // console.log(newAccessToken);
                headers.set("Authorization", `Bearer ${newAccessToken}`);
                // console.log(url);
                // console.log("Retrying request with new toke");
                response = await fetch(url, {
                    ...options,
                    headers,
                });
            }
        }

        return response;
    } catch (e) {
        if (isNetworkError(e)) {
            throw createNetworkError();
        }
        throw e;
        // Siia tuleb hiljem lisada vveel teiste errorite debug koode, sest on olemas ka "network error" võimalused

    }
};



