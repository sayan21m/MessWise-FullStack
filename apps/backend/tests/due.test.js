import { beforeAll, describe, expect, jest, test } from "@jest/globals";

jest.unstable_mockModule("../src/services/email.service.js", () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue("mock-verification-id"),
  sendMessInvitationEmail: jest.fn().mockResolvedValue("mock-invitation-id"),
  sendPasswordResetEmail: jest.fn().mockResolvedValue("mock-reset-id"),
}));

const { default: request } = await import("supertest");
const { default: app } = await import("../src/app.js");
const { default: prisma } = await import("../src/config/db.js");

// Two months of data for the same mess. Every month must be calculated on its own.
//
//   Previous month: Ann 4 meals, Ben 6 meals, 200 spent  -> rate 20
//                   Ann paid 0, Ben paid 150
//                   Ann due = 0 - 80 = -80, Ben due = 150 - 120 = +30
//
//   Current month:  Ann 2 meals, Ben 2 meals, 100 spent  -> rate 25
//                   Ann paid 60, Ben paid 50
//                   Ann due = 60 - 50 = +10, Ben due = 50 - 50 = 0
describe("Monthly due isolation", () => {
  const password = "messWise@123";
  const stamp = Date.now();
  const annMail = `due_ann_${stamp}@messwise.test`;
  const benMail = `due_ben_${stamp}@messwise.test`;
  const fayMail = `due_fay_${stamp}@messwise.test`;

  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  const current = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}`;
  const previousDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const previous = `${previousDate.getUTCFullYear()}-${pad(previousDate.getUTCMonth() + 1)}`;

  let annToken;
  let benToken;
  let fayToken;
  let annId;
  let benId;
  let messId;

  const auth = (token) => ({ Authorization: `Bearer ${token}` });

  async function registerAndVerify(mail, first_name) {
    const response = await request(app).post("/api/v1/register").send({
      first_name,
      last_name: "Due",
      mail,
      password,
    });

    expect(response.status).toBe(201);

    await prisma.user.updateMany({ where: { mail }, data: { email_verified: true } });

    const user = await prisma.user.findUnique({ where: { mail } });
    return user.user_id;
  }

  async function login(mail) {
    const response = await request(app).post("/api/v1/login").send({ mail, password });

    expect(response.status).toBe(200);
    return response.body.accessToken;
  }

  async function addMeal(month, userId, count) {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/meals`)
      .set(auth(annToken))
      .send({ meal_count: count, user_id: userId, record_date: `${month}-01` });

    expect(response.status).toBe(201);
  }

  async function cash(type, token, month, amount) {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/${type}`)
      .set(auth(token))
      .send({ amount, transaction_date: `${month}-01T12:00:00.000Z` });

    expect(response.status).toBe(201);
  }

  async function due(token, month, userId) {
    const query = new URLSearchParams({ month });
    if (userId) query.set("user_id", String(userId));

    const response = await request(app).get(`/api/v1/mess/${messId}/due?${query}`).set(auth(token));

    expect(response.status).toBe(200);
    return response.body.data;
  }

  beforeAll(async () => {
    annId = await registerAndVerify(annMail, "Ann");
    annToken = await login(annMail);

    const mess = await request(app)
      .post("/api/v1/mess")
      .set(auth(annToken))
      .send({ mess_name: `Due Mess ${stamp}` });

    expect(mess.status).toBe(201);
    messId = mess.body.data.mess_id;

    benId = await registerAndVerify(benMail, "Ben");
    benToken = await login(benMail);
    await prisma.messMembership.create({
      data: { user_id: benId, mess_id: messId, role: "MEMBER" },
    });

    const fayId = await registerAndVerify(fayMail, "Fay");
    fayToken = await login(fayMail);
    await prisma.messMembership.create({
      data: { user_id: fayId, mess_id: messId, role: "FUND_MANAGER" },
    });

    // Previous month
    await addMeal(previous, annId, 4);
    await addMeal(previous, benId, 6);
    await cash("cashout", annToken, previous, 200);
    await cash("cashin", benToken, previous, 150);

    // Current month
    await addMeal(current, annId, 2);
    await addMeal(current, benId, 2);
    await cash("cashout", annToken, current, 100);
    await cash("cashin", annToken, current, 60);
    await cash("cashin", benToken, current, 50);
  });

  test("previous month due uses only previous month data", async () => {
    expect(await due(annToken, previous)).toMatchObject({
      month: previous,
      total_meal_count: 4,
      meal_rate: 20,
      meal_cost: 80,
      total_cash_in: 0,
      due: -80,
    });

    expect(await due(benToken, previous)).toMatchObject({
      month: previous,
      total_meal_count: 6,
      meal_rate: 20,
      meal_cost: 120,
      total_cash_in: 150,
      due: 30,
    });
  });

  test("current month due does not include the previous month", async () => {
    // If last month carried over, Ann would be -70 and Ben +30.
    expect(await due(annToken, current)).toMatchObject({
      month: current,
      total_meal_count: 2,
      meal_rate: 25,
      meal_cost: 50,
      total_cash_in: 60,
      due: 10,
    });

    expect(await due(benToken, current)).toMatchObject({
      month: current,
      total_meal_count: 2,
      meal_rate: 25,
      meal_cost: 50,
      total_cash_in: 50,
      due: 0,
    });
  });

  test("the default month is the current month", async () => {
    const response = await request(app).get(`/api/v1/mess/${messId}/due`).set(auth(annToken));

    expect(response.status).toBe(200);
    expect(response.body.data.month).toBe(current);
    expect(response.body.data.due).toBe(10);
  });

  test("an admin sees the same isolated figures for another member", async () => {
    expect(await due(annToken, current, benId)).toMatchObject({ due: 0, total_cash_in: 50 });
    expect(await due(annToken, previous, benId)).toMatchObject({ due: 30, total_cash_in: 150 });
  });

  test("meal totals, rate and cash out are isolated per month too", async () => {
    const readings = {};

    for (const month of [previous, current]) {
      const total = await request(app)
        .get(`/api/v1/mess/${messId}/meals/total?month=${month}`)
        .set(auth(benToken));
      const rate = await request(app)
        .get(`/api/v1/mess/${messId}/meals/rate?month=${month}`)
        .set(auth(benToken));
      const cashOut = await request(app)
        .get(`/api/v1/mess/${messId}/monthly-cash-out?month=${month}`)
        .set(auth(benToken));

      readings[month] = {
        meals: total.body.data.total_meal_count,
        rate: rate.body.data.meal_rate,
        cashOut: cashOut.body.data.total_cash_out,
      };
    }

    expect(readings[previous]).toEqual({ meals: 10, rate: 20, cashOut: 200 });
    expect(readings[current]).toEqual({ meals: 4, rate: 25, cashOut: 100 });
  });

  test("a month with no data has a zero due", async () => {
    const empty = await due(benToken, "2001-01");

    expect(empty).toMatchObject({
      total_meal_count: 0,
      meal_rate: 0,
      meal_cost: 0,
      total_cash_in: 0,
      due: 0,
    });
  });

  test("due history lists every month on its own, newest first", async () => {
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/due/history`)
      .set(auth(benToken));

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Due history fetched successfully");
    expect(response.body.data.map((item) => item.month)).toEqual([current, previous]);
    expect(response.body.data[0]).toMatchObject({ month: current, due: 0, meal_cost: 50 });
    expect(response.body.data[1]).toMatchObject({ month: previous, due: 30, meal_cost: 120 });
  });

  test("due history only lists months the member took part in", async () => {
    // Ann had no part in months before the previous one, and none are listed.
    const response = await request(app)
      .get(`/api/v1/mess/${messId}/due/history`)
      .set(auth(annToken));

    expect(response.body.data.map((item) => item.month)).toEqual([current, previous]);
  });

  test("due history follows the same permissions as due", async () => {
    const own = await request(app)
      .get(`/api/v1/mess/${messId}/due/history?user_id=${benId}`)
      .set(auth(annToken));

    expect(own.status).toBe(200);
    expect(own.body.data[0].user_id).toBe(benId);

    const denied = await request(app)
      .get(`/api/v1/mess/${messId}/due/history?user_id=${annId}`)
      .set(auth(benToken));

    expect(denied.status).toBe(403);

    const invalid = await request(app)
      .get(`/api/v1/mess/${messId}/due/history?user_id=abc`)
      .set(auth(annToken));

    expect(invalid.status).toBe(400);
  });

  test("changing the current month does not change the previous month", async () => {
    await cash("cashin", annToken, current, 500);

    expect((await due(annToken, current)).due).toBe(510);
    expect((await due(annToken, previous)).due).toBe(-80);
    expect((await due(benToken, previous)).due).toBe(30);
  });

  describe("clearing a due", () => {
    const clear = (token, body) =>
      request(app).post(`/api/v1/mess/${messId}/due/clear`).set(auth(token)).send(body);

    test("only admins and fund managers can clear a due", async () => {
      const response = await clear(benToken, { month: previous, user_id: annId });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe("Only admins and fund managers can clear dues");
    });

    test("an admin clears a member's due without touching any other figure", async () => {
      const snapshot = async () => {
        const read = async (path) =>
          (await request(app).get(`/api/v1/mess/${messId}/${path}`).set(auth(annToken))).body.data;
        return {
          balance: await read("total-balance"),
          transactions: await read("all-transactions"),
          cashOut: await read(`monthly-cash-out?month=${previous}`),
          rate: await read(`meals/rate?month=${previous}`),
          meals: await read(`meals/total?month=${previous}`),
        };
      };

      const before = await snapshot();

      // Ann owes 80 for the previous month (4 meals at rate 20, paid nothing).
      const response = await clear(annToken, { month: previous, user_id: annId });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe("Due cleared successfully");
      expect(Number(response.body.data.clearance.amount)).toBe(80);
      expect(response.body.data.clearance.month).toBe(previous);
      expect(response.body.data.clearance.user_id).toBe(annId);
      expect(response.body.data.due).toMatchObject({
        month: previous,
        due: 0,
        total_cash_in: 0,
        total_cleared: 80,
      });
      expect((await due(annToken, previous)).due).toBe(0);

      // Balance, transaction list, cash out, meal rate and meal totals are all unchanged.
      expect(await snapshot()).toEqual(before);
    });

    test("clearing a month leaves the other months alone", async () => {
      // The current month still has its own figures from before.
      expect((await due(annToken, current)).due).toBe(510);
      expect((await due(benToken, previous)).due).toBe(30);
    });

    test("a cleared month shows the cleared amount in the due history", async () => {
      const response = await request(app)
        .get(`/api/v1/mess/${messId}/due/history?user_id=${annId}`)
        .set(auth(annToken));

      const month = response.body.data.find((item) => item.month === previous);
      expect(month).toMatchObject({ due: 0, total_cash_in: 0, total_cleared: 80 });
    });

    test("a cleared due cannot be cleared again", async () => {
      const response = await clear(annToken, { month: previous, user_id: annId });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("There is no due to clear for this month");
    });

    test("credit can be cleared too, without touching anything else", async () => {
      // Ben has 30 credit for the previous month.
      const balance = async () =>
        (await request(app).get(`/api/v1/mess/${messId}/total-balance`).set(auth(annToken))).body
          .data;
      const before = await balance();

      const response = await clear(annToken, { month: previous, user_id: benId });

      expect(response.status).toBe(201);
      expect(Number(response.body.data.clearance.amount)).toBe(-30);
      expect(response.body.data.due).toMatchObject({
        due: 0,
        total_cash_in: 150,
        total_cleared: -30,
      });
      expect(await balance()).toEqual(before);
      expect((await due(benToken, current)).due).toBe(0);
    });

    test("a settled month has nothing to clear", async () => {
      const response = await clear(annToken, { month: current, user_id: benId });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("There is no due to clear for this month");
    });

    test("a fund manager can clear a member's due for an older month", async () => {
      // 2001-02: Ben had 2 meals and 40 was spent, so Ben owes 40.
      await addMeal("2001-02", benId, 2);
      await cash("cashout", annToken, "2001-02", 40);
      expect((await due(fayToken, "2001-02", benId)).due).toBe(-40);

      const response = await clear(fayToken, { month: "2001-02", user_id: benId });

      expect(response.status).toBe(201);
      expect(response.body.data.due.due).toBe(0);
      expect(response.body.data.clearance.month).toBe("2001-02");
      expect((await due(benToken, "2001-02")).due).toBe(0);
    });

    test("clearing defaults to the requester when no member is given", async () => {
      // 2001-03: Ann (the admin) had 1 meal and 10 was spent, so Ann owes 10.
      await addMeal("2001-03", annId, 1);
      await cash("cashout", annToken, "2001-03", 10);

      const response = await clear(annToken, { month: "2001-03" });

      expect(response.status).toBe(201);
      expect(response.body.data.clearance.user_id).toBe(annId);
      expect(response.body.data.due.due).toBe(0);
    });

    test("validates the month, the member and the mess", async () => {
      const noMonth = await clear(annToken, { user_id: benId });
      expect(noMonth.status).toBe(400);

      const badMonth = await clear(annToken, { month: "2026-13", user_id: benId });
      expect(badMonth.status).toBe(400);

      const outsider = await clear(annToken, { month: previous, user_id: 99999999 });
      expect(outsider.status).toBe(404);
      expect(outsider.body.message).toBe("Selected user is not a member of this mess");
    });
  });
});
