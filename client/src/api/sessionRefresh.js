// Shared by the browser client and adapter-based regression tests.
export function installSessionRefresh(api, { onExpired, runExclusive = (work) => work() }) {
  let sessionVersion = 0;
  let refreshing = null;
  api.interceptors.request.use(config => {
    config._sessionVersion ??= sessionVersion;
    return config;
  });
  const sessionIsCurrent = async () => {
    try { await api.get("/auth/me", { _retry: true }); return true; }
    catch (error) { if (error.response?.status === 401) return false; throw error; }
  };
  const refresh = async (version) => {
    try {
      await runExclusive(async () => {
        if (version !== sessionVersion) return;
        if (await sessionIsCurrent()) return;
        if (version !== sessionVersion) return;
        // A 409 means a different request rotated this cookie. Check whether its
        // new access cookie already works before attempting one bounded retry.
        for (let attempt = 0; attempt < 2; attempt++) {
          if (version !== sessionVersion) return;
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
      if (version === sessionVersion && [401, 409].includes(error.response?.status)) onExpired();
      throw error;
    }
  };
  const authActions = ["/auth/refresh", "/auth/login", "/auth/google", "/auth/register", "/auth/logout"];
  api.interceptors.response.use((response) => response, async (error) => {
    const original = error.config;
    if (!original || error.response?.status !== 401 || original._retry || authActions.some((path) => original.url.includes(path))) throw error;
    const version = original._sessionVersion;
    if (version !== sessionVersion) throw error;
    original._retry = true;
    // Only requests from the same session share refresh work. A previous login's
    // delayed response must neither expire nor replay requests into a new session.
    const job = refreshing?.version === version ? refreshing : { version, promise: refresh(version) };
    refreshing = job;
    try {
      await job.promise;
      if (version !== sessionVersion) throw error;
      return api(original);
    } finally { if (refreshing === job) refreshing = null; }
  });
  // Called synchronously before login/register/Google login/logout starts.
  return () => { sessionVersion++; };
}
