import { beforeAll, describe, expect, jest, test } from "@jest/globals";

jest.unstable_mockModule("../src/services/email.service.js", () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue("mock-verification-id"),
  sendMessInvitationEmail: jest.fn().mockResolvedValue("mock-invitation-id"),
  sendPasswordResetEmail: jest.fn().mockResolvedValue("mock-reset-id"),
}));

const { default: request } = await import("supertest");
const { default: app } = await import("../src/app.js");
const { default: prisma } = await import("../src/config/db.js");

// October 2002: Ann pays 300, 100 is spent            -> November opens with 200
// November 2002: Ann 21 meals, Ben 25 meals (46 total)
//                Spent 2000 on Groceries (3rd) and 500 on Gas (10th) -> 2500, rate 54.35
//                Ann paid 1000 (1st), Ben paid 2000 (2nd)
//                Ann cost 1141.30 -> due -141.30, Ben cost 1358.70 -> due +641.30
//                Closing balance 200 + 3000 - 2500 = 700
describe("Monthly summary", () => {
  const password = "messWise@123";
  const stamp = Date.now();
  const month = "2002-11";

  let messId;
  let annId;
  let benId;
  let annToken;
  let benToken;
  let deeToken;

  const auth = (token) => ({ Authorization: `Bearer ${token}` });

  async function registerAndVerify(first_name) {
    const mail = `summary_${first_name.toLowerCase()}_${stamp}@messwise.test`;
    const response = await request(app)
      .post("/api/v1/register")
      .send({ first_name, last_name: "Sum", mail, password });
    expect(response.status).toBe(201);

    await prisma.user.updateMany({ where: { mail }, data: { email_verified: true } });
    const user = await prisma.user.findUnique({ where: { mail } });

    const login = await request(app).post("/api/v1/login").send({ mail, password });
    expect(login.status).toBe(200);

    return { id: user.user_id, token: login.body.accessToken };
  }

  async function post(path, token, body) {
    const response = await request(app)
      .post(`/api/v1/mess/${messId}/${path}`)
      .set(auth(token))
      .send(body);
    expect(response.status).toBe(201);
  }

  const summary = (token, query = `?month=${month}`) =>
    request(app).get(`/api/v1/mess/${messId}/summary${query}`).set(auth(token));

  beforeAll(async () => {
    const ann = await registerAndVerify("Ann");
    annId = ann.id;
    annToken = ann.token;

    const mess = await request(app)
      .post("/api/v1/mess")
      .set(auth(annToken))
      .send({ mess_name: `Summary Mess ${stamp}` });
    expect(mess.status).toBe(201);
    messId = mess.body.data.mess_id;

    const ben = await registerAndVerify("Ben");
    benId = ben.id;
    benToken = ben.token;
    const cal = await registerAndVerify("Cal");
    deeToken = (await registerAndVerify("Dee")).token;

    await prisma.messMembership.createMany({
      data: [
        { user_id: benId, mess_id: messId, role: "MEMBER" },
        { user_id: cal.id, mess_id: messId, role: "MEMBER" },
      ],
    });

    await post("cashin", annToken, { amount: 300, transaction_date: "2002-10-05T12:00:00.000Z" });
    await post("cashout", annToken, { amount: 100, transaction_date: "2002-10-06T12:00:00.000Z" });

    await post("meals", annToken, { user_id: annId, meal_count: 21, record_date: "2002-11-01" });
    await post("meals", annToken, { user_id: benId, meal_count: 25, record_date: "2002-11-01" });
    await post("cashin", annToken, { amount: 1000, transaction_date: "2002-11-01T12:00:00.000Z" });
    await post("cashin", benToken, { amount: 2000, transaction_date: "2002-11-02T12:00:00.000Z" });
    await post("cashout", annToken, {
      amount: 2000,
      category: "Groceries",
      transaction_date: "2002-11-03T12:00:00.000Z",
    });
    await post("cashout", annToken, {
      amount: 500,
      category: "Gas",
      transaction_date: "2002-11-10T12:00:00.000Z",
    });
  });

  test("returns the month's totals, meal rate and comparison with last month", async () => {
    const response = await summary(annToken);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Monthly summary fetched successfully");

    const data = response.body.data;
    expect(data).toMatchObject({
      month,
      days: 30,
      elapsed: 30,
      isCurrent: false,
      can_view_all: true,
      mess_name: `Summary Mess ${stamp}`,
    });
    expect(data.totals).toEqual({
      cash_in: 3000,
      expenses: 2500,
      opening_balance: 200,
      balance: 700,
      avg_expense_per_day: 83.33,
      total_meals: 46,
      meal_rate: 54.35,
      member_count: 3,
      active_members: 2,
      avg_contribution: 1000,
    });
    expect(data.previous).toEqual({
      month: "2002-10",
      cash_in: 300,
      expenses: 100,
      balance: 200,
    });
  });

  test("builds the daily cash flow from the opening balance and the expense breakdown", async () => {
    const { daily, breakdown } = (await summary(annToken)).body.data;

    expect(daily).toHaveLength(30);
    expect(daily[0]).toEqual({ day: 1, cash_in: 1000, cash_out: 0, balance: 1200 });
    expect(daily[1]).toEqual({ day: 2, cash_in: 2000, cash_out: 0, balance: 3200 });
    expect(daily[2]).toEqual({ day: 3, cash_in: 0, cash_out: 2000, balance: 1200 });
    expect(daily[9]).toEqual({ day: 10, cash_in: 0, cash_out: 500, balance: 700 });
    expect(daily[29].balance).toBe(700);

    expect(breakdown).toEqual([
      { name: "Groceries", amount: 2000, percent: 80 },
      { name: "Gas", amount: 500, percent: 20 },
    ]);
  });

  test("lists every member's meals, meal cost, payment and due for admins", async () => {
    const { members } = (await summary(annToken)).body.data;

    // Cal had no meals and paid nothing, so Cal is left out.
    expect(members).toEqual([
      {
        user_id: annId,
        name: "Ann Sum",
        meal_count: 21,
        meal_cost: 1141.3,
        given: 1000,
        cleared: 0,
        due: -141.3,
      },
      {
        user_id: benId,
        name: "Ben Sum",
        meal_count: 25,
        meal_cost: 1358.7,
        given: 2000,
        cleared: 0,
        due: 641.3,
      },
    ]);
  });

  test("regular members get the mess totals but only their own row", async () => {
    const data = (await summary(benToken)).body.data;

    expect(data.can_view_all).toBe(false);
    expect(data.totals.expenses).toBe(2500);
    expect(data.members.map((member) => member.user_id)).toEqual([benId]);
  });

  test("a cleared due shows in the member's row without changing the totals", async () => {
    const clear = await request(app)
      .post(`/api/v1/mess/${messId}/due/clear`)
      .set(auth(annToken))
      .send({ month, user_id: annId });
    expect(clear.status).toBe(201);

    const data = (await summary(annToken)).body.data;
    expect(data.members[0]).toMatchObject({ user_id: annId, cleared: 141.3, due: 0 });
    expect(data.totals).toMatchObject({ cash_in: 3000, expenses: 2500, balance: 700 });
  });

  test("an empty month has zero totals and carries the balance forward", async () => {
    const data = (await summary(annToken, "?month=2002-12")).body.data;

    expect(data.totals).toMatchObject({
      cash_in: 0,
      expenses: 0,
      opening_balance: 700,
      balance: 700,
      total_meals: 0,
      meal_rate: 0,
    });
    expect(data.members).toEqual([]);
    expect(data.breakdown).toEqual([]);
  });

  test("defaults to the current month", async () => {
    const response = await summary(annToken, "");
    const now = new Date();
    const current = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

    expect(response.status).toBe(200);
    expect(response.body.data.month).toBe(current);
    expect(response.body.data.isCurrent).toBe(true);
    expect(response.body.data.elapsed).toBe(now.getUTCDate());
  });

  test("rejects a bad month and people outside the mess", async () => {
    const badMonth = await summary(annToken, "?month=2002-13");
    expect(badMonth.status).toBe(400);
    expect(badMonth.body.message).toBe("Month must be in YYYY-MM format");

    const outsider = await summary(deeToken);
    expect(outsider.status).toBe(403);
    expect(outsider.body.message).toBe("You are not a member of this mess");

    const anonymous = await request(app).get(`/api/v1/mess/${messId}/summary`);
    expect(anonymous.status).toBe(401);
  });
});
