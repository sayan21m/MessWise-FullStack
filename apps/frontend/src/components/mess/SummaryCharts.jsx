import { useId, useState } from "react";

import { shortMonthName } from "../../lib/summaryReport.js";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const WIDTH = 640;
const HEIGHT = 270;
const PAD = { top: 18, right: 16, bottom: 30, left: 46 };

function niceStep(raw) {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / magnitude;
  const factor = [1, 2, 2.5, 5, 10].find((item) => fraction <= item) || 10;
  return factor * magnitude;
}

function axisLabel(value) {
  if (value === 0) return "0";
  if (Math.abs(value) >= 1000) return `${value / 1000}K`;
  return String(value);
}

// Daily bars (cash in / cash out) with the running balance drawn as a line on top.
export function CashFlowChart({ summary }) {
  const [hover, setHover] = useState(null);
  const fillId = `sumFill${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { daily, days, month } = summary;

  const top = Math.max(
    100,
    ...daily.map((item) => Math.max(item.balance, item.cash_in, item.cash_out))
  );
  const bottom = Math.min(0, ...daily.map((item) => item.balance));
  const step = niceStep((top - bottom) / 5);
  const max = Math.ceil(top / step) * step;
  const min = Math.floor(bottom / step) * step;

  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotWidth / days;
  const x = (day) => PAD.left + slot * (day - 0.5);
  const y = (value) => PAD.top + plotHeight - ((value - min) / (max - min)) * plotHeight;
  const barWidth = Math.max(2, Math.min(9, slot * 0.34));

  const ticks = [];
  for (let value = min; value <= max + step / 2; value += step) ticks.push(value);

  const points = daily.map((item) => `${x(item.day)},${y(item.balance)}`);
  const area =
    daily.length > 0
      ? `M ${x(1)},${y(0)} L ${points.join(" L ")} L ${x(daily.length)},${y(0)} Z`
      : "";

  const labelDays = [1, 5, 10, 15, 20, 25, days];

  const last = daily[daily.length - 1];
  const badgeText = last ? inr.format(last.balance) : "";
  const badgeWidth = badgeText.length * 7.2 + 18;
  const badgeX = last
    ? Math.min(Math.max(x(last.day) - badgeWidth / 2, PAD.left), WIDTH - badgeWidth - 4)
    : 0;

  const active = hover ? daily.find((item) => item.day === hover) : null;

  return (
    <div className="sum-chart">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Daily cash flow for ${month}`}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16845b" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#16845b" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((value) => (
          <g key={value}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(value)}
              y2={y(value)}
              className="sum-grid"
            />
            <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="sum-axis">
              {axisLabel(value)}
            </text>
          </g>
        ))}

        {area && <path d={area} fill={`url(#${fillId})`} />}

        {daily.map((item) => (
          <g key={item.day}>
            {item.cash_in > 0 && (
              <rect
                x={x(item.day) - barWidth - 0.5}
                y={y(item.cash_in)}
                width={barWidth}
                height={Math.max(0, y(0) - y(item.cash_in))}
                rx="1.5"
                className="sum-bar-in"
              />
            )}
            {item.cash_out > 0 && (
              <rect
                x={x(item.day) + 0.5}
                y={y(item.cash_out)}
                width={barWidth}
                height={Math.max(0, y(0) - y(item.cash_out))}
                rx="1.5"
                className="sum-bar-out"
              />
            )}
          </g>
        ))}

        {points.length > 1 && <polyline points={points.join(" ")} className="sum-line" />}
        {daily.map((item) => (
          <circle
            key={item.day}
            cx={x(item.day)}
            cy={y(item.balance)}
            r="2.4"
            className="sum-dot"
          />
        ))}

        {active && (
          <line
            x1={x(active.day)}
            x2={x(active.day)}
            y1={PAD.top}
            y2={y(min)}
            className="sum-guide"
          />
        )}

        {last && !active && (
          <g>
            <rect
              x={badgeX}
              y={y(last.balance) - 30}
              width={badgeWidth}
              height="22"
              rx="6"
              className="sum-badge"
            />
            <text
              x={badgeX + badgeWidth / 2}
              y={y(last.balance) - 15}
              textAnchor="middle"
              className="sum-badge-text"
            >
              {badgeText}
            </text>
            <circle cx={x(last.day)} cy={y(last.balance)} r="4.5" className="sum-dot-last" />
          </g>
        )}

        {labelDays.map((day) => (
          <text key={day} x={x(day)} y={HEIGHT - 8} textAnchor="middle" className="sum-axis">
            {day} {shortMonthName(month)}
          </text>
        ))}

        {daily.map((item) => (
          <rect
            key={item.day}
            x={x(item.day) - slot / 2}
            y={PAD.top}
            width={slot}
            height={plotHeight}
            className="sum-hit"
            onMouseEnter={() => setHover(item.day)}
          />
        ))}
      </svg>

      {active && (
        <div
          className="sum-tooltip"
          style={{
            left: `${(x(active.day) / WIDTH) * 100}%`,
            transform: active.day > days / 2 ? "translateX(-105%)" : "translateX(5%)",
          }}
        >
          <strong>
            {active.day} {shortMonthName(month)}
          </strong>
          <span>
            <i className="is-in" /> Cash in <b>{inr.format(active.cash_in)}</b>
          </span>
          <span>
            <i className="is-out" /> Cash out <b>{inr.format(active.cash_out)}</b>
          </span>
          <span>
            <i className="is-balance" /> Balance <b>{inr.format(active.balance)}</b>
          </span>
        </div>
      )}
    </div>
  );
}

const RADIUS = 72;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ExpenseDonut({ breakdown, total, centerValue, centerLabel = "Expenses" }) {
  let offset = 0;

  return (
    <svg viewBox="0 0 200 200" className="sum-donut" role="img" aria-label="Expense breakdown">
      <circle cx="100" cy="100" r={RADIUS} className="sum-donut-track" />
      {total > 0 &&
        breakdown.map((item) => {
          const length = (item.amount / total) * CIRCUMFERENCE;
          const gap = breakdown.length > 1 ? Math.min(2, length) : 0;
          const segment = (
            <circle
              key={item.key}
              cx="100"
              cy="100"
              r={RADIUS}
              fill="none"
              stroke={item.color}
              strokeWidth="30"
              strokeDasharray={`${Math.max(0, length - gap)} ${CIRCUMFERENCE}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 100 100)"
            />
          );
          offset += length;
          return segment;
        })}
      <text x="100" y="98" textAnchor="middle" className="sum-donut-value">
        {centerValue ?? inr.format(total)}
      </text>
      <text x="100" y="118" textAnchor="middle" className="sum-donut-label">
        {centerLabel}
      </text>
    </svg>
  );
}
