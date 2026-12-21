import { useEffect, useState } from "react";
import {
  Mail,
  Plus,
  Users,
  CookingPot,
  CheckCircle2,
  ClipboardCheck,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Link } from "react-router-dom";

import { getErrorMessage } from "../lib/errors.js";
import { createMess, listInvitations, listMesses } from "../services/messApi.js";

import "./Dashboard.css";

function formatRole(role) {
  return String(role || "MEMBER")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
}

export function Dashboard() {
  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [messName, setMessName] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [created, setCreated] = useState("");

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const [messList, inviteList] = await Promise.all([listMesses(), listInvitations()]);

        if (!active) return;

        setMesses(messList);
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
    setCreated("");
    setError("");

    const name = messName.trim();

    if (name.length < 3) {
      setError("Mess name must contain at least 3 characters.");
      return;
    }

    setCreating(true);

    try {
      const mess = await createMess(name);

      setMesses((current) => [
        ...current,
        {
          mess_id: mess.mess_id,
          mess_name: mess.mess_name,
          mess_code: mess.mess_code,
          role: "ADMIN",
        },
      ]);
      setMessName("");
      setCreated(`"${mess.mess_name}" created.`);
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

  const hasMesses = messes.length > 0;

  // Create Mess Panel
  const createPanel = (
    <section className="dashboard-card create-card">
      <div className="dashboard-card-heading">
        <div className="dashboard-heading-icon">
          <Plus size={25} />
        </div>

        <div>
          <h2>Create a Mess</h2>
          <p>Start a new shared kitchen and become its admin.</p>
        </div>
      </div>

      <form className="dashboard-create-form" onSubmit={handleCreate} aria-busy={creating}>
        <label htmlFor="messName">Mess name</label>

        <input
          id="messName"
          type="text"
          value={messName}
          onChange={(event) => setMessName(event.target.value)}
          placeholder="e.g. North Hostel Mess"
          minLength={3}
          maxLength={50}
          required
        />

        {error && (
          <p className="dashboard-alert dashboard-alert-error" role="alert">
            {error}
          </p>
        )}

        {created && (
          <p className="dashboard-alert dashboard-alert-info" role="status">
            {created}
          </p>
        )}

        <button type="submit" className="dashboard-create-button" disabled={creating}>
          <Plus size={19} />
          {creating ? "Creating..." : "Create Mess"}
        </button>
      </form>
    </section>
  );

  // Pending Invitations Panel
  const invitesPanel = (
    <section className="dashboard-card invitations-card">
      <div className="dashboard-card-heading">
        <div className="dashboard-heading-icon">
          <Mail size={24} />
        </div>

        <div className="dashboard-heading-content">
          <h2>Pending Invitations</h2>
          <p>Use the invitation link from your mess admin to join.</p>
        </div>

        <span className="dashboard-count">{invitations.length}</span>
      </div>

      {invitations.length === 0 ? (
        <div className="dashboard-empty-state">
          <div className="dashboard-empty-icon">
            <Mail size={25} />
          </div>

          <h3>No pending invitations</h3>
          <p>When you receive an invite, it will appear here.</p>
        </div>
      ) : (
        <ul className="dashboard-list">
          {invitations.map((invite) => {
            const sender = [invite.invited_by?.first_name, invite.invited_by?.last_name]
              .filter(Boolean)
              .join(" ");

            return (
              <li key={invite.invitation_id} className="dashboard-invitation-item">
                <div className="dashboard-item-icon">
                  <Mail size={20} />
                </div>

                <div className="dashboard-item-info">
                  <strong>{invite.mess?.mess_name || "Mess invite"}</strong>

                  {sender && <p>From {sender}</p>}

                  {invite.mess?.mess_code && <p>Code: {invite.mess.mess_code}</p>}
                </div>

                <button
                  type="button"
                  className="dashboard-secondary-button"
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
        <p className="dashboard-alert dashboard-alert-info" role="status">
          {notice}
        </p>
      )}
    </section>
  );

  // Joined Messes Panel
  const joinedPanel = (
    <section className="dashboard-card joined-card">
      <div className="dashboard-card-heading">
        <div className="dashboard-heading-icon">
          <Users size={25} />
        </div>

        <div className="dashboard-heading-content">
          <h2>Joined Messes</h2>
          <p>The messes you are a member of.</p>
        </div>

        <span className="dashboard-mess-count">
          {messes.length} {messes.length === 1 ? "mess" : "messes"}
        </span>
      </div>

      <ul className="dashboard-list">
        {messes.map((mess) => {
          const key = mess.mess_id || mess.membership_id || mess.mess_code;

          return (
            <li key={key} className="dashboard-mess-item">
              <div className="dashboard-mess-icon">
                <CookingPot size={29} />
              </div>

              <div className="dashboard-item-info">
                <strong>{mess.mess_name}</strong>

                <p>
                  {formatRole(mess.role)}
                  {mess.mess_code ? `  ·  Code: ${mess.mess_code}` : ""}
                </p>
              </div>
              <Link
                to={`/app/messes/${mess.mess_id}`}
                className="dashboard-mess-arrow"
                aria-label={`Open ${mess.mess_name}`}
              >
                <ArrowRight size={22} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );

  // Promotional Feature Panel
  const featurePanel = (
    <section className="dashboard-feature-card">
      <div className="dashboard-feature-content">
        <span className="dashboard-feature-label">
          <Sparkles size={15} />
          MEET MESSWISE
        </span>

        <h2>
          Manage your mess
          <br />
          smarter with MessWise
        </h2>

        <ul>
          <li>
            <CheckCircle2 size={21} />
            Track shared expenses
          </li>

          <li>
            <CheckCircle2 size={21} />
            Plan and manage meals
          </li>

          <li>
            <CheckCircle2 size={21} />
            Keep everyone in sync
          </li>
        </ul>
      </div>

      <div className="dashboard-feature-illustration" aria-hidden="true">
        <div className="dashboard-feature-glow" />

        <div className="dashboard-clipboard">
          <ClipboardCheck size={100} strokeWidth={1.3} />
        </div>

        <div className="dashboard-feature-bowl">
          <CookingPot size={58} strokeWidth={1.5} />
        </div>
      </div>
    </section>
  );

  return (
    <main className="app-page dashboard dashboard-redesigned">
      {/* Hero Section */}
      <section className="dashboard-hero">
        <div className="dashboard-hero-content">
          <span className="dashboard-hero-label">YOUR SHARED KITCHEN</span>

          <h1>
            Your Messes <span>👋</span>
          </h1>

          <p>Your shared kitchens and invitations, all in one place.</p>
        </div>

        <div className="dashboard-hero-art" aria-hidden="true">
          <div className="dashboard-hero-window" />
          <div className="dashboard-hero-table">
            <span>☕</span>
            <span>🍲</span>
            <span>🥣</span>
          </div>
          <div className="dashboard-hero-chair dashboard-chair-left" />
          <div className="dashboard-hero-chair dashboard-chair-right" />
          <div className="dashboard-hero-plant">🌿</div>
        </div>
      </section>

      {/* Main Dashboard */}
      {loading || loadError ? (
        <div className="dashboard-main">
          {loadError ? (
            <p className="dashboard-alert dashboard-alert-error" role="alert">
              {loadError}
            </p>
          ) : (
            <div className="dashboard-card dashboard-loading" role="status">
              <div className="dashboard-spinner" />
              Loading your messes and invitations...
            </div>
          )}

          {createPanel}
        </div>
      ) : (
        <div className="dashboard-layout">
          <div className="dashboard-left-column">
            {hasMesses ? joinedPanel : createPanel}

            {hasMesses && featurePanel}
          </div>

          <div className="dashboard-right-column">
            {invitesPanel}

            {hasMesses && createPanel}

            {!hasMesses && featurePanel}
          </div>
        </div>
      )}
    </main>
  );
}
