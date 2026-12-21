import { beforeAll, describe, expect, jest, test } from "@jest/globals";

jest.unstable_mockModule("../src/services/email.service.js", () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue("mock-verification-id"),
  sendMessInvitationEmail: jest.fn().mockResolvedValue("mock-invitation-id"),
  sendPasswordResetEmail: jest.fn().mockResolvedValue("mock-reset-id"),
}));

const { default: request } = await import("supertest");
const { default: app } = await import("../src/app.js");
const { default: prisma } = await import("../src/config/db.js");

describe("Mess Members API Tests", () => {
  const password = "messWise@123";
  const stamp = Date.now();
  const adminMail = `members_admin_${stamp}@messwise.test`;
  const memberMail = `members_member_${stamp}@messwise.test`;
  const secondAdminMail = `members_admin2_${stamp}@messwise.test`;
  const removeMail = `members_remove_${stamp}@messwise.test`;
  const outsiderMail = `members_outsider_${stamp}@messwise.test`;
  const messName = `Members Mess ${stamp}`;

  let adminToken;
  let memberToken;
  let secondAdminToken;
  let outsiderToken;
  let messId;
  let adminUserId;
  let memberUserId;
  let secondAdminUserId;
  let removeUserId;

  async function registerAndVerify(mail, first_name, last_name) {
    const response = await request(app).post("/api/v1/register").send({
      first_name,
      last_name,
      mail,
      password,
    });

    expect(response.status).toBe(201);

    await prisma.user.updateMany({
      where: { mail },
      data: { email_verified: true },
    });

    const user = await prisma.user.findUnique({ where: { mail } });
    return user.user_id;
  }

  async function login(mail) {
    const response = await request(app).post("/api/v1/login").send({
      mail,
      password,
    });

    expect(response.status).toBe(200);
    expect(response.body.accessToken).toBeDefined();

    return response.body.accessToken;
  }

  beforeAll(async () => {
    adminUserId = await registerAndVerify(adminMail, "Members", "Admin");
    adminToken = await login(adminMail);

    const messResponse = await request(app)
      .post("/api/v1/mess")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ mess_name: messName });

    expect(messResponse.status).toBe(201);
    messId = messResponse.body.data.mess_id;

    memberUserId = await registerAndVerify(memberMail, "Members", "Member");
    memberToken = await login(memberMail);
    await prisma.messMembership.create({
      data: {
        user_id: memberUserId,
        mess_id: messId,
        role: "MEMBER",
      },
    });

    secondAdminUserId = await registerAndVerify(secondAdminMail, "Members", "AdminTwo");
    secondAdminToken = await login(secondAdminMail);
    await prisma.messMembership.create({
      data: {
        user_id: secondAdminUserId,
        mess_id: messId,
        role: "ADMIN",
      },
    });

    removeUserId = await registerAndVerify(removeMail, "Members", "Remove");
    await prisma.messMembership.create({
      data: {
        user_id: removeUserId,
        mess_id: messId,
        role: "MEMBER",
      },
    });

    await registerAndVerify(outsiderMail, "Members", "Outsider");
    outsiderToken = await login(outsiderMail);
  });

  test("should get mess members with valid token", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/members`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Mess members fetched successfully");
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThanOrEqual(4);
    expect(response.body.data.some((m) => m.user_id === adminUserId)).toBe(true);
    expect(response.body.data.some((m) => m.user.mail === memberMail)).toBe(true);
  });

  test("should allow member to get mess members", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/members`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  test("should not get mess members without token", async () => {
    const response = await request(app).get(`/api/v1/mess/${messId}/members`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  test("should not get mess members when user is not a mess member", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/members`)
      .set("Authorization", `Bearer ${outsiderToken}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Unauthorized access");
  });

  test("should not allow outsider to update member role", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${memberUserId}`)
      .set("Authorization", `Bearer ${outsiderToken}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Unauthorized access");
  });

  test("should not get members for missing mess", async () => {
    const response = await request(app)
      .get("/api/v1/mess/missing-mess-id/members")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Mess not found");
  });

  test("should update member role to ADMIN", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${memberUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Member role updated successfully");
    expect(response.body.data.user_id).toBe(memberUserId);
    expect(response.body.data.role).toBe("ADMIN");
  });

  test("should update member role back to MEMBER", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${memberUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "MEMBER" });

    expect(response.status).toBe(200);
    expect(response.body.data.role).toBe("MEMBER");
  });

  test("should accept MEAL_MANAGER and FUND_MANAGER roles", async () => {
    for (const role of ["MEAL_MANAGER", "FUND_MANAGER"]) {
      const response = await request(app)
        .patch(`/api/v1/mess/${messId}/members/${memberUserId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ role });

      expect(response.status).toBe(200);
      expect(response.body.data.role).toBe(role);
    }

    await request(app)
      .patch(`/api/v1/mess/${messId}/members/${memberUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "MEMBER" });
  });

  test("should not update own role", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${adminUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "MEMBER" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("You cannot change your own role");
  });

  test("should not update member role without token", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${memberUserId}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  test("should not update member role with invalid role", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${memberUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "OWNER" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  test("should not update member role with invalid member user id", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/abc`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  test("should not allow non-admin to update member role", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${secondAdminUserId}`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ role: "MEMBER" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Unauthorized access");
  });

  test("should not update role for missing user", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/999999999`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Target user not found");
  });

  test("should demote other admin when more than one admin exists", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${secondAdminUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "MEMBER" });

    expect(response.status).toBe(200);
    expect(response.body.data.role).toBe("MEMBER");
  });

  test("should promote member back to ADMIN", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/members/${secondAdminUserId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(200);
    expect(response.body.data.role).toBe("ADMIN");
  });

  test("should not remove yourself", async () => {
    const response = await request(app)
      .delete(`/api/v1/mess/${messId}/members/${adminUserId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("You cannot remove yourself from the mess");
  });

  test("should not remove member without token", async () => {
    const response = await request(app).delete(`/api/v1/mess/${messId}/members/${removeUserId}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  test("should not allow non-admin to remove member", async () => {
    const response = await request(app)
      .delete(`/api/v1/mess/${messId}/members/${removeUserId}`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Unauthorized access");
  });

  test("should not remove missing member", async () => {
    const response = await request(app)
      .delete(`/api/v1/mess/${messId}/members/999999999`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Selected user is not a member of this mess");
  });

  test("should remove member as admin", async () => {
    const response = await request(app)
      .delete(`/api/v1/mess/${messId}/members/${removeUserId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Mess member removed successfully");
    expect(response.body.data.user_id).toBe(removeUserId);

    const membership = await prisma.messMembership.findUnique({
      where: {
        user_id_mess_id: {
          user_id: removeUserId,
          mess_id: messId,
        },
      },
    });

    expect(membership).toBeNull();
  });

  test("should not get removed member in members list", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/members`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.some((m) => m.user_id === removeUserId)).toBe(false);
  });
});
