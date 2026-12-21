function pad(value) {
  return String(value).padStart(2, "0");
}

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isValidMonth(value) {
  return typeof value === "string" && MONTH_PATTERN.test(value);
}

// Month bounds are in UTC, matching how meal record dates are stored.
// `month` is "YYYY-MM"; when omitted the current month is used.
export function getMonthRange(month, now = new Date()) {
  let year = now.getUTCFullYear();
  let monthIndex = now.getUTCMonth();

  if (month) {
    const match = MONTH_PATTERN.exec(month);
    year = Number(match[1]);
    monthIndex = Number(match[2]) - 1;
  }

  const start_date = new Date(Date.UTC(year, monthIndex, 1));
  const end_date = new Date(Date.UTC(year, monthIndex + 1, 1));

  return {
    month: `${year}-${pad(monthIndex + 1)}`,
    start_date,
    end_date,
  };
}

// Meal records are kept per calendar day, so the time part is dropped.
export function startOfUtcDay(value) {
  const date = value ? new Date(value) : new Date();

  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
