import { useState } from "react";
import {
  ChartNoAxesColumn,
  Check,
  Coins,
  Copy,
  Download,
  FileText,
  Lightbulb,
  PieChart,
  Scale,
  Send,
  Share2,
  Trophy,
  Users,
  UtensilsCrossed,
  Wallet,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  HandCoins,
} from "lucide-react";

import {
  PALETTE,
  buildReportText,
  downloadTextFile,
  gettingBack,
  monthLabel,
  owing,
  plainAmount,
} from "../../lib/summaryReport.js";
import { ExpenseDonut } from "./SummaryCharts.jsx";
import { Modal } from "./Modal.jsx";

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

// Text report: preview it, then copy, send on WhatsApp, share or download it.
export function ReportTextDialog({ summary, onClose }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const text = summary ? buildReportText(summary) : "";
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function copy() {
    setError("");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copy failed. Select the text and copy it manually.");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: `Meal report ${monthLabel(summary.month)}`, text });
    } catch {
      // Closing the share sheet is not an error.
    }
  }

  return (
    <Modal
      open={Boolean(summary)}
      title={summary ? `Text report – ${monthLabel(summary.month)}` : "Text report"}
      titleId="reportTextTitle"
      className="sum-text-dialog"
      onClose={onClose}
    >
      {summary && (
        <>
          <pre className="sum-text-preview" tabIndex={0}>
            {text}
          </pre>
          {error && (
            <p className="mess-alert" role="alert">
              {error}
            </p>
          )}
          <div className="sum-text-actions">
            <button type="button" className="mess-secondary" onClick={copy}>
              {copied ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy text"}
            </button>
            <a
              className="mess-secondary"
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Send size={16} aria-hidden="true" />
              Send on WhatsApp
            </a>
            {canShare && (
              <button type="button" className="mess-secondary" onClick={share}>
                <Share2 size={16} aria-hidden="true" />
                Share
              </button>
            )}
            <button
              type="button"
              className="mess-primary"
              onClick={() => downloadTextFile(`messwise-report-${summary.month}.txt`, text)}
            >
              <Download size={16} aria-hidden="true" />
              Download .txt
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

const money = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const rupee = (value) => `₹ ${money.format(value)}`;

function Metric({ Icon, tone, label, value, note }) {
  return (
    <div className={`pr-metric is-${tone}`}>
      <span className="pr-metric-icon">
        <Icon size={22} aria-hidden="true" />
      </span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        {note && <em>{note}</em>}
      </div>
    </div>
  );
}

function PanelTitle({ Icon, children, note }) {
  return (
    <h2 className="pr-title">
      <Icon size={20} aria-hidden="true" />
      <span>{children}</span>
      {note && <small>{note}</small>}
    </h2>
  );
}

function Insight({ Icon, tone, label, name, detail }) {
  return (
    <div className={`pr-insight is-${tone}`}>
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
      <strong>{name}</strong>
      <em>{detail}</em>
    </div>
  );
}

// The PDF report. It is only visible when printing (save as PDF).
export function SummaryPrintReport({ summary }) {
  if (!summary) return null;

  const { totals, members } = summary;
  const label = monthLabel(summary.month);

  const byMeals = [...members].sort(
    (a, b) => b.meal_count - a.meal_count || a.name.localeCompare(b.name)
  );
  const withMeals = byMeals.filter((member) => member.meal_count > 0);
  const maxMeals = Math.max(1, ...byMeals.map((member) => member.meal_count));

  const share = withMeals.map((member, index) => ({
    key: member.user_id,
    name: member.name,
    amount: member.meal_count,
    color: PALETTE[index % PALETTE.length],
    percent: totals.total_meals > 0 ? (member.meal_count / totals.total_meals) * 100 : 0,
  }));

  // Amount given includes any due an admin cleared, so each net matches the member's due.
  const paid = (member) => member.given + member.cleared;
  const sum = (field) => members.reduce((total, member) => total + field(member), 0);

  const toGive = owing(summary).sort((a, b) => a.due - b.due);
  const toGet = gettingBack(summary).sort((a, b) => b.due - a.due);
  const giveTotal = toGive.reduce((total, member) => total + Math.abs(member.due), 0);
  const getTotal = toGet.reduce((total, member) => total + member.due, 0);

  const top = withMeals[0];
  const lowest = withMeals[withMeals.length - 1];
  const topGiver = [...members].sort((a, b) => paid(b) - paid(a))[0];
  const topDue = toGive[0];
  const hasCleared = members.some((member) => member.cleared !== 0);

  return (
    <article className="sum-print" aria-hidden="true">
      <header className="pr-head">
        <div className="pr-brand">
          <span className="pr-logo">
            <UtensilsCrossed size={26} aria-hidden="true" />
          </span>
          <strong>MessWise</strong>
        </div>
        <div className="pr-head-title">
          <h1>Monthly Summary Report</h1>
          <p>{summary.mess_name}</p>
        </div>
        <div className="pr-head-meta">
          <span className="pr-month">{label}</span>
          <small>Generated on: {dateFormat.format(new Date())}</small>
        </div>
      </header>

      <h2 className="pr-overview">Monthly Overview</h2>
      <p className="pr-sub">Meal and financial summary for {label}.</p>
      {!summary.can_view_all && (
        <p className="pr-sub">Only your own member figures are included.</p>
      )}

      <section className="pr-metrics">
        <Metric
          Icon={UtensilsCrossed}
          tone="green"
          label="Total Meals"
          value={totals.total_meals}
        />
        <Metric
          Icon={Wallet}
          tone="red"
          label="Total Cash Out"
          value={rupee(totals.expenses).replace(".00", "")}
        />
        <Metric
          Icon={Coins}
          tone="blue"
          label="Meal Rate"
          value={rupee(totals.meal_rate)}
          note="(per meal)"
        />
        <Metric Icon={Users} tone="purple" label="Active Members" value={totals.active_members} />
      </section>

      <section className="pr-row pr-row-2">
        <div className="pr-panel">
          <PanelTitle Icon={ChartNoAxesColumn} note="(Member-wise)">
            Meal Distribution
          </PanelTitle>
          {byMeals.length === 0 ? (
            <p className="pr-muted">No meals recorded.</p>
          ) : (
            <ul className="pr-bars">
              {byMeals.map((member) => (
                <li key={member.user_id}>
                  <span>{member.name}</span>
                  <span className="pr-bar">
                    <span style={{ width: `${(member.meal_count / maxMeals) * 100}%` }} />
                  </span>
                  <strong>{member.meal_count}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pr-panel">
          <PanelTitle Icon={PieChart} note="(This Month)">
            Meal Share
          </PanelTitle>
          {share.length === 0 ? (
            <p className="pr-muted">No meals recorded.</p>
          ) : (
            <div className="pr-share">
              <ExpenseDonut
                breakdown={share}
                total={totals.total_meals}
                centerValue={String(totals.total_meals)}
                centerLabel="Total Meals"
              />
              <ul className="pr-legend">
                {share.map((item) => (
                  <li key={item.key}>
                    <i style={{ background: item.color }} />
                    <span>{item.name}</span>
                    <b>{item.percent.toFixed(2)}%</b>
                    <em>({item.amount})</em>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="pr-row pr-row-3">
        <div className="pr-panel">
          <PanelTitle Icon={Coins}>Member-wise Meal Cost and Payment</PanelTitle>
          <table className="pr-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Member</th>
                <th>Meal Count</th>
                <th>Meal Cost (₹)</th>
                <th>Amount Given (₹)</th>
                <th>Net (₹)</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member, index) => (
                <tr key={member.user_id}>
                  <td>{index + 1}</td>
                  <td>{member.name}</td>
                  <td>{member.meal_count}</td>
                  <td>{money.format(member.meal_cost)}</td>
                  <td>{money.format(paid(member))}</td>
                  <td className={member.due < 0 ? "is-owes" : member.due > 0 ? "is-credit" : ""}>
                    {member.due > 0 ? "+" : ""}
                    {money.format(member.due)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td />
                <td>Total</td>
                <td>{sum((member) => member.meal_count)}</td>
                <td>{money.format(sum((member) => member.meal_cost))}</td>
                <td>{money.format(sum(paid))}</td>
                <td>{money.format(sum((member) => member.due))}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="pr-panel">
          <PanelTitle Icon={Scale}>Settlement Summary</PanelTitle>
          <div className="pr-settle is-give">
            <h3>
              <ArrowRight size={16} aria-hidden="true" />
              Have to Give (Due)
              <strong>{rupee(giveTotal)}</strong>
            </h3>
            {toGive.length === 0 ? (
              <p className="pr-muted">Nobody</p>
            ) : (
              <ul>
                {toGive.map((member) => (
                  <li key={member.user_id}>
                    <span>{member.name}</span>
                    <span>{rupee(Math.abs(member.due))}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="pr-settle is-get">
            <h3>
              <ArrowLeft size={16} aria-hidden="true" />
              Will Get Back (Receivable)
              <strong>{rupee(getTotal)}</strong>
            </h3>
            {toGet.length === 0 ? (
              <p className="pr-muted">Nobody</p>
            ) : (
              <ul>
                {toGet.map((member) => (
                  <li key={member.user_id}>
                    <span>{member.name}</span>
                    <span>{rupee(member.due)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="pr-row pr-row-4">
        <div className="pr-panel">
          <PanelTitle Icon={Lightbulb}>Key Insights</PanelTitle>
          <div className="pr-insights">
            <Insight
              Icon={Trophy}
              tone="green"
              label="Highest Meals"
              name={top ? top.name : "—"}
              detail={top ? `(${top.meal_count})` : ""}
            />
            <Insight
              Icon={ArrowDown}
              tone="red"
              label="Lowest Meals"
              name={lowest ? lowest.name : "—"}
              detail={lowest ? `(${lowest.meal_count})` : ""}
            />
            <Insight
              Icon={Coins}
              tone="blue"
              label="Highest Given"
              name={topGiver && paid(topGiver) > 0 ? topGiver.name : "—"}
              detail={topGiver && paid(topGiver) > 0 ? `(${rupee(paid(topGiver))})` : ""}
            />
            <Insight
              Icon={HandCoins}
              tone="purple"
              label="Highest Due"
              name={topDue ? topDue.name : "—"}
              detail={topDue ? `(${rupee(Math.abs(topDue.due))})` : ""}
            />
          </div>
        </div>

        <div className="pr-panel">
          <PanelTitle Icon={FileText}>Report Information</PanelTitle>
          <dl className="pr-info">
            <dt>Month</dt>
            <dd>{label}</dd>
            <dt>Total Members</dt>
            <dd>{totals.member_count}</dd>
            <dt>Total Meals</dt>
            <dd>{totals.total_meals}</dd>
            <dt>Total Cash In</dt>
            <dd>{rupee(totals.cash_in)}</dd>
            <dt>Total Cash Out</dt>
            <dd>{rupee(totals.expenses)}</dd>
            <dt>Meal Rate</dt>
            <dd>{rupee(totals.meal_rate)} per meal</dd>
            <dt>Closing Balance</dt>
            <dd>{rupee(totals.balance)}</dd>
          </dl>
        </div>
      </section>

      <footer className="pr-foot">
        <div className="pr-notes">
          <strong>Notes:</strong>
          <ul>
            <li>
              Meal rate is calculated as: Total Cash Out ÷ Total Meals = ₹{" "}
              {plainAmount(totals.expenses)} ÷ {totals.total_meals} = ₹{" "}
              {plainAmount(totals.meal_rate)}.
            </li>
            <li>
              Net amount = Amount Given – Meal Cost (positive = will get back, negative = have to
              give).
            </li>
            {hasCleared && (
              <li>
                Amount Given includes dues an admin or fund manager has cleared for the month.
              </li>
            )}
            <li>
              Total “Have to Give” is {rupee(giveTotal)} and total “Will Get Back” is{" "}
              {rupee(getTotal)}
              {Math.abs(giveTotal - getTotal) < 0.01
                ? " (reconciled)."
                : "; the difference is the mess's cash balance for the month."}
            </li>
          </ul>
        </div>
        <div className="pr-generated">
          <span>Generated by</span>
          <strong>MessWise</strong>
          <small>Mess Management System</small>
        </div>
      </footer>
    </article>
  );
}
