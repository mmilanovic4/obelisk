"use client";

import { useId } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatMoney } from "@/features/finances/money";
import { formatMonth, formatShortMonth } from "@/lib/datetime";

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

/** "Jan" alone could be of either year. */
const formatTick = (month) =>
  month.endsWith("-01")
    ? `${formatShortMonth(month)} ${month.slice(0, 4)}`
    : formatShortMonth(month);

function ChartTooltip({ active, payload, currency, currentMonth }) {
  const point = active && payload?.[0]?.payload;
  if (!point?.totals) return null;
  const { month, totals } = point;
  return (
    <div className="rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md">
      <p className="text-sm font-semibold tabular-nums">
        {formatMoney(totals.spending, currency)}
      </p>
      <p className="tabular-nums">Income {formatMoney(totals.income, currency)}</p>
      <p className="tabular-nums">Net {formatMoney(totals.net, currency)}</p>
      <p className="text-muted-foreground">
        {formatMonth(month)}
        {month === currentMonth && " so far"}
      </p>
    </div>
  );
}

/**
 * The expenses after refunds of each month from `getTrend`. A month without transactions
 * has no bar, because it is not known whether nothing was spent or nothing recorded.
 * `note` tells what else there is to know about the first month.
 */
export function TrendChart({ trend, currency, currentMonth, note }) {
  const idTitle = useId();
  const known = trend.filter(({ totals }) => totals);
  const missing = trend.filter(({ totals }) => !totals);
  const data = trend.map((point) => ({
    ...point,
    // Only decides how high the bar is. The texts show the exact amount.
    height: point.totals && Number(point.totals.spending),
  }));
  const notes = [
    // By name, because a month with income but no expenses has no visible bar either.
    missing.length > 0 &&
      `No transactions in ${missing.map(({ month }) => formatTick(month)).join(", ")}.`,
    trend.at(-1)?.month === currentMonth && "The last month is not over yet.",
    note,
  ].filter(Boolean);

  return (
    <figure
      aria-labelledby={idTitle}
      className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-3"
    >
      <figcaption>
        <h3 id={idTitle} className="text-sm font-medium">
          Expenses per month{" "}
          <span className="font-normal text-muted-foreground">· {currency}</span>
        </h3>
        {known.length > 1 && notes.length > 0 && (
          <p className="text-xs text-muted-foreground tabular-nums">{notes.join(" ")}</p>
        )}
      </figcaption>
      {known.length < 2 ? (
        <p className="text-sm text-muted-foreground">
          The chart appears once at least two months have transactions in {currency}.
        </p>
      ) : (
        <>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                aria-labelledby={idTitle}
              >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatTick}
                  tick={AXIS}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                  minTickGap={8}
                />
                <YAxis
                  width="auto"
                  niceTicks="snap125"
                  tickCount={6}
                  tickFormatter={(value) => compact.format(value)}
                  tick={AXIS}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine y={0} stroke="var(--border)" />
                <Tooltip
                  content={
                    <ChartTooltip currency={currency} currentMonth={currentMonth} />
                  }
                  cursor={{ fill: "var(--muted)" }}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="height"
                  fill="var(--chart-1)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* The same values for screen readers. */}
          <div className="sr-only">
            <table aria-labelledby={idTitle}>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Expenses</th>
                  <th scope="col">Income</th>
                  <th scope="col">Net</th>
                </tr>
              </thead>
              <tbody>
                {trend.map(({ month, totals }) => (
                  <tr key={month}>
                    <th scope="row">{formatMonth(month)}</th>
                    {["spending", "income", "net"].map((key) => (
                      <td key={key}>
                        {totals ? formatMoney(totals[key], currency) : "No transactions"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </figure>
  );
}
