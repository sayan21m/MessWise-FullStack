import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarDays,
  ChartColumn,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CookingPot,
  Download,
  FileText,
  Lightbulb,
  PieChart,
  TrendingDown,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";

import Sidebar from "../components/Sidebar.jsx";
import { CashFlowChart, ExpenseDonut } from "../components/mess/SummaryCharts.jsx";
import { ReportTextDialog, SummaryPrintReport } from "../components/mess/SummaryReport.jsx";
import { MessHeader } from "../components/mess/MessHeader.jsx";
import { getErrorMessage } from "../lib/errors.js";
import {
  buildReportCsv,
  downloadTextFile,
  monthKeyOf,
  monthLabel,
  percentChange,
  shiftMonth,
  withColors,
} from "../lib/summaryReport.js";
import { listInvitations, listMesses } from "../services/messApi.js";
import { getMonthlySummary } from "../services/summaryApi.js";

import "./MessDashboard.css";
import "./Transactions.css";
import "./Summary.css";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const EMPTY_SUMMARY = { key: "", data: null, error: "" };

function changeText(value) {
  if (value === null) return "";
  return `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(1)}%`;
}

function StatCard({ Icon, tone, label, value, children }) {
  return (
    <article className={`mess-card mess-stat sum-stat is-${tone}`}>
      <span className={`mess-stat-icon tone-${tone}`}>
        <Icon size={24} aria-hidden="true" />
      </span>
      <div className="mess-stat-body">
        <h2>{label}</h2>
        <p className="mess-stat-value tone-text-ink">{value}</p>
        {children}
      </div>
    </article>
  );
}

function Trend({ value, goodWhenUp }) {
  if (value === null) return null;

  const up = value >= 0;
  const good = up === goodWhenUp;
  const Arrow = up ? ArrowUp : ArrowDown;

  return (
    <p className={`tx-pill sum-trend ${good ? "is-up" : "is-down"}`}>
      <Arrow size={12} aria-hidden="true" />
      {changeText(value)} vs last month
    </p>
  );
}

function Summary() {
  const { messId } = useParams();
  const navigate = useNavigate();

  const [messes, setMesses] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const currentMonth = monthKeyOf(new Date());
  const [month, setMonth] = useState(currentMonth);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);

  const [reportMonth, setReportMonth] = useState(currentMonth);
  const [reportFormat, setReportFormat] = useState("text");
  const [working, setWorking] = useState(false);
  const [reportError, setReportError] = useState("");
  const [textReport, setTextReport] = useState(null);
  const [printReport, setPrintReport] = useState(null);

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
    const key = `${messId}:${month}`;

    (async () => {
      try {
        const data = await getMonthlySummary(messId, month);
        if (active) setSummary({ key, data, error: "" });
      } catch (err) {
        if (active) {
          setSummary({
            key,
            data: null,
            error: getErrorMessage(err, "Unable to load the monthly summary."),
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [messId, month]);

  const ready = summary.key === `${messId}:${month}`;
  const data = ready ? summary.data : null;

  // The PDF is the browser's "Save as PDF" print of the report, once it has rendered.
  useEffect(() => {
    if (!printReport) return undefined;

    const previousTitle = document.title;
    document.title = `MessWise report ${monthLabel(printReport.month)}`;

    const finish = () => {
      document.title = previousTitle;
      setPrintReport(null);
    };
    window.addEventListener("afterprint", finish, { once: true });
    const frame = requestAnimationFrame(() => window.print());

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("afterprint", finish);
      document.title = previousTitle;
    };
  }, [printReport]);

  const monthOptions = [];
  for (let back = 0; back < 12; back += 1) monthOptions.push(shiftMonth(currentMonth, -back));

  async function generateReport(forMonth, format) {
    setReportError("");
    setWorking(true);

    try {
      const report = forMonth === month && data ? data : await getMonthlySummary(messId, forMonth);

      if (format === "pdf") setPrintReport(report);
      else if (format === "csv") {
        downloadTextFile(
          `messwise-report-${forMonth}.csv`,
          buildReportCsv(report),
          "text/csv;charset=utf-8"
        );
      } else setTextReport(report);
    } catch (err) {
      setReportError(getErrorMessage(err, "Unable to generate the report."));
    } finally {
      setWorking(false);
    }
  }

  let content;

  if (loading) {
    content = (
      <div className="mess-card mess-loading" role="status">
        <span className="mess-spinner" aria-hidden="true" />
        Loading summary…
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
    const totals = data?.totals;
    const previous = data?.previous;
    const balanceDelta = data ? totals.balance - previous.balance : 0;
    const breakdown = data ? withColors(data.breakdown) : [];

    content = (
      <>
        <div className="sum-toolbar">
          <div className="sum-stepper">
            <button
              type="button"
              className="sum-step"
              aria-label="Previous month"
              onClick={() => setMonth(shiftMonth(month, -1))}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <span className="sum-stepper-month">
              <CalendarDays size={16} aria-hidden="true" />
              {monthLabel(month)}
            </span>
            <button
              type="button"
              className="sum-step"
              aria-label="Next month"
              disabled={month >= currentMonth}
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="mess-primary sum-download"
            disabled={!data || working}
            onClick={() => generateReport(month, "pdf")}
          >
            <Download size={18} aria-hidden="true" />
            Download PDF
          </button>
        </div>

        {ready && summary.error && (
          <p className="mess-alert" role="alert">
            {summary.error}
          </p>
        )}
        {reportError && (
          <p className="mess-alert" role="alert">
            {reportError}
          </p>
        )}

        <section className="sum-stats" aria-busy={!data}>
          <StatCard
            Icon={ArrowDown}
            tone="green"
            label="Total Cash In"
            value={data ? inr.format(totals.cash_in) : "—"}
          >
            {data && <Trend value={percentChange(totals.cash_in, previous.cash_in)} goodWhenUp />}
          </StatCard>
          <StatCard
            Icon={ArrowUp}
            tone="red"
            label="Total Expenses"
            value={data ? inr.format(totals.expenses) : "—"}
          >
            {data && (
              <Trend value={percentChange(totals.expenses, previous.expenses)} goodWhenUp={false} />
            )}
          </StatCard>
          <StatCard
            Icon={Wallet}
            tone="blue"
            label="Total Balance"
            value={data ? inr.format(totals.balance) : "—"}
          >
            {data && <p className="tx-pill sum-pill-blue">Closing Balance</p>}
          </StatCard>
          <StatCard
            Icon={ChartColumn}
            tone="purple"
            label="Avg Expense / Day"
            value={data ? inr.format(totals.avg_expense_per_day) : "—"}
          >
            {data && (
              <p className="sum-hint">
                ({data.elapsed} {data.elapsed === 1 ? "day" : "days"})
              </p>
            )}
          </StatCard>
        </section>

        <div className="sum-charts">
          <section className="mess-card">
            <div className="mess-card-title sum-chart-title">
              <TrendingUp size={22} aria-hidden="true" />
              <h2>Cash Flow (Daily)</h2>
              <ul className="sum-legend" aria-label="Chart legend">
                <li>
                  <i className="is-in" /> Cash In
                </li>
                <li>
                  <i className="is-out" /> Cash Out
                </li>
                <li>
                  <i className="is-balance" /> Balance
                </li>
              </ul>
            </div>
            {data ? (
              <CashFlowChart summary={data} />
            ) : (
              <div className="mess-loading" role="status">
                <span className="mess-spinner" aria-hidden="true" />
                Loading…
              </div>
            )}
          </section>

          <section className="mess-card">
            <div className="mess-card-title">
              <PieChart size={22} aria-hidden="true" />
              <h2>Expense Breakdown</h2>
            </div>
            {data ? (
              totals.expenses > 0 ? (
                <div className="sum-breakdown">
                  <ExpenseDonut breakdown={breakdown} total={totals.expenses} />
                  <ul className="sum-categories">
                    {breakdown.map((item) => (
                      <li key={item.key}>
                        <i style={{ background: item.color }} aria-hidden="true" />
                        <span className="sum-category-name">{item.name}</span>
                        <span className="sum-category-percent">{item.percent.toFixed(1)}%</span>
                        <strong>{inr.format(item.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="tx-empty">No expenses recorded this month.</p>
              )
            ) : (
              <div className="mess-loading" role="status">
                <span className="mess-spinner" aria-hidden="true" />
                Loading…
              </div>
            )}
          </section>
        </div>

        <div className="sum-bottom">
          <section className="mess-card">
            <div className="mess-card-title">
              <Lightbulb size={22} aria-hidden="true" />
              <h2>Monthly Insights</h2>
            </div>
            <div className="sum-insights">
              <article className={`sum-insight ${balanceDelta >= 0 ? "is-green" : "is-red"}`}>
                <span className="sum-insight-icon">
                  {balanceDelta >= 0 ? (
                    <TrendingUp size={20} aria-hidden="true" />
                  ) : (
                    <TrendingDown size={20} aria-hidden="true" />
                  )}
                </span>
                <strong>
                  {data
                    ? `${balanceDelta > 0 ? "+" : balanceDelta < 0 ? "−" : ""}${inr.format(Math.abs(balanceDelta))}`
                    : "—"}
                </strong>
                <span>
                  {balanceDelta === 0
                    ? "Same balance as last month"
                    : `${balanceDelta > 0 ? "Higher" : "Lower"} balance than last month`}
                </span>
              </article>
              <article className="sum-insight is-blue">
                <span className="sum-insight-icon">
                  <Users size={20} aria-hidden="true" />
                </span>
                <strong>{data ? inr.format(totals.avg_contribution) : "—"}</strong>
                <span>Avg. contribution per member</span>
              </article>
              <article className="sum-insight is-amber">
                <span className="sum-insight-icon">
                  <UtensilsCrossed size={20} aria-hidden="true" />
                </span>
                <strong>{data ? totals.total_meals : "—"}</strong>
                <span>Total meals {data?.isCurrent ? "so far" : "this month"}</span>
              </article>
            </div>
          </section>

          <section className="mess-card sum-report">
            <div className="mess-card-title">
              <FileText size={22} aria-hidden="true" />
              <h2>Generate Report</h2>
            </div>
            <p className="mess-muted sum-report-lead">
              Meal count, meal rate, each member's meal cost and payment, and who has to give or
              will get back. Send it as text, or save a PDF with charts.
            </p>

            <div className="sum-report-form">
              <label className="sum-field">
                <span>Month</span>
                <span className="mess-select">
                  <CalendarDays size={16} aria-hidden="true" />
                  <select
                    value={reportMonth}
                    onChange={(event) => setReportMonth(event.target.value)}
                  >
                    {monthOptions.map((key) => (
                      <option key={key} value={key}>
                        {monthLabel(key)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} aria-hidden="true" />
                </span>
              </label>

              <label className="sum-field">
                <span>Format</span>
                <span className="mess-select">
                  <select
                    value={reportFormat}
                    onChange={(event) => setReportFormat(event.target.value)}
                  >
                    <option value="text">Text</option>
                    <option value="pdf">PDF (with charts)</option>
                    <option value="csv">CSV</option>
                  </select>
                  <ChevronDown size={16} aria-hidden="true" />
                </span>
              </label>

              <button
                type="button"
                className="mess-primary"
                disabled={working}
                onClick={() => generateReport(reportMonth, reportFormat)}
              >
                <Download size={18} aria-hidden="true" />
                {working ? "Generating…" : "Generate Report"}
              </button>
            </div>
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
            title="Monthly Summary"
            subtitle="Financial and meal summary for your mess."
            messes={messes}
            activeMessId={activeMess ? messId : null}
            onSelectMess={(id) => navigate(`/app/messes/${id}/summary`)}
            invitations={invitations}
          />
          {content}
        </div>
      </main>

      <SummaryPrintReport summary={printReport} />
      <ReportTextDialog summary={textReport} onClose={() => setTextReport(null)} />
    </div>
  );
}

export default Summary;
