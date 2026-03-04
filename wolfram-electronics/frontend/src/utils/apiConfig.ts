// API Configuration
// Uses environement variable "VITE_API_URL" if set. 
// If Not Set, then defaults to relative path for production
const getApiBaseUrl = (): string => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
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


  // If API_BASE_URL already ends with /api, dont add it again ! 
  if (API_BASE_URL.includes('/api')) {
    return `${API_BASE_URL}/${cleanEndpoint}`;
  }

  return `${API_BASE_URL}/${cleanEndpoint}`;
};





