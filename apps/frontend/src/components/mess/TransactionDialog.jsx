import { useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Save } from "lucide-react";

import { getErrorMessage } from "../../lib/errors.js";
import { cashIn, cashOut, updateTransaction } from "../../services/transactionApi.js";
import { Modal } from "./Modal.jsx";

function toDateInput(value) {
  const date = value ? new Date(value) : new Date();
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

function TransactionForm({
  messId,
  mode,
  transaction,
  members,
  currentUserId,
  canChooseMember,
  onSaved,
  onClose,
}) {
  const editing = mode === "edit";
  const type = editing ? transaction.transaction_type : mode;
  const isCashIn = type === "CASH_IN";

  const [amount, setAmount] = useState(editing ? String(Number(transaction.amount)) : "");
  const [category, setCategory] = useState(
    editing && transaction.category !== "Others" ? transaction.category : ""
  );
  const [description, setDescription] = useState(editing ? transaction.description || "" : "");
  const [date, setDate] = useState(toDateInput(editing ? transaction.transaction_date : null));
  const [memberId, setMemberId] = useState(String(currentUserId || ""));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }

    const payload = {
      amount: value,
      transaction_date: new Date(`${date}T12:00:00`).toISOString(),
    };

    if (category.trim()) payload.category = category.trim();

    if (editing) {
      payload.description = description.trim() || null;
    } else if (description.trim()) {
      payload.description = description.trim();
    }

    if (!editing && canChooseMember && memberId && Number(memberId) !== currentUserId) {
      payload.user_id = Number(memberId);
    }

    setSaving(true);

    try {
      if (editing) {
        await updateTransaction(messId, transaction.transaction_id, payload);
      } else if (isCashIn) {
        await cashIn(messId, payload);
      } else {
        await cashOut(messId, payload);
      }
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save the transaction."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={saving} className="mess-form">
      <p className="mess-dialog-lead">
        {editing
          ? "Update the details of this transaction."
          : isCashIn
            ? "Record money added to the mess fund."
            : "Record money spent from the mess fund."}
      </p>

      <label htmlFor="txAmount">Amount (₹)</label>
      <input
        id="txAmount"
        type="number"
        inputMode="decimal"
        min="0.01"
        step="0.01"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        placeholder="0.00"
        required
        autoFocus
      />

      {!editing && canChooseMember && members.length > 0 && (
        <>
          <label htmlFor="txMember">{isCashIn ? "Contributed by" : "Paid by"}</label>
          <select
            id="txMember"
            value={memberId}
            onChange={(event) => setMemberId(event.target.value)}
          >
            {members.map((member) => (
              <option key={member.user?.user_id} value={member.user?.user_id}>
                {memberName(member)}
                {member.user?.user_id === currentUserId ? " (you)" : ""}
              </option>
            ))}
          </select>
        </>
      )}

      <label htmlFor="txCategory">Category (optional)</label>
      <input
        id="txCategory"
        type="text"
        maxLength={50}
        value={category}
        onChange={(event) => setCategory(event.target.value)}
        placeholder={isCashIn ? "e.g. Contribution" : "e.g. Gas, Electricity"}
      />

      <label htmlFor="txDescription">Description (optional)</label>
      <input
        id="txDescription"
        type="text"
        maxLength={500}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        placeholder={isCashIn ? "e.g. Contributions from members" : "e.g. Electricity bill"}
      />

      <label htmlFor="txDate">Date</label>
      <input
        id="txDate"
        type="date"
        value={date}
        max={toDateInput(null)}
        onChange={(event) => setDate(event.target.value)}
        required
      />

      {error && (
        <p className="mess-alert" role="alert">
          {error}
        </p>
      )}

      <div className="mess-dialog-actions">
        <button type="button" className="mess-secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="mess-primary" disabled={saving}>
          {editing ? (
            <Save size={18} aria-hidden="true" />
          ) : isCashIn ? (
            <ArrowDownCircle size={18} aria-hidden="true" />
          ) : (
            <ArrowUpCircle size={18} aria-hidden="true" />
          )}
          {saving
            ? "Saving…"
            : editing
              ? "Save changes"
              : isCashIn
                ? "Add cash in"
                : "Add cash out"}
        </button>
      </div>
    </form>
  );
}

export function TransactionDialog({
  state,
  messId,
  members,
  currentUserId,
  canChooseMember,
  onClose,
  onSaved,
}) {
  const open = Boolean(state);
  const editing = state?.mode === "edit";
  const type = editing ? state.transaction.transaction_type : state?.mode;

  const title = editing ? "Edit transaction" : type === "CASH_IN" ? "Add cash in" : "Add cash out";

  return (
    <Modal open={open} title={title} titleId="txDialogTitle" onClose={onClose}>
      {state && (
        <TransactionForm
          key={`${state.mode}-${state.transaction?.transaction_id ?? "new"}`}
          messId={messId}
          mode={state.mode}
          transaction={state.transaction}
          members={members}
          currentUserId={currentUserId}
          canChooseMember={canChooseMember}
          onSaved={onSaved}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
