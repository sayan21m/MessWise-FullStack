import axios from "axios";

const API_PREFIX = "/api/v1";
const TOKEN_KEY = "messwise.accessToken";
const REFRESH_KEY = "messwise.refreshToken";
const USER_KEY = "messwise.user";
const AUTH_ROUTES = [
  "/login",
  "/register",
  "/google-login",
  "/verify-email",
  "/refresh",
  "/logout",
  "/forgot-password",
  "/reset-password",
];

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

let pendingRefresh = null;

async function requestNewAccessToken(refreshToken) {
  const { data } = await axios.post(`${api.defaults.baseURL}/refresh`, {
    refresh_token: refreshToken,
  });
  localStorage.setItem(TOKEN_KEY, data.accessToken);
  localStorage.setItem(REFRESH_KEY, data.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data.accessToken;
}

async function renewAccessToken() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) throw new Error("No refresh token");

  try {
    return await requestNewAccessToken(refreshToken);
  } catch (error) {
    // Another tab may have rotated the refresh token first.
    const latest = localStorage.getItem(REFRESH_KEY);
    if (latest && latest !== refreshToken) return localStorage.getItem(TOKEN_KEY);
    throw error;
  }
}

function endSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);

  if (window.location.pathname !== "/" && window.location.pathname !== "/register") {
    window.location.assign("/");
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config;
    const url = String(config?.url || "");
    const isAuthRoute = AUTH_ROUTES.some((route) => url.includes(route));

    if (error?.response?.status !== 401 || isAuthRoute || !config) {
      return Promise.reject(error);
    }

    if (!config._retried) {
      config._retried = true;
      try {
        pendingRefresh ??= renewAccessToken().finally(() => {
          pendingRefresh = null;
        });
        const accessToken = await pendingRefresh;
        config.headers.Authorization = `Bearer ${accessToken}`;
        return api(config);
      } catch {
        // Fall through to ending the session.
      }
    }

    endSession();
    return Promise.reject(error);
  }
);

export const authStorage = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },
  getRefreshToken() {
    return localStorage.getItem(REFRESH_KEY);
  },
  getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession(accessToken, user, refreshToken) {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    if (refreshToken) {
      localStorage.setItem(REFRESH_KEY, refreshToken);
    } else {
      localStorage.removeItem(REFRESH_KEY);
    }
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export default api;
