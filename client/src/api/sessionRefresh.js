// Shared by the browser client and adapter-based regression tests.
export function installSessionRefresh(api, { onExpired, runExclusive = (work) => work() }) {
  let refreshing = false;
  let queue = [];
  const settleQueue = (error) => {
    const pending = queue;
    queue = [];
    for (const item of pending) error ? item.reject(error) : item.resolve();
  };
  const refresh = async () => {
    try {
      await runExclusive(async () => {
        try { await api.get("/auth/me", { _retry: true }); return; }
        catch (error) { if (error.response?.status !== 401) throw error; }
        try { await api.post("/auth/refresh", undefined, { _retry: true }); }
        catch (error) {
          if (error.response?.status !== 409) throw error;
          // A competing tab rotated the shared cookie. Retry once with the latest cookie.
          await api.post("/auth/refresh", undefined, { _retry: true });
        }
      });
    } catch (error) {
      if (error.response?.status === 401) onExpired();
      throw error;
    }
  };
  const authActions = ["/auth/refresh", "/auth/login", "/auth/google", "/auth/register", "/auth/logout"];
  api.interceptors.response.use((response) => response, async (error) => {
    const original = error.config;
    if (!original || error.response?.status !== 401 || original._retry || authActions.some((path) => original.url.includes(path))) throw error;
    original._retry = true;
    if (refreshing) {
      await new Promise((resolve, reject) => queue.push({ resolve, reject }));
      return api(original);
    }
    refreshing = true;
    try {
      await refresh();
      settleQueue();
      return api(original);
    } catch (refreshError) {
      settleQueue(refreshError);
      throw refreshError;
    } finally { refreshing = false; }
  });
}
