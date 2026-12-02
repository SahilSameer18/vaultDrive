import http from "node:http";

export async function startServer({ app, db, cleanup, port, host, signals = process, shutdownMs = 10_000, logger = console }) {
  try { await db.$connect(); await db.$queryRaw`SELECT 1`; }
  catch (error) { await db.$disconnect().catch(() => {}); throw error; }
  const server = http.createServer(app);
  server.requestTimeout = 120_000;
  server.headersTimeout = 30_000;
  server.keepAliveTimeout = 5000;
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen({ port, host }, () => { server.off("error", reject); resolve(); });
    });
  } catch (error) { await db.$disconnect(); throw error; }
  const runCleanup = () => Promise.resolve().then(cleanup).catch(() => logger.error("Expired-session cleanup failed"));
  let maintenance = runCleanup();
  const interval = setInterval(() => { maintenance = maintenance.then(runCleanup); }, 24 * 60 * 60 * 1000);
  interval.unref();
  let stopping;
  const shutdown = () => {
    if (stopping) return stopping;
    app.locals.shuttingDown = true;
    clearInterval(interval);
    stopping = (async () => {
      let deadline;
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeIdleConnections();
        deadline = setTimeout(() => server.closeAllConnections(), shutdownMs);
        deadline.unref();
      });
      clearTimeout(deadline);
      // Pool query timeouts bound any outstanding maintenance/query work.
      await maintenance;
      await db.$disconnect();
      signals.off("SIGTERM", onSignal); signals.off("SIGINT", onSignal);
    })();
    return stopping;
  };
  const onSignal = () => { shutdown().catch(() => { logger.error("Server shutdown failed"); process.exitCode = 1; }); };
  signals.on("SIGTERM", onSignal); signals.on("SIGINT", onSignal);
  return { server, shutdown };
}
