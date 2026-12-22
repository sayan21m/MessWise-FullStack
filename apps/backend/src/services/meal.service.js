import prisma from "../config/db.js";
import { getMonthRange, isValidMonth, startOfUtcDay } from "../utils/date.js";
import { getCurrentMonthCashOut } from "./transaction.service.js";

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function canManageMeals(role) {
  return role === "ADMIN" || role === "MEAL_MANAGER";
}

function formatMealRecord(record) {
  return {
    meal_id: record.meal_id,
    mess_id: record.mess_id,
    user_id: record.user_id,
    meal_count: record.meal_count,
    record_date: record.record_date,
    ...(record.user && {
      user: {
        user_id: record.user.user_id,
        first_name: record.user.first_name,
        last_name: record.user.last_name,
      },
    }),
  };
}

async function getMembership(user_id, mess_id) {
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

  return membership;
}

async function assertMessMember(user_id, mess_id) {
  const membership = await prisma.messMembership.findUnique({
    where: {
      user_id_mess_id: {
        user_id,
        mess_id,
      },
    },
  });

  if (!membership) {
    throw createError("Selected user is not a member of this mess", 404);
  }
}

const userSelect = {
  user: {
    select: {
      user_id: true,
      first_name: true,
      last_name: true,
    },
  },
};

export async function createMealRecord(user_id, mess_id, record_date, meal_count, target_user_id) {
  const membership = await getMembership(user_id, mess_id);

  if (!canManageMeals(membership.role)) {
    throw createError("Only admins and meal managers can manage meal records", 403);
  }

  const owner_id = target_user_id ?? user_id;

  if (owner_id !== user_id) {
    await assertMessMember(owner_id, mess_id);
  }

  const day = startOfUtcDay(record_date);

  const existing = await prisma.mealRecord.findFirst({
    where: {
      user_id: owner_id,
      mess_id,
      record_date: day,
    },
  });

  if (existing) {
    throw createError("A meal record already exists for this member on this date", 409);
  }

  const record = await prisma.mealRecord.create({
    data: {
      mess_id,
      user_id: owner_id,
      meal_count,
      record_date: day,
    },
  });

  return formatMealRecord(record);
}

export async function getMealRecord(user_id, mess_id) {
  const membership = await getMembership(user_id, mess_id);

  const records = await prisma.mealRecord.findMany({
    where: {
      mess_id,
      ...(canManageMeals(membership.role) ? {} : { user_id }),
    },
    include: userSelect,
    orderBy: {
      record_date: "desc",
    },
  });

  return records.map(formatMealRecord);
}

export async function getMealRecordById(user_id, mess_id, meal_id) {
  const membership = await getMembership(user_id, mess_id);

  const record = await prisma.mealRecord.findFirst({
    where: {
      meal_id,
      mess_id,
      ...(canManageMeals(membership.role) ? {} : { user_id }),
    },
    include: userSelect,
  });

  if (!record) {
    throw createError("Meal record not found", 404);
  }

  return formatMealRecord(record);
}

export async function updateMealRecord(user_id, mess_id, meal_id, mealData) {
  const membership = await getMembership(user_id, mess_id);

  if (!canManageMeals(membership.role)) {
    throw createError("Only admins and meal managers can manage meal records", 403);
  }

  const existing = await prisma.mealRecord.findFirst({
    where: { meal_id, mess_id },
  });

  if (!existing) {
    throw createError("Meal record not found", 404);
  }

  const data = {};

  if (mealData.meal_count !== undefined) {
    data.meal_count = mealData.meal_count;
  }

  if (mealData.record_date !== undefined) {
    const day = startOfUtcDay(mealData.record_date);

    if (day.getTime() !== existing.record_date.getTime()) {
      const duplicate = await prisma.mealRecord.findFirst({
        where: {
          user_id: existing.user_id,
          mess_id,
          record_date: day,
          meal_id: { not: meal_id },
        },
      });

      if (duplicate) {
        throw createError("A meal record already exists for this member on this date", 409);
      }
    }

    data.record_date = day;
  }

  const record = await prisma.mealRecord.update({
    where: { meal_id },
    data,
  });

  return formatMealRecord(record);
}

export async function deleteMealRecord(user_id, mess_id, meal_id) {
  const membership = await getMembership(user_id, mess_id);

  if (!canManageMeals(membership.role)) {
    throw createError("Only admins and meal managers can manage meal records", 403);
  }

  const existing = await prisma.mealRecord.findFirst({
    where: { meal_id, mess_id },
  });

  if (!existing) {
    throw createError("Meal record not found", 404);
  }

  const record = await prisma.mealRecord.delete({
    where: { meal_id },
  });

  return formatMealRecord(record);
}

function resolveMonth(month) {
  if (month !== undefined && !isValidMonth(month)) {
    throw createError("Month must be in YYYY-MM format", 400);
  }

  return getMonthRange(month);
}

export async function getTotalMealCount(user_id, mess_id, requestedMonth) {
  await getMembership(user_id, mess_id);

  const { month, start_date, end_date } = resolveMonth(requestedMonth);

  const result = await prisma.mealRecord.aggregate({
    where: {
      mess_id,
      record_date: {
        gte: start_date,
        lt: end_date,
      },
    },
    _sum: {
      meal_count: true,
    },
  });

  return {
    mess_id,
    month,
    start_date,
    end_date,
    total_meal_count: result._sum.meal_count ?? 0,
  };
}

export async function getMealRate(user_id, mess_id, requestedMonth) {
  await getMembership(user_id, mess_id);

  const { month, start_date, end_date, total_meal_count } = await getTotalMealCount(
    user_id,
    mess_id,
    requestedMonth
  );
  const { total_cash_out } = await getCurrentMonthCashOut(user_id, mess_id, requestedMonth);

  const meal_rate =
    total_meal_count > 0 ? Math.round((total_cash_out / total_meal_count) * 100) / 100 : 0;

  return {
    mess_id,
    month,
    start_date,
    end_date,
    total_meal_count,
    total_cash_out,
    meal_rate,
  };
}
