export function securityHeaders(apiUrl) {
  let url;
  try { url = new URL(apiUrl || "http://localhost:3000/api/v1"); }
  catch { throw new Error("VITE_API_URL must be a valid HTTP(S) API base"); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || !/^\/api\/v1\/?$/.test(url.pathname)) throw new Error("VITE_API_URL must be an HTTP(S) API base ending in /api/v1");
  const api = url.origin;
  const csp = [
    "default-src 'self'", "script-src 'self' https://accounts.google.com", "style-src 'self' 'unsafe-inline' https://accounts.google.com https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com", `img-src 'self' data: blob: https://res.cloudinary.com https://*.googleusercontent.com ${api}`,
    `media-src 'self' https://res.cloudinary.com ${api}`, `frame-src 'self' https://accounts.google.com ${api}`,
    `connect-src 'self' https://accounts.google.com https://res.cloudinary.com https://api.cloudinary.com ${api}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ") + ";";
  return { "Content-Security-Policy": csp, "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "strict-origin-when-cross-origin" };
}
