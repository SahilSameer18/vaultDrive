import { useCallback, useEffect, useRef, useState } from "react";

// Only the newest request may publish data, errors, or completion state.
export function useLatestRequest() {
  const current = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const cancel = useCallback(() => { current.current?.abort(); current.current = null; }, []);
  useEffect(() => cancel, [cancel]);
  const run = useCallback(async (request, publish) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setLoading(true); setError(null);
    try {
      const result = await request(controller.signal);
      if (current.current === controller && !controller.signal.aborted) { publish(result); return result; }
    } catch (err) {
      if (current.current === controller && !controller.signal.aborted) {
        setError(err.response?.data?.message || err.message || "Unable to load data. Please retry.");
      }
    } finally {
      if (current.current === controller) setLoading(false);
    }
  }, []);
  return { run, cancel, loading, error };
}
