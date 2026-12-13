import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Mail, Plus, Users } from "lucide-react";
import { getErrorMessage } from "../lib/errors.js";
import { rememberMessId, withResolvedMessId } from "../lib/messCache.js";
import { createMess, listInvitations, listMesses } from "../services/messApi.js";
import "./Dashboard.css";

function formatRole(role) {
  return String(role || "MEMBER")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
}

export function Dashboard() {
  const navigate = useNavigate();
  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [messName, setMessName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const [messList, inviteList] = await Promise.all([listMesses(), listInvitations()]);
        if (!active) return;

        for (const invite of inviteList) {
          rememberMessId(invite.mess?.mess_code, invite.mess_id);
        }

        for (const mess of messList) {
          rememberMessId(mess.mess_code, mess.mess_id);
        }

        setMesses(messList.map(withResolvedMessId));
        setInvitations(inviteList);
      } catch (err) {
        if (!active) return;
        setLoadError(getErrorMessage(err, "Unable to load your messes and invitations."));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    setNotice("");
    setError("");

    const name = messName.trim();
    if (name.length < 3) {
      setError("Mess name must contain at least 3 characters.");
      return;
    }

    setCreating(true);

    try {
      const mess = await createMess(name);
      rememberMessId(mess.mess_code, mess.mess_id);
      setMessName("");
      navigate(`/app/messes/${mess.mess_id}`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create mess."));
    } finally {
      setCreating(false);
    }
  }

  function showJoinInstructions() {
    setError("");
    setNotice("Open the invitation link from your email to accept this invite.");
  }

  const createPanel = (
    <section className="app-panel" aria-labelledby="create-heading">
      <header className="app-panel-head">
        <h2 id="create-heading">Create a mess</h2>
        <p>Start a new shared kitchen and become its admin.</p>
      </header>
      <form className="app-inline-form dashboard-form" onSubmit={handleCreate} aria-busy={creating}>
        <label htmlFor="messName">Mess name</label>
        <input
          id="messName"
          value={messName}
          onChange={(event) => setMessName(event.target.value)}
          placeholder="e.g. North Hostel Mess"
          minLength={3}
          maxLength={50}
          required
        />
        {error && (
          <p className="app-banner app-banner-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="app-primary" disabled={creating}>
          <Plus size={16} aria-hidden="true" />
          {creating ? "Creating…" : "Create mess"}
        </button>
      </form>
    </section>
  );

  const hasMesses = messes.length > 0;
  const invitesPanel = (
    <section className="app-panel" aria-labelledby="invites-heading">
      <header className="app-panel-head">
        <h2 id="invites-heading">
          {hasMesses || invitations.length ? "Pending invitations" : "Join a mess"}
        </h2>
        <p>Use the invitation link from your mess admin to join.</p>
      </header>
      {invitations.length === 0 ? (
        <p className="dashboard-empty">
          <Mail size={18} aria-hidden="true" />
          No pending invitations.
        </p>
      ) : (
        <ul className="dashboard-list">
          {invitations.map((invite) => {
            const sender = [invite.invited_by?.first_name, invite.invited_by?.last_name]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={invite.invitation_id} className="dashboard-item">
                <div>
                  <strong>{invite.mess?.mess_name || "Mess invite"}</strong>
                  {sender && <p>From {sender}</p>}
                  {invite.mess?.mess_code && <p>Code: {invite.mess.mess_code}</p>}
                </div>
                <button
                  type="button"
                  className="app-secondary"
                  onClick={showJoinInstructions}
                  aria-label={`How to join ${invite.mess?.mess_name || "this mess"}`}
                >
                  How to join
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {notice && (
        <p className="app-banner dashboard-notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );

  const joinedPanel = (
    <section className="app-panel" aria-labelledby="joined-heading">
      <header className="app-panel-head">
        <h2 id="joined-heading">Joined messes</h2>
        <p>Open a mess to manage members and transactions.</p>
      </header>
      <ul className="dashboard-list">
        {messes.map((mess) => {
          const messId = mess.mess_id;
          const key = messId || mess.membership_id || mess.mess_code;

          return (
            <li key={key} className="dashboard-item">
              <span className="dashboard-icon">
                <Users size={20} aria-hidden="true" />
              </span>
              <div>
                <strong>{mess.mess_name}</strong>
                <p>
                  {formatRole(mess.role)}
                  {mess.mess_code ? ` · Code: ${mess.mess_code}` : ""}
                </p>
              </div>
              {messId ? (
                <Link
                  to={`/app/messes/${messId}`}
                  className="app-primary"
                  aria-label={`Open ${mess.mess_name}`}
                >
                  Open
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <small className="dashboard-unavailable">Mess link unavailable</small>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );

  return (
    <div className="app-page dashboard">
      <header className="app-hero">
        <h1>Your messes</h1>
        <p>
          {!loading && !loadError && !hasMesses
            ? "You haven’t joined a mess yet. Create one or join with an invitation."
            : "Your shared kitchens and invitations, all in one place."}
        </p>
      </header>
      {loading || loadError ? (
        <div className="dashboard-stack">
          {loadError ? (
            <p className="app-banner app-banner-error" role="alert">
              {loadError}
            </p>
          ) : (
            <p className="app-panel dashboard-loading" role="status">
              Loading your messes and invitations…
            </p>
          )}
          {createPanel}
        </div>
      ) : hasMesses ? (
        <div className="dashboard-grid">
          {joinedPanel}
          <div className="dashboard-stack">
            {invitesPanel}
            {createPanel}
          </div>
        </div>
      ) : (
        <div className="dashboard-grid dashboard-onboarding">
          {invitations.length ? invitesPanel : createPanel}
          {invitations.length ? createPanel : invitesPanel}
        </div>
      )}
    </div>
  );
}
