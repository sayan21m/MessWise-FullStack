// Month helpers and report builders for the Monthly Summary page.

export const PALETTE = [
  "#58b768",
  "#f2c94c",
  "#f4929f",
  "#8fcf9a",
  "#4aa3f0",
  "#7fc4ea",
  "#f6c58a",
  "#b9b9b9",
  "#f7b6c0",
  "#a99be0",
  "#2bb3a3",
  "#f29b4c",
];
const CATEGORY_COLORS = PALETTE;

export function monthKeyOf(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonth(key, delta) {
  const [year, month] = key.split("-").map(Number);
  return monthKeyOf(new Date(year, month - 1 + delta, 1));
}

const longFormat = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" });
const shortFormat = new Intl.DateTimeFormat("en-IN", { month: "short" });

export function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return longFormat.format(new Date(year, month - 1, 1));
}

export function shortMonthName(key) {
  const [year, month] = key.split("-").map(Number);
  return shortFormat.format(new Date(year, month - 1, 1));
}

// Percentage change from `before` to `now`, or null when there is nothing to compare.
export function percentChange(now, before) {
  if (!before) return null;
  return ((now - before) / Math.abs(before)) * 100;
}

export function withColors(breakdown) {
  return breakdown.map((item, index) => ({
    ...item,
    key: item.name,
    color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
  }));
}

// Whole rupees stay whole (784), anything else keeps two decimals (934.87).
export function plainAmount(value) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function owing(summary) {
  return summary.members.filter((member) => member.due < 0);
}

export function gettingBack(summary) {
  return summary.members.filter((member) => member.due > 0);
}

function givenNote(member) {
  const parts = [`Given ${plainAmount(member.given)}`];
  if (member.cleared > 0) parts.push(`Cleared ${plainAmount(member.cleared)}`);
  if (member.cleared < 0) parts.push(`Credit cleared ${plainAmount(Math.abs(member.cleared))}`);
  return parts.join(", ");
}

export function buildReportText(summary) {
  const { totals, members } = summary;
  const lines = [`MEAL ${monthLabel(summary.month).toUpperCase()}`];

  if (summary.mess_name) lines.push(summary.mess_name);
  if (!summary.can_view_all) lines.push("(Only your own figures are included.)");

  lines.push("", "Meal count", "");
  if (members.length === 0) lines.push("No meals recorded.");
  for (const member of members) lines.push(`${member.name}- ${member.meal_count}`);

  lines.push(
    "",
    `Total Meal== ${totals.total_meals}`,
    `Total Cash Out== ${plainAmount(totals.expenses)}`,
    `Meal rate== ${plainAmount(totals.meal_rate)}`
  );

  lines.push("", "Meal cost and amount given", "");
  if (members.length === 0) lines.push("Nothing to show.");
  for (const member of members) {
    lines.push(`${member.name}- ${plainAmount(member.meal_cost)} (${givenNote(member)})`);
  }

  const toGive = owing(summary);
  lines.push("", "", "Have to give-", "");
  if (toGive.length === 0) lines.push("Nobody");
  for (const member of toGive) lines.push(`${member.name}- ${plainAmount(Math.abs(member.due))}`);

  const toGet = gettingBack(summary);
  lines.push("", "Will get back--", "");
  if (toGet.length === 0) lines.push("Nobody");
  for (const member of toGet) lines.push(`${member.name}- ${plainAmount(member.due)}`);

  lines.push(
    "",
    "Cash summary",
    "",
    `Opening Balance== ${plainAmount(totals.opening_balance)}`,
    `Total Cash In== ${plainAmount(totals.cash_in)}`,
    `Total Cash Out== ${plainAmount(totals.expenses)}`,
    `Closing Balance== ${plainAmount(totals.balance)}`
  );

  if (summary.breakdown.length > 0) {
    lines.push("", "Expenses by category", "");
    for (const item of summary.breakdown) {
      lines.push(`${item.name}- ${plainAmount(item.amount)} (${item.percent.toFixed(1)}%)`);
    }
  }

  return lines.join("\n");
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildReportCsv(summary) {
  const { totals } = summary;
  const rows = [
    ["Mess", summary.mess_name],
    ["Month", monthLabel(summary.month)],
    [],
    ["Total meals", totals.total_meals],
    ["Total cash out", totals.expenses],
    ["Meal rate", totals.meal_rate],
    ["Opening balance", totals.opening_balance],
    ["Total cash in", totals.cash_in],
    ["Closing balance", totals.balance],
    [],
    ["Member", "Meals", "Meal cost", "Given", "Cleared", "Due", "Status"],
  ];

  for (const member of summary.members) {
    rows.push([
      member.name,
      member.meal_count,
      member.meal_cost,
      member.given,
      member.cleared,
      member.due,
      member.due < 0 ? "Has to give" : member.due > 0 ? "Will get back" : "Settled",
    ]);
  }

  rows.push([], ["Expense category", "Amount", "Share (%)"]);
  for (const item of summary.breakdown) rows.push([item.name, item.amount, item.percent]);

  rows.push([], ["Day", "Cash in", "Cash out", "Balance"]);
  for (const item of summary.daily)
    rows.push([item.day, item.cash_in, item.cash_out, item.balance]);

  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

export function downloadTextFile(filename, text, mime = "text/plain;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
