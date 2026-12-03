import { createContext, useContext, useEffect, useRef, useState } from "react";
import { authApi } from "../api/auth.api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [isLoading, setIsLoading] = useState(true); // true until /me resolves
  const bootstrap = useRef(null);
  const version = useRef(0);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const expire = () => { version.current++; setUser(null); setIsLoading(false); };
    window.addEventListener("vault:session-expired", expire);
    return () => { mounted.current = false; window.removeEventListener("vault:session-expired", expire); };
  }, []);

  // StrictMode reattaches effects; share the read and only let its current
  // subscriber publish. Explicit sign-in/sign-out always supersedes bootstrap.
  useEffect(() => {
    let active = true;
    const currentVersion = version.current;
    bootstrap.current ||= authApi.getMe();
    bootstrap.current.then(
      (res) => { if (active && version.current === currentVersion) setUser(res.data.data.user); },
      () => { if (active && version.current === currentVersion) setUser(null); },
    ).finally(() => { if (active && version.current === currentVersion) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const authenticate = async (request) => {
    const currentVersion = ++version.current;
    setIsLoading(false);
    const res = await request();
    if (mounted.current && version.current === currentVersion) setUser(res.data.data.user);
    return res.data;
  };
  const register = (data) => authenticate(() => authApi.register(data));
  const login = (data) => authenticate(() => authApi.login(data));
  const googleLogin = (idToken) => authenticate(() => authApi.googleLogin(idToken));
  const logout = async () => {
    const currentVersion = ++version.current;
    setIsLoading(false);
    try { await authApi.logout(); }
    finally { if (mounted.current && version.current === currentVersion) setUser(null); }
  };

  // Patch user state in-place after profile/password updates (no re-fetch needed)
  const updateUser = (updatedFields) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : prev));
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, register, login, googleLogin, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );


}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
