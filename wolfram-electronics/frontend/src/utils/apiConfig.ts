// API Configuration
// Uses environement variable "VITE_API_URL" if set. 
// If Not Set, then defaults to relative path for production
const getApiBaseUrl = (): string => {
  const envApiUrl = import.meta.env.VITE_API_URL?.trim();

  // Lisatud ka https konfiguartsioon
  if (import.meta.env.DEV) {
    if (envApiUrl) {
      const isHttpsPage =
        typeof window !== "undefined" && window.location.protocol === "https:";
      const isInsecureLocalApi = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/|$)/i.test(
        envApiUrl
      );
      if (isHttpsPage && isInsecureLocalApi) {
        return "/api";
      }
      return envApiUrl;
    }
    return "/api";
  }
  if (envApiUrl) {
    return envApiUrl;
  }

  // Default to relative path. 
  // In DEVelopement, this will be handled by Vite Proxy or full URL
  // In PROduction Docker, nginx will proxy /api to backend
  return '/api';
};

export const API_BASE_URL = getApiBaseUrl();

export const buildApiUrl = (endpoint: string): string => {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
  // console.log(cleanEndpoint);
  // console.log("--------------------------");
  // console.log(API_BASE_URL);
  // console.log(envApiUrl);
  // console.log(envApiUrl);
  // console.log("--------------------------");


  if (API_BASE_URL.includes('/api')) {
    return `${API_BASE_URL}/${cleanEndpoint}`;
  }

  return `${API_BASE_URL}/${cleanEndpoint}`;
};





