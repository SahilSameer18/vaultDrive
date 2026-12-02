export function validateEnvironment(env = process.env) {
  const errors = [];
  const mode = env.NODE_ENV || "development";
  if (!["development", "test", "production"].includes(mode)) errors.push("NODE_ENV");
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push("PORT");
  for (const key of ["DATABASE_URL", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET", "SHARE_ACCESS_TOKEN_SECRET", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET", "GOOGLE_CLIENT_ID"]) {
    if (!env[key]?.trim()) errors.push(key);
  }
  try { if (!["postgres:", "postgresql:"].includes(new URL(env.DATABASE_URL).protocol)) errors.push("DATABASE_URL"); }
  catch { errors.push("DATABASE_URL"); }
  const secrets = [env.ACCESS_TOKEN_SECRET, env.REFRESH_TOKEN_SECRET, env.SHARE_ACCESS_TOKEN_SECRET];
  if (mode === "production" && (secrets.some((value) => !value || value.length < 32) || new Set(secrets).size !== 3)) errors.push("distinct JWT secrets (at least 32 characters each)");
  const origin = (value, key) => {
    try {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== "/" || (mode === "production" && url.protocol !== "https:")) throw new Error();
      return url.origin;
    } catch { errors.push(key); return ""; }
  };
  const clientUrl = origin(env.CLIENT_URL || (mode !== "production" ? "http://localhost:5173" : ""), "CLIENT_URL (origin only)");
  const publicApiUrl = origin(env.PUBLIC_API_URL || env.RENDER_EXTERNAL_URL || (mode !== "production" ? `http://localhost:${port}` : ""), "PUBLIC_API_URL (origin only)");
  for (const key of ["ACCESS_TOKEN_EXPIRY", "REFRESH_TOKEN_EXPIRY"]) {
    if (env[key] && !/^[1-9]\d*(s|m|h|d|w|y)$/.test(env[key])) errors.push(`${key} (positive duration with units)`);
  }
  if (errors.length) throw new Error(`Invalid or missing configuration: ${[...new Set(errors)].join(", ")}`);
  return { port, clientUrl, publicApiUrl };
}
