import { z } from "zod";

// Validation schema for user registration requests
export const registerSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Invalid email format").max(254),
    username: z
      .string()
      .min(3, "Username must be at least 3 characters")
      .max(30, "Username must be at most 30 characters")
      .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
    password: z.string().min(6).refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes"),
  }),
});

// Validation schema for user login requests
export const loginSchema = z.object({
  body: z.object({
    identifier: z.string().trim().min(1).max(254),
    password: z.string().min(1).max(1024),
  }),
});

// Validation schema for Google OAuth login requests
export const googleLoginSchema = z.object({
  body: z.object({
    idToken: z.string().min(1).max(8192),
  }),
});

// Validation schema for updating user profile (username)
export const updateProfileSchema = z.object({
  body: z.object({
    username: z
      .string()
      .min(3, "Username must be at least 3 characters")
      .max(30, "Username must be at most 30 characters")
      .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  }),
});

// Validation schema for setting or changing a password
// currentPassword is optional at schema level — controller enforces it for password accounts
export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().max(1024).optional(),
      newPassword: z.string().min(6).refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes"),
      confirmPassword: z.string().min(1).max(1024),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    }),
});

// Validation schema for updating user avatar
export const updateAvatarSchema = z.object({
  body: z.object({
    avatarUrl: z.null().optional(),
    publicId: z.string().min(1).max(512).optional(),
    resourceType: z.literal("image").optional(),
  }).refine((value) => Boolean(value.publicId) !== (value.avatarUrl === null), "Provide an uploaded avatar publicId or avatarUrl: null"),
});

export const refreshSchema = z.object({ body: z.object({ refreshToken: z.string().min(1).max(4096).optional() }).optional() });

