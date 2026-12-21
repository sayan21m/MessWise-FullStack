import prisma from "../config/db.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { generateAccessToken, generateOpaqueToken, hashToken } from "../utils/token.js";
import { sendPasswordResetEmail } from "./email.service.js";
import { OAuth2Client } from "google-auth-library";
import crypto from "node:crypto";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const REMEMBER_SESSION_DAYS = 30;
const SHORT_SESSION_DAYS = 1;
const RESET_LINK_MINUTES = 60;
const RESET_RESEND_SECONDS = 60;

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function publicUser(user) {
  return {
    user_id: user.user_id,
    first_name: user.first_name,
    last_name: user.last_name,
    mail: user.mail,
  };
}

function lockedError(lockedUntil) {
  const minutes = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 60000));
  return createError(
    `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    429
  );
}

async function createRefreshToken(user_id, lifetimeMs) {
  const { token, token_hash } = generateOpaqueToken();
  const created_at = new Date();

  await prisma.refreshToken.create({
    data: {
      user_id,
      token_hash,
      created_at,
      expires_at: new Date(created_at.getTime() + lifetimeMs),
    },
  });

  return token;
}

async function issueSession(user, remember = true) {
  const now = new Date();

  await prisma.refreshToken.deleteMany({
    where: {
      user_id: user.user_id,
      OR: [{ expires_at: { lte: now } }, { revoked_at: { lte: new Date(now.getTime() - DAY_MS) } }],
    },
  });

  const lifetimeMs = (remember ? REMEMBER_SESSION_DAYS : SHORT_SESSION_DAYS) * DAY_MS;
  const refreshToken = await createRefreshToken(user.user_id, lifetimeMs);

  return {
    accessToken: generateAccessToken(user),
    refreshToken,
    user: publicUser(user),
  };
}

export async function loginUser(user_data) {
  const { mail, password, remember = false } = user_data;

  const user = await prisma.user.findUnique({
    where: {
      mail: mail.trim().toLowerCase(),
    },
  });

  if (!user) {
    throw createError("Invalid email or password", 401);
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw lockedError(user.lockedUntil);
  }

  if (!user.password_hash) {
    throw createError("Please login using Google", 401);
  }

  const isPasswordValid = await verifyPassword(password, user.password_hash);

  if (!isPasswordValid) {
    const updated = await prisma.user.update({
      where: { user_id: user.user_id },
      data: { failedLoginAttempts: { increment: 1 } },
    });

    if (updated.failedLoginAttempts >= MAX_FAILED_LOGINS) {
      const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
      await prisma.user.update({
        where: { user_id: user.user_id },
        data: { failedLoginAttempts: 0, lockedUntil },
      });
      throw lockedError(lockedUntil);
    }

    throw createError("Invalid email or password", 401);
  }

  await prisma.user.update({
    where: { user_id: user.user_id },
    data: { failedLoginAttempts: 0, lockedUntil: null },
  });

  if (!user.email_verified) {
    throw createError("Please verify your email before logging in", 403);
  }

  await prisma.user.update({
    where: { user_id: user.user_id },
    data: { lastLogin: new Date() },
  });

  return issueSession(user, remember);
}

export async function refreshSession(refresh_token) {
  const expired = createError("Your session has expired. Please sign in again.", 401);
  const record = await prisma.refreshToken.findUnique({
    where: { token_hash: hashToken(refresh_token) },
    include: { user: true },
  });

  const now = new Date();

  if (!record || record.revoked_at || record.expires_at <= now || !record.user.is_active) {
    throw expired;
  }

  const lifetimeMs = record.expires_at.getTime() - record.created_at.getTime();

  const refreshToken = await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: { token_id: record.token_id, revoked_at: null },
      data: { revoked_at: now },
    });

    if (revoked.count !== 1) {
      throw expired;
    }

    const { token, token_hash } = generateOpaqueToken();
    await tx.refreshToken.create({
      data: {
        user_id: record.user_id,
        token_hash,
        created_at: now,
        expires_at: new Date(now.getTime() + lifetimeMs),
      },
    });

    return token;
  });

  return {
    accessToken: generateAccessToken(record.user),
    refreshToken,
    user: publicUser(record.user),
  };
}

export async function revokeSession(refresh_token) {
  await prisma.refreshToken.updateMany({
    where: { token_hash: hashToken(refresh_token), revoked_at: null },
    data: { revoked_at: new Date() },
  });
}

export async function requestPasswordReset(mail) {
  const user = await prisma.user.findUnique({
    where: { mail: mail.trim().toLowerCase() },
  });

  if (!user || !user.is_active) {
    return;
  }

  const recent = await prisma.passwordReset.findFirst({
    where: {
      user_id: user.user_id,
      created_at: { gt: new Date(Date.now() - RESET_RESEND_SECONDS * 1000) },
    },
  });

  if (recent) {
    return;
  }

  const { token, token_hash } = generateOpaqueToken();

  await prisma.passwordReset.create({
    data: {
      user_id: user.user_id,
      token_hash,
      expires_at: new Date(Date.now() + RESET_LINK_MINUTES * 60 * 1000),
    },
  });

  try {
    await sendPasswordResetEmail(user.mail, token, user.first_name);
  } catch (error) {
    console.error("Password reset email failed:", error.message);
  }
}

export async function resetPassword(token, password) {
  const invalid = createError("This reset link is invalid or has expired.", 400);
  const reset = await prisma.passwordReset.findUnique({
    where: { token_hash: hashToken(token) },
  });

  const now = new Date();

  if (!reset || reset.used_at || reset.expires_at <= now) {
    throw invalid;
  }

  const password_hash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    const used = await tx.passwordReset.updateMany({
      where: { reset_id: reset.reset_id, used_at: null },
      data: { used_at: now },
    });

    if (used.count !== 1) {
      throw invalid;
    }

    await tx.passwordReset.updateMany({
      where: { user_id: reset.user_id, used_at: null },
      data: { used_at: now },
    });

    await tx.user.update({
      where: { user_id: reset.user_id },
      data: {
        password_hash,
        email_verified: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    await tx.refreshToken.updateMany({
      where: { user_id: reset.user_id, revoked_at: null },
      data: { revoked_at: now },
    });
  });
}

export async function verifyUserEmail(token) {
  const token_hash = crypto.createHash("sha256").update(token).digest("hex");

  const emailVerification = await prisma.emailVerification.findUnique({
    where: {
      token_hash,
    },
  });

  if (!emailVerification) {
    throw createError("Invalid token", 400);
  }

  if (emailVerification.used_at) {
    throw createError("Token has already been used", 400);
  }

  const now = new Date();

  if (emailVerification.expires_at <= now) {
    throw createError("Verification token has expired", 400);
  }

  const user = await prisma.$transaction(async (tx) => {
    const result = await tx.emailVerification.updateMany({
      where: {
        verification_id: emailVerification.verification_id,
        used_at: null,
        expires_at: {
          gt: now,
        },
      },
      data: {
        used_at: now,
      },
    });

    if (result.count !== 1) {
      throw createError("Token is invalid, expired, or already used", 400);
    }

    return await tx.user.update({
      where: {
        user_id: emailVerification.user_id,
      },
      data: {
        email_verified: true,
      },
    });
  });

  return {
    user_id: user.user_id,
    first_name: user.first_name,
    last_name: user.last_name,
    mail: user.mail,
    email_verified: user.email_verified,
  };
}

export async function verifyGoogleToken(id_token) {
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload.email_verified) {
      throw createError("Google email is not verified", 401);
    }

    return {
      google_id: payload.sub,
      mail: payload.email.toLowerCase(),
      first_name: payload.given_name ?? "",
      last_name: payload.family_name ?? "",
    };
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    throw createError("Invalid Google ID token", 401);
  }
}

export async function googleLogin(id_token) {
  const googleUser = await verifyGoogleToken(id_token);

  let user = await prisma.user.findUnique({
    where: {
      google_id: googleUser.google_id,
    },
  });

  if (!user) {
    const existingUser = await prisma.user.findUnique({
      where: {
        mail: googleUser.mail,
      },
    });

    if (existingUser) {
      throw createError(
        "An account already exists with this email. Please login using your password.",
        409
      );
    }

    user = await prisma.user.create({
      data: {
        first_name: googleUser.first_name,
        last_name: googleUser.last_name,
        mail: googleUser.mail,
        google_id: googleUser.google_id,
        email_verified: true,
      },
    });
  }

  await prisma.user.update({
    where: { user_id: user.user_id },
    data: { lastLogin: new Date() },
  });

  return issueSession(user, true);
}
