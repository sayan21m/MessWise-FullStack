import prisma from "../config/db.js";
import { getMonthRange, isValidMonth } from "../utils/date.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function personName(user) {
  return [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.mail || "Member";
}

function sumByType(groups) {
  const totals = { CASH_IN: 0, CASH_OUT: 0 };
  for (const group of groups) {
    totals[group.transaction_type] = Number(group._sum.amount ?? 0);
  }
  return totals;
}

async function cashTotals(mess_id, transaction_date) {
  const groups = await prisma.messTransaction.groupBy({
    by: ["transaction_type"],
    where: { mess_id, transaction_date },
    _sum: { amount: true },
  });
  return sumByType(groups);
}

async function balanceBefore(mess_id, date) {
  const totals = await cashTotals(mess_id, { lt: date });
  return roundMoney(totals.CASH_IN - totals.CASH_OUT);
}

// Everything the Monthly Summary page and its reports need for one month. Mess-wide
// totals are visible to every member. The per-member meal cost and due list is only
// complete for admins and fund managers; other members get just their own row, the same
// rule as viewing dues.
export async function getMonthlySummary(user_id, mess_id, requestedMonth) {
  if (requestedMonth !== undefined && !isValidMonth(requestedMonth)) {
    throw createError("Month must be in YYYY-MM format", 400);
  }

  const membership = await prisma.messMembership.findUnique({
    where: { user_id_mess_id: { user_id, mess_id } },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const can_view_all = membership.role === "ADMIN" || membership.role === "FUND_MANAGER";

  const now = new Date();
  const { month, start_date, end_date } = getMonthRange(requestedMonth);
  const days = Math.round((end_date - start_date) / DAY_MS);
  const isCurrent = month === getMonthRange(undefined, now).month;
  const elapsed = now < start_date ? 0 : isCurrent ? now.getUTCDate() : days;
  const inMonth = { gte: start_date, lt: end_date };

  const [mess, transactions, meals, clearances, memberships, opening_balance] = await Promise.all([
    prisma.mess.findUnique({ where: { mess_id }, select: { mess_name: true } }),
    prisma.messTransaction.findMany({
      where: { mess_id, transaction_date: inMonth },
      select: {
        user_id: true,
        transaction_type: true,
        category: true,
        amount: true,
        transaction_date: true,
      },
    }),
    prisma.mealRecord.findMany({
      where: { mess_id, record_date: inMonth },
      select: { user_id: true, meal_count: true },
    }),
    prisma.dueClearance.groupBy({
      by: ["user_id"],
      where: { mess_id, month },
      _sum: { amount: true },
    }),
    prisma.messMembership.findMany({
      where: { mess_id },
      select: {
        user: { select: { user_id: true, first_name: true, last_name: true, mail: true } },
      },
    }),
    balanceBefore(mess_id, start_date),
  ]);

  // Cash: daily flow, categories and what each member paid in.
  const dailyIn = new Array(days).fill(0);
  const dailyOut = new Array(days).fill(0);
  const categories = new Map();
  const given = new Map();
  let cash_in = 0;
  let cash_out = 0;

  for (const transaction of transactions) {
    const amount = Number(transaction.amount);
    const dayIndex = transaction.transaction_date.getUTCDate() - 1;

    if (transaction.transaction_type === "CASH_IN") {
      cash_in += amount;
      dailyIn[dayIndex] += amount;
      given.set(transaction.user_id, (given.get(transaction.user_id) || 0) + amount);
    } else {
      cash_out += amount;
      dailyOut[dayIndex] += amount;
      const category = transaction.category || "Others";
      categories.set(category, (categories.get(category) || 0) + amount);
    }
  }

  // Days with activity after today (future-dated entries) still count towards the chart.
  const lastActiveDay = dailyIn.reduce(
    (last, value, index) => (value > 0 || dailyOut[index] > 0 ? index + 1 : last),
    0
  );
  const chartDays = Math.max(elapsed, lastActiveDay);

  let running = opening_balance;
  const daily = [];
  for (let index = 0; index < chartDays; index += 1) {
    running += dailyIn[index] - dailyOut[index];
    daily.push({
      day: index + 1,
      cash_in: roundMoney(dailyIn[index]),
      cash_out: roundMoney(dailyOut[index]),
      balance: roundMoney(running),
    });
  }

  const breakdown = [...categories.entries()]
    .map(([name, amount]) => ({
      name,
      amount: roundMoney(amount),
      percent: cash_out > 0 ? roundMoney((amount / cash_out) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Meals and each member's share of the month's spending.
  const mealCounts = new Map();
  let total_meals = 0;
  for (const record of meals) {
    total_meals += record.meal_count;
    mealCounts.set(record.user_id, (mealCounts.get(record.user_id) || 0) + record.meal_count);
  }

  const cleared = new Map(clearances.map((item) => [item.user_id, Number(item._sum.amount ?? 0)]));

  const people = new Map(memberships.map(({ user }) => [user.user_id, user]));
  const formerIds = [...new Set([...mealCounts.keys(), ...given.keys(), ...cleared.keys()])].filter(
    (id) => !people.has(id)
  );
  if (formerIds.length > 0) {
    const former = await prisma.user.findMany({
      where: { user_id: { in: formerIds } },
      select: { user_id: true, first_name: true, last_name: true, mail: true },
    });
    for (const user of former) people.set(user.user_id, user);
  }

  const meal_rate = total_meals > 0 ? roundMoney(cash_out / total_meals) : 0;

  const allMembers = [...people.values()]
    .map((user) => {
      const meal_count = mealCounts.get(user.user_id) || 0;
      const meal_cost = total_meals > 0 ? roundMoney((meal_count * cash_out) / total_meals) : 0;
      const paid = roundMoney(given.get(user.user_id) || 0);
      const clearedAmount = roundMoney(cleared.get(user.user_id) || 0);

      return {
        user_id: user.user_id,
        name: personName(user),
        meal_count,
        meal_cost,
        given: paid,
        cleared: clearedAmount,
        due: roundMoney(paid + clearedAmount - meal_cost),
      };
    })
    .filter((member) => member.meal_count > 0 || member.given > 0 || member.cleared !== 0)
    .sort((a, b) => a.name.localeCompare(b.name));

  const active_members = allMembers.filter((member) => member.meal_count > 0).length;
  const members = allMembers.filter((member) => can_view_all || member.user_id === user_id);

  // Comparison with last month. A month in progress is compared with the same number of
  // days of last month, so a half-finished month is not measured against a full one.
  const previousRange = getMonthRange(undefined, new Date(start_date.getTime() - DAY_MS));
  const previousEnd = isCurrent
    ? new Date(
        Math.min(
          previousRange.start_date.getTime() + elapsed * DAY_MS,
          previousRange.end_date.getTime()
        )
      )
    : previousRange.end_date;

  const [previousCash, previousBalance] = await Promise.all([
    cashTotals(mess_id, { gte: previousRange.start_date, lt: previousEnd }),
    balanceBefore(mess_id, previousEnd),
  ]);

  const balance = roundMoney(opening_balance + cash_in - cash_out);
  const member_count = memberships.length;

  return {
    mess_id,
    mess_name: mess?.mess_name || "",
    month,
    days,
    elapsed,
    isCurrent,
    can_view_all,
    totals: {
      cash_in: roundMoney(cash_in),
      expenses: roundMoney(cash_out),
      opening_balance,
      balance,
      avg_expense_per_day: elapsed > 0 ? roundMoney(cash_out / elapsed) : 0,
      total_meals,
      meal_rate,
      member_count,
      active_members,
      avg_contribution: member_count > 0 ? roundMoney(cash_in / member_count) : 0,
    },
    daily,
    breakdown,
    members,
    previous: {
      month: previousRange.month,
      cash_in: roundMoney(previousCash.CASH_IN),
      expenses: roundMoney(previousCash.CASH_OUT),
      balance: previousBalance,
    },
  };
}
