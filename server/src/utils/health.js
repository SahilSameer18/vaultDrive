export function installHealthRoutes(app, db, timeoutMs = 2000) {
  app.get("/health/live", (req, res) => res.set("Cache-Control", "no-store").json({ status: "alive" }));
  app.get("/health/ready", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (app.locals.shuttingDown) return res.status(503).json({ status: "not_ready" });
    let timer;
    try {
      await Promise.race([db.$queryRaw`SELECT 1`, new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Readiness timeout")), timeoutMs);
      })]);
      if (app.locals.shuttingDown) throw new Error("Shutting down");
      return res.json({ status: "ready" });
    } catch { return res.status(503).json({ status: "not_ready" }); }
    finally { clearTimeout(timer); }
  });
}
