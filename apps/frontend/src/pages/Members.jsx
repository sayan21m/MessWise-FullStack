import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Coins,
  CookingPot,
  Crown,
  Ellipsis,
  Mail,
  Pencil,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Users,
  Utensils,
  Wallet,
  X,
} from "lucide-react";

import Sidebar from "../components/Sidebar.jsx";
import {
  ChangeRoleDialog,
  InviteMemberDialog,
  RemoveMemberDialog,
} from "../components/mess/MemberDialogs.jsx";
import { DueHistoryDialog } from "../components/mess/DueHistoryDialog.jsx";
import { MessHeader } from "../components/mess/MessHeader.jsx";
import { Popover } from "../components/mess/Popover.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";
import { listInvitations, listMembers, listMesses } from "../services/messApi.js";
import { listMeals } from "../services/mealApi.js";
import { getDue, listTransactions } from "../services/transactionApi.js";

import "./MessDashboard.css";
import "./Transactions.css";
import "./Members.css";

const AVATAR_TONES = ["green", "blue", "purple", "amber", "teal"];

const ROLE_LABELS = {
  ADMIN: "Admin",
  MEMBER: "Member",
  MEAL_MANAGER: "Meal Manager",
  FUND_MANAGER: "Fund Manager",
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const EMPTY_DETAILS = {
  messId: null,
  members: null,
  transactions: null,
  meals: null,
  error: "",
};

const EMPTY_DUE = { key: "", value: null };

function currentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatDue(total) {
  return inr.format(Math.abs(total));
}

function personName(user) {
  return [user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.mail || "Member";
}

function initialsOf(name) {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "M") + (parts[1]?.[0] || "")).toUpperCase();
}

function avatarTone(userId) {
  return AVATAR_TONES[Math.abs(Number(userId) || 0) % AVATAR_TONES.length];
}

function RoleChip({ role }) {
  const isAdmin = role === "ADMIN";
  const Icon = isAdmin ? Crown : role === "MEMBER" ? Users : ShieldCheck;

  return (
    <span className={`mb-role ${isAdmin ? "is-admin" : ""}`}>
      <Icon size={14} aria-hidden="true" />
      {ROLE_LABELS[role] || role}
    </span>
  );
}

function Avatar({ user, size = "md" }) {
  return (
    <span className={`tx-avatar mb-avatar-${size} tone-avatar-${avatarTone(user?.user_id)}`}>
      {initialsOf(personName(user))}
    </span>
  );
}

function Members() {
  const { messId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [version, setVersion] = useState(0);
  const [due, setDue] = useState(EMPTY_DUE);

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState(null);

  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [dueMember, setDueMember] = useState(null);
  const [notice, setNotice] = useState({ text: "", tone: "success" });
  const panelRef = useRef(null);

  const activeMess = messes.find((mess) => mess.mess_id === messId) || null;
  const myRole = activeMess?.role;
  const isAdmin = myRole === "ADMIN";
  const canSeeAllMeals = isAdmin || myRole === "MEAL_MANAGER";
  const canSeeAllDues = isAdmin || myRole === "FUND_MANAGER";

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const [messList, inviteList] = await Promise.all([listMesses(), listInvitations()]);
        if (!active) return;
        setMesses(messList);
        setInvitations(inviteList);
      } catch (err) {
        if (active) {
          setLoadError(getErrorMessage(err, "Unable to load your messes."));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!messId) return undefined;
    let active = true;

    (async () => {
      const [members, transactions, meals] = await Promise.allSettled([
        listMembers(messId),
        listTransactions(messId),
        listMeals(messId),
      ]);
      if (!active) return;

      setDetails({
        messId,
        members: members.status === "fulfilled" ? members.value : null,
        transactions: transactions.status === "fulfilled" ? transactions.value : null,
        meals: meals.status === "fulfilled" ? meals.value : null,
        error:
          members.status === "rejected"
            ? getErrorMessage(members.reason, "Unable to load members.")
            : "",
      });
    })();

    return () => {
      active = false;
    };
  }, [messId, version]);

  useEffect(() => {
    const panel = panelRef.current;
    if (selectedId === null || !panel) return;
    if (!window.matchMedia("(max-width: 1280px)").matches) return;
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId]);

  const dueUserId =
    selectedId !== null && (selectedId === user?.user_id || canSeeAllDues) ? selectedId : null;

  useEffect(() => {
    if (!messId || dueUserId === null) return undefined;
    let active = true;
    const key = `${messId}:${dueUserId}:${version}`;

    (async () => {
      try {
        const value = await getDue(messId, {
          userId: dueUserId === user?.user_id ? undefined : dueUserId,
          month: currentMonthKey(),
        });
        if (active) setDue({ key, value });
      } catch {
        if (active) setDue({ key, value: null });
      }
    })();

    return () => {
      active = false;
    };
  }, [messId, dueUserId, version, user?.user_id]);

  function reload(text, tone = "success") {
    setInviting(false);
    setEditing(null);
    setRemoving(null);
    setNotice({ text, tone });
    setVersion((value) => value + 1);
  }

  const ready = details.messId === messId;
  const members = ready ? details.members || [] : [];
  const transactions = ready ? details.transactions : null;
  const meals = ready ? details.meals : null;
  const thisMonth = currentMonthKey();

  const contributions = new Map();
  for (const tx of transactions || []) {
    if (tx.transaction_type !== "CASH_IN") continue;
    contributions.set(tx.user_id, (contributions.get(tx.user_id) || 0) + Number(tx.amount || 0));
  }

  const count = (role) => members.filter((member) => member.role === role).length;
  const adminCount = count("ADMIN");
  const memberCount = count("MEMBER");
  const managerCount = members.length - adminCount - memberCount;

  const roles = [...new Set(members.map((member) => member.role))];
  const needle = query.trim().toLowerCase();

  const rows = members
    .filter((member) => roleFilter === "ALL" || member.role === roleFilter)
    .filter((member) => {
      if (!needle) return true;
      return (
        personName(member.user).toLowerCase().includes(needle) ||
        String(member.user?.mail || "")
          .toLowerCase()
          .includes(needle)
      );
    })
    .sort(
      (a, b) =>
        (a.role === "ADMIN" ? 0 : 1) - (b.role === "ADMIN" ? 0 : 1) ||
        new Date(a.joined_at) - new Date(b.joined_at)
    );

  const selected =
    selectedId === null
      ? null
      : members.find((member) => member.user?.user_id === selectedId) || null;

  function actionsFor(member) {
    const own = member.user?.user_id === user?.user_id;
    return { own, canManage: isAdmin && !own };
  }

  function renderPanel() {
    const { own, canManage } = actionsFor(selected);
    const name = personName(selected.user);
    const contributed = contributions.get(selected.user?.user_id) || 0;
    const canSeeMeals = canSeeAllMeals || own;
    const monthMeals =
      canSeeMeals && meals
        ? meals
            .filter(
              (record) =>
                record.user_id === selected.user?.user_id &&
                record.record_date.slice(0, 7) === thisMonth
            )
            .reduce((sum, record) => sum + record.meal_count, 0)
        : null;
    const dueReady = due.key === `${messId}:${selected.user?.user_id}:${version}`;
    const totalDue = dueReady && due.value ? due.value.due : null;
    const days = Math.max(0, Math.floor((new Date() - new Date(selected.joined_at)) / 86400000));

    return (
      <aside ref={panelRef} className="mess-card mb-panel" aria-label={`${name} details`}>
        <button
          type="button"
          className="mb-panel-close"
          onClick={() => setSelectedId(null)}
          aria-label="Close details"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div className="mb-panel-head">
          <Avatar user={selected.user} size="lg" />
          <div>
            <h2>
              {name}
              {own && <span className="mb-you"> (you)</span>}
            </h2>
            <p className="mb-email">
              <Mail size={14} aria-hidden="true" />
              {selected.user?.mail}
            </p>
            <RoleChip role={selected.role} />
          </div>
        </div>

        <dl className="mb-facts">
          <div>
            <dt>
              <CalendarDays size={16} aria-hidden="true" />
              Joining Date
            </dt>
            <dd>{dateFormat.format(new Date(selected.joined_at))}</dd>
          </div>
          <div>
            <dt>
              <Users size={16} aria-hidden="true" />
              Role
            </dt>
            <dd>{ROLE_LABELS[selected.role] || selected.role}</dd>
          </div>
        </dl>

        <div className="mb-metrics">
          <div className="mb-metric tone-green">
            <Coins size={20} aria-hidden="true" />
            <span>Total Contribution</span>
            <strong>{transactions ? inr.format(contributed) : "—"}</strong>
          </div>
          <div className="mb-metric tone-purple">
            <Utensils size={20} aria-hidden="true" />
            <span>This Month Meal Count</span>
            <strong>{monthMeals === null ? "—" : monthMeals}</strong>
          </div>
          {totalDue === null ? (
            <div className="mb-metric tone-red">
              <Wallet size={20} aria-hidden="true" />
              <span>This Month Due</span>
              <strong>—</strong>
            </div>
          ) : (
            <button
              type="button"
              className={`mb-metric mb-metric-button ${totalDue > 0 ? "tone-green" : "tone-red"}`}
              aria-haspopup="dialog"
              onClick={() => setDueMember({ userId: selected.user?.user_id, name })}
            >
              <Wallet size={20} aria-hidden="true" />
              <span>This Month Due</span>
              <strong className={totalDue > 0 ? "is-credit" : ""}>{formatDue(totalDue)}</strong>
              <em>See other months</em>
            </button>
          )}
          <div className="mb-metric tone-blue">
            <CalendarDays size={20} aria-hidden="true" />
            <span>Member Since</span>
            <strong>
              {days} {days === 1 ? "day" : "days"}
            </strong>
          </div>
        </div>

        {canManage ? (
          <div className="mb-panel-actions">
            <button
              type="button"
              className="mess-secondary"
              onClick={() => {
                setNotice({ text: "" });
                setEditing(selected);
              }}
            >
              <Pencil size={16} aria-hidden="true" />
              Edit Member
            </button>
            <button
              type="button"
              className="mb-remove"
              aria-label="Remove from mess"
              title="Remove from mess"
              onClick={() => {
                setNotice({ text: "" });
                setRemoving(selected);
              }}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <p className="mess-muted mb-panel-note">
            {own
              ? "You can't change or remove your own membership."
              : "Only mess admins can edit or remove members."}
          </p>
        )}
      </aside>
    );
  }

  let content;

  if (loading) {
    content = (
      <div className="mess-card mess-loading" role="status">
        <span className="mess-spinner" aria-hidden="true" />
        Loading members…
      </div>
    );
  } else if (!activeMess) {
    content = (
      <section className="mess-card mess-empty">
        <span className="mess-empty-icon">
          <CookingPot size={40} strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h2>Mess not found</h2>
        <p>{loadError || "You are not a member of this mess, or it no longer exists."}</p>
        <Link to="/app" className="mess-primary">
          <ArrowLeft size={18} aria-hidden="true" />
          Back to my messes
        </Link>
      </section>
    );
  } else {
    content = (
      <>
        {notice.text && (
          <p
            className={`mess-alert ${notice.tone === "success" ? "is-success" : ""}`}
            role={notice.tone === "success" ? "status" : "alert"}
          >
            {notice.text}
          </p>
        )}
        {ready && details.error && (
          <p className="mess-alert" role="alert">
            {details.error}
          </p>
        )}

        <div className={`mb-layout ${selected ? "has-panel" : ""}`}>
          <div className="mb-main">
            <section className="mess-card mb-stats" aria-label="Member summary" aria-busy={!ready}>
              <div>
                <span className="mess-stat-icon tone-green">
                  <Users size={22} aria-hidden="true" />
                </span>
                <p>
                  <strong>{ready ? members.length : "—"}</strong>
                  <span>Total Members</span>
                </p>
              </div>
              <div>
                <span className="mess-stat-icon tone-purple">
                  <Crown size={22} aria-hidden="true" />
                </span>
                <p>
                  <strong>{ready ? adminCount : "—"}</strong>
                  <span>{adminCount === 1 ? "Admin" : "Admins"}</span>
                </p>
              </div>
              <div>
                <span className="mess-stat-icon tone-blue">
                  <User size={22} aria-hidden="true" />
                </span>
                <p>
                  <strong>{ready ? memberCount : "—"}</strong>
                  <span>{memberCount === 1 ? "Member" : "Members"}</span>
                </p>
              </div>
              <div>
                <span className="mess-stat-icon tone-amber">
                  <ShieldCheck size={22} aria-hidden="true" />
                </span>
                <p>
                  <strong>{ready ? managerCount : "—"}</strong>
                  <span>{managerCount === 1 ? "Manager" : "Managers"}</span>
                </p>
              </div>
            </section>

            <div className="mb-toolbar">
              <div className="mb-search">
                <Search size={18} aria-hidden="true" />
                <label htmlFor="memberSearch" className="sr-only">
                  Search members
                </label>
                <input
                  id="memberSearch"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search member (name, email...)"
                />
              </div>

              <label htmlFor="roleFilter" className="sr-only">
                Filter by role
              </label>
              <select
                id="roleFilter"
                className="mb-filter"
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
              >
                <option value="ALL">All Roles</option>
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role] || role}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="mess-primary mb-add"
                disabled={!isAdmin}
                title={isAdmin ? undefined : "Only admins can add members"}
                onClick={() => {
                  setNotice({ text: "" });
                  setInviting(true);
                }}
              >
                <UserPlus size={18} aria-hidden="true" />
                Add Member
              </button>
            </div>

            <section className="mess-card mb-table-card">
              {!ready ? (
                <div className="mess-loading" role="status">
                  <span className="mess-spinner" aria-hidden="true" />
                  Loading…
                </div>
              ) : rows.length === 0 ? (
                <p className="tx-empty">
                  {members.length === 0 ? "No members to show." : "No members match your search."}
                </p>
              ) : (
                <div className="tx-table-wrap">
                  <table className="tx-table mb-table">
                    <caption className="sr-only">Mess members</caption>
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Member</th>
                        <th scope="col">Role</th>
                        <th scope="col">Joined On</th>
                        <th scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((member, index) => {
                        const own = member.user?.user_id === user?.user_id;
                        const isSelected = selected?.user?.user_id === member.user?.user_id;
                        const canManage = isAdmin && !own;
                        const name = personName(member.user);

                        return (
                          <tr
                            key={member.membership_id}
                            className={isSelected ? "is-selected" : ""}
                            onClick={() => setSelectedId(member.user?.user_id)}
                          >
                            <td>{index + 1}</td>
                            <td>
                              <button type="button" className="mb-person" aria-pressed={isSelected}>
                                <Avatar user={member.user} />
                                <span>
                                  <strong>
                                    {name}
                                    {own && <span className="mb-you"> (you)</span>}
                                  </strong>
                                  <small>{member.user?.mail}</small>
                                </span>
                              </button>
                            </td>
                            <td>
                              <RoleChip role={member.role} />
                            </td>
                            <td>{dateFormat.format(new Date(member.joined_at))}</td>
                            <td
                              className="tx-row-menu"
                              onClick={(event) => event.stopPropagation()}
                            >
                              {canManage && (
                                <Popover
                                  label="Member actions"
                                  panelClassName="tx-menu"
                                  renderTrigger={({ open, toggle }) => (
                                    <button
                                      type="button"
                                      className="tx-menu-button"
                                      aria-label={`Actions for ${name}`}
                                      aria-expanded={open}
                                      onClick={toggle}
                                    >
                                      <Ellipsis size={18} aria-hidden="true" />
                                    </button>
                                  )}
                                >
                                  {({ close }) => (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          close();
                                          setNotice({ text: "" });
                                          setEditing(member);
                                        }}
                                      >
                                        <Pencil size={16} aria-hidden="true" />
                                        Edit role
                                      </button>
                                      <button
                                        type="button"
                                        className="is-danger"
                                        onClick={() => {
                                          close();
                                          setNotice({ text: "" });
                                          setRemoving(member);
                                        }}
                                      >
                                        <Trash2 size={16} aria-hidden="true" />
                                        Remove
                                      </button>
                                    </>
                                  )}
                                </Popover>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {transactions === null && ready && (
              <p className="mess-muted">
                <Receipt size={14} aria-hidden="true" /> Contribution totals are unavailable right
                now.
              </p>
            )}
          </div>

          {selected && renderPanel()}
        </div>

        <DueHistoryDialog
          member={dueMember}
          messId={messId}
          canClear={canSeeAllDues}
          onCleared={(text) => {
            setNotice({ text, tone: "success" });
            setVersion((value) => value + 1);
          }}
          onClose={() => setDueMember(null)}
        />
        <InviteMemberDialog
          open={inviting}
          messId={messId}
          onClose={() => setInviting(false)}
          onSent={(invitation, email) =>
            reload(
              invitation?.invitation_send === false
                ? `Invitation created for ${email}, but the email could not be sent. Ask them to check later or try again.`
                : `Invitation sent to ${email}.`,
              invitation?.invitation_send === false ? "error" : "success"
            )
          }
        />
        <ChangeRoleDialog
          member={editing}
          name={editing ? personName(editing.user) : ""}
          messId={messId}
          onClose={() => setEditing(null)}
          onSaved={(name, role) => reload(`${name} is now ${ROLE_LABELS[role] || role}.`)}
        />
        <RemoveMemberDialog
          member={removing}
          name={removing ? personName(removing.user) : ""}
          messId={messId}
          onClose={() => setRemoving(null)}
          onRemoved={(name) => {
            setSelectedId(null);
            reload(`${name} was removed from the mess.`);
          }}
        />
      </>
    );
  }

  return (
    <div className="mess-layout">
      <a className="app-skip" href="#mess-workspace">
        Skip to workspace
      </a>
      <Sidebar />

      <main className="mess-main" id="mess-workspace" tabIndex={-1}>
        <div className="mess">
          <MessHeader
            title="Members"
            subtitle="Manage mess members, view details and contributions."
            messes={messes}
            activeMessId={activeMess ? messId : null}
            onSelectMess={(id) => navigate(`/app/messes/${id}/members`)}
            invitations={invitations}
          />
          {content}
        </div>
      </main>
    </div>
  );
}

export default Members;
