'use client';

import { useId } from 'react';
import {
  Area,
  AreaChart as RAreaChart,
  Bar,
  BarChart as RBarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart as RLineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

/**
 * Dashboard charts (owner, 2026-12-14: "Recharts / Tremor"): Recharts drawn in the Tremor style: no axis lines,
 * faint dashed grid, rounded bars, soft gradient areas, and a dark tooltip with every value. Each chart also has a
 * visually hidden table, so screen readers get the numbers; the drawing is aria-hidden and takes no keyboard focus.
 */

const AXIS = { fontSize: 11.5, fill: '#5b6774' };
const fmt = (n: number) => n.toLocaleString();

type Num = (n: number) => string;

type TipEntry = { dataKey?: unknown; name?: unknown; value?: unknown; color?: string };
/** What the tooltip reads from Recharts (kept loose: Recharts' own types differ per chart). */
type TipProps = { active?: boolean; payload?: readonly TipEntry[]; label?: unknown };

function ChartTooltip({ active, payload, label, format }: TipProps & { format: Num }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[150px] rounded-[12px] bg-[#0f1d16] px-3 py-2.5 text-[12px] text-white shadow-lg">
      {label !== undefined && <p className="mb-1 font-bold">{String(label)}</p>}
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-white/85">
            <span className="size-2 rounded-full" style={{ background: p.color }} />
            {String(p.name ?? '')}
          </span>
          <span className="font-bold tabular-nums">{format(Number(p.value ?? 0))}</span>
        </p>
      ))}
    </div>
  );
}

function SrTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) =>
              j === 0 ? (
                <th key={j} scope="row">
                  {c}
                </th>
              ) : (
                <td key={j}>{c}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Bar chart: rounded blue bars over a pale track, values in a tooltip. Same props as before. */
export function BarChart({
  data,
  label,
  format = fmt,
  height = 240,
}: {
  data: { label: string; value: number }[];
  label: string;
  format?: Num;
  height?: number;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <figure>
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RBarChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 6, right: 4, bottom: 0, left: -12 }}
            barCategoryGap="28%"
          >
            <defs>
              <linearGradient id={`bar-${id}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#6b8ff7" />
                <stop offset="1" stopColor="#2f5fe0" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#eceff3" strokeDasharray="4 4" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={AXIS}
              interval="preserveStartEnd"
              minTickGap={12}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={AXIS}
              allowDecimals={false}
              tickFormatter={format}
              width={48}
            />
            <Tooltip
              cursor={{ fill: 'rgba(61,109,242,0.06)', radius: 8 }}
              content={(p) => (
                <ChartTooltip
                  active={p.active}
                  payload={p.payload as readonly TipEntry[]}
                  label={p.label}
                  format={format}
                />
              )}
            />
            <Bar
              dataKey="value"
              name={label}
              fill={`url(#bar-${id})`}
              radius={[999, 999, 999, 999]}
              maxBarSize={16}
              background={{ fill: '#edf2fe', radius: 999 }}
              animationDuration={700}
            />
          </RBarChart>
        </ResponsiveContainer>
      </div>
      <SrTable caption={label} head={['', label]} rows={data.map((d) => [d.label, format(d.value)])} />
    </figure>
  );
}

/** Area chart with one soft gradient area per series and a legend with totals. Same props as before. */
export function AreaChart({
  labels,
  series,
  label,
  height = 260,
  format = fmt,
}: {
  labels: string[];
  series: { name: string; color: string; values: number[] }[];
  label: string;
  height?: number;
  format?: Num;
}) {
  const id = useId().replace(/:/g, '');
  const data = labels.map((l, i) => ({
    label: l,
    ...Object.fromEntries(series.map((s, k) => [`s${k}`, s.values[i] ?? 0])),
  }));
  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] font-semibold text-ink">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
            {s.name}
            <span className="font-normal text-muted tabular-nums">
              {format(s.values.reduce((a, b) => a + b, 0))}
            </span>
          </span>
        ))}
      </figcaption>
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RAreaChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 6, right: 8, bottom: 0, left: -12 }}
          >
            <defs>
              {series.map((s, k) => (
                <linearGradient key={s.name} id={`area-${id}-${k}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={s.color} stopOpacity={0.25} />
                  <stop offset="1" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke="#eceff3" strokeDasharray="4 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={AXIS} minTickGap={24} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={AXIS}
              allowDecimals={false}
              tickFormatter={format}
              width={48}
            />
            <Tooltip
              cursor={{ stroke: '#9aa5b1', strokeDasharray: '4 4' }}
              content={(p) => (
                <ChartTooltip
                  active={p.active}
                  payload={p.payload as readonly TipEntry[]}
                  label={p.label}
                  format={format}
                />
              )}
            />
            {series.map((s, k) => (
              <Area
                key={s.name}
                type="monotone"
                dataKey={`s${k}`}
                name={s.name}
                stroke={s.color}
                strokeWidth={2.5}
                fill={`url(#area-${id}-${k})`}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
                animationDuration={800}
              />
            ))}
          </RAreaChart>
        </ResponsiveContainer>
      </div>
      <SrTable
        caption={label}
        head={['Day', ...series.map((s) => s.name)]}
        rows={labels.map((l, i) => [l, ...series.map((s) => format(s.values[i] ?? 0))])}
      />
    </figure>
  );
}

/**
 * Two (or more) smooth lines with no fill, in the owner's reference style (2026-12-14): light horizontal grid, month or
 * day names under it, no number axis, and a soft grey band under the hovered point. Each line has its own hidden scale,
 * so a small series (leads) still shows its shape next to a large one (page views); the tooltip gives the real numbers.
 */
export function TrendLines({
  labels,
  series,
  label,
  height = 280,
  format = fmt,
}: {
  labels: string[];
  series: { name: string; color: string; values: number[] }[];
  label: string;
  height?: number;
  format?: Num;
}) {
  const data = labels.map((l, i) => ({
    label: l,
    ...Object.fromEntries(series.map((s, k) => [`s${k}`, s.values[i] ?? 0])),
  }));
  return (
    <figure>
      <div aria-hidden style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RLineChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 12, right: 12, bottom: 0, left: 12 }}
          >
            <CartesianGrid vertical={false} stroke="#e7eaf0" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 13, fill: '#5b6774' }}
              tickMargin={14}
              minTickGap={18}
            />
            {series.map((s, k) => (
              <YAxis key={s.name} yAxisId={k} hide domain={[0, (max: number) => Math.max(1, max * 1.15)]} />
            ))}
            <Tooltip
              cursor={{ stroke: '#dfe3ea', strokeOpacity: 0.7, strokeWidth: 44 }}
              content={(p) => (
                <ChartTooltip
                  active={p.active}
                  payload={p.payload as readonly TipEntry[]}
                  label={p.label}
                  format={format}
                />
              )}
            />
            {series.map((s, k) => (
              <Line
                key={s.name}
                yAxisId={k}
                type="monotone"
                dataKey={`s${k}`}
                name={s.name}
                stroke={s.color}
                strokeWidth={2.75}
                dot={false}
                activeDot={{ r: 6, strokeWidth: 3, stroke: '#fff', fill: s.color }}
                animationDuration={900}
              />
            ))}
          </RLineChart>
        </ResponsiveContainer>
      </div>
      <SrTable
        caption={label}
        head={['Day', ...series.map((s) => s.name)]}
        rows={labels.map((l, i) => [l, ...series.map((sr) => format(sr.values[i] ?? 0))])}
      />
    </figure>
  );
}

/** A small smooth trend line with a soft fill (no axes). Decorative: the number above it carries the meaning. */
export function Sparkline({ data, color = '#3d6df2' }: { data: number[]; color?: string; tone?: string }) {
  const id = useId().replace(/:/g, '');
  const points = data.map((v, i) => ({ i, v }));
  return (
    <div className="h-10 w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <RAreaChart
          accessibilityLayer={false}
          data={points}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity={0.25} />
              <stop offset="1" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={2.25}
            fill={`url(#spark-${id})`}
            isAnimationActive={false}
          />
        </RAreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Donut chart with the total in the middle and a legend beside it (e.g. leads by status). */
export function DonutChart({
  data,
  label,
  centerLabel = 'Total',
  format = fmt,
}: {
  data: { name: string; value: number; color: string }[];
  label: string;
  centerLabel?: string;
  format?: Num;
}) {
  const total = data.reduce((a, d) => a + d.value, 0);
  const shown = total ? data : [{ name: 'None', value: 1, color: '#eceff3' }];
  return (
    <figure className="flex flex-wrap items-center gap-6">
      <div className="relative size-[170px] shrink-0" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer={false}>
            <Pie
              rootTabIndex={-1}
              data={shown}
              dataKey="value"
              nameKey="name"
              innerRadius="70%"
              outerRadius="100%"
              paddingAngle={total ? 2 : 0}
              cornerRadius={6}
              stroke="none"
              animationDuration={800}
            >
              {shown.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            {total > 0 && (
              <Tooltip
                content={(p) => (
                  <ChartTooltip
                    active={p.active}
                    payload={p.payload as readonly TipEntry[]}
                    label={p.label}
                    format={format}
                  />
                )}
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        <span className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="text-[20px] leading-none font-bold text-ink tabular-nums">{format(total)}</span>
          <span className="mt-1 text-[12px] text-muted">{centerLabel}</span>
        </span>
      </div>
      <ul className="min-w-[150px] flex-1 space-y-2.5 text-[13px]" aria-hidden>
        {data.map((d) => (
          <li key={d.name} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-ink">
              <span className="size-2.5 rounded-full" style={{ background: d.color }} />
              {d.name}
            </span>
            <span className="font-semibold text-ink tabular-nums">{format(d.value)}</span>
          </li>
        ))}
      </ul>
      <SrTable caption={label} head={['', 'Count']} rows={data.map((d) => [d.name, format(d.value)])} />
    </figure>
  );
}
