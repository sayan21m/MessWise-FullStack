import { useState } from "react";
import { Save, Send, Trash2 } from "lucide-react";

import { getErrorMessage } from "../../lib/errors.js";
import { removeMember, sendInvitation, updateMemberRole } from "../../services/messApi.js";
import { Modal } from "./Modal.jsx";

function Actions({ onClose, busy, children }) {
  return (
    <div className="mess-dialog-actions">
      <button type="button" className="mess-secondary" onClick={onClose} disabled={busy}>
        Cancel
      </button>
      {children}
    </div>
  );
}

function InviteForm({ messId, onSent, onClose }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const invitation = await sendInvitation(messId, email.trim());
      onSent(invitation, email.trim());
    } catch (err) {
      setError(getErrorMessage(err, "Unable to send the invitation."));
      setSaving(false);
    }
  }

  return (
    <form className="mess-form" onSubmit={handleSubmit} aria-busy={saving}>
      <p className="mess-dialog-lead">
        Enter their email. They&apos;ll get a link to join this mess, valid for 7 days.
      </p>

      <label htmlFor="inviteEmail">Email address</label>
      <input
        id="inviteEmail"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="name@example.com"
        required
        autoFocus
      />

      {error && (
        <p className="mess-alert" role="alert">
          {error}
        </p>
      )}

      <Actions onClose={onClose} busy={saving}>
        <button type="submit" className="mess-primary" disabled={saving}>
          <Send size={18} aria-hidden="true" />
          {saving ? "Sending…" : "Send invitation"}
        </button>
      </Actions>
    </form>
  );
}

export function InviteMemberDialog({ open, messId, onClose, onSent }) {
  return (
    <Modal open={open} title="Add member" titleId="inviteTitle" onClose={onClose}>
      {open && <InviteForm messId={messId} onSent={onSent} onClose={onClose} />}
    </Modal>
  );
}

const ROLE_OPTIONS = [
  { value: "MEMBER", label: "Member" },
  { value: "MEAL_MANAGER", label: "Meal manager" },
  { value: "FUND_MANAGER", label: "Fund manager" },
  { value: "ADMIN", label: "Admin" },
];

function RoleForm({ messId, member, name, onSaved, onClose }) {
  const [role, setRole] = useState(
    ROLE_OPTIONS.some((option) => option.value === member.role) ? member.role : ""
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      await updateMemberRole(messId, member.user.user_id, role);
      onSaved(name, role);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update the role."));
      setSaving(false);
    }
  }

  return (
    <form className="mess-form" onSubmit={handleSubmit} aria-busy={saving}>
      <p className="mess-dialog-lead">
        Choose what <strong>{name}</strong> can do in this mess. Admins manage members and
        transactions, meal managers manage meal records, and fund managers manage other members'
        transactions.
      </p>

      <label htmlFor="memberRole">Role</label>
      <select
        id="memberRole"
        value={role}
        onChange={(event) => setRole(event.target.value)}
        required
      >
        {role === "" && (
          <option value="" disabled>
            Select a role
          </option>
        )}
        {ROLE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {error && (
        <p className="mess-alert" role="alert">
          {error}
        </p>
      )}

      <Actions onClose={onClose} busy={saving}>
        <button
          type="submit"
          className="mess-primary"
          disabled={saving || role === "" || role === member.role}
        >
          <Save size={18} aria-hidden="true" />
          {saving ? "Saving…" : "Save role"}
        </button>
      </Actions>
    </form>
  );
}

export function ChangeRoleDialog({ member, name, messId, onClose, onSaved }) {
  return (
    <Modal open={Boolean(member)} title="Edit member" titleId="roleTitle" onClose={onClose}>
      {member && (
        <RoleForm
          key={member.user.user_id}
          messId={messId}
          member={member}
          name={name}
          onSaved={onSaved}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function RemoveForm({ messId, member, name, onRemoved, onClose }) {
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);

  async function handleRemove() {
    setError("");
    setRemoving(true);

    try {
      await removeMember(messId, member.user.user_id);
      onRemoved(name);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to remove this member."));
      setRemoving(false);
    }
  }

  return (
    <div className="mess-form">
      <p className="mess-dialog-lead">
        Remove <strong>{name}</strong> from this mess? They will lose access immediately. Their past
        transactions stay in the history.
      </p>

      {error && (
        <p className="mess-alert" role="alert">
          {error}
        </p>
      )}

      <Actions onClose={onClose} busy={removing}>
        <button type="button" className="mess-danger" onClick={handleRemove} disabled={removing}>
          <Trash2 size={18} aria-hidden="true" />
          {removing ? "Removing…" : "Remove"}
        </button>
      </Actions>
    </div>
  );
}

export function RemoveMemberDialog({ member, name, messId, onClose, onRemoved }) {
  return (
    <Modal open={Boolean(member)} title="Remove from mess" titleId="removeTitle" onClose={onClose}>
      {member && (
        <RemoveForm
          key={member.user.user_id}
          messId={messId}
          member={member}
          name={name}
          onRemoved={onRemoved}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
