import ApiError from "../utils/ApiError.js";

// Reject cross-site mutations before parsing bodies or performing authentication.
// Non-browser bearer clients may omit Origin, but cookie sessions may not.
export default function protectMutations(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const allowedOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
  const origin = req.get("Origin");
  if (origin) {
    if (origin !== allowedOrigin) return next(new ApiError(403, "Request origin is not allowed"));
    return next();
  }
  const bearer = /^Bearer\s+\S+$/i.test(req.get("Authorization") || "");
  // Require Origin on public auth endpoints too, to prevent login CSRF.
  if (!bearer || req.get("Cookie")) {
    return next(new ApiError(403, "Origin header is required for this request"));
  }
  return next();
}
