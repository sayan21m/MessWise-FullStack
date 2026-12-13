import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Banknote,
  Pencil,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";
import { rememberMessId } from "../lib/messCache.js";
import {
  getMess,
  listMembers,
  removeMember,
  sendInvitation,
  updateMemberRole,
} from "../services/messApi.js";
import {
  cashIn,
  cashOut,
  deleteTransaction,
  getMessBalance,
  listTransactions,
  updateTransaction,
} from "../services/transactionApi.js";

const ROLE_OPTIONS = ["ADMIN", "MEMBER"];

function canManageFinance(role) {
  return role === "ADMIN" || role === "FUND_MANAGER";
}

function formatMoney(value) {
  const amount = Number(value || 0);
  return amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function memberName(member) {
  const user = member.user || {};
  return [user.first_name, user.last_name].filter(Boolean).join(" ") || user.mail || "Member";
}

export function MessDetail() {
  const { messId } = useParams();
  const { user } = useAuth();
  const [tab, setTab] = useState("transactions");
  const [membership, setMembership] = useState(null);
  const [members, setMembers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  const [txType, setTxType] = useState("CASH_IN");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [onBehalfUserId, setOnBehalfUserId] = useState("");
  const [savingTx, setSavingTx] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const role = membership?.role;
  const mess = membership?.mess;
  const financeEnabled = canManageFinance(role);
  const isAdmin = role === "ADMIN";

  const sortedMembers = useMemo(
    () =>
      [...members].sort((a, b) =>
        memberName(a).localeCompare(memberName(b), undefined, { sensitivity: "base" })
      ),
    [members]
  );

  useEffect(() => {
    let active = true;

    (async () => {
      await Promise.resolve();
      if (!active) return;

      setLoading(true);
      setError("");
      setNotice("");

      try {
        const [messData, memberData, txData, balanceData] = await Promise.all([
          getMess(messId),
          listMembers(messId),
          listTransactions(messId),
          getMessBalance(messId),
        ]);

        if (!active) return;

        setMembership(messData);
        setMembers(memberData);
        setTransactions(txData);
        setBalance(balanceData);
        rememberMessId(messData.mess?.mess_code, messData.mess_id || messId);
      } catch (err) {
        if (!active) return;
        setMembership(null);
        setError(getErrorMessage(err, "Unable to load this mess."));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [messId]);

  async function handleInvite(event) {
    event.preventDefault();
    setNotice("");
    setError("");
    setInviting(true);

    try {
      await sendInvitation(messId, inviteEmail.trim());
      setInviteEmail("");
      setNotice("Invitation sent.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to send invitation."));
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberUserId, nextRole) {
    setError("");
    setNotice("");

    try {
      await updateMemberRole(messId, memberUserId, nextRole);
      setNotice("Member role updated.");
      const memberData = await listMembers(messId);
      setMembers(memberData);
      if (memberUserId === user?.user_id) {
        const messData = await getMess(messId);
        setMembership(messData);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update role."));
    }
  }

  async function handleRemoveMember(memberUserId) {
    if (!window.confirm("Remove this member from the mess?")) return;

    setError("");
    setNotice("");

    try {
      await removeMember(messId, memberUserId);
      setNotice("Member removed.");
      setMembers(await listMembers(messId));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to remove member."));
    }
  }

  function resetTxForm() {
    setTxType("CASH_IN");
    setAmount("");
    setCategory("");
    setDescription("");
    setOnBehalfUserId("");
    setEditingId(null);
  }

  function startEdit(tx) {
    setEditingId(tx.transaction_id);
    setTxType(tx.transaction_type);
    setAmount(String(tx.amount));
    setCategory(tx.category || "");
    setDescription(tx.description || "");
    setOnBehalfUserId("");
    setTab("transactions");
  }

  async function handleSaveTransaction(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }

    setSavingTx(true);

    try {
      if (editingId) {
        await updateTransaction(messId, editingId, {
          amount: parsedAmount,
          category: category.trim() || undefined,
          description: description.trim() ? description.trim() : null,
        });
        setNotice("Transaction updated.");
      } else if (txType === "CASH_IN") {
        const payload = {
          amount: parsedAmount,
          category: category.trim() || undefined,
          description: description.trim() || undefined,
        };
        if (onBehalfUserId) {
          payload.user_id = Number(onBehalfUserId);
        }
        await cashIn(messId, payload);
        setNotice("Cash in recorded.");
      } else {
        await cashOut(messId, {
          amount: parsedAmount,
          category: category.trim() || undefined,
          description: description.trim() || undefined,
        });
        setNotice("Cash out recorded.");
      }

      resetTxForm();
      const [txData, balanceData] = await Promise.all([
        listTransactions(messId),
        getMessBalance(messId),
      ]);
      setTransactions(txData);
      setBalance(balanceData);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save transaction."));
    } finally {
      setSavingTx(false);
    }
  }

  async function handleDeleteTransaction(transactionId) {
    if (!window.confirm("Delete this transaction?")) return;

    setError("");
    setNotice("");

    try {
      await deleteTransaction(messId, transactionId);
      setNotice("Transaction deleted.");
      const [txData, balanceData] = await Promise.all([
        listTransactions(messId),
        getMessBalance(messId),
      ]);
      setTransactions(txData);
      setBalance(balanceData);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete transaction."));
    }
  }

  if (loading) {
    return (
      <div className="app-page">
        <p className="app-empty">Loading mess…</p>
      </div>
    );
  }

  if (!membership) {
    return (
      <div className="app-page">
        <p className="app-banner app-banner-error" role="alert">
          {error || "Mess not found."}
        </p>
        <Link to="/app" className="app-secondary">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="app-page">
      <div className="app-detail-nav">
        <Link to="/app" className="app-text-link">
          <ArrowLeft size={16} aria-hidden="true" />
          All messes
        </Link>
      </div>

      <section className="app-hero app-hero-split">
        <div>
          <span className="welcome-tag">MESS</span>
          <h1>{mess?.mess_name}</h1>
          <p>
            Code {mess?.mess_code} · Your role {String(role).replaceAll("_", " ")}
          </p>
        </div>
        <div className="balance-block">
          <span>Total balance</span>
          <strong>{formatMoney(balance)}</strong>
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

      <div className="app-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "transactions"}
          className={tab === "transactions" ? "is-active" : ""}
          onClick={() => setTab("transactions")}
        >
          Transactions
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "members"}
          className={tab === "members" ? "is-active" : ""}
          onClick={() => setTab("members")}
        >
          Members
        </button>
      </div>

      {tab === "transactions" && (
        <>
          {financeEnabled && (
            <section className="app-panel">
              <div className="app-panel-head">
                <h2>{editingId ? "Edit transaction" : "Record transaction"}</h2>
                <p>
                  {editingId
                    ? "Update amount, category, or description."
                    : "Cash in and cash out are limited to admins and fund managers."}
                </p>
              </div>

              <form className="app-grid-form" onSubmit={handleSaveTransaction}>
                {!editingId && (
                  <label>
                    Type
                    <select value={txType} onChange={(event) => setTxType(event.target.value)}>
                      <option value="CASH_IN">Cash in</option>
                      <option value="CASH_OUT">Cash out</option>
                    </select>
                  </label>
                )}

                <label>
                  Amount
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    required
                  />
                </label>

                <label>
                  Category
                  <input
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    placeholder="Optional"
                    maxLength={50}
                  />
                </label>

                <label className="full">
                  Description
                  <input
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Optional note"
                    maxLength={500}
                  />
                </label>

                {!editingId && txType === "CASH_IN" && (
                  <label className="full">
                    On behalf of member
                    <select
                      value={onBehalfUserId}
                      onChange={(event) => setOnBehalfUserId(event.target.value)}
                    >
                      <option value="">Myself</option>
                      {sortedMembers.map((member) => (
                        <option key={member.user_id} value={member.user_id}>
                          {memberName(member)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="app-form-actions full">
                  <button type="submit" className="app-primary" disabled={savingTx}>
                    <Banknote size={16} aria-hidden="true" />
                    {savingTx ? "Saving…" : editingId ? "Update" : "Save transaction"}
                  </button>
                  {editingId && (
                    <button type="button" className="app-secondary" onClick={resetTxForm}>
                      Cancel edit
                    </button>
                  )}
                </div>
              </form>
            </section>
          )}

          <section className="app-panel">
            <div className="app-panel-head">
              <h2>All transactions</h2>
              <p>Newest first.</p>
            </div>

            {transactions.length === 0 ? (
              <p className="app-empty">No transactions yet.</p>
            ) : (
              <ul className="app-list">
                {transactions.map((tx) => (
                  <li key={tx.transaction_id} className="app-list-row app-list-row-stack">
                    <div>
                      <strong>
                        {tx.transaction_type === "CASH_IN" ? "+" : "-"}
                        {formatMoney(tx.amount)}
                      </strong>
                      <span>
                        {tx.category || "Others"} · {formatDate(tx.transaction_date)}
                        {tx.description ? ` · ${tx.description}` : ""}
                      </span>
                    </div>
                    <div className="app-row-actions">
                      {financeEnabled && (
                        <button
                          type="button"
                          className="app-icon-btn"
                          onClick={() => startEdit(tx)}
                          aria-label="Edit transaction"
                        >
                          <Pencil size={16} />
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          className="app-icon-btn danger"
                          onClick={() => handleDeleteTransaction(tx.transaction_id)}
                          aria-label="Delete transaction"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {tab === "members" && (
        <>
          {isAdmin && (
            <section className="app-panel">
              <div className="app-panel-head">
                <h2>Invite member</h2>
                <p>Send an email invitation to join this mess.</p>
              </div>
              <form className="app-inline-form" onSubmit={handleInvite}>
                <label htmlFor="inviteEmail" className="sr-only">
                  Email
                </label>
                <input
                  id="inviteEmail"
                  type="email"
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="member@email.com"
                  required
                />
                <button type="submit" className="app-primary" disabled={inviting}>
                  <UserPlus size={16} aria-hidden="true" />
                  {inviting ? "Sending…" : "Send invite"}
                </button>
              </form>
            </section>
          )}

          <section className="app-panel">
            <div className="app-panel-head">
              <h2>Members</h2>
              <p>
                {isAdmin
                  ? "Admins can change roles between ADMIN and MEMBER, or remove members."
                  : "Member list for this mess."}
              </p>
            </div>

            <ul className="app-list">
              {sortedMembers.map((member) => {
                const memberUserId = member.user_id;
                const isSelf = memberUserId === user?.user_id;

                return (
                  <li key={member.membership_id || memberUserId} className="app-list-row">
                    <div>
                      <strong>
                        {memberName(member)}
                        {isSelf ? " (you)" : ""}
                      </strong>
                      <span>{member.user?.mail}</span>
                    </div>

                    <div className="app-row-actions">
                      {isAdmin && !isSelf ? (
                        <select
                          className="app-select-compact"
                          value={member.role}
                          onChange={(event) =>
                            handleRoleChange(memberUserId, event.target.value)
                          }
                        >
                          {ROLE_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                          {!ROLE_OPTIONS.includes(member.role) && (
                            <option value={member.role}>{member.role}</option>
                          )}
                        </select>
                      ) : (
                        <span className="app-muted-pill">{member.role}</span>
                      )}

                      {isAdmin && !isSelf && (
                        <button
                          type="button"
                          className="app-icon-btn danger"
                          onClick={() => handleRemoveMember(memberUserId)}
                          aria-label="Remove member"
                        >
                          <UserMinus size={16} />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
