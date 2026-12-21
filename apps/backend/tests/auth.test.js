import { beforeAll, describe, expect, jest, test } from "@jest/globals";

const resetTokensByEmail = new Map();
const sendPasswordResetEmail = jest.fn().mockImplementation(async (email, token) => {
  resetTokensByEmail.set(email, token);
  return "mock-reset-id";
});

jest.unstable_mockModule("../src/services/email.service.js", () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue("mock-verification-id"),
  sendMessInvitationEmail: jest.fn().mockResolvedValue("mock-invitation-id"),
  sendPasswordResetEmail,
}));

const { default: request } = await import("supertest");
const { default: app } = await import("../src/app.js");
const { default: prisma } = await import("../src/config/db.js");

const DAY_MS = 24 * 60 * 60 * 1000;

describe("Auth sessions, lockout and password reset", () => {
  const password = "messWise@123";
  const newPassword = "freshPass@456";
  const stamp = Date.now();
  const mail = `auth_user_${stamp}@messwise.test`;
  const lockMail = `auth_lock_${stamp}@messwise.test`;
  let userId;

  async function registerAndVerify(address) {
    const response = await request(app).post("/api/v1/register").send({
      first_name: "Auth",
      last_name: "Tester",
      mail: address,
      password,
    });
    expect(response.status).toBe(201);
    const user = await prisma.user.update({
      where: { mail: address },
      data: { email_verified: true },
    });
    return user.user_id;
  }

  const login = (address, pass = password, extra = {}) =>
    request(app)
      .post("/api/v1/login")
      .send({ mail: address, password: pass, ...extra });

  const refresh = (refresh_token) => request(app).post("/api/v1/refresh").send({ refresh_token });

  async function sessionLifetime(refreshToken) {
    const crypto = await import("node:crypto");
    const token_hash = crypto.createHash("sha256").update(refreshToken).digest("hex");
    const record = await prisma.refreshToken.findUnique({ where: { token_hash } });
    return record.expires_at.getTime() - record.created_at.getTime();
  }

  beforeAll(async () => {
    userId = await registerAndVerify(mail);
    await registerAndVerify(lockMail);
  });

  describe("refresh tokens", () => {
    test("login returns an access token and a refresh token", async () => {
      const response = await login(mail);

      expect(response.status).toBe(200);
      expect(response.body.accessToken).toBeDefined();
      expect(response.body.refreshToken).toMatch(/^[a-f0-9]{64}$/);
      expect(response.body.user.mail).toBe(mail);
    });

    test("remember me decides how long the session lasts", async () => {
      const short = await login(mail);
      const long = await login(mail, password, { remember: true });

      expect(await sessionLifetime(short.body.refreshToken)).toBe(DAY_MS);
      expect(await sessionLifetime(long.body.refreshToken)).toBe(30 * DAY_MS);
    });

    test("refresh rotates the token and keeps the session usable", async () => {
      const { body } = await login(mail, password, { remember: true });
      const response = await refresh(body.refreshToken);

      expect(response.status).toBe(200);
      expect(response.body.accessToken).toBeDefined();
      expect(response.body.refreshToken).not.toBe(body.refreshToken);
      expect(response.body.user.user_id).toBe(userId);
      expect(await sessionLifetime(response.body.refreshToken)).toBe(30 * DAY_MS);

      const messes = await request(app)
        .get("/api/v1/mess/invitations")
        .set("Authorization", `Bearer ${response.body.accessToken}`);
      expect(messes.status).toBe(200);
    });

    test("an already used refresh token is rejected", async () => {
      const { body } = await login(mail);
      await refresh(body.refreshToken);
      const reused = await refresh(body.refreshToken);

      expect(reused.status).toBe(401);
      expect(reused.body.message).toBe("Your session has expired. Please sign in again.");
    });

    test("an expired refresh token is rejected", async () => {
      const { body } = await login(mail);
      const crypto = await import("node:crypto");
      await prisma.refreshToken.update({
        where: { token_hash: crypto.createHash("sha256").update(body.refreshToken).digest("hex") },
        data: { expires_at: new Date(Date.now() - 1000) },
      });

      const response = await refresh(body.refreshToken);
      expect(response.status).toBe(401);
    });

    test("an unknown refresh token is rejected", async () => {
      const response = await refresh("f".repeat(64));
      expect(response.status).toBe(401);
    });

    test("logout revokes the refresh token", async () => {
      const { body } = await login(mail);
      const logout = await request(app)
        .post("/api/v1/logout")
        .send({ refresh_token: body.refreshToken });

      expect(logout.status).toBe(200);
      expect((await refresh(body.refreshToken)).status).toBe(401);
    });

    test("refresh requires a token", async () => {
      const response = await request(app).post("/api/v1/refresh").send({});
      expect(response.status).toBe(400);
    });
  });

  describe("account lockout", () => {
    test("four wrong passwords are only rejected", async () => {
      for (let attempt = 1; attempt <= 4; attempt += 1) {
        const response = await login(lockMail, "wrong-password");
        expect(response.status).toBe(401);
        expect(response.body.message).toBe("Invalid email or password");
      }
    });

    test("the fifth wrong password locks the account", async () => {
      const response = await login(lockMail, "wrong-password");

      expect(response.status).toBe(429);
      expect(response.body.message).toBe("Too many failed attempts. Try again in 15 minutes.");
    });

    test("the right password is refused while locked", async () => {
      const response = await login(lockMail);

      expect(response.status).toBe(429);
      expect(response.body.message).toMatch(
        /^Too many failed attempts\. Try again in \d+ minutes?\.$/
      );
    });

    test("the account opens again once the lock expires", async () => {
      await prisma.user.update({
        where: { mail: lockMail },
        data: { lockedUntil: new Date(Date.now() - 1000) },
      });

      const response = await login(lockMail);
      expect(response.status).toBe(200);

      const user = await prisma.user.findUnique({ where: { mail: lockMail } });
      expect(user.failedLoginAttempts).toBe(0);
      expect(user.lockedUntil).toBeNull();
      expect(user.lastLogin).not.toBeNull();
    });

    test("a successful login resets the failed attempt count", async () => {
      await login(lockMail, "wrong-password");
      await login(lockMail, "wrong-password");
      await login(lockMail);

      const user = await prisma.user.findUnique({ where: { mail: lockMail } });
      expect(user.failedLoginAttempts).toBe(0);
    });
  });

  describe("password reset", () => {
    let resetToken;
    let oldRefreshToken;

    test("unknown emails get the same response without an email", async () => {
      const response = await request(app)
        .post("/api/v1/forgot-password")
        .send({ mail: `nobody_${stamp}@messwise.test` });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe(
        "If an account exists for this email, a reset link has been sent."
      );
      expect(sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    test("a known email gets a reset link", async () => {
      oldRefreshToken = (await login(mail)).body.refreshToken;

      const response = await request(app).post("/api/v1/forgot-password").send({ mail });

      expect(response.status).toBe(200);
      expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
      resetToken = resetTokensByEmail.get(mail);
      expect(resetToken).toMatch(/^[a-f0-9]{64}$/);
    });

    test("asking again within a minute does not send another email", async () => {
      const response = await request(app).post("/api/v1/forgot-password").send({ mail });

      expect(response.status).toBe(200);
      expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    });

    test("an invalid token is rejected", async () => {
      const response = await request(app)
        .post("/api/v1/reset-password")
        .send({ token: "0".repeat(64), password: newPassword });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("This reset link is invalid or has expired.");
    });

    test("a short password is rejected", async () => {
      const response = await request(app)
        .post("/api/v1/reset-password")
        .send({ token: resetToken, password: "short" });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Validation failed");
    });

    test("a valid token sets the new password and signs out other sessions", async () => {
      await prisma.user.update({
        where: { mail },
        data: { failedLoginAttempts: 3 },
      });

      const response = await request(app)
        .post("/api/v1/reset-password")
        .send({ token: resetToken, password: newPassword });

      expect(response.status).toBe(200);
      expect((await login(mail)).status).toBe(401);
      expect((await login(mail, newPassword)).status).toBe(200);
      expect((await refresh(oldRefreshToken)).status).toBe(401);
    });

    test("a reset token cannot be used twice", async () => {
      const response = await request(app)
        .post("/api/v1/reset-password")
        .send({ token: resetToken, password: "anotherPass@789" });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("This reset link is invalid or has expired.");
    });

    test("an expired reset token is rejected", async () => {
      await prisma.passwordReset.updateMany({
        where: { user_id: userId },
        data: { created_at: new Date(Date.now() - 5 * 60 * 1000) },
      });
      await request(app).post("/api/v1/forgot-password").send({ mail });
      const token = resetTokensByEmail.get(mail);
      expect(token).not.toBe(resetToken);

      await prisma.passwordReset.updateMany({
        where: { user_id: userId, used_at: null },
        data: { expires_at: new Date(Date.now() - 1000) },
      });

      const response = await request(app)
        .post("/api/v1/reset-password")
        .send({ token, password: "anotherPass@789" });

      expect(response.status).toBe(400);
    });

    test("resetting verifies an unverified email", async () => {
      await prisma.user.update({ where: { mail }, data: { email_verified: false } });
      await prisma.passwordReset.updateMany({
        where: { user_id: userId },
        data: { created_at: new Date(Date.now() - 5 * 60 * 1000) },
      });
      await request(app).post("/api/v1/forgot-password").send({ mail });

      const response = await request(app)
        .post("/api/v1/reset-password")
        .send({ token: resetTokensByEmail.get(mail), password });

      expect(response.status).toBe(200);
      expect((await login(mail)).status).toBe(200);
    });
  });
});
