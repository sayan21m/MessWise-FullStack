import { useId, useLayoutEffect, useRef, useState } from "react";

// Mount to open. Keep the dialog modal until the mutation and list refresh finish.
export function ConfirmDialog({ title, description, confirmLabel, opener, fallbackRef, onConfirm, onDismiss }) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [pending, setPending] = useState(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const fallback = fallbackRef?.current;
    dialog.showModal();
    cancelRef.current.focus();
    return () => {
      dialog.close();
      // Wait until React has removed any deleted row, including its trigger.
      queueMicrotask(() => {
        if (!dialog.isConnected) {
          (opener?.isConnected ? opener : fallback)?.focus();
        }
      });
    };
  }, [opener, fallbackRef]);

  async function confirm() {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm();
    } finally {
      onDismiss();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onDismiss();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={descriptionId}>{description}</p>
      <div className="confirm-dialog-actions">
        <button ref={cancelRef} className="app-secondary" type="button" disabled={pending} onClick={onDismiss}>
          Cancel
        </button>
        <button className="app-primary" type="button" disabled={pending} onClick={confirm}>
          {pending ? "Working…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
