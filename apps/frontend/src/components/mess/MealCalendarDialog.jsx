import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Modal } from "./Modal.jsx";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const monthFormat = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
});

function pad(value) {
  return String(value).padStart(2, "0");
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toneFor(count) {
  if (count <= 3) return "is-low";
  if (count === 4) return "is-mid";
  return "is-high";
}

function buildCells(year, month) {
  const first = new Date(year, month, 1);
  const total = new Date(year, month + 1, 0).getDate();
  const lead = first.getDay();
  const cells = [];

  for (let index = lead; index > 0; index -= 1) {
    cells.push({ date: new Date(year, month, 1 - index), outside: true });
  }
  for (let day = 1; day <= total; day += 1) {
    cells.push({ date: new Date(year, month, day), outside: false });
  }
  while (cells.length % 7 !== 0) {
    cells.push({
      date: new Date(year, month, total + (cells.length - lead - total + 1)),
      outside: true,
    });
  }

  return cells;
}

function CalendarBody({ name, userId, records, initialMonth, canEdit, onPickDay }) {
  const [initialYear, initialMonthIndex] = initialMonth.split("-").map(Number);
  const [cursor, setCursor] = useState({ year: initialYear, month: initialMonthIndex - 1 });

  const counts = new Map();
  for (const record of records) {
    if (record.user_id === userId) counts.set(record.record_date.slice(0, 10), record.meal_count);
  }

  const cells = buildCells(cursor.year, cursor.month);
  const todayKey = dateKey(new Date());
  const monthPrefix = `${cursor.year}-${pad(cursor.month + 1)}`;

  let total = 0;
  for (const [key, count] of counts) {
    if (key.startsWith(monthPrefix)) total += count;
  }

  function shift(step) {
    const date = new Date(cursor.year, cursor.month + step, 1);
    setCursor({ year: date.getFullYear(), month: date.getMonth() });
  }

  return (
    <div className="mcal">
      <div className="mcal-bar">
        <div className="mcal-nav">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <strong aria-live="polite">
            {monthFormat.format(new Date(cursor.year, cursor.month, 1))}
          </strong>
          <button type="button" aria-label="Next month" onClick={() => shift(1)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
        <span className="mcal-total">
          Total:{" "}
          <strong>
            {total} {total === 1 ? "meal" : "meals"}
          </strong>
        </span>
      </div>

      <div className="mcal-grid" role="grid" aria-label={`Meals for ${name}`}>
        <div className="mcal-weekdays" role="row">
          {WEEKDAYS.map((day) => (
            <span key={day} role="columnheader">
              {day}
            </span>
          ))}
        </div>

        <div className="mcal-days">
          {cells.map(({ date, outside }) => {
            const key = dateKey(date);
            const count = outside ? undefined : counts.get(key);
            const hasCount = count !== undefined;
            const classes = [
              "mcal-day",
              outside ? "is-outside" : "",
              hasCount ? toneFor(count) : "",
              key === todayKey ? "is-today" : "",
            ]
              .filter(Boolean)
              .join(" ");
            const label = `${key}${hasCount ? `, ${count} ${count === 1 ? "meal" : "meals"}` : ", no record"}`;

            if (outside) {
              return (
                <span key={key} className={classes} aria-hidden="true">
                  <span>{date.getDate()}</span>
                </span>
              );
            }

            const body = (
              <>
                <span className="mcal-date">{date.getDate()}</span>
                <span className="mcal-count">{hasCount ? count : ""}</span>
              </>
            );

            return canEdit ? (
              <button
                key={key}
                type="button"
                className={classes}
                aria-label={label}
                onClick={() => onPickDay(key)}
              >
                {body}
              </button>
            ) : (
              <span key={key} className={classes} role="gridcell" aria-label={label}>
                {body}
              </span>
            );
          })}
        </div>
      </div>

      <ul className="mcal-legend">
        <li>
          <span className="mcal-swatch is-low" aria-hidden="true" />≤ 3 meals
        </li>
        <li>
          <span className="mcal-swatch is-mid" aria-hidden="true" />4 meals
        </li>
        <li>
          <span className="mcal-swatch is-high" aria-hidden="true" />≥ 5 meals
        </li>
      </ul>

      {canEdit && <p className="mess-muted mcal-hint">Select a day to add or change its meals.</p>}
    </div>
  );
}

export function MealCalendarDialog({ member, records, initialMonth, canEdit, onPickDay, onClose }) {
  return (
    <Modal
      open={Boolean(member)}
      title={member ? `Meal Calendar – ${member.name}` : "Meal Calendar"}
      titleId="mealCalendarTitle"
      className="mcal-dialog"
      onClose={onClose}
    >
      {member && (
        <>
          <CalendarBody
            key={`${member.userId}-${initialMonth}`}
            name={member.name}
            userId={member.userId}
            records={records}
            initialMonth={initialMonth}
            canEdit={canEdit}
            onPickDay={(day) => onPickDay(member.userId, day)}
          />
        </>
      )}
    </Modal>
  );
}
