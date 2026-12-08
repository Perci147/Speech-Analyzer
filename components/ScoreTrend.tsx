"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { letterFor } from "@/lib/grades";
import type { ScorePoint } from "@/lib/progress";

const HEIGHT = 180;
const PAD = { top: 16, right: 36, bottom: 28, left: 32 };
const GRID = [0, 25, 50, 75, 100];

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Score over time for scored sessions: one series, a crosshair tooltip, and a table for screen readers. */
export default function ScoreTrend({ points }: { points: ScorePoint[] }) {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(260, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const step = points.length > 1 ? plotW / (points.length - 1) : 0;
  const x = (i: number) => PAD.left + (points.length > 1 ? i * step : plotW / 2);
  const y = (score: number) => PAD.top + plotH * (1 - Math.min(100, Math.max(0, score)) / 100);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  const last = points.length - 1;
  const hitW = Math.max(24, points.length > 1 ? step : plotW);
  const shown = active ?? null;

  return (
    <div ref={wrapRef} className="relative">
      <svg
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        className="block max-w-full overflow-visible"
        role="img"
        aria-label={`Grades from your last ${points.length} graded practices, from ${points[0].score} to ${points[last].score} out of 100.`}
        onMouseLeave={() => setActive(null)}
      >
        {GRID.map((g) => (
          <g key={g}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(g)} y2={y(g)} stroke="rgb(var(--chart-grid))" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(g)} dy="0.32em" textAnchor="end" className="fill-slate-500 text-[11px] tabular-nums">
              {g}
            </text>
          </g>
        ))}

        {/* x-axis: first and last dates only */}
        <text x={x(0)} y={HEIGHT - 8} textAnchor={points.length > 1 ? "start" : "middle"} className="fill-slate-500 text-[11px]">
          {shortDate(points[0].date)}
        </text>
        {points.length > 1 && (
          <text x={x(last)} y={HEIGHT - 8} textAnchor="end" className="fill-slate-500 text-[11px]">
            {shortDate(points[last].date)}
          </text>
        )}

        {shown !== null && (
          <line x1={x(shown)} x2={x(shown)} y1={PAD.top} y2={PAD.top + plotH} stroke="rgb(var(--c-slate-400))" strokeWidth={1} />
        )}

        <path d={path} fill="none" stroke="rgb(var(--chart-accent))" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, i) => (
          <circle
            key={p.id}
            cx={x(i)}
            cy={y(p.score)}
            r={i === shown || i === last ? 5 : 4}
            fill="rgb(var(--chart-accent))"
            stroke="rgb(var(--surface))"
            strokeWidth={2}
          />
        ))}

        {/* Endpoint label: the latest score */}
        <text x={x(last) + 10} y={y(points[last].score)} dy="0.32em" className="fill-slate-900 text-xs font-semibold tabular-nums">
          {points[last].score}
        </text>

        {/* Hit areas wider than the marks */}
        {points.map((p, i) => (
          <rect
            key={p.id}
            x={x(i) - hitW / 2}
            y={PAD.top}
            width={hitW}
            height={plotH}
            fill="transparent"
            className="cursor-pointer"
            onMouseEnter={() => setActive(i)}
            onClick={() => router.push(`/results/${p.id}`)}
          />
        ))}
      </svg>

      {shown !== null && (
        <div
          className="pointer-events-none absolute z-10 w-max max-w-[14rem] -translate-x-1/2 -translate-y-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
          style={{
            left: Math.min(Math.max(x(shown), 80), width - 80),
            top: y(points[shown].score) - 12,
          }}
        >
          <p className="font-semibold text-slate-900">
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: "rgb(var(--chart-accent))" }} />
            {letterFor(points[shown].score)} · {points[shown].score} out of 100
          </p>
          <p className="mt-0.5 truncate text-slate-600">{points[shown].scenario}</p>
          <p className="text-slate-500">{shortDate(points[shown].date)}</p>
        </div>
      )}

      <table className="sr-only">
        <caption>Grades by practice</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Practice</th>
            <th scope="col">Grade</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.id}>
              <td>{shortDate(p.date)}</td>
              <td>{p.scenario}</td>
              <td>
                {letterFor(p.score)} ({p.score} out of 100)
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
