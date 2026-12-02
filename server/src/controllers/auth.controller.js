import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import {
  verifyRefreshToken,
} from "../utils/jwt.js";
import { verifyGoogleIdToken } from "../utils/googleAuth.js";
import { withUserLock } from "../utils/userTransaction.js";
import { createSession, sessionTokens, matchesRefreshToken, requireSession } from "../utils/sessions.js";
import { storageUsage, assertQuota, validateAsset } from "../utils/storage.js";
import { getCloudinaryResource } from "../utils/cloudinary.upload.js";
import { drainAvatarDeletions } from "../utils/trash.js";


// Standard security cookie configurations (lax in dev, none in production for cross-site deployment)
const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
});

const generateAndStoreTokens = (userId, expectedPasswordHash) => withUserLock(userId, async (tx) => {
  if (expectedPasswordHash !== undefined) {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!user || user.passwordHash !== expectedPasswordHash) throw new ApiError(401, "Credentials changed. Sign in again.");
  }
  await tx.refreshToken.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  return createSession(tx, userId);
});

// Register a new user account with hashed password and initial token session
export const register = async (req, res, next) => {
  try {
    const { email, username, password } = req.body;

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
    });

    if (existingUser) {
      if (existingUser.email === email) {
        throw new ApiError(409, "User with this email already exists");
      }
      if (existingUser.username === username) {
        throw new ApiError(409, "Username is already taken");
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        username: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    const tokens = await generateAndStoreTokens(user.id);
    setSessionCookies(res, tokens);

    return res
      .status(201)
      .json(
        new ApiResponse(
          201,
          { user: { ...user, hasPassword: true } },
          "User registered successfully"
        )
      );
  } catch (error) {
    next(error);
  }
};

// Authenticate user credentials and create a new session
export const login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
    });

    if (!user) {
      throw new ApiError(401, "Invalid credentials");
    }

    if (!user.passwordHash) {
      throw new ApiError(
        400,
        "This account was created with Google OAuth. Please sign in using Google."
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new ApiError(401, "Invalid credentials");
    }

    const tokens = await generateAndStoreTokens(user.id, user.passwordHash);
    setSessionCookies(res, tokens);

    const userWithoutPassword = {
      id: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
      hasPassword: true,
    };

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { user: userWithoutPassword },
          "Login successful"
        )
      );
  } catch (error) {
    next(error);
  }
};

// Rotate refresh token (invalidate old token hash, issue new token pair)
export const refresh = async (req, res, next) => {
  try {
    const incoming = req.cookies?.refreshToken || req.body?.refreshToken;
    let decoded;
    try { decoded = verifyRefreshToken(incoming); }
    catch { throw new ApiError(401, "Invalid or expired refresh token"); }
    const tokens = await withUserLock(decoded.id, async (tx) => {
      const current = await requireSession(tx, decoded.tokenId, decoded.id);
      if (!await matchesRefreshToken(incoming, current.tokenHash)) {
        throw new ApiError(409, "Session was refreshed in another tab. Retry with the current cookie.");
      }
      const replacement = sessionTokens(decoded.id, current.id);
      await tx.refreshToken.update({ where: { id: current.id }, data: { tokenHash: replacement.tokenHash, expiresAt: replacement.expiresAt } });
      return replacement;
    });
    setSessionCookies(res, tokens);
    return res.json(new ApiResponse(200, null, "Session refreshed"));
  } catch (error) { next(error); }
};

export const logout = async (req, res, next) => {
  try {
    const incoming = req.cookies?.refreshToken || req.body?.refreshToken;
    let decoded;
    try { decoded = verifyRefreshToken(incoming); } catch { /* Clear expired cookies too. */ }
    if (decoded?.tokenId) {
      await withUserLock(decoded.id, async (tx) => {
        const current = await tx.refreshToken.findUnique({ where: { id: decoded.tokenId } });
        if (current?.userId === decoded.id && await matchesRefreshToken(incoming, current.tokenHash)) {
          await tx.refreshToken.deleteMany({ where: { id: current.id, userId: decoded.id } });
        }
      });
    }
    res.clearCookie("accessToken", getCookieOptions());
    res.clearCookie("refreshToken", getCookieOptions());
    return res.json(new ApiResponse(200, null, "Logged out"));
  } catch (error) { next(error); }
};

function setSessionCookies(res, tokens) {
  res.cookie("accessToken", tokens.accessToken, { ...getCookieOptions(), expires: tokens.accessExpiresAt });
  res.cookie("refreshToken", tokens.refreshToken, { ...getCookieOptions(), expires: tokens.expiresAt });
}

// Get current authenticated user profile
export const getMe = async (req, res, next) => {
  try {
    return res
      .status(200)
      .json(
        new ApiResponse(200, { user: req.user }, "Current user fetched successfully")
      );
  } catch (error) {
    next(error);
  }
};

// Authenticate Google OAuth ID token, provision or link user, and return JWT cookies
export const googleLogin = async (req, res, next) => {
  try {
    const { idToken } = req.body;
    const { googleId, email, emailVerified, picture } =
      await verifyGoogleIdToken(idToken);

    if (!emailVerified) {
      throw new ApiError(400, "Google account email is not verified");
    }

    // 1. Check if OAuth account already exists
    let oauthAccount = await prisma.oAuthAccount.findUnique({
      where: {
        provider_providerUserId: {
          provider: "google",
          providerUserId: googleId,
        },
      },
      include: { user: true },
    });

    let user;

    if (oauthAccount) {
      user = oauthAccount.user;
      if (!user.avatarUrl && picture) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { avatarUrl: picture },
        });
      }
    } else {
      // 2. Check if a user with this email already exists
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        // Matching an email is not proof that an existing password account is trusted.
        // Linking requires an explicit authenticated flow; never merge automatically.
        throw new ApiError(409, "An account with this email already exists. Sign in using its existing method. Google account linking is not enabled.");
      } else {
        // 3. Create new user and OAuth account in a Prisma transaction
        const baseUsername = email
          .split("@")[0]
          .replace(/[^a-zA-Z0-9_]/g, "");
        const randomSuffix = Math.floor(1000 + Math.random() * 9000);
        let username = `${baseUsername}_${randomSuffix}`;

        const usernameCheck = await prisma.user.findUnique({
          where: { username },
        });
        if (usernameCheck) {
          username = `${baseUsername}_${Date.now().toString().slice(-6)}`;
        }

        user = await prisma.user.create({
          data: {
            email,
            username,
            avatarUrl: picture || null,
            passwordHash: null,
            oauthAccounts: {
              create: {
                provider: "google",
                providerUserId: googleId,
              },
            },
          },
        });
      }
    }

    const tokens = await generateAndStoreTokens(user.id);
    setSessionCookies(res, tokens);

    const userWithoutPassword = {
      id: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
      hasPassword: !!user.passwordHash,
    };

    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { user: userWithoutPassword },
          "Google login successful"
        )
      );
  } catch (error) {
    next(error);
  }
};

// ─── Update Profile (username) ────────────────────────────────────────────────
export const updateProfile = async (req, res, next) => {
  try {
    const { username } = req.body;
    const userId = req.user.id;

    // Ensure username is not already taken by another user
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing && existing.id !== userId) {
      throw new ApiError(409, "Username is already taken");
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { username },
      select: {
        id: true,
        email: true,
        username: true,
        avatarUrl: true,
        createdAt: true,
        passwordHash: true,
      },
    });

    const { passwordHash, ...user } = updated;

    return res.status(200).json(
      new ApiResponse(200, { user: { ...user, hasPassword: !!passwordHash } }, "Profile updated successfully")
    );
  } catch (error) {
    next(error);
  }
};

// ─── Set / Change Password ────────────────────────────────────────────────────
// SET mode  (OAuth user — no passwordHash): only newPassword + confirmPassword required
// CHANGE mode (password account)          : currentPassword must be verified first
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) throw new ApiError(404, "User not found");

    if (user.passwordHash) {
      // CHANGE mode — current password is required and must be correct
      if (!currentPassword) {
        throw new ApiError(400, "Current password is required to change your password");
      }
      const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isValid) {
        throw new ApiError(401, "Current password is incorrect");
      }
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    const tokens = await withUserLock(userId, async (tx) => {
      await requireSession(tx, req.sessionId, userId);
      const current = await tx.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
      if (current.passwordHash !== user.passwordHash) throw new ApiError(409, "Password changed during this request. Retry.");
      await tx.user.update({ where: { id: userId }, data: { passwordHash: newHash } });
      await tx.refreshToken.deleteMany({ where: { userId, id: { not: req.sessionId } } });
      const replacement = sessionTokens(userId, req.sessionId);
      await tx.refreshToken.update({ where: { id: req.sessionId }, data: { tokenHash: replacement.tokenHash, expiresAt: replacement.expiresAt } });
      return replacement;
    });
    setSessionCookies(res, tokens);

    const message = user.passwordHash
      ? "Password changed successfully. Other sessions have been signed out."
      : "Password set successfully. You can now sign in with your email and password.";

    return res.status(200).json(new ApiResponse(200, null, message));
  } catch (error) {
    next(error);
  }
};

// ─── Update / Remove Avatar ──────────────────────────────────────────────────
export const updateAvatar = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { publicId } = req.body;
    let asset;
    if (publicId) {
      if (!publicId.startsWith(`vaultAvatars/${userId}/`)) throw new ApiError(403, "Avatar does not belong to this account");
      asset = await getCloudinaryResource(publicId, "image", "upload");
    }
    const updated = await withUserLock(userId, async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (publicId && user.avatarPublicId === publicId) return user;
      let pending;
      if (publicId) {
        pending = await tx.pendingUpload.findUnique({ where: { publicId } });
        if (!pending || pending.userId !== userId || pending.purpose !== "avatar" || pending.consumedAt || pending.expiresAt <= new Date()) {
          throw new ApiError(409, "Avatar upload is missing, consumed, or expired");
        }
        validateAsset(asset, pending, "upload");
        const usage = await storageUsage(tx, userId);
        assertQuota(usage.totalBytes - pending.size + asset.bytes);
        await tx.pendingUpload.update({ where: { id: pending.id }, data: { consumedAt: new Date() } });
      }
      if (user.avatarPublicId) {
        await tx.assetDeletion.upsert({ where: { publicId: user.avatarPublicId }, update: {},
          create: { userId, publicId: user.avatarPublicId, size: user.avatarSize, resourceType: "image", deliveryType: "upload" } });
      }
      return tx.user.update({ where: { id: userId }, data: {
        avatarUrl: publicId ? asset.secure_url : null, avatarPublicId: publicId || null, avatarSize: publicId ? asset.bytes : 0 } });
    });
    await drainAvatarDeletions(userId).catch(() => {}); // Durable cleanup can be retried independently of profile saving.
    const { passwordHash, avatarPublicId, avatarSize, ...user } = updated;
    return res.json(new ApiResponse(200, { user: { ...user, hasPassword: !!passwordHash } }, publicId ? "Profile picture updated" : "Profile picture removed"));
  } catch (error) { next(error); }
};
