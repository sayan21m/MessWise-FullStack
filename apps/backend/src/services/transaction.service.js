import prisma from "../config/db.js";
import { getMonthRange, isValidMonth } from "../utils/date.js";

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function canManageTransactions(role) {
  return role === "ADMIN" || role === "FUND_MANAGER";
}

async function resolveTransactionOwner(membership, user_id, mess_id, target_user_id, label) {
  const owner_id = target_user_id ?? user_id;

  if (owner_id === user_id) {
    return owner_id;
  }

  if (!canManageTransactions(membership.role)) {
    throw createError(
      `Only admins and fund managers can record ${label} transactions on behalf of other members`,
      403
    );
  }

  const targetMembership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id: owner_id,
        mess_id,
      },
    },
  });

  if (!targetMembership) {
    throw createError("Selected user is not a member of this mess", 404);
  }

  return owner_id;
}

export async function cashIn(user_id, mess_id, transactionData) {
  const {
    category,
    amount,
    description,
    transaction_date,
    user_id: target_user_id,
  } = transactionData;

  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const owner_id = await resolveTransactionOwner(
    membership,
    user_id,
    mess_id,
    target_user_id,
    "cash-in"
  );

  const cashInRecord = await prisma.messTransaction.create({
    data: {
      mess_id,
      user_id: owner_id,
      transaction_type: "CASH_IN",
      category,
      amount,
      description,
      transaction_date: transaction_date ? new Date(transaction_date) : new Date(),
    },
  });

  return cashInRecord;
}

export async function cashOut(user_id, mess_id, transactionData) {
  const {
    category,
    amount,
    description,
    transaction_date,
    user_id: target_user_id,
  } = transactionData;

  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const owner_id = await resolveTransactionOwner(
    membership,
    user_id,
    mess_id,
    target_user_id,
    "cash-out"
  );

  const cashOutRecord = await prisma.messTransaction.create({
    data: {
      mess_id,
      user_id: owner_id,
      transaction_type: "CASH_OUT",
      category,
      amount,
      description,
      transaction_date: transaction_date ? new Date(transaction_date) : new Date(),
    },
  });

  return cashOutRecord;
}

export async function updateTransaction(user_id, mess_id, transaction_id, transactionData) {
  const { category, amount, description, transaction_date } = transactionData;

  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  if (!canManageTransactions(membership.role)) {
    throw createError("Only admins and fund managers can update transactions", 403);
  }

  const existingTransaction = await prisma.messTransaction.findUnique({
    where: {
      transaction_id,
    },
  });

  if (!existingTransaction) {
    throw createError("Transaction record not found", 404);
  }

  if (existingTransaction.mess_id !== mess_id) {
    throw createError("Transaction doesn't belongs to this mess", 403);
  }

  const transaction = await prisma.messTransaction.update({
    where: {
      transaction_id,
    },
    data: {
      category: category !== undefined ? category : existingTransaction.category,
      amount: amount !== undefined ? amount : existingTransaction.amount,
      description: description !== undefined ? description : existingTransaction.description,
      transaction_date:
        transaction_date !== undefined
          ? new Date(transaction_date)
          : existingTransaction.transaction_date,
    },
  });

  return transaction;
}

export async function getTransactions(user_id, mess_id) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const transactions = await prisma.messTransaction.findMany({
    where: {
      mess_id,
    },
    include: {
      user: {
        select: {
          user_id: true,
          first_name: true,
          last_name: true,
        },
      },
    },
    orderBy: {
      transaction_date: "desc",
    },
  });

  return transactions;
}

export async function getTransactionById(user_id, mess_id, transaction_id) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const transaction = await prisma.messTransaction.findFirst({
    where: {
      transaction_id,
      mess_id,
    },
  });

  if (!transaction) {
    throw createError("Transaction record not found", 404);
  }

  return transaction;
}

export async function deleteTransaction(user_id, mess_id, transaction_id) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
    include: {
      user: true,
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const existingTransaction = await prisma.messTransaction.findFirst({
    where: {
      transaction_id,
      mess_id,
    },
  });

  if (!existingTransaction) {
    throw createError("Transaction record not found", 404);
  }

  if (membership.role !== "ADMIN") {
    throw createError("Only mess admins can delete transactions", 403);
  }

  const deletedTransaction = await prisma.messTransaction.delete({
    where: {
      transaction_id,
    },
  });

  return deletedTransaction;
}

export async function getTotalMessBalance(user_id, mess_id) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const cashIn = await prisma.messTransaction.aggregate({
    where: {
      mess_id,
      transaction_type: "CASH_IN",
    },
    _sum: {
      amount: true,
    },
  });

  const cashOut = await prisma.messTransaction.aggregate({
    where: {
      mess_id,
      transaction_type: "CASH_OUT",
    },
    _sum: {
      amount: true,
    },
  });

  const totalCashIn = Number(cashIn._sum.amount ?? 0);
  const totalCashOut = Number(cashOut._sum.amount ?? 0);

  return totalCashIn - totalCashOut;
}

export async function getCurrentMonthCashOut(user_id, mess_id, requestedMonth) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  if (requestedMonth !== undefined && !isValidMonth(requestedMonth)) {
    throw createError("Month must be in YYYY-MM format", 400);
  }

  const { month, start_date, end_date } = getMonthRange(requestedMonth);

  const result = await prisma.messTransaction.aggregate({
    where: {
      mess_id,
      transaction_type: "CASH_OUT",
      transaction_date: {
        gte: start_date,
        lt: end_date,
      },
    },
    _sum: {
      amount: true,
    },
  });

  return {
    mess_id,
    month,
    start_date,
    end_date,
    total_cash_out: Number(result._sum.amount ?? 0),
  };
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

// Works out who a due request is about. Members can only see their own due; admins and
// fund managers can also look at another member of the same mess.
async function resolveDueUser(requester_id, mess_id, target_user_id) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id: requester_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  const user_id = target_user_id ?? requester_id;

  if (user_id !== requester_id) {
    if (membership.role !== "ADMIN" && membership.role !== "FUND_MANAGER") {
      throw createError("Only admins and fund managers can view other members' dues", 403);
    }

    const target = await prisma.messMembership.findUnique({
      where: {
        user_id_mess_id: {
          user_id,
          mess_id,
        },
      },
    });

    if (!target) {
      throw createError("Selected user is not a member of this mess", 404);
    }
  }

  return user_id;
}

// One month's due: the cash the member paid in that month (plus any due an admin or fund
// manager cleared for that month) minus the cost of their meals (their share of that
// month's spending). Only that month's data is used, so nothing
// carries over between months. A negative due means the member owes money and a positive
// due means they are in credit.
function buildDue({
  mess_id,
  user_id,
  month,
  cash_in,
  cleared = 0,
  cash_out,
  total_meals,
  member_meals,
}) {
  const total_cash_in = roundMoney(cash_in);
  const total_cleared = roundMoney(cleared);
  const meal_rate = total_meals > 0 ? roundMoney(cash_out / total_meals) : 0;
  // Same as meals x rate, but without the rounding error of the displayed rate.
  const meal_cost = total_meals > 0 ? roundMoney((member_meals * cash_out) / total_meals) : 0;

  return {
    mess_id,
    user_id,
    month,
    total_meal_count: member_meals,
    meal_rate,
    meal_cost,
    total_cash_in,
    total_cleared,
    due: roundMoney(total_cash_in + total_cleared - meal_cost),
  };
}

// `requestedMonth` is "YYYY-MM" (default: this month).
export async function getDue(requester_id, mess_id, target_user_id, requestedMonth) {
  if (requestedMonth !== undefined && !isValidMonth(requestedMonth)) {
    throw createError("Month must be in YYYY-MM format", 400);
  }

  const user_id = await resolveDueUser(requester_id, mess_id, target_user_id);

  const { month, start_date, end_date } = getMonthRange(requestedMonth);
  const inMonth = { gte: start_date, lt: end_date };

  const [cashIn, cashOut, allMeals, memberMeals, cleared] = await Promise.all([
    prisma.messTransaction.aggregate({
      where: { mess_id, user_id, transaction_type: "CASH_IN", transaction_date: inMonth },
      _sum: { amount: true },
    }),
    prisma.messTransaction.aggregate({
      where: { mess_id, transaction_type: "CASH_OUT", transaction_date: inMonth },
      _sum: { amount: true },
    }),
    prisma.mealRecord.aggregate({
      where: { mess_id, record_date: inMonth },
      _sum: { meal_count: true },
    }),
    prisma.mealRecord.aggregate({
      where: { mess_id, user_id, record_date: inMonth },
      _sum: { meal_count: true },
    }),
    prisma.dueClearance.aggregate({
      where: { mess_id, user_id, month },
      _sum: { amount: true },
    }),
  ]);

  return buildDue({
    mess_id,
    user_id,
    month,
    cash_in: Number(cashIn._sum.amount ?? 0),
    cleared: Number(cleared._sum.amount ?? 0),
    cash_out: Number(cashOut._sum.amount ?? 0),
    total_meals: allMeals._sum.meal_count ?? 0,
    member_meals: memberMeals._sum.meal_count ?? 0,
  });
}

// The due of every month the member took part in (had meals or paid cash in), newest
// first. Each month is calculated on its own, exactly like `getDue`.
export async function getDueHistory(requester_id, mess_id, target_user_id) {
  const user_id = await resolveDueUser(requester_id, mess_id, target_user_id);

  const [cashRows, mealRows, clearedRows] = await Promise.all([
    prisma.$queryRaw`
      SELECT
        TO_CHAR(transaction_date, 'YYYY-MM') AS month,
        COALESCE(SUM(CASE WHEN transaction_type = 'CASH_IN' AND user_id = ${user_id} THEN amount ELSE 0 END), 0) AS member_cash_in,
        COALESCE(SUM(CASE WHEN transaction_type = 'CASH_OUT' THEN amount ELSE 0 END), 0) AS total_cash_out
      FROM "MessTransaction"
      WHERE mess_id = ${mess_id}
      GROUP BY 1
    `,
    prisma.$queryRaw`
      SELECT
        TO_CHAR(record_date, 'YYYY-MM') AS month,
        COALESCE(SUM(meal_count), 0) AS total_meals,
        COALESCE(SUM(CASE WHEN user_id = ${user_id} THEN meal_count ELSE 0 END), 0) AS member_meals
      FROM "MealRecord"
      WHERE mess_id = ${mess_id}
      GROUP BY 1
    `,
    prisma.$queryRaw`
      SELECT month, COALESCE(SUM(amount), 0) AS cleared
      FROM "DueClearance"
      WHERE mess_id = ${mess_id} AND user_id = ${user_id}
      GROUP BY 1
    `,
  ]);

  const byMonth = new Map();
  const entryFor = (month) => {
    if (!byMonth.has(month)) {
      byMonth.set(month, { cash_in: 0, cleared: 0, cash_out: 0, total_meals: 0, member_meals: 0 });
    }
    return byMonth.get(month);
  };

  for (const row of cashRows) {
    const entry = entryFor(row.month);
    entry.cash_in = Number(row.member_cash_in);
    entry.cash_out = Number(row.total_cash_out);
  }

  for (const row of mealRows) {
    const entry = entryFor(row.month);
    entry.total_meals = Number(row.total_meals);
    entry.member_meals = Number(row.member_meals);
  }

  for (const row of clearedRows) {
    entryFor(row.month).cleared = Number(row.cleared);
  }

  // The current month is always listed, even before anything has happened in it.
  entryFor(getMonthRange().month);
  const currentMonth = getMonthRange().month;

  return [...byMonth.entries()]
    .filter(
      ([month, entry]) =>
        month === currentMonth || entry.member_meals > 0 || entry.cash_in > 0 || entry.cleared !== 0
    )
    .map(([month, entry]) => buildDue({ mess_id, user_id, month, ...entry }))
    .sort((a, b) => b.month.localeCompare(a.month));
}

// Clears a member's due for one month. The cleared amount is stored on its own, separate
// from the mess transactions, so nothing else changes: not the mess balance, the cash in
// or cash out totals, the meal rate, or any other month. It only brings that member's due
// for that month back to zero. Only admins and fund managers can do this. Both kinds can be
// cleared: an amount owed (negative due) is stored as a positive clearance, and credit
// (positive due) as a negative one.
export async function clearDue(
  requester_id,
  mess_id,
  { user_id: target_user_id, month: requestedMonth }
) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id: requester_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("You are not a member of this mess", 403);
  }

  if (!canManageTransactions(membership.role)) {
    throw createError("Only admins and fund managers can clear dues", 403);
  }

  const current = await getDue(requester_id, mess_id, target_user_id, requestedMonth);

  if (current.due === 0) {
    throw createError("There is no due to clear for this month", 400);
  }

  const clearance = await prisma.dueClearance.create({
    data: {
      mess_id,
      user_id: current.user_id,
      cleared_by: requester_id,
      month: current.month,
      amount: roundMoney(-current.due),
    },
  });

  const updated = await getDue(requester_id, mess_id, target_user_id, requestedMonth);

  return { clearance, due: updated };
}
