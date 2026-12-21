import { useState } from "react";
import { Save, Trash2 } from "lucide-react";

import { getErrorMessage } from "../../lib/errors.js";
import { createMeal, deleteMeal, updateMeal } from "../../services/mealApi.js";
import { Modal } from "./Modal.jsx";

const MAX_BULK_DAYS = 31;

function toDateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function memberName(member) {
  return (
    [member.user?.first_name, member.user?.last_name].filter(Boolean).join(" ") ||
    member.user?.mail ||
    "Member"
  );
}

function daysBetween(from, to) {
  const days = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);

  while (cursor <= end && days.length <= MAX_BULK_DAYS) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return days;
}

function MemberSelect({ id, members, value, onChange, currentUserId }) {
  return (
    <>
      <label htmlFor={id}>Member</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {members.map((member) => (
          <option key={member.user?.user_id} value={member.user?.user_id}>
            {memberName(member)}
            {member.user?.user_id === currentUserId ? " (you)" : ""}
          </option>
        ))}
      </select>
    </>
  );
}

function MealForm({ state, messId, members, records, currentUserId, onSaved, onClose }) {
  const bulk = state.mode === "bulk";
  const today = toDateKey(new Date());

  const [memberId, setMemberId] = useState(
    String(state.userId || members[0]?.user?.user_id || currentUserId || "")
  );
  const [date, setDate] = useState(state.date || today);
  const [endDate, setEndDate] = useState(today);
  const [count, setCount] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const existing = records.find(
    (record) => String(record.user_id) === memberId && record.record_date.slice(0, 10) === date
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const value = Number(count);
    if (count === "" || !Number.isInteger(value) || value < 0) {
      setError("Enter the meal count as a whole number, 0 or more.");
      return;
    }

    setSaving(true);

    try {
      const userId = Number(memberId);
      const days = bulk ? daysBetween(date, endDate) : [date];

      if (days.length === 0) {
        setError("The end date must be on or after the start date.");
        setSaving(false);
        return;
      }

      if (days.length > MAX_BULK_DAYS) {
        setError(`Choose a range of at most ${MAX_BULK_DAYS} days.`);
        setSaving(false);
        return;
      }

      let saved = 0;

      try {
        for (const day of days) {
          const match = records.find(
            (record) => record.user_id === userId && record.record_date.slice(0, 10) === day
          );

          if (match) {
            await updateMeal(messId, match.meal_id, { meal_count: value });
          } else {
            await createMeal(messId, { meal_count: value, record_date: day, user_id: userId });
          }
          saved += 1;
        }
      } catch (err) {
        if (saved > 0) {
          setError(
            `${getErrorMessage(err, "Unable to save the meals.")} (${saved} of ${days.length} days saved.)`
          );
          setSaving(false);
          return;
        }
        throw err;
      }

      onSaved(
        days.length === 1
          ? existing
            ? "Meal record updated."
            : "Meal record added."
          : `Meals saved for ${days.length} days.`
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save the meals."));
      setSaving(false);
    }
  }

  async function handleDelete() {
    setError("");
    setSaving(true);

    try {
      await deleteMeal(messId, existing.meal_id);
      onSaved("Meal record deleted.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete the meal record."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={saving} className="mess-form">
      <p className="mess-dialog-lead">
        {bulk
          ? "Set the same meal count for every day in a range. Existing days are updated."
          : "Record the meals a member had on a day. An existing record is updated."}
      </p>

      <MemberSelect
        id="mealMember"
        members={members}
        value={memberId}
        onChange={setMemberId}
        currentUserId={currentUserId}
      />

      <label htmlFor="mealDate">{bulk ? "From" : "Date"}</label>
      <input
        id="mealDate"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        required
      />

      {bulk && (
        <>
          <label htmlFor="mealEndDate">To</label>
          <input
            id="mealEndDate"
            type="date"
            value={endDate}
            min={date}
            onChange={(event) => setEndDate(event.target.value)}
            required
          />
        </>
      )}

      <label htmlFor="mealCount">{bulk ? "Meals per day" : "Meal count"}</label>
      <input
        id="mealCount"
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        value={count}
        onChange={(event) => setCount(event.target.value)}
        placeholder="0"
        required
        autoFocus
      />

      {!bulk && existing && (
        <p className="meal-note">
          This member already has {existing.meal_count}{" "}
          {existing.meal_count === 1 ? "meal" : "meals"} on this date. Saving replaces it.
        </p>
      )}

      {error && (
        <p className="mess-alert" role="alert">
          {error}
        </p>
      )}

      <div className="mess-dialog-actions">
        {!bulk && existing && (
          <button
            type="button"
            className="mess-danger meal-delete"
            onClick={handleDelete}
            disabled={saving}
          >
            <Trash2 size={18} aria-hidden="true" />
            Delete
          </button>
        )}
        <button type="button" className="mess-secondary" onClick={onClose} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="mess-primary" disabled={saving}>
          <Save size={18} aria-hidden="true" />
          {saving ? "Saving…" : "Save meals"}
        </button>
      </div>
    </form>
  );
}

export function MealDialog({ state, messId, members, records, currentUserId, onClose, onSaved }) {
  const title = state?.mode === "bulk" ? "Bulk update meals" : "Add / update meals";

  return (
    <Modal open={Boolean(state)} title={title} titleId="mealDialogTitle" onClose={onClose}>
      {state && (
        <MealForm
          key={`${state.mode}-${state.userId ?? "new"}-${state.date ?? ""}`}
          state={state}
          messId={messId}
          members={members}
          records={records}
          currentUserId={currentUserId}
          onSaved={onSaved}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
