// import react from "react";
import { useCallback } from "react";
import { useAuth } from "../context/AuthContext";

export const useApi = () => {
    const { accessToken, refreshAccessToken } = useAuth();

    const authenticatedFetch = useCallback(
        async (url: string, options: RequestInit = {}): Promise<Response> => {
            let token = accessToken; 
            // console.log(token);
            // console.log(accessToken);

            // """"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
            // 
            // If no access token, try to refresh
            if (!token) {
                // console.log(token);
                token = await refreshAccessToken();
            }

            // Add Authorization header if we have a token
            const headers = new Headers(options.headers);
            if (token) {
                headers.set("Authorization", `Bearer ${token}`);
            }

            let response = await fetch(url, {
                ...options,
                headers,
            });

            // If 401, try to refresh token and retry just one time
            if (response.status === 401 && token) {
                const newToken = await refreshAccessToken();
                if (newToken) {
                    headers.set("Authorization", `Bearer ${newToken}`);
                    response = await fetch(url, {
                        ...options,
                        headers,
                    });
                }
            }

            return response;
        },
        [accessToken, refreshAccessToken]
    );

    return { authenticatedFetch };
};



