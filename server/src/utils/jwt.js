import jwt from "jsonwebtoken";
import crypto from "node:crypto";

export const generateAccessToken = (userId, sessionId) => {
  return jwt.sign(
    { id: userId, sessionId },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "15m" }
  );
};

export const generateRefreshToken = (userId, tokenId = null) => {
  const payload = { id: userId, jti: crypto.randomUUID() };
  if (tokenId) payload.tokenId = tokenId;
  return jwt.sign(
    payload,
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY || "7d" }
  );
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, { algorithms: ["HS256"] });
};

export const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.REFRESH_TOKEN_SECRET, { algorithms: ["HS256"] });
};
