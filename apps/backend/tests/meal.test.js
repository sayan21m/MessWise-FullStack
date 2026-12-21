import { beforeAll, describe, expect, jest, test } from "@jest/globals";

jest.unstable_mockModule("../src/services/email.service.js", () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue("mock-verification-id"),
  sendMessInvitationEmail: jest.fn().mockResolvedValue("mock-invitation-id"),
  sendPasswordResetEmail: jest.fn().mockResolvedValue("mock-reset-id"),
}));

const { default: request } = await import("supertest");
const { default: app } = await import("../src/app.js");
const { default: prisma } = await import("../src/config/db.js");

describe("Meal API Tests", () => {
  const password = "messWise@123";
  const stamp = Date.now();
  const adminMail = `meal_admin_${stamp}@messwise.test`;
  const memberMail = `meal_member_${stamp}@messwise.test`;
  const outsiderMail = `meal_outsider_${stamp}@messwise.test`;
  const mealManagerMail = `meal_manager_${stamp}@messwise.test`;
  const fundManagerMail = `meal_fund_${stamp}@messwise.test`;

  let adminToken;
  let memberToken;
  let outsiderToken;
  let mealManagerToken;
  let fundManagerToken;
  let adminMealId;
  let managedMealId;
  let adminUserId;
  let memberUserId;
  let outsiderUserId;
  let messId;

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
    const response = await request(app).post("/api/v1/login").send({ mail, password });

    expect(response.status).toBe(200);
    return response.body.accessToken;
  }

  const auth = (token) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    adminUserId = await registerAndVerify(adminMail, "Meal", "Admin");
    adminToken = await login(adminMail);

    const messResponse = await request(app)
      .post("/api/v1/mess")
      .set(auth(adminToken))
      .send({ mess_name: `Meal Mess ${stamp}` });

    expect(messResponse.status).toBe(201);
    messId = messResponse.body.data.mess_id;

    memberUserId = await registerAndVerify(memberMail, "Meal", "Member");
    memberToken = await login(memberMail);
    await prisma.messMembership.create({
      data: { user_id: memberUserId, mess_id: messId, role: "MEMBER" },
    });

    outsiderUserId = await registerAndVerify(outsiderMail, "Meal", "Outsider");
    outsiderToken = await login(outsiderMail);

    const mealManagerUserId = await registerAndVerify(mealManagerMail, "Meal", "Manager");
    mealManagerToken = await login(mealManagerMail);
    await prisma.messMembership.create({
      data: { user_id: mealManagerUserId, mess_id: messId, role: "MEAL_MANAGER" },
    });

    const fundManagerUserId = await registerAndVerify(fundManagerMail, "Meal", "Fund");
    fundManagerToken = await login(fundManagerMail);
    await prisma.messMembership.create({
      data: { user_id: fundManagerUserId, mess_id: messId, role: "FUND_MANAGER" },
    });
  });

  test("should create a meal record for the admin", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(adminToken))
      .send({ meal_count: 2 });

    expect(response.status).toBe(201);
    adminMealId = response.body.data.meal_id;
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe("Meal record created successfully");
    expect(response.body.data).toEqual({
      meal_id: expect.any(Number),
      mess_id: messId,
      user_id: adminUserId,
      meal_count: 2,
      record_date: expect.any(String),
    });
  });

  test("should not create a duplicate meal record for the same day", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(adminToken))
      .send({ meal_count: 1 });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("A meal record already exists for this member on this date");
  });

  test("should let admin record meals on behalf of a member", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(adminToken))
      .send({ meal_count: 3, user_id: memberUserId });

    expect(response.status).toBe(201);
    expect(response.body.data.user_id).toBe(memberUserId);
    expect(response.body.data.meal_count).toBe(3);
  });

  test("should not record meals for a non-member", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(adminToken))
      .send({ meal_count: 1, user_id: outsiderUserId, record_date: "2026-01-05" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Selected user is not a member of this mess");
  });

  test("should not let a plain member record meals", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(memberToken))
      .send({ meal_count: 1, record_date: "2026-01-06" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Only admins and meal managers can manage meal records");
  });

  test("should not let a fund manager record meals", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(fundManagerToken))
      .send({ meal_count: 1, record_date: "2026-01-06" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Only admins and meal managers can manage meal records");
  });

  test("should let a meal manager record meals for any member with no count limit", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(mealManagerToken))
      .send({ meal_count: 150, user_id: memberUserId, record_date: "2026-01-10" });

    expect(response.status).toBe(201);
    expect(response.body.data.user_id).toBe(memberUserId);
    expect(response.body.data.meal_count).toBe(150);
    managedMealId = response.body.data.meal_id;
  });

  test("should let a meal manager update a meal record", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/meals/${managedMealId}`)
      .set(auth(mealManagerToken))
      .send({ meal_count: 4 });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Meal record updated successfully");
    expect(response.body.data.meal_id).toBe(managedMealId);
    expect(response.body.data.meal_count).toBe(4);
  });

  test("should reject an empty meal update", async () => {
    const response = await request(app)
      .patch(`/api/v1/mess/${messId}/meals/${managedMealId}`)
      .set(auth(adminToken))
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  test("should not let a member or fund manager update or delete meals", async () => {
    for (const token of [memberToken, fundManagerToken]) {
      const update = await request(app)
        .patch(`/api/v1/mess/${messId}/meals/${managedMealId}`)
        .set(auth(token))
        .send({ meal_count: 9 });

      expect(update.status).toBe(403);

      const remove = await request(app)
        .delete(`/api/v1/mess/${messId}/meals/${managedMealId}`)
        .set(auth(token));

      expect(remove.status).toBe(403);
    }
  });

  test("should let a member read their own record but not someone else's", async () => {
    const own = await request(app)
      .get(`/api/v1/mess/${messId}/meals/${managedMealId}`)
      .set(auth(memberToken));

    expect(own.status).toBe(200);
    expect(own.body.data.user_id).toBe(memberUserId);

    const other = await request(app)
      .get(`/api/v1/mess/${messId}/meals/${adminMealId}`)
      .set(auth(memberToken));

    expect(other.status).toBe(404);
    expect(other.body.message).toBe("Meal record not found");
  });

  test("should let an admin delete a meal record", async () => {
    const response = await request(app)
      .delete(`/api/v1/mess/${messId}/meals/${managedMealId}`)
      .set(auth(adminToken));

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Meal record deleted successfully");
    expect(response.body.data.meal_id).toBe(managedMealId);

    const missing = await request(app)
      .get(`/api/v1/mess/${messId}/meals/${managedMealId}`)
      .set(auth(adminToken));

    expect(missing.status).toBe(404);
  });

  test("should reject invalid meal data", async () => {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(adminToken))
      .send({ meal_count: -1 });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  test("should require authentication", async () => {
    const response = await request(app).get(`/api/v1/mess/${messId}/meals`);

    expect(response.status).toBe(401);
  });

  test("should list every record for admin", async () => {
    const response = await request(app).get(`/api/v1/mess/${messId}/meals`).set(auth(adminToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data[0]).toEqual({
      meal_id: expect.any(Number),
      mess_id: messId,
      user_id: expect.any(Number),
      meal_count: expect.any(Number),
      record_date: expect.any(String),
      user: {
        user_id: expect.any(Number),
        first_name: expect.any(String),
        last_name: expect.any(String),
      },
    });
  });

  test("should list only own records for a fund manager", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/meals`)
      .set(auth(fundManagerToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  test("should list every record for a meal manager", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/meals`)
      .set(auth(mealManagerToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
  });

  test("should list only own records for a member", async () => {
    const response = await request(app).get(`/api/v1/mess/${messId}/meals`).set(auth(memberToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].user_id).toBe(memberUserId);
  });

  test("should not let an outsider read meal data", async () => {
    for (const path of ["meals", "meals/total", "meals/rate", "monthly-cash-out"]) {
      const response = await request(app)
        .get(`/api/v1/mess/${messId}/${path}`)
        .set(auth(outsiderToken));

      expect(response.status).toBe(403);
      expect(response.body.message).toBe("You are not a member of this mess");
    }
  });

  test("should return the total meal count for the month", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/meals/total`)
      .set(auth(memberToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      mess_id: messId,
      month: expect.stringMatching(/^\d{4}-\d{2}$/),
      start_date: expect.any(String),
      end_date: expect.any(String),
      total_meal_count: 5,
    });
  });

  test("should return a zero meal rate when nothing was spent", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/meals/rate`)
      .set(auth(memberToken));

    expect(response.status).toBe(200);
    expect(response.body.data.total_cash_out).toBe(0);
    expect(response.body.data.meal_rate).toBe(0);
  });

  test("should return the monthly cash out", async () => {
    const cashOut = await request(app)
      .post(`/api/v1/mess/${messId}/cashout`)
      .set(auth(adminToken))
      .send({ amount: 250, category: "Groceries" });

    expect(cashOut.status).toBe(201);

    const response = await request(app)
      .get(`/api/v1/mess/${messId}/monthly-cash-out`)
      .set(auth(memberToken));

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Monthly cash out fetched successfully");
    expect(response.body.data).toEqual({
      mess_id: messId,
      month: expect.stringMatching(/^\d{4}-\d{2}$/),
      start_date: expect.any(String),
      end_date: expect.any(String),
      total_cash_out: 250,
    });
  });

  test("should calculate the meal rate from cash out and meal count", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/meals/rate`)
      .set(auth(memberToken));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      mess_id: messId,
      month: expect.stringMatching(/^\d{4}-\d{2}$/),
      start_date: expect.any(String),
      end_date: expect.any(String),
      total_meal_count: 5,
      total_cash_out: 250,
      meal_rate: 50,
    });
  });

  test("should calculate totals, cash out and rate for the requested month only", async () => {
    const empty = await request(app)
      .get(`/api/v1/mess/${messId}/meals/rate?month=2020-02`)
      .set(auth(memberToken));

    expect(empty.status).toBe(200);
    expect(empty.body.data.month).toBe("2020-02");
    expect(empty.body.data.total_meal_count).toBe(0);
    expect(empty.body.data.total_cash_out).toBe(0);
    expect(empty.body.data.meal_rate).toBe(0);

    await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(adminToken))
      .send({ meal_count: 3, record_date: "2020-03-05" });

    // Meals but no spending that month: the rate must be 0, not this month's rate.
    const noSpend = await request(app)
      .get(`/api/v1/mess/${messId}/meals/rate?month=2020-03`)
      .set(auth(memberToken));

    expect(noSpend.body.data.total_meal_count).toBe(3);
    expect(noSpend.body.data.total_cash_out).toBe(0);
    expect(noSpend.body.data.meal_rate).toBe(0);

    await request(app)
      .post(`/api/v1/mess/${messId}/cashout`)
      .set(auth(adminToken))
      .send({ amount: 90, transaction_date: "2020-03-10T12:00:00.000Z" });

    const spend = await request(app)
      .get(`/api/v1/mess/${messId}/meals/rate?month=2020-03`)
      .set(auth(memberToken));

    expect(spend.body.data.total_cash_out).toBe(90);
    expect(spend.body.data.meal_rate).toBe(30);

    const total = await request(app)
      .get(`/api/v1/mess/${messId}/meals/total?month=2020-03`)
      .set(auth(memberToken));

    expect(total.body.data.total_meal_count).toBe(3);

    const cashOut = await request(app)
      .get(`/api/v1/mess/${messId}/monthly-cash-out?month=2020-03`)
      .set(auth(memberToken));

    expect(cashOut.body.data.total_cash_out).toBe(90);

    const current = await request(app)
      .get(`/api/v1/mess/${messId}/meals/rate`)
      .set(auth(memberToken));

    expect(current.body.data.total_meal_count).toBe(5);
    expect(current.body.data.meal_rate).toBe(50);
  });

  test("should calculate a member's due for the month as cash in minus meals times rate", async () => {
    // Current month: 5 meals and 250 spent (rate 50), so the member's 3 meals cost 150.
    const before = await request(app).get(`/api/v1/mess/${messId}/due`).set(auth(memberToken));

    expect(before.status).toBe(200);
    expect(before.body.message).toBe("Due fetched successfully");
    expect(before.body.data).toEqual({
      mess_id: messId,
      user_id: memberUserId,
      month: expect.stringMatching(/^\d{4}-\d{2}$/),
      total_meal_count: 3,
      meal_rate: 50,
      meal_cost: 150,
      total_cash_in: 0,
      total_cleared: 0,
      due: -150,
    });

    await request(app)
      .post(`/api/v1/mess/${messId}/cashin`)
      .set(auth(memberToken))
      .send({ amount: 40 });

    const after = await request(app).get(`/api/v1/mess/${messId}/due`).set(auth(memberToken));

    expect(after.body.data.total_cash_in).toBe(40);
    expect(after.body.data.due).toBe(-110);
  });

  test("should keep each month's due isolated", async () => {
    // 2020-03: 3 meals (admin only) and 90 spent. The member had no meals and paid nothing.
    const member = await request(app)
      .get(`/api/v1/mess/${messId}/due?month=2020-03`)
      .set(auth(memberToken));

    expect(member.status).toBe(200);
    expect(member.body.data).toMatchObject({
      month: "2020-03",
      total_meal_count: 0,
      meal_rate: 30,
      meal_cost: 0,
      total_cash_in: 0,
      total_cleared: 0,
      due: 0,
    });

    const admin = await request(app)
      .get(`/api/v1/mess/${messId}/due?month=2020-03`)
      .set(auth(adminToken));

    expect(admin.body.data).toMatchObject({ total_meal_count: 3, meal_cost: 90, due: -90 });

    // The current month is not affected by the older month.
    const current = await request(app).get(`/api/v1/mess/${messId}/due`).set(auth(adminToken));

    expect(current.body.data).toMatchObject({ total_meal_count: 2, meal_cost: 100, due: -100 });

    const empty = await request(app)
      .get(`/api/v1/mess/${messId}/due?month=2019-01`)
      .set(auth(adminToken));

    expect(empty.body.data).toMatchObject({ meal_rate: 0, meal_cost: 0, due: 0 });
  });

  test("should reject an invalid due month", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/due?month=2026-13`)
      .set(auth(memberToken));

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Month must be in YYYY-MM format");
  });

  test("should let admins and fund managers read another member's due", async () => {
    for (const token of [adminToken, fundManagerToken]) {
      const response = await request(app)
        .get(`/api/v1/mess/${messId}/due?user_id=${memberUserId}`)
        .set(auth(token));

      expect(response.status).toBe(200);
      expect(response.body.data.user_id).toBe(memberUserId);
      expect(response.body.data.due).toBe(-110);
    }
  });

  test("should not let other roles read another member's due", async () => {
    for (const token of [memberToken, mealManagerToken]) {
      const response = await request(app)
        .get(`/api/v1/mess/${messId}/due?user_id=${adminUserId}`)
        .set(auth(token));

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(
        "Only admins and fund managers can view other members' dues"
      );
    }
  });

  test("should validate the due user_id", async () => {
    const invalid = await request(app)
      .get(`/api/v1/mess/${messId}/due?user_id=abc`)
      .set(auth(adminToken));

    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe("Invalid user ID");

    const outsider = await request(app)
      .get(`/api/v1/mess/${messId}/due?user_id=${outsiderUserId}`)
      .set(auth(adminToken));

    expect(outsider.status).toBe(404);
    expect(outsider.body.message).toBe("Selected user is not a member of this mess");
  });

  test("should show a zero due when the month is fully settled", async () => {
    await request(app)
      .post(`/api/v1/mess/${messId}/cashin`)
      .set(auth(memberToken))
      .send({ amount: 110 });

    const response = await request(app).get(`/api/v1/mess/${messId}/due`).set(auth(memberToken));

    expect(response.status).toBe(200);
    expect(response.body.data.due).toBe(0);
    expect(response.body.data.total_cash_in).toBe(150);
  });

  test("should not let an outsider read dues", async () => {
    const response = await request(app).get(`/api/v1/mess/${messId}/due`).set(auth(outsiderToken));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("You are not a member of this mess");
  });

  test("should reject an invalid month", async () => {
    for (const path of ["meals/total", "meals/rate", "monthly-cash-out"]) {
      const response = await request(app)
        .get(`/api/v1/mess/${messId}/${path}?month=2026-13`)
        .set(auth(memberToken));

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Month must be in YYYY-MM format");
    }
  });
});
