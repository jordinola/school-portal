import { useAuthStore } from "@/store/authStore";
import axios from "axios";

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000",
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Request interceptor: attach Bearer token from Zustand auth store.
 * Falls back to localStorage for SSR-safe reads during hydration.
 */
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Response interceptor: on 401, clear auth state and redirect to login.
 *
 * The `_hasHydrated` guard prevents this interceptor from wiping a valid
 * session when a request completes before Zustand's persist middleware has
 * finished reading localStorage. During that narrow window `isAuthenticated`
 * is still `false` (the store default), so any 401 that arrives then should
 * not be treated as proof that the session is invalid.
 */
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Only log out if the store has actually hydrated — avoids clearing a
      // valid session during the initial render before localStorage is read.
      if (useAuthStore.getState()._hasHydrated) {
        useAuthStore.getState().logout();
        if (typeof window !== "undefined") {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error);
  },
);

export default apiClient;
