import "dotenv/config";
import { validateEnvironment } from "./src/config/environment.js";

try {
  // Validate before importing clients or accepting traffic. Never log environment values.
  const config = validateEnvironment();
  process.env.CLIENT_URL = config.clientUrl;
  process.env.PUBLIC_API_URL = config.publicApiUrl;
  const [{ default: app }, { default: prisma }, { cleanupExpiredTokens }, { startServer }] = await Promise.all([
    import("./src/app.js"), import("./src/lib/prisma.js"), import("./src/utils/tokenCleanup.js"), import("./src/utils/serverLifecycle.js"),
  ]);
  await startServer({ app, db: prisma, cleanup: cleanupExpiredTokens, port: config.port });
  console.log(`VaultDrive API listening on port ${config.port}`);
} catch (error) {
  console.error(error.message.startsWith("Invalid or missing configuration:") ? error.message : "Server startup failed. Check database connectivity and configuration.");
  process.exitCode = 1;
}
