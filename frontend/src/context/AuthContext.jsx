import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { loginUser, registerCompany } from "../api/authApi";
import { registerUnauthorizedHandler } from "../api/axios";
import {
  clearAuthSession,
  getAccessToken,
  getAuthUser,
  setAuthSession,
} from "../utils/authStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const token = getAccessToken();
    return token ? getAuthUser() : null;
  });

  const logout = useCallback((showMessage = false) => {
    clearAuthSession();
    setUser(null);
    if (showMessage) {
      toast.success("Signed out of CloudSense-AI");
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      toast.error("Your session has expired. Please sign in again.", {
        id: "session-expired",
      });
    });
    return () => registerUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    const profile = setAuthSession(data);
    setUser(profile);
    return profile;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await registerCompany(payload);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user && getAccessToken()),
      login,
      register,
      logout,
    }),
    [user, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
