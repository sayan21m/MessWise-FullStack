import { useEffect, useState } from "react";

import { getErrorMessage } from "../../lib/errors.js";
import { clearDue, getDueHistory } from "../../services/transactionApi.js";
import { Modal } from "./Modal.jsx";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const monthFormat = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
});

function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return monthFormat.format(new Date(year, month - 1, 1));
}

function DueAmount({ due }) {
  if (due === 0) return <span className="due-amount is-settled">Settled</span>;
  if (due > 0) return <span className="due-amount is-credit">{inr.format(due)} credit</span>;
  return <span className="due-amount is-owes">{inr.format(Math.abs(due))} due</span>;
}

function HistoryBody({ messId, userId, canClear, onCleared }) {
  const [state, setState] = useState({ loading: true, months: [], error: "" });
  const [refresh, setRefresh] = useState(0);
  const [confirming, setConfirming] = useState("");
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState("");

  async function handleClear(item) {
    setClearing(true);
    setClearError("");
    try {
      await clearDue(messId, { userId, month: item.month });
      setConfirming("");
      setRefresh((value) => value + 1);
      onCleared?.(
        `Cleared ${inr.format(Math.abs(item.due))} ${item.due < 0 ? "due" : "credit"} for ${monthLabel(item.month)}.`
      );
    } catch (err) {
      setClearError(getErrorMessage(err, "Unable to clear the due."));
    } finally {
      setClearing(false);
    }
  }

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const months = await getDueHistory(messId, userId);
        if (active) setState({ loading: false, months, error: "" });
      } catch (err) {
        if (active) {
          setState({
            loading: false,
            months: [],
            error: getErrorMessage(err, "Unable to load the due history."),
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [messId, userId, refresh]);

  if (state.loading) {
    return (
      <div className="mess-loading" role="status">
        <span className="mess-spinner" aria-hidden="true" />
        Loading…
      </div>
    );
  }

  if (state.error) {
    return (
      <p className="mess-alert" role="alert">
        {state.error}
      </p>
    );
  }

  return (
    <>
      {clearError && (
        <p className="mess-alert" role="alert">
          {clearError}
        </p>
      )}
      <ul className="due-history">
        {state.months.map((item) => (
          <li key={item.month}>
            <div>
              <strong>{monthLabel(item.month)}</strong>
              <small>
                {item.total_meal_count} {item.total_meal_count === 1 ? "meal" : "meals"} ·{" "}
                {inr.format(item.meal_cost)} cost · {inr.format(item.total_cash_in)} paid
                {item.total_cleared > 0 && <> · {inr.format(item.total_cleared)} cleared</>}
                {item.total_cleared < 0 && (
                  <> · {inr.format(Math.abs(item.total_cleared))} credit cleared</>
                )}
              </small>
            </div>
            <div className="due-row-end">
              <DueAmount due={item.due} />
              {canClear && item.due !== 0 && confirming !== item.month && (
                <button
                  type="button"
                  className="mess-secondary due-clear"
                  onClick={() => {
                    setClearError("");
                    setConfirming(item.month);
                  }}
                >
                  {item.due < 0 ? "Clear due" : "Clear credit"}
                </button>
              )}
              {canClear && item.due !== 0 && confirming === item.month && (
                <>
                  <button
                    type="button"
                    className="mess-primary due-clear"
                    disabled={clearing}
                    onClick={() => handleClear(item)}
                  >
                    {clearing ? "Clearing…" : `Confirm ${inr.format(Math.abs(item.due))}`}
                  </button>
                  <button
                    type="button"
                    className="mess-secondary due-clear"
                    disabled={clearing}
                    onClick={() => setConfirming("")}
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {canClear && (
        <p className="due-note">
          Clearing only settles this member's due or credit for that month. It doesn't change the
          mess balance, transactions or meal rate.
        </p>
      )}
    </>
  );
}

export function DueHistoryDialog({ member, messId, canClear = false, onCleared, onClose }) {
  return (
    <Modal
      open={Boolean(member)}
      title={member ? `Monthly dues – ${member.name}` : "Monthly dues"}
      titleId="dueHistoryTitle"
      className="due-dialog"
      onClose={onClose}
    >
      {member && (
        <>
          <p className="mess-dialog-lead">
            Each month is calculated on its own: cash paid minus the cost of meals.
          </p>
          <HistoryBody
            key={member.userId}
            messId={messId}
            userId={member.userId}
            canClear={canClear}
            onCleared={onCleared}
          />
        </>
      )}
    </Modal>
  );
}
