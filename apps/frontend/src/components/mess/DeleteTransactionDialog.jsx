import { useState } from "react";
import { Trash2 } from "lucide-react";

import { getErrorMessage } from "../../lib/errors.js";
import { deleteTransaction } from "../../services/transactionApi.js";
import { Modal } from "./Modal.jsx";

function DeleteForm({ messId, transaction, summary, onDeleted, onClose }) {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    setError("");

    try {
      await deleteTransaction(messId, transaction.transaction_id);
      onDeleted();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete the transaction."));
      setDeleting(false);
    }
  }

  return (
    <div className="mess-form">
      <p className="mess-dialog-lead">
        Delete <strong>{summary}</strong>? This changes the mess balance and cannot be undone.
      </p>

      {error && (
        <p className="mess-alert" role="alert">
          {error}
        </p>
      )}

      <div className="mess-dialog-actions">
        <button type="button" className="mess-secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="mess-danger" onClick={handleDelete} disabled={deleting}>
          <Trash2 size={18} aria-hidden="true" />
          {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </div>
  );
}

export function DeleteTransactionDialog({ transaction, summary, messId, onClose, onDeleted }) {
  return (
    <Modal
      open={Boolean(transaction)}
      title="Delete transaction"
      titleId="txDeleteTitle"
      onClose={onClose}
    >
      {transaction && (
        <DeleteForm
          key={transaction.transaction_id}
          messId={messId}
          transaction={transaction}
          summary={summary}
          onDeleted={onDeleted}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
