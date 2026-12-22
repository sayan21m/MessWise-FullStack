import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  CirclePlus,
  CookingPot,
  IndianRupee,
  PieChart,
  Upload,
  Users,
  UtensilsCrossed,
  Zap,
} from "lucide-react";

import Sidebar from "../components/Sidebar.jsx";
import { MealCalendarDialog } from "../components/mess/MealCalendarDialog.jsx";
import { MealDialog } from "../components/mess/MealDialogs.jsx";
import { MessHeader } from "../components/mess/MessHeader.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";
import { getMealRate, getMealTotal, listMeals } from "../services/mealApi.js";
import { listInvitations, listMembers, listMesses } from "../services/messApi.js";

import "./MessDashboard.css";
import "./Transactions.css";
import "./Meals.css";

const VISIBLE_ROWS = 7;
const AVATAR_TONES = ["green", "purple", "blue", "amber", "teal"];

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const monthFormat = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
});

const EMPTY_DETAILS = {
  messId: null,
  records: null,
  members: null,
  error: "",
};

const EMPTY_MONTH = { key: "", total: null, rate: null, error: "" };

function monthKeyOf(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return monthFormat.format(new Date(year, month - 1, 1));
}

function daysInMonth(key) {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

function previousMonth(key) {
  const [year, month] = key.split("-").map(Number);
  return monthKeyOf(new Date(year, month - 2, 1));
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

function sumMonth(records, key, upToDay = 31) {
  return records
    .filter(
      (record) =>
        record.record_date.slice(0, 7) === key && Number(record.record_date.slice(8, 10)) <= upToDay
    )
    .reduce((sum, record) => sum + record.meal_count, 0);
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

function Meals() {
  const { messId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [monthly, setMonthly] = useState(EMPTY_MONTH);
  const [version, setVersion] = useState(0);

  const currentMonth = monthKeyOf(new Date());
  const [month, setMonth] = useState(currentMonth);
  const [calendar, setCalendar] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");

  const activeMess = messes.find((mess) => mess.mess_id === messId) || null;
  const role = activeMess?.role;
  const canManage = role === "ADMIN" || role === "MEAL_MANAGER";

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const [messList, inviteList] = await Promise.all([listMesses(), listInvitations()]);
        if (!active) return;
        setMesses(messList);
        setInvitations(inviteList);
      } catch (err) {
        if (active) setLoadError(getErrorMessage(err, "Unable to load your messes."));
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
      const [records, members] = await Promise.allSettled([listMeals(messId), listMembers(messId)]);
      if (!active) return;

      const failed = [records, members].find((result) => result.status === "rejected");

      setDetails({
        messId,
        records: records.status === "fulfilled" ? records.value : null,
        members: members.status === "fulfilled" ? members.value : null,
        error: failed ? getErrorMessage(failed.reason, "Some meal data could not be loaded.") : "",
      });
    })();

    return () => {
      active = false;
    };
  }, [messId, version]);

  // The meal total and rate are calculated by the backend for the selected month.
  useEffect(() => {
    if (!messId) return undefined;
    let active = true;
    const key = `${messId}:${month}`;

    (async () => {
      const [total, rate] = await Promise.allSettled([
        getMealTotal(messId, month),
        getMealRate(messId, month),
      ]);
      if (!active) return;

      const failed = [total, rate].find((result) => result.status === "rejected");

      setMonthly({
        key,
        total: total.status === "fulfilled" ? total.value : null,
        rate: rate.status === "fulfilled" ? rate.value : null,
        error: failed ? getErrorMessage(failed.reason, "Unable to load the meal rate.") : "",
      });
    })();

    return () => {
      active = false;
    };
  }, [messId, month, version]);

  function reload(message) {
    setDialog(null);
    setNotice(message);
    setVersion((value) => value + 1);
  }

  const ready = details.messId === messId;
  const records = ready ? details.records || [] : [];
  const members = ready ? details.members || [] : [];
  const loaded = ready && details.records !== null;
  const isCurrent = month === currentMonth;
  const monthReady = monthly.key === `${messId}:${month}`;
  const monthTotal = monthReady ? monthly.total : null;
  const monthRate = monthReady ? monthly.rate : null;

  // Month choices: the last 12 months plus any month that has records.
  const monthOptions = new Set();
  for (let back = 0; back < 12; back += 1) {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - back);
    monthOptions.add(monthKeyOf(date));
  }
  for (const record of records) monthOptions.add(record.record_date.slice(0, 7));
  const monthList = [...monthOptions].sort().reverse();

  const monthRecords = records.filter((record) => record.record_date.slice(0, 7) === month);

  const totals = new Map();
  for (const record of monthRecords) {
    totals.set(record.user_id, (totals.get(record.user_id) || 0) + record.meal_count);
  }

  const visibleMembers = canManage
    ? [...members]
    : members.filter((member) => member.user?.user_id === user?.user_id);

  if (canManage) {
    const listed = new Set(members.map((member) => member.user?.user_id));
    for (const record of monthRecords) {
      if (listed.has(record.user_id)) continue;
      listed.add(record.user_id);
      visibleMembers.push({ user: record.user || { user_id: record.user_id }, former: true });
    }
  }

  const rows = visibleMembers
    .map((member) => ({
      userId: member.user?.user_id,
      name: personName(member.user),
      former: Boolean(member.former),
      total: totals.get(member.user?.user_id) || 0,
    }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
    .map((row, index) => ({ ...row, rank: index + 1 }));

  const sumVisible = monthRecords.reduce((sum, record) => sum + record.meal_count, 0);
  const messTotal = canManage ? sumVisible : monthTotal ? monthTotal.total_meal_count : null;

  const activeCount = rows.filter((row) => row.total > 0 && !row.former).length;

  const mealDays = new Set(
    monthRecords
      .filter((record) => record.meal_count > 0)
      .map((record) => record.record_date.slice(0, 10))
  ).size;
  const monthDays = daysInMonth(month);

  const isCurrentMonth = month === currentMonth;
  const lastTotal = canManage
    ? sumMonth(records, previousMonth(month), isCurrentMonth ? new Date().getDate() : 31)
    : 0;
  let totalHint = "";
  let totalHintTone = "";
  if (canManage && loaded) {
    if (lastTotal === 0) {
      totalHint = sumVisible === 0 ? "No meals yet" : "New this month";
      totalHintTone = "is-up";
    } else {
      const pct = ((sumVisible - lastTotal) / lastTotal) * 100;
      totalHint = `${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}% vs ${isCurrentMonth ? "this time " : ""}last month`;
      totalHintTone = pct >= 0 ? "is-up" : "is-down";
    }
  }

  const maxTotal = Math.max(1, ...rows.map((row) => row.total));
  const shownRows = showAll ? rows : rows.slice(0, VISIBLE_ROWS);

  const highest = rows.length > 0 && rows[0].total > 0 ? rows[0] : null;
  const lowest = rows.length > 0 ? rows[rows.length - 1] : null;
  const variance = highest && lowest ? highest.total - lowest.total : 0;

  function share(row) {
    if (messTotal === null) return null;
    return messTotal > 0 ? Math.round((row.total / messTotal) * 100) : 0;
  }

  function barWidth(row) {
    if (canManage) return (row.total / maxTotal) * 100;
    return messTotal ? (row.total / messTotal) * 100 : 0;
  }

  let content;

  if (loading) {
    content = (
      <div className="mess-card mess-loading" role="status">
        <span className="mess-spinner" aria-hidden="true" />
        Loading meals…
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
        {((ready && details.error) || (monthReady && monthly.error)) && (
          <p className="mess-alert" role="alert">
            {details.error || monthly.error}
          </p>
        )}

        <section className="meal-stats" aria-busy={!ready}>
          <StatCard
            Icon={UtensilsCrossed}
            tone="green"
            label={`Total Meals (${isCurrent ? "This Month" : monthLabel(month)})`}
            value={messTotal === null ? "—" : messTotal}
            hint={totalHint}
            hintTone={totalHintTone}
          />
          <StatCard
            Icon={Users}
            tone="blue"
            label="Active Members"
            value={canManage ? (loaded ? activeCount : "—") : members.length || "—"}
            hint={canManage ? `of ${members.length} total` : "in this mess"}
          />
          <StatCard
            Icon={IndianRupee}
            tone="purple"
            label={`Meal Rate (${isCurrent ? "This Month" : monthLabel(month)})`}
            value={monthRate ? `${inr.format(monthRate.meal_rate)} / meal` : "—"}
            hint={monthRate ? `${inr.format(monthRate.total_cash_out)} spent` : ""}
          />
          <StatCard
            Icon={CalendarDays}
            tone="amber"
            label="Meal Days"
            value={loaded ? `${mealDays} / ${monthDays}` : "—"}
            hint={canManage ? "" : "Your days"}
          />
        </section>

        <div className="meal-layout">
          <section className="mess-card meal-distribution">
            <div className="tx-history-head">
              <div className="mess-card-title">
                <ChartNoAxesColumn size={22} aria-hidden="true" />
                <h2>Member Meal Distribution</h2>
              </div>

              <div className="mess-select meal-month">
                <CalendarDays size={16} aria-hidden="true" />
                <select
                  aria-label="Month"
                  value={month}
                  onChange={(event) => {
                    setMonth(event.target.value);
                  }}
                >
                  {monthList.map((key) => (
                    <option key={key} value={key}>
                      {monthLabel(key)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </div>
            </div>

            {!ready ? (
              <div className="mess-loading" role="status">
                <span className="mess-spinner" aria-hidden="true" />
                Loading…
              </div>
            ) : rows.length === 0 ? (
              <p className="tx-empty">No members to show yet.</p>
            ) : (
              <>
                <div className="meal-head" aria-hidden="true">
                  <span>#</span>
                  <span>Member</span>
                  <span className="is-num">Total Meals</span>
                  <span>Share of Total Meals</span>
                  <span />
                  <span />
                </div>

                <ol className="meal-rows">
                  {shownRows.map((row) => {
                    const percent = share(row);

                    return (
                      <li key={row.userId}>
                        <button
                          type="button"
                          className={`meal-row ${row.rank === 1 && row.total > 0 ? "is-top" : ""}`}
                          aria-haspopup="dialog"
                          onClick={() => setCalendar({ userId: row.userId, name: row.name })}
                        >
                          <span className="meal-rank">{row.rank}</span>
                          <span className="meal-person">
                            <span
                              className={`tx-avatar tone-avatar-${AVATAR_TONES[(row.rank - 1) % AVATAR_TONES.length]}`}
                            >
                              {initialsOf(row.name)}
                            </span>
                            <span className="meal-name">
                              {row.name}
                              {row.userId === user?.user_id && <em> (you)</em>}
                              {row.former && <em> (former member)</em>}
                            </span>
                          </span>
                          <span className="is-num meal-total">{row.total}</span>
                          <span
                            className="tx-bar meal-bar"
                            role="progressbar"
                            aria-label={`${row.name} meals`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(Math.min(100, barWidth(row)))}
                          >
                            <span style={{ width: `${Math.min(100, barWidth(row))}%` }} />
                          </span>
                          <span className="meal-percent">
                            {percent === null ? "—" : `${percent}%`}
                          </span>
                          <ChevronRight size={18} aria-hidden="true" className="meal-chevron" />
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div className="meal-footer">
                  {rows.length > VISIBLE_ROWS ? (
                    <button
                      type="button"
                      className="meal-link"
                      onClick={() => setShowAll((value) => !value)}
                    >
                      {showAll ? "Show fewer" : "View all members"}
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  ) : (
                    <Link to={`/app/messes/${messId}/members`} className="meal-link">
                      View all members
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </>
            )}
          </section>

          <div className="meal-side">
            <section className="mess-card">
              <div className="mess-card-title">
                <Zap size={22} aria-hidden="true" />
                <h2>Quick Actions</h2>
              </div>

              {canManage ? (
                <div className="meal-actions">
                  <button
                    type="button"
                    className="tx-add tx-add-in"
                    onClick={() => {
                      setNotice("");
                      setDialog({ mode: "single" });
                    }}
                  >
                    <CirclePlus size={20} aria-hidden="true" />
                    Add / Update Meals
                  </button>
                  <button
                    type="button"
                    className="tx-add meal-bulk"
                    onClick={() => {
                      setNotice("");
                      setDialog({ mode: "bulk" });
                    }}
                  >
                    <Upload size={18} aria-hidden="true" />
                    Bulk Update (Multiple Days)
                  </button>
                </div>
              ) : (
                <p className="meal-readonly">
                  Only admins and meal managers can add or change meals. You can see your own meal
                  records here.
                </p>
              )}
            </section>

            <section className="mess-card">
              <div className="mess-card-title">
                <PieChart size={22} aria-hidden="true" />
                <h2>Meal Insights</h2>
              </div>

              <ul className="meal-insights">
                {canManage && (
                  <>
                    <li className="is-high">
                      <ArrowUp size={20} aria-hidden="true" />
                      <div>
                        <span>Highest Meals</span>
                        <strong>{highest ? `${highest.name} (${highest.total})` : "—"}</strong>
                      </div>
                    </li>
                    <li className="is-low">
                      <ArrowDown size={20} aria-hidden="true" />
                      <div>
                        <span>Lowest Meals</span>
                        <strong>
                          {highest && lowest ? `${lowest.name} (${lowest.total})` : "—"}
                        </strong>
                      </div>
                    </li>
                    <li className="is-var">
                      <Activity size={20} aria-hidden="true" />
                      <div>
                        <span>Meal Variance</span>
                        <strong>{highest ? `${variance} meals` : "—"}</strong>
                      </div>
                    </li>
                  </>
                )}
              </ul>
            </section>
          </div>
        </div>

        <MealCalendarDialog
          member={calendar}
          records={records}
          initialMonth={month}
          canEdit={canManage}
          onPickDay={(userId, date) => {
            setNotice("");
            setDialog({ mode: "single", userId, date });
          }}
          onClose={() => setCalendar(null)}
        />
        <MealDialog
          state={dialog}
          messId={messId}
          members={members}
          records={records}
          currentUserId={user?.user_id}
          onClose={() => setDialog(null)}
          onSaved={reload}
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
            title="Meals"
            subtitle="Track, manage and update member meal counts."
            messes={messes}
            activeMessId={activeMess ? messId : null}
            onSelectMess={(id) => navigate(`/app/messes/${id}/meals`)}
            invitations={invitations}
          />
          {content}
        </div>
      </main>
    </div>
  );
}

export default Meals;
