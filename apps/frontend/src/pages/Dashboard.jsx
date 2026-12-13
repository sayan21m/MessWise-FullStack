import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, MailPlus, Plus, Users } from "lucide-react";
import { getErrorMessage } from "../lib/errors.js";
import { rememberMessId, withResolvedMessId } from "../lib/messCache.js";
import { createMess, listInvitations, listMesses } from "../services/messApi.js";

function formatRole(role) {
  return String(role || "MEMBER").replaceAll("_", " ");
}

export function Dashboard() {
  const navigate = useNavigate();
  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [messName, setMessName] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [acceptingId, setAcceptingId] = useState(null);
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
        setError(getErrorMessage(err, "Unable to load your messes."));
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

  function handleAccept(invitation) {
    setAcceptingId(invitation.invitation_id);
    setError("");
    setNotice("Open the invitation link from your email to accept this invite.");
    setAcceptingId(null);
  }

  return (
    <div className="app-page">
      <section className="app-hero">
        <div>
          <span className="welcome-tag">DASHBOARD</span>
          <h1>Your messes</h1>
          <p>Create a mess, manage members, and track cash in and cash out.</p>
        </div>
      </section>

      {error && (
        <p className="app-banner app-banner-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="app-banner" role="status">
          {notice}
        </p>
      )}

      <section className="app-panel">
        <div className="app-panel-head">
          <h2>Create a mess</h2>
          <p>Start a new shared kitchen and become its admin.</p>
        </div>
        <form className="app-inline-form" onSubmit={handleCreate}>
          <label htmlFor="messName" className="sr-only">
            Mess name
          </label>
          <input
            id="messName"
            value={messName}
            onChange={(event) => setMessName(event.target.value)}
            placeholder="e.g. North Hostel Mess"
            minLength={3}
            maxLength={50}
            required
          />
          <button type="submit" className="app-primary" disabled={creating}>
            <Plus size={16} aria-hidden="true" />
            {creating ? "Creating…" : "Create mess"}
          </button>
        </form>
      </section>

      <section className="app-panel">
        <div className="app-panel-head">
          <h2>Pending invitations</h2>
          <p>Invites sent to your account. Use the email link to join.</p>
        </div>

        {loading ? (
          <p className="app-empty">Loading invitations…</p>
        ) : invitations.length === 0 ? (
          <p className="app-empty">No pending invitations.</p>
        ) : (
          <ul className="app-list">
            {invitations.map((invite) => (
              <li key={invite.invitation_id} className="app-list-row">
                <div>
                  <strong>{invite.mess?.mess_name || "Mess invite"}</strong>
                  <span>
                    From {invite.invited_by?.first_name} {invite.invited_by?.last_name} · code{" "}
                    {invite.mess?.mess_code}
                  </span>
                </div>
                <button
                  type="button"
                  className="app-secondary"
                  disabled={acceptingId === invite.invitation_id}
                  onClick={() => handleAccept(invite)}
                >
                  <MailPlus size={16} aria-hidden="true" />
                  How to join
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="app-panel">
        <div className="app-panel-head">
          <h2>Joined messes</h2>
          <p>Open a mess to manage members and transactions.</p>
        </div>

        {loading ? (
          <p className="app-empty">Loading messes…</p>
        ) : messes.length === 0 ? (
          <p className="app-empty">You have not joined any mess yet.</p>
        ) : (
          <ul className="app-list">
            {messes.map((mess) => {
              const messId = mess.mess_id;
              const key = messId || mess.membership_id || mess.mess_code;

              return (
                <li key={key} className="app-list-row">
                  <div>
                    <strong>{mess.mess_name}</strong>
                    <span>
                      {formatRole(mess.role)}
                      {mess.mess_code ? ` · ${mess.mess_code}` : ""}
                    </span>
                  </div>
                  {messId ? (
                    <Link to={`/app/messes/${messId}`} className="app-secondary">
                      Open
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  ) : (
                    <span className="app-muted-pill">
                      <Users size={14} aria-hidden="true" />
                      Open after create or invite accept
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
