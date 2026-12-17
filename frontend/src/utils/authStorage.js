const TOKEN_KEY = "cloudsense_access_token";
const USER_KEY = "cloudsense_session_user";

/**
 * Decode JWT payload safely without verifying signature (client-side expiry check only).
 */
export function decodeJwtPayload(token) {
  if (!token || typeof token !== "string") return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== "number") return false;
  return Date.now() >= payload.exp * 1000;
}

export function getAccessToken() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    if (isTokenExpired(token)) {
      clearAuthSession();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function getAuthUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setAuthSession(loginResponse) {
  if (!loginResponse?.access_token) return;

  const payload = decodeJwtPayload(loginResponse.access_token);
  const userProfile = {
    user_id: loginResponse.user_id,
    organization_id: loginResponse.organization_id,
    name: loginResponse.name,
    company_name: loginResponse.company_name,
    role: loginResponse.role || payload?.role || "admin",
    email: loginResponse.email || null,
    token_type: loginResponse.token_type || "bearer",
    expires_at: payload?.exp ? payload.exp * 1000 : null,
  };

  try {
    localStorage.setItem(TOKEN_KEY, loginResponse.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(userProfile));
  } catch {
    // Ignore storage quota issues safely
  }

  return userProfile;
}

export function clearAuthSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
}
