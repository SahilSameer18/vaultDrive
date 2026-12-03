import jwt from "jsonwebtoken";

export function contentSecret() {
  const secret = process.env.SHARE_ACCESS_TOKEN_SECRET;
  if (!secret) throw new Error("SHARE_ACCESS_TOKEN_SECRET is required");
  return secret;
}

export function serializeFiles(value, viewerId, sessionId) {
  if (Array.isArray(value)) return value.map((item) => serializeFiles(item, viewerId, sessionId));
  if (!value || typeof value !== "object" || value instanceof Date) return value;
  if (value.id && value.publicId && value.url && value.userId) {
    const { url, publicId, deliveryType, ...metadata } = value;
    if (viewerId !== value.userId) delete metadata.isFavourite;
    const origin = process.env.PUBLIC_API_URL || process.env.RENDER_EXTERNAL_URL ||
      `http://localhost:${process.env.PORT || 3000}`;
    const access = jwt.sign(
      { type: "file_access", fileId: value.id, viewerId, sessionId },
      contentSecret(),
      { expiresIn: "15m", algorithm: "HS256" }
    );
    return {
      ...serializeFiles(metadata, viewerId, sessionId),
      url: `${origin.replace(/\/$/, "")}/api/v1/files/${encodeURIComponent(value.id)}/content?access=${access}`,
    };
  }
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeFiles(item, viewerId, sessionId)]));
}

// Apply to all authenticated JSON endpoints, including nested folder/trash/sharing responses.
export function protectFileResponses(req, res, next) {
  const json = res.json;
  res.json = function (body) {
    return json.call(this, req.user ? serializeFiles(body, req.user.id, req.sessionId) : body);
  };
  next();
}
