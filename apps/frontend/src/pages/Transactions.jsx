import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  CookingPot,
  History,
  Lightbulb,
  MoreVertical,
  Pencil,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";

import Sidebar from "../components/Sidebar.jsx";
import { DeleteTransactionDialog } from "../components/mess/DeleteTransactionDialog.jsx";
import { MessHeader } from "../components/mess/MessHeader.jsx";
import { Popover } from "../components/mess/Popover.jsx";
import { TransactionDialog } from "../components/mess/TransactionDialog.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";
import { listInvitations, listMembers, listMesses } from "../services/messApi.js";
import { getMessBalance, listTransactions } from "../services/transactionApi.js";

import "./MessDashboard.css";
import "./Transactions.css";

const PAGE_SIZE = 6;

const FILTERS = [
  { id: "this", label: "This Month" },
  { id: "last", label: "Last Month" },
  { id: "all", label: "All Time" },
];

const AVATAR_TONES = ["green", "blue", "purple", "amber", "teal"];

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
  balance: null,
  transactions: null,
  members: null,
  error: "",
};

function monthKey(value) {
  const date = new Date(value);
  return date.getFullYear() * 12 + date.getMonth();
}

function sumBy(transactions, type, key, upToDay = 31) {
  return transactions
    .filter(
      (tx) =>
        tx.transaction_type === type &&
        monthKey(tx.transaction_date) === key &&
        new Date(tx.transaction_date).getDate() <= upToDay
    )
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
}

function changeLabel(current, previous) {
  if (previous === 0) {
    return current === 0 ? "No change vs this time last month" : "New this month";
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return "Same as this time last month";
  return `${Math.abs(pct)}% ${pct > 0 ? "more" : "less"} than this time last month`;
}

function personName(person) {
  return (
    [person?.first_name, person?.last_name].filter(Boolean).join(" ") || person?.mail || "Member"
  );
}

function initialsOf(name) {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "M") + (parts[1]?.[0] || "")).toUpperCase();
}

function StatCard({ Icon, tone, label, value, hint, hintTone }) {
  return (
    <article className="mess-card mess-stat">
      <span className={`mess-stat-icon tone-${tone}`}>
        <Icon size={24} aria-hidden="true" />
      </span>
      <div className="mess-stat-body">
        <h2>{label}</h2>
        <p className="mess-stat-value tone-text-ink">{value}</p>
        {hint && <p className={`tx-pill ${hintTone || ""}`}>{hint}</p>}
      </div>
    </article>
  );
}

function Transactions() {
  const { messId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [version, setVersion] = useState(0);

  const [filter, setFilter] = useState("this");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState("");

  const activeMess = messes.find((mess) => mess.mess_id === messId) || null;
  const role = activeMess?.role;
  const canManage = role === "ADMIN" || role === "FUND_MANAGER";
  const canDelete = role === "ADMIN";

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
      const [balance, transactions, members] = await Promise.allSettled([
        getMessBalance(messId),
        listTransactions(messId),
        listMembers(messId),
      ]);
      if (!active) return;

      const failed = [balance, transactions, members].find(
        (result) => result.status === "rejected"
      );

      setDetails({
        messId,
        balance: balance.status === "fulfilled" ? balance.value : null,
        transactions: transactions.status === "fulfilled" ? transactions.value : null,
        members: members.status === "fulfilled" ? members.value : null,
        error: failed ? getErrorMessage(failed.reason, "Some mess data could not be loaded.") : "",
      });
    })();

    return () => {
      active = false;
    };
  }, [messId, version]);

  function reload(message) {
    setDialog(null);
    setDeleting(null);
    setNotice(message);
    setVersion((value) => value + 1);
  }

  function changeFilter(next) {
    setFilter(next);
    setPage(1);
  }

  const ready = details.messId === messId;
  const transactions = ready ? details.transactions : null;
  const members = ready ? details.members || [] : [];
  const balance = ready ? details.balance : null;

  const now = new Date();
  const thisKey = monthKey(now);
  const lastKey = thisKey - 1;

  const all = transactions || [];
  const monthIn = sumBy(all, "CASH_IN", thisKey);
  const monthOut = sumBy(all, "CASH_OUT", thisKey);
  const lastIn = sumBy(all, "CASH_IN", lastKey, now.getDate());
  const lastOut = sumBy(all, "CASH_OUT", lastKey, now.getDate());
  const monthNet = monthIn - monthOut;

  const chronological = [...all].sort(
    (a, b) =>
      new Date(a.transaction_date) - new Date(b.transaction_date) ||
      a.transaction_id - b.transaction_id
  );
  const runningBalance = new Map();
  let running = 0;
  for (const tx of chronological) {
    const amount = Number(tx.amount || 0);
    running += tx.transaction_type === "CASH_IN" ? amount : -amount;
    runningBalance.set(tx.transaction_id, running);
  }

  const filtered = [...chronological].reverse().filter((tx) => {
    if (filter === "all") return true;
    return monthKey(tx.transaction_date) === (filter === "this" ? thisKey : lastKey);
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageRows = filtered.slice(start, start + PAGE_SIZE);

  const memberById = new Map(members.map((member) => [member.user?.user_id, member.user]));
  const contributions = new Map();
  for (const tx of all) {
    if (tx.transaction_type !== "CASH_IN" || monthKey(tx.transaction_date) !== thisKey) continue;
    if (!memberById.has(tx.user_id) && tx.user) memberById.set(tx.user_id, tx.user);
    contributions.set(tx.user_id, (contributions.get(tx.user_id) || 0) + Number(tx.amount || 0));
  }
  const contributors = [...contributions.entries()]
    .map(([userId, total]) => ({
      userId,
      total,
      name: personName(memberById.get(userId)),
    }))
    .sort((a, b) => b.total - a.total);
  const topContributor = contributors[0]?.total || 1;

  function describe(tx) {
    if (tx.description) return tx.description;
    if (tx.category && tx.category !== "Others") return tx.category;
    const who = memberById.get(tx.user_id) || tx.user;
    if (!who) return "—";
    return `${tx.transaction_type === "CASH_IN" ? "From" : "Paid by"} ${personName(who)}`;
  }

  let content;

  if (loading) {
    content = (
      <div className="mess-card mess-loading" role="status">
        <span className="mess-spinner" aria-hidden="true" />
        Loading transactions…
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
        {notice && (
          <p className="mess-alert is-success" role="status">
            {notice}
          </p>
        )}
        {ready && details.error && (
          <p className="mess-alert" role="alert">
            {details.error}
          </p>
        )}

        <section className="tx-top" aria-busy={!ready}>
          <div className="tx-stats">
            <StatCard
              Icon={Wallet}
              tone="green"
              label="Mess Fund Balance"
              value={balance === null ? "—" : inr.format(balance)}
              hint={
                transactions
                  ? `${monthNet >= 0 ? "+" : "−"}${inr.format(Math.abs(monthNet))} this month`
                  : ""
              }
              hintTone={monthNet >= 0 ? "is-up" : "is-down"}
            />
            <StatCard
              Icon={ArrowDown}
              tone="green"
              label="Cash In (This Month)"
              value={transactions ? inr.format(monthIn) : "—"}
              hint={transactions ? changeLabel(monthIn, lastIn) : ""}
              hintTone="is-up"
            />
            <StatCard
              Icon={ArrowUp}
              tone="red"
              label="Cash Out (This Month)"
              value={transactions ? inr.format(monthOut) : "—"}
              hint={transactions ? changeLabel(monthOut, lastOut) : ""}
              hintTone="is-down"
            />
          </div>

          <div className="tx-actions">
            <button
              type="button"
              className="tx-add tx-add-in"
              onClick={() => {
                setNotice("");
                setDialog({ mode: "CASH_IN" });
              }}
            >
              <ArrowDown size={20} aria-hidden="true" />
              Add Cash In
            </button>
            <button
              type="button"
              className="tx-add tx-add-out"
              onClick={() => {
                setNotice("");
                setDialog({ mode: "CASH_OUT" });
              }}
            >
              <ArrowUp size={20} aria-hidden="true" />
              Add Cash Out
            </button>
          </div>
        </section>

        <div className="tx-layout">
          <section className="mess-card tx-history">
            <div className="tx-history-head">
              <div className="mess-card-title">
                <History size={22} aria-hidden="true" />
                <h2>Transaction History</h2>
              </div>

              <div className="tx-tabs" role="group" aria-label="Time range">
                {FILTERS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className={filter === id ? "is-active" : ""}
                    aria-pressed={filter === id}
                    onClick={() => changeFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {!ready ? (
              <div className="mess-loading" role="status">
                <span className="mess-spinner" aria-hidden="true" />
                Loading…
              </div>
            ) : filtered.length === 0 ? (
              <p className="tx-empty">
                {all.length === 0
                  ? "No transactions yet. Add the first cash in to start the fund."
                  : "No transactions in this period."}
              </p>
            ) : (
              <>
                <div className="tx-table-wrap">
                  <table className="tx-table">
                    <caption className="sr-only">Transaction history</caption>
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Type</th>
                        <th scope="col">Description</th>
                        <th scope="col" className="is-num">
                          Amount
                        </th>
                        <th scope="col" className="is-num">
                          Balance
                        </th>
                        <th scope="col">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((tx) => {
                        const isIn = tx.transaction_type === "CASH_IN";
                        const amount = Number(tx.amount || 0);

                        return (
                          <tr key={tx.transaction_id}>
                            <td>{dateFormat.format(new Date(tx.transaction_date))}</td>
                            <td>
                              <span className={`tx-type ${isIn ? "is-in" : "is-out"}`}>
                                {isIn ? (
                                  <ArrowDown size={14} aria-hidden="true" />
                                ) : (
                                  <ArrowUp size={14} aria-hidden="true" />
                                )}
                                {isIn ? "Cash In" : "Cash Out"}
                              </span>
                            </td>
                            <td className="tx-desc">{describe(tx)}</td>
                            <td className={`is-num tx-amount ${isIn ? "is-in" : "is-out"}`}>
                              {isIn ? "+" : "−"}
                              {inr.format(amount)}
                            </td>
                            <td className="is-num">
                              {inr.format(runningBalance.get(tx.transaction_id) ?? 0)}
                            </td>
                            <td className="tx-row-menu">
                              {canManage && (
                                <Popover
                                  label="Transaction actions"
                                  panelClassName="tx-menu"
                                  renderTrigger={({ open, toggle }) => (
                                    <button
                                      type="button"
                                      className="tx-menu-button"
                                      aria-label={`Actions for ${describe(tx)}`}
                                      aria-expanded={open}
                                      onClick={toggle}
                                    >
                                      <MoreVertical size={18} aria-hidden="true" />
                                    </button>
                                  )}
                                >
                                  {({ close }) => (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          close();
                                          setNotice("");
                                          setDialog({ mode: "edit", transaction: tx });
                                        }}
                                      >
                                        <Pencil size={16} aria-hidden="true" />
                                        Edit
                                      </button>
                                      {canDelete && (
                                        <button
                                          type="button"
                                          className="is-danger"
                                          onClick={() => {
                                            close();
                                            setNotice("");
                                            setDeleting(tx);
                                          }}
                                        >
                                          <Trash2 size={16} aria-hidden="true" />
                                          Delete
                                        </button>
                                      )}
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

                <div className="tx-pagination">
                  <div className="tx-pages" role="group" aria-label="Pagination">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>
                    {Array.from({ length: pageCount }, (_, index) => index + 1)
                      .filter(
                        (number) =>
                          number === 1 ||
                          number === pageCount ||
                          Math.abs(number - currentPage) <= 1
                      )
                      .map((number, index, list) => (
                        <span key={number} className="tx-page-item">
                          {index > 0 && number - list[index - 1] > 1 && (
                            <span className="tx-gap" aria-hidden="true">
                              …
                            </span>
                          )}
                          <button
                            type="button"
                            className={number === currentPage ? "is-active" : ""}
                            aria-current={number === currentPage ? "page" : undefined}
                            onClick={() => setPage(number)}
                          >
                            {number}
                          </button>
                        </span>
                      ))}
                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={currentPage === pageCount}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>

                  <p className="mess-muted">
                    Showing {start + 1}–{start + pageRows.length} of {filtered.length}{" "}
                    {filtered.length === 1 ? "transaction" : "transactions"}
                  </p>
                </div>
              </>
            )}
          </section>

          <aside className="mess-card tx-contrib">
            <div className="mess-card-title tx-contrib-title">
              <Users size={22} aria-hidden="true" />
              <div>
                <h2>Member Contributions</h2>
                <p className="mess-muted">This Month&apos;s Contributions</p>
              </div>
            </div>

            {contributors.length === 0 ? (
              <p className="tx-empty">No contributions recorded this month.</p>
            ) : (
              <ul className="tx-contrib-list">
                {contributors.slice(0, 5).map((person, index) => (
                  <li key={person.userId}>
                    <span
                      className={`tx-avatar tone-avatar-${AVATAR_TONES[index % AVATAR_TONES.length]}`}
                    >
                      {initialsOf(person.name)}
                    </span>
                    <div className="tx-contrib-body">
                      <div className="tx-contrib-row">
                        <strong>{person.name}</strong>
                        <span>{inr.format(person.total)}</span>
                      </div>
                      <div
                        className="tx-bar"
                        role="progressbar"
                        aria-label={`${person.name} contribution`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round((person.total / topContributor) * 100)}
                      >
                        <span style={{ width: `${(person.total / topContributor) * 100}%` }} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="tx-total">
              <span>Total Contributions</span>
              <strong>{inr.format(monthIn)}</strong>
            </div>
          </aside>
        </div>

        <aside className="tx-info">
          <Lightbulb size={26} aria-hidden="true" />
          <div>
            <strong>Quick Info</strong>
            <p>Keep the mess fund positive for smooth operations. Add contributions regularly!</p>
          </div>
        </aside>

        <TransactionDialog
          state={dialog}
          messId={messId}
          members={members}
          currentUserId={user?.user_id}
          canChooseMember={canManage}
          onClose={() => setDialog(null)}
          onSaved={() => reload("Transaction saved.")}
        />
        <DeleteTransactionDialog
          transaction={deleting}
          summary={deleting ? describe(deleting) : ""}
          messId={messId}
          onClose={() => setDeleting(null)}
          onDeleted={() => reload("Transaction deleted.")}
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
            title="Transactions"
            subtitle="Track mess expenses and contributions"
            messes={messes}
            activeMessId={activeMess ? messId : null}
            onSelectMess={(id) => navigate(`/app/messes/${id}/transactions`)}
            invitations={invitations}
          />
          {content}
        </div>
      </main>
    </div>
  );
}

export default Transactions;
