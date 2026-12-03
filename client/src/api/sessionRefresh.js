// Shared by the browser client and adapter-based regression tests.
export function installSessionRefresh(api, { onExpired, runExclusive = (work) => work() }) {
  let refreshing = false;
  let queue = [];
  const settleQueue = (error) => {
    const pending = queue;
    queue = [];
    for (const item of pending) error ? item.reject(error) : item.resolve();
  };
  const sessionIsCurrent = async () => {
    try { await api.get("/auth/me", { _retry: true }); return true; }
    catch (error) { if (error.response?.status === 401) return false; throw error; }
  };
  const refresh = async () => {
    try {
      await runExclusive(async () => {
        if (await sessionIsCurrent()) return;
        // A 409 means a different request rotated this cookie. Check whether its
        // new access cookie already works before attempting one bounded retry.
        for (let attempt = 0; attempt < 2; attempt++) {
          try { await api.post("/auth/refresh", undefined, { _retry: true }); return; }
          catch (error) {
            if (error.response?.status !== 409) throw error;
            if (await sessionIsCurrent()) return;
            if (attempt === 1) throw error;
          }
        }
      });
    } catch (error) {
      // Persistent conflict cannot recover this browser's stale cookie. Clear
      // local auth without revoking another tab's valid server session.
      if ([401, 409].includes(error.response?.status)) onExpired();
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
