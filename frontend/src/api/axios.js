import axios from "axios";
import { clearAuthSession, getAccessToken } from "../utils/authStorage";

const rawApiUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1"
)
  .trim()
  .replace(/\/+$/, "");

export const API_BASE_URL = rawApiUrl.endsWith("/api/v1")
  ? rawApiUrl
  : `${rawApiUrl}/api/v1`;

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, "");

let onUnauthorizedCallback = null;

export function registerUnauthorizedHandler(callback) {
  onUnauthorizedCallback = callback;
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || "";
    const isAuthRequest =
      requestUrl.includes("/auth/login") || requestUrl.includes("/auth/register");

    if (status === 401 && !isAuthRequest) {
      clearAuthSession();
      if (typeof onUnauthorizedCallback === "function") {
        onUnauthorizedCallback();
      } else if (
        typeof window !== "undefined" &&
        window.location.pathname !== "/login"
      ) {
        window.location.replace("/login");
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Normalize FastAPI error payloads into clear human-readable messages.
 */
export function extractApiError(error, fallbackMessage = "An unexpected error occurred.") {
  if (!error) return fallbackMessage;

  if (error.code === "ERR_NETWORK" || !error.response) {
    return `Unable to reach the CloudSense-AI API server (${API_ORIGIN}). Please check the backend service status.`;
  }

  const detail = error.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc[item.loc.length - 1]
          : null;
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join(" • ");
  }

  if (detail && typeof detail === "object") {
    const parts = [];
    if (detail.message) parts.push(detail.message);
    if (Array.isArray(detail.missing_columns) && detail.missing_columns.length > 0) {
      parts.push(`Missing columns: ${detail.missing_columns.join(", ")}`);
    }
    if (Array.isArray(detail.invalid_parameters) && detail.invalid_parameters.length > 0) {
      parts.push(`Invalid parameters: ${detail.invalid_parameters.join(", ")}`);
    }
    if (parts.length > 0) return parts.join(" — ");
  }

  return error.response?.data?.message || error.message || fallbackMessage;
}

export default apiClient;
