import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { authStorage } from "../services/api.js";
import { googleLogin, loginUser, logoutUser, registerUser } from "../services/authApi.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authStorage.getUser());
  const [token, setToken] = useState(() => authStorage.getToken());

  const applySession = useCallback((accessToken, nextUser, refreshToken) => {
    authStorage.setSession(accessToken, nextUser, refreshToken);
    setToken(accessToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (mail, password, remember = false) => {
      const response = await loginUser({ mail, password, remember });
      applySession(response.accessToken, response.user, response.refreshToken);
      return response;
    },
    [applySession]
  );

  const loginWithGoogle = useCallback(
    async (idToken) => {
      const response = await googleLogin(idToken);
      applySession(response.accessToken, response.user, response.refreshToken);
      return response;
    },
    [applySession]
  );

  const register = useCallback(async (payload) => registerUser(payload), []);

  const logout = useCallback(() => {
    const refreshToken = authStorage.getRefreshToken();
    if (refreshToken) {
      logoutUser(refreshToken).catch(() => {});
    }
    authStorage.clear();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      login,
      loginWithGoogle,
      register,
      logout,
      applySession,
    }),
    [user, token, login, loginWithGoogle, register, logout, applySession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
