import { Bell, ChevronDown, LogOut, Mail, Users } from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";
import { Popover } from "./Popover.jsx";

function greetingFor(date) {
  const hour = date.getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function initialsOf(user) {
  const letters = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .map((part) => part[0].toUpperCase())
    .join("");
  return letters || (user?.mail?.[0] || "M").toUpperCase();
}

export function MessHeader({ messes, activeMessId, onSelectMess, invitations, title, subtitle }) {
  const { user, logout } = useAuth();

  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");
  const hasInvites = invitations.length > 0;

  return (
    <header className="mess-header">
      <div className="mess-greeting">
        {title ? (
          <>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </>
        ) : (
          <>
            <h1>
              {greetingFor(new Date())}, {user?.first_name || "there"}{" "}
              <span aria-hidden="true">👋</span>
            </h1>
            <p>Here&apos;s what&apos;s happening in your mess today.</p>
          </>
        )}
      </div>

      <div className="mess-header-actions">
        {messes.length > 0 && (
          <div className="mess-select">
            <Users size={18} aria-hidden="true" />
            <label htmlFor="activeMess" className="sr-only">
              Active mess
            </label>
            <select
              id="activeMess"
              value={activeMessId || ""}
              onChange={(event) => onSelectMess(event.target.value)}
            >
              {messes.map((mess) => (
                <option key={mess.mess_id} value={mess.mess_id}>
                  {mess.mess_name}
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </div>
        )}

        <Popover
          label="Pending invitations"
          renderTrigger={({ open, toggle }) => (
            <button
              type="button"
              className="mess-icon-button"
              aria-label={
                hasInvites
                  ? `Notifications, ${invitations.length} pending invitations`
                  : "Notifications"
              }
              aria-expanded={open}
              onClick={toggle}
            >
              <Bell size={20} aria-hidden="true" />
              {hasInvites && <span className="mess-dot" aria-hidden="true" />}
            </button>
          )}
        >
          <h2>Pending invitations</h2>
          {hasInvites ? (
            <>
              <ul>
                {invitations.map((invite) => (
                  <li key={invite.invitation_id}>
                    <Mail size={16} aria-hidden="true" />
                    <div>
                      <strong>{invite.mess?.mess_name || "Mess invite"}</strong>
                      {invite.invited_by?.first_name && (
                        <span>From {invite.invited_by.first_name}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <p>Open the invitation link from your email to join.</p>
            </>
          ) : (
            <p>You&apos;re all caught up.</p>
          )}
        </Popover>

        <Popover
          label="Account"
          panelClassName="mess-account"
          renderTrigger={({ open, toggle }) => (
            <button
              type="button"
              className="mess-avatar"
              aria-label="Account menu"
              aria-expanded={open}
              onClick={toggle}
            >
              {initialsOf(user)}
            </button>
          )}
        >
          <strong title={fullName}>{fullName || "Member"}</strong>
          <span title={user?.mail}>{user?.mail}</span>
          <button type="button" className="mess-logout" onClick={logout}>
            <LogOut size={16} aria-hidden="true" />
            Logout
          </button>
        </Popover>
      </div>
    </header>
  );
}
