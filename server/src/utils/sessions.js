import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import ApiError from "./ApiError.js";
import { generateAccessToken, generateRefreshToken } from "./jwt.js";

// Refresh JWTs are high-entropy credentials. Hash the full token, avoiding bcrypt's 72-byte truncation.
export const hashRefreshToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
export async function matchesRefreshToken(token, hash) {
  if (hash.startsWith("$2")) return bcrypt.compare(token, hash); // One-time legacy upgrade on rotation.
  if (!/^[a-f0-9]{64}$/.test(hash)) return false;
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(hashRefreshToken(token), "hex"));
}

export function sessionTokens(userId, sessionId = crypto.randomUUID()) {
  const accessToken = generateAccessToken(userId, sessionId);
  const refreshToken = generateRefreshToken(userId, sessionId);
  const expiresAt = new Date(jwt.decode(refreshToken).exp * 1000);
  return { accessToken, refreshToken, sessionId, expiresAt, accessExpiresAt: new Date(jwt.decode(accessToken).exp * 1000), tokenHash: hashRefreshToken(refreshToken) };
}

export async function createSession(tx, userId, sessionId) {
  const tokens = sessionTokens(userId, sessionId);
  await tx.refreshToken.create({ data: { id: tokens.sessionId, userId, tokenHash: tokens.tokenHash, expiresAt: tokens.expiresAt } });
  return tokens;
}

export async function requireSession(tx, sessionId, userId) {
  if (typeof sessionId !== "string") throw new ApiError(401, "Session needs to be refreshed");
  const session = await tx.refreshToken.findUnique({ where: { id: sessionId } });
  if (!session || session.userId !== userId || session.expiresAt <= new Date()) throw new ApiError(401, "Session has expired or been revoked");
  return session;
}
