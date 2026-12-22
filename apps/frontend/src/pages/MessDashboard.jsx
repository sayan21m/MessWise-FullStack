import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Clock,
  ClipboardList,
  Coins,
  CookingPot,
  IndianRupee,
  Moon,
  Sun,
  Sunrise,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
} from "lucide-react";

import Sidebar from "../components/Sidebar.jsx";
import { MessHeader } from "../components/mess/MessHeader.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../lib/errors.js";
import { getMealRate, getMealTotal, listMeals } from "../services/mealApi.js";
import { listInvitations, listMembers, listMesses } from "../services/messApi.js";
import { getDue, getMessBalance, listTransactions } from "../services/transactionApi.js";

import "./MessDashboard.css";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const MEALS = [
  { name: "Breakfast", Icon: Sunrise },
  { name: "Lunch", Icon: Sun },
  { name: "Dinner", Icon: Moon },
];

const EMPTY_DETAILS = {
  messId: null,
  balance: null,
  transactions: null,
  members: null,
  records: null,
  mealTotal: null,
  mealRate: null,
  due: null,
  error: "",
};

function pad(value) {
  return String(value).padStart(2, "0");
}

function mealWord(count) {
  return count === 1 ? "meal" : "meals";
}

function isSameMonth(value, reference) {
  const date = new Date(value);
  return date.getFullYear() === reference.getFullYear() && date.getMonth() === reference.getMonth();
}

function StatCard({ Icon, tone, label, value, hint }) {
  return (
    <article className="mess-card mess-stat">
      <span className={`mess-stat-icon tone-${tone}`}>
        <Icon size={24} aria-hidden="true" />
      </span>
      <div className="mess-stat-body">
        <h2>{label}</h2>
        <p className={`mess-stat-value tone-text-${tone}`}>{value}</p>
        {hint && <p className="mess-stat-hint">{hint}</p>}
      </div>
    </article>
  );
}

function CardTitle({ Icon, children, aside }) {
  return (
    <div className="mess-card-title">
      <Icon size={22} aria-hidden="true" />
      <h2>{children}</h2>
      {aside}
    </div>
  );
}

function MessDashboard() {
  const { messId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [details, setDetails] = useState(EMPTY_DETAILS);

  const activeMess = messes.find((mess) => mess.mess_id === messId) || null;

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
      const today = new Date();
      const month = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;

      const [balance, transactions, members, records, mealTotal, mealRate, due] =
        await Promise.allSettled([
          getMessBalance(messId),
          listTransactions(messId),
          listMembers(messId),
          listMeals(messId),
          getMealTotal(messId, month),
          getMealRate(messId, month),
          getDue(messId, { month }),
        ]);
      if (!active) return;

      const failed = [balance, transactions, members, records, mealTotal, mealRate, due].find(
        (result) => result.status === "rejected"
      );

      setDetails({
        messId,
        balance: balance.status === "fulfilled" ? balance.value : null,
        transactions: transactions.status === "fulfilled" ? transactions.value : null,
        members: members.status === "fulfilled" ? members.value : null,
        records: records.status === "fulfilled" ? records.value : null,
        mealTotal: mealTotal.status === "fulfilled" ? mealTotal.value : null,
        mealRate: mealRate.status === "fulfilled" ? mealRate.value : null,
        due: due.status === "fulfilled" ? due.value : null,
        error: failed ? getErrorMessage(failed.reason, "Some mess data could not be loaded.") : "",
      });
    })();

    return () => {
      active = false;
    };
  }, [messId]);

  const now = new Date();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const todayLabel = now.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const ready = details.messId === messId;
  const transactions = ready ? details.transactions : null;
  const members = ready ? details.members : null;
  const balance = ready ? details.balance : null;

  const records = ready ? details.records : null;
  const mealTotal = ready ? details.mealTotal : null;
  const mealRate = ready ? details.mealRate : null;
  const due = ready ? details.due : null;

  const canManageMeals = activeMess?.role === "ADMIN" || activeMess?.role === "MEAL_MANAGER";
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(dayOfMonth)}`;
  const monthKey = todayKey.slice(0, 7);
  const todayRecords = records
    ? records.filter((record) => record.record_date.slice(0, 10) === todayKey)
    : null;
  const todayMeals = todayRecords
    ? todayRecords.reduce((sum, record) => sum + record.meal_count, 0)
    : null;
  const trackedToday = todayRecords
    ? new Set(todayRecords.map((record) => record.user_id)).size
    : 0;
  const myMonthMeals = records
    ? records
        .filter(
          (record) =>
            record.user_id === user?.user_id && record.record_date.slice(0, 7) === monthKey
        )
        .reduce((sum, record) => sum + record.meal_count, 0)
    : null;
  const monthMeals = mealTotal ? mealTotal.total_meal_count : null;

  const totalDue = due ? due.due : null;
  // The backend due is cash in minus meal cost: negative means the member owes money.
  const owed = totalDue === null ? null : Math.max(-totalDue, 0);
  const dueHint = !due
    ? ""
    : totalDue > 0
      ? `Credit ${inr.format(totalDue)}`
      : totalDue === 0
        ? "All settled"
        : "Meals cost more than your cash in";

  const monthCashIn = transactions
    ? transactions
        .filter((tx) => tx.transaction_type === "CASH_IN" && isSameMonth(tx.transaction_date, now))
        .reduce((sum, tx) => sum + Number(tx.amount || 0), 0)
    : null;

  let content;

  if (loading) {
    content = (
      <div className="mess-card mess-loading" role="status">
        <span className="mess-spinner" aria-hidden="true" />
        Loading your mess…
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
        {ready && details.error && (
          <p className="mess-alert" role="alert">
            {details.error}
          </p>
        )}

        <section className="mess-stats" aria-label="This month at a glance" aria-busy={!ready}>
          <StatCard
            Icon={Utensils}
            tone="green"
            label="This Month Meal Count"
            value={monthMeals === null ? "—" : monthMeals}
            hint={mealTotal ? "All members, this month" : ""}
          />
          <StatCard
            Icon={Coins}
            tone="blue"
            label="Total Cash In"
            value={monthCashIn === null ? "—" : inr.format(monthCashIn)}
            hint={balance === null ? "This month" : `This month · Balance ${inr.format(balance)}`}
          />
          <StatCard
            Icon={Wallet}
            tone={owed === 0 ? "green" : "red"}
            label="Pending Due (This Month)"
            value={owed === null ? "—" : inr.format(owed)}
            hint={dueHint}
          />
          <StatCard
            Icon={IndianRupee}
            tone="purple"
            label="Meal Rate"
            value={mealRate ? `${inr.format(mealRate.meal_rate)} / meal` : "—"}
            hint={mealRate ? `${inr.format(mealRate.total_cash_out)} spent this month` : ""}
          />
        </section>

        <div className="mess-grid">
          <section className="mess-card">
            <CardTitle Icon={CookingPot}>Next Meal</CardTitle>
            <div className="mess-next-meal-body">
              <div>
                <p className="mess-next-meal-title">No menu planned yet</p>
                <p className="mess-muted">Menu planning is coming soon.</p>
              </div>
              <span className="mess-next-meal-art" aria-hidden="true">
                <CookingPot size={64} strokeWidth={1.3} />
              </span>
            </div>
          </section>

          <section className="mess-card">
            <CardTitle Icon={ChartNoAxesColumnIncreasing}>Meal Status (Today)</CardTitle>
            <ul className="mess-meal-status" aria-busy={!ready}>
              <li className={todayMeals ? "is-tracked" : ""}>
                {todayMeals ? (
                  <CircleCheck size={22} aria-hidden="true" />
                ) : (
                  <Clock size={22} aria-hidden="true" />
                )}
                <b>{todayMeals === null ? "—" : todayMeals}</b>
                <span>
                  {canManageMeals
                    ? `${mealWord(todayMeals)} tracked today`
                    : `your ${mealWord(todayMeals)} today`}
                </span>
              </li>
              <li className={canManageMeals && trackedToday > 0 ? "is-tracked" : ""}>
                <Users size={22} aria-hidden="true" />
                <b>
                  {canManageMeals
                    ? records && members
                      ? `${trackedToday} / ${members.length}`
                      : "—"
                    : myMonthMeals === null
                      ? "—"
                      : myMonthMeals}
                </b>
                <span>
                  {canManageMeals ? "members tracked" : `your ${mealWord(myMonthMeals)} this month`}
                </span>
              </li>
            </ul>
          </section>

          <section className="mess-card">
            <CardTitle Icon={ClipboardList} aside={<span className="mess-chip">{todayLabel}</span>}>
              Today&apos;s Menu
            </CardTitle>
            <ul className="mess-menu">
              {MEALS.map(({ name, Icon }) => (
                <li key={name}>
                  <span className={`mess-menu-icon meal-${name.toLowerCase()}`}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <strong>{name}</strong>
                  <span className="mess-muted">Not set</span>
                  <CircleCheck size={20} className="mess-menu-check" aria-hidden="true" />
                </li>
              ))}
            </ul>
          </section>

          <section className="mess-card">
            <CardTitle Icon={CalendarDays}>This Month Overview</CardTitle>
            <div className="mess-progress-label">
              <span>Month progress</span>
              <strong>
                {dayOfMonth} / {daysInMonth} days
              </strong>
            </div>
            <div
              className="mess-progress"
              role="progressbar"
              aria-label="Month progress"
              aria-valuemin={0}
              aria-valuemax={daysInMonth}
              aria-valuenow={dayOfMonth}
            >
              <span style={{ width: `${(dayOfMonth / daysInMonth) * 100}%` }} />
            </div>
            <ul className="mess-overview">
              <li className="tone-green">
                <Utensils size={20} aria-hidden="true" />
                <div>
                  <span>Meals</span>
                  <strong>{monthMeals === null ? "—" : monthMeals}</strong>
                </div>
              </li>
              <li className="tone-blue">
                <CalendarDays size={20} aria-hidden="true" />
                <div>
                  <span>Days</span>
                  <strong>
                    {dayOfMonth} / {daysInMonth}
                  </strong>
                </div>
              </li>
              <li className="tone-purple">
                <TrendingUp size={20} aria-hidden="true" />
                <div>
                  <span>Avg / Day</span>
                  <strong>
                    {monthMeals === null ? "—" : (monthMeals / dayOfMonth).toFixed(1)}
                  </strong>
                </div>
              </li>
            </ul>
          </section>
        </div>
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
            messes={messes}
            activeMessId={activeMess ? messId : null}
            onSelectMess={(id) => navigate(`/app/messes/${id}`)}
            invitations={invitations}
          />
          {content}
        </div>
      </main>
    </div>
  );
}

export default MessDashboard;
