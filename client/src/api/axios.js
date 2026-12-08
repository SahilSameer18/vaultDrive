import axios from "axios";
import { installSessionRefresh } from "./sessionRefresh.js";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1",
  withCredentials: true,
});

// Non-simple requests plus an exact server-side Origin check protect cookie mutations.
api.interceptors.request.use((config) => {
  if (!["get", "head", "options"].includes((config.method || "get").toLowerCase())) {
    config.headers["X-Vault-Request"] = "1";
  }
  return config;
});

export const beginSessionChange = installSessionRefresh(api, {
  onExpired: () => window.dispatchEvent(new Event("vault:session-expired")),
  runExclusive: (work) => typeof navigator !== "undefined" && navigator.locks
    ? navigator.locks.request("vault:refresh-session", work) : work(),
});

export default api;
