import { useEffect, useMemo, useRef, useState } from "react";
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
import { ConfirmDialog } from "../components/ConfirmDialog.jsx";
import "./MessDetail.css";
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
const TABS = ["transactions", "members"];

function roleLabel(role) {
  return String(role).toLowerCase().replaceAll("_", " ");
}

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
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function memberName(member) {
  const user = member.user || {};
  return [user.first_name, user.last_name].filter(Boolean).join(" ") || user.mail || "Member";
}

export function MessDetail() {
  const { messId } = useParams();
  const { user } = useAuth();
  const [tab, setTab] = useState("transactions");
  const [confirmation, setConfirmation] = useState(null);
  const tabRefs = useRef({});
  const ledgerRef = useRef(null);
  const memberListRef = useRef(null);
  const amountRef = useRef(null);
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
    amountRef.current?.focus();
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
      <div className="app-page mess-detail">
        <p className="app-empty" role="status">Loading mess…</p>
      </div>
    );
  }

  if (!membership) {
    return (
      <div className="app-page mess-detail">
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
    <div className="app-page mess-detail">
      <div className="app-detail-nav">
        <Link to="/app" className="app-text-link">
          <ArrowLeft size={16} aria-hidden="true" />
          All messes
        </Link>
      </div>

      <header className="md-header">
        <div>
          <span className="md-eyebrow">Mess overview</span>
          <h1>{mess?.mess_name}</h1>
          <div className="md-meta">
            <span>Mess code <strong>{mess?.mess_code}</strong></span>
            <span className="md-role">Your role: {roleLabel(role)}</span>
          </div>
        </div>
        <div className="md-balance">
          <span>Total balance</span>
          <strong>{formatMoney(balance)}</strong>
        </div>
      </header>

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

      <div className="md-tabs" role="tablist" aria-label="Mess details">
        {TABS.map((name, index) => (
          <button
            key={name}
            id={`md-tab-${name}`}
            ref={(node) => { tabRefs.current[name] = node; }}
            type="button"
            role="tab"
            aria-selected={tab === name}
            aria-controls={`md-panel-${name}`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => setTab(name)}
            onKeyDown={(event) => {
              const next = {
                ArrowRight: (index + 1) % TABS.length,
                ArrowLeft: (index + TABS.length - 1) % TABS.length,
                Home: 0,
                End: TABS.length - 1,
              }[event.key];
              if (!Number.isInteger(next)) return;
              event.preventDefault();
              setTab(TABS[next]);
              tabRefs.current[TABS[next]]?.focus();
            }}
          >
            {name === "transactions" ? "Transactions" : "Members"}
          </button>
        ))}
      </div>

      <div className="md-tabpanel" role="tabpanel" id="md-panel-transactions" aria-labelledby="md-tab-transactions" hidden={tab !== "transactions"} tabIndex={0}>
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
                    ref={amountRef}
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
              <h2 tabIndex={-1} ref={ledgerRef}>All transactions</h2>
              <p>Newest first.</p>
            </div>

            {transactions.length === 0 ? (
              <p className="app-empty">No transactions yet.</p>
            ) : (
              <ul className="md-ledger" aria-label="Transaction ledger">
                {transactions.map((tx) => (
                  <li key={tx.transaction_id} className="md-entry">
                    <div className="md-entry-detail">
                      <strong>{tx.category || "Others"}</strong>
                      {tx.description && <p>{tx.description}</p>}
                    </div>
                    <time dateTime={tx.transaction_date}>{formatDate(tx.transaction_date)}</time>
                    <strong className={`md-amount ${tx.transaction_type === "CASH_IN" ? "md-in" : "md-out"}`}>
                      {tx.transaction_type === "CASH_IN" ? "+" : "−"}{formatMoney(tx.amount)}
                    </strong>
                    {financeEnabled && (
                      <div className="md-actions">
                        <button
                          type="button"
                          className="app-icon-btn"
                          onClick={() => startEdit(tx)}
                          aria-label={`Edit transaction: ${tx.category || "Others"}, ${formatMoney(tx.amount)}`}
                        >
                          <Pencil size={16} />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className="app-icon-btn danger"
                            onClick={(event) => setConfirmation({
                              kind: "transaction", id: tx.transaction_id, opener: event.currentTarget,
                              detail: `${tx.category || "Others"} · ${formatMoney(tx.amount)} · ${formatDate(tx.transaction_date)}`,
                            })}
                            aria-label={`Delete transaction: ${tx.category || "Others"}, ${formatMoney(tx.amount)}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
      </div>

      <div className="md-tabpanel" role="tabpanel" id="md-panel-members" aria-labelledby="md-tab-members" hidden={tab !== "members"} tabIndex={0}>
          {isAdmin && (
            <section className="app-panel">
              <div className="app-panel-head">
                <h2>Invite member</h2>
                <p>Send an email invitation to join this mess.</p>
              </div>
              <form className="app-inline-form md-invite" onSubmit={handleInvite}>
                <label htmlFor="inviteEmail">
                  Member email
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
              <h2 tabIndex={-1} ref={memberListRef}>Members</h2>
              <p>
                {isAdmin
                  ? "Manage member roles and access to this mess."
                  : "Member list for this mess."}
              </p>
            </div>

            {sortedMembers.length === 0 && <p className="app-empty">No members to show.</p>}
            <ul className="app-list md-members">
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
                          aria-label={`Role for ${memberName(member)}`}
                          value={member.role}
                          onChange={(event) =>
                            handleRoleChange(memberUserId, event.target.value)
                          }
                        >
                          {ROLE_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {roleLabel(option)}
                            </option>
                          ))}
                          {!ROLE_OPTIONS.includes(member.role) && (
                            <option value={member.role}>{roleLabel(member.role)}</option>
                          )}
                        </select>
                      ) : (
                        <span className="app-muted-pill">{roleLabel(member.role)}</span>
                      )}

                      {isAdmin && !isSelf && (
                        <button
                          type="button"
                          className="app-icon-btn danger"
                          onClick={(event) => setConfirmation({
                            kind: "member", id: memberUserId, opener: event.currentTarget,
                            detail: memberName(member),
                          })}
                          aria-label={`Remove ${memberName(member)} from mess`}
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
      </div>
      {confirmation && (
        <ConfirmDialog
          title={confirmation.kind === "member" ? "Remove member?" : "Delete transaction?"}
          description={confirmation.kind === "member"
            ? `${confirmation.detail} will lose access to this mess.`
            : `${confirmation.detail}. This transaction will be permanently deleted.`}
          confirmLabel={confirmation.kind === "member" ? "Remove member" : "Delete transaction"}
          opener={confirmation.opener}
          fallbackRef={confirmation.kind === "member" ? memberListRef : ledgerRef}
          onConfirm={() => confirmation.kind === "member"
            ? handleRemoveMember(confirmation.id)
            : handleDeleteTransaction(confirmation.id)}
          onDismiss={() => setConfirmation(null)}
        />
      )}
    </div>
  );
}
