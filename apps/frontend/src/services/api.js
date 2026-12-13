import axios from "axios";

const API_PREFIX = "/api/v1";
const TOKEN_KEY = "messwise.accessToken";
const USER_KEY = "messwise.user";

function withApiPrefix(baseUrl) {
  return baseUrl.endsWith(API_PREFIX) ? baseUrl : `${baseUrl}${API_PREFIX}`;
}

function resolveApiBaseUrl() {
  const configured = String(import.meta.env.VITE_API_URL || "")
    .trim()
    .replace(/\/+$/, "");

  if (configured) {
    return withApiPrefix(configured);
  }

  if (import.meta.env.DEV) {
    return `http://localhost:3000${API_PREFIX}`;
  }

  // Do not throw at module load — that whitescreens the whole app on Vercel.
  console.error(
    "VITE_API_URL is missing. Set it in Vercel Project Settings → Environment Variables."
  );
  return "";
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
});

api.interceptors.request.use((config) => {
  if (!config.baseURL) {
    return Promise.reject(
      new Error("API URL is not configured. Set VITE_API_URL in the deployment environment.")
    );
  }

  const token = localStorage.getItem(TOKEN_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  } else if (!config.headers["Content-Type"]) {
    config.headers["Content-Type"] = "application/json";
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const url = String(error?.config?.url || "");
      const isAuthRoute =
        url.includes("/login") ||
        url.includes("/register") ||
        url.includes("/google-login") ||
        url.includes("/verify-email");

      if (!isAuthRoute) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);

        if (window.location.pathname !== "/" && window.location.pathname !== "/register") {
          window.location.assign("/");
        }
      }
    }

    return Promise.reject(error);
  }
);

export const authStorage = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },
  getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession(accessToken, user) {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export default api;
