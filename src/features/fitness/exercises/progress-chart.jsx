"use client";

import { useId } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { cn } from "@/lib/utils";

/** With more values than this, only those without a neighbor get a dot. */
const MAX_DOTS = 20;

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

function ChartTooltip({ active, payload }) {
  const point = active && payload?.[0]?.payload;
  if (!point || point.value === null) return null;
  return (
    <div className="max-w-56 rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md">
      <p className="text-sm font-semibold tabular-nums">{point.text}</p>
      <p className="tabular-nums">{point.detail}</p>
      <p className="break-words text-muted-foreground tabular-nums">
        {point.date} · {point.name}
      </p>
    </div>
  );
}

/** Too little for a chart: says what there is instead. */
function describeSparse(known, requirement) {
  if (known.length === 0) {
    return `No activity in this period has a value. ${requirement ?? ""}`;
  }
  const [{ text, date }] = known;
  return `Only one activity in this period has a value: ${text} on ${date}.`;
}

/**
 * One value for each activity, in the given order and at equal distances. A `value` of
 * null leaves its place empty, and the line has a gap there.
 */
export function ProgressChart({
  type,
  title,
  info,
  unit,
  points,
  requirement,
  className,
}) {
  const idTitle = useId();
  const known = points.filter((point) => point.value !== null);
  const missing = points.length - known.length;
  const isSparse = known.length < 2;
  const byId = new Map(points.map((point) => [point.id, point]));
  const maximum = Math.max(...known.map((point) => point.value));

  // Each point says itself whether it needs a dot: for a moment after the points
  // changed, Recharts still draws the previous ones.
  const data = points.map((point, index) => ({
    ...point,
    hasDot:
      point.value !== null &&
      (known.length <= MAX_DOTS ||
        [points[index - 1], points[index + 1]].every(
          (neighbor) => (neighbor?.value ?? null) === null,
        )),
  }));

  const renderDot = ({ key, cx, cy, payload }) => {
    if (!payload.hasDot) return null;
    return (
      <circle
        key={key}
        cx={cx}
        cy={cy}
        r={4}
        fill="var(--chart-1)"
        stroke="var(--card)"
        strokeWidth={2}
      />
    );
  };

  const Chart = type === "bar" ? BarChart : LineChart;
  return (
    <figure
      aria-labelledby={idTitle}
      className={cn("flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-3", className)}
    >
      <figcaption>
        <div className="flex items-center gap-1.5">
          <h3 id={idTitle} className="text-sm font-medium">
            {title} <span className="font-normal text-muted-foreground">· {unit}</span>
          </h3>
          {info}
        </div>
        {!isSparse && missing > 0 && (
          <p className="text-xs text-muted-foreground">
            Empty places are activities without a value ({missing} of {points.length}).
          </p>
        )}
      </figcaption>
      {isSparse ? (
        <p className="text-sm text-muted-foreground">
          {describeSparse(known, requirement)}
        </p>
      ) : (
        <>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <Chart
                data={data}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                aria-labelledby={idTitle}
              >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="id"
                  tickFormatter={(id) => byId.get(id)?.date ?? ""}
                  tick={AXIS}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border)" }}
                  tickMargin={6}
                  minTickGap={24}
                />
                <YAxis
                  width="auto"
                  niceTicks="snap125"
                  tickCount={6}
                  domain={type === "bar" ? [0, "auto"] : ["auto", "auto"]}
                  tickFormatter={(value) =>
                    (maximum < 10_000 ? number : compact).format(value)
                  }
                  tick={AXIS}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={<ChartTooltip />}
                  cursor={
                    type === "bar"
                      ? { fill: "var(--muted)", stroke: "none" }
                      : { stroke: "var(--input)" }
                  }
                  isAnimationActive={false}
                />
                {type === "bar" ? (
                  <Bar
                    dataKey="value"
                    fill="var(--chart-1)"
                    maxBarSize={24}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                ) : (
                  <Line
                    dataKey="value"
                    type="linear"
                    stroke="var(--chart-1)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    connectNulls={false}
                    dot={renderDot}
                    activeDot={{ r: 5, fill: "var(--chart-1)", stroke: "var(--card)" }}
                    isAnimationActive={false}
                  />
                )}
              </Chart>
            </ResponsiveContainer>
          </div>
          {/* The same values for screen readers. */}
          <div className="sr-only">
            <table aria-labelledby={idTitle}>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Activity</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {points.map((point) => (
                  <tr key={point.id}>
                    <td>{point.date}</td>
                    <td>{point.name}</td>
                    <td>
                      {point.value === null ? "No value" : `${point.text}, ${point.detail}`}
                    </td>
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
