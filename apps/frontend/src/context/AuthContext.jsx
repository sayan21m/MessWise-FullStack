import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { authStorage } from "../services/api.js";
import { googleLogin, loginUser, registerUser } from "../services/authApi.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authStorage.getUser());
  const [token, setToken] = useState(() => authStorage.getToken());

  const applySession = useCallback((accessToken, nextUser) => {
    authStorage.setSession(accessToken, nextUser);
    setToken(accessToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (mail, password) => {
      const response = await loginUser({ mail, password });
      applySession(response.accessToken, response.user);
      return response;
    },
    [applySession]
  );

  const loginWithGoogle = useCallback(
    async (idToken) => {
      const response = await googleLogin(idToken);
      applySession(response.accessToken, response.user);
      return response;
    },
    [applySession]
  );

  const register = useCallback(async (payload) => registerUser(payload), []);

  const logout = useCallback(() => {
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
