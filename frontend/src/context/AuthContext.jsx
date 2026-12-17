import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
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

  const [welcomeState, setWelcomeState] = useState(null);

  const logout = useCallback((showMessage = false) => {
    clearAuthSession();
    setUser(null);
    setWelcomeState(null);
    if (showMessage) {
      toast.success("Signed out of CloudSense-AI");
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      setWelcomeState(null);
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
    setWelcomeState({
      companyName: profile?.company_name || profile?.name || "Workspace",
      phase: "playing",
    });
    return profile;
  }, []);

  const startWelcomeFade = useCallback(() => {
    setWelcomeState((prev) =>
      prev && prev.phase === "playing" ? { ...prev, phase: "fading" } : prev
    );
  }, []);

  const dismissWelcome = useCallback(() => {
    setWelcomeState(null);
  }, []);

  const refreshSession = useCallback((sessionData) => {
    const profile = setAuthSession(sessionData);
    if (profile) {
      setUser(profile);
    }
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
      isSuperAdmin: user?.role === "super_admin",
      welcomeState,
      startWelcomeFade,
      dismissWelcome,
      refreshSession,
      login,
      register,
      logout,
    }),
    [
      user,
      welcomeState,
      startWelcomeFade,
      dismissWelcome,
      refreshSession,
      login,
      register,
      logout,
    ]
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
