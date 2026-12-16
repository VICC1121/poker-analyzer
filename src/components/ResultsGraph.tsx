import React, { useMemo, useState } from 'react';
import { GraphSummary } from '../engine/stats';

interface ResultsGraphProps {
  summary: GraphSummary;
}

type LineKey = 'winLoss' | 'allInEv' | 'wonWithSd' | 'wonWithoutSd';

const LINE_CONFIG: {
  key: LineKey;
  label: string;
  color: string;
}[] = [
  { key: 'winLoss', label: 'WIN/LOSS (bb)', color: '#22c55e' },
  { key: 'allInEv', label: 'ALL-IN EV (bb)', color: '#eab308' },
  { key: 'wonWithSd', label: 'WON WITH SD (bb)', color: '#3b82f6' },
  { key: 'wonWithoutSd', label: 'WON WITHOUT SD (bb)', color: '#ef4444' },
];

function fmtBB(v: number): string {
  return v.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const ResultsGraph: React.FC<ResultsGraphProps> = ({ summary }) => {
  const [visible, setVisible] = useState<Record<LineKey, boolean>>({
    winLoss: true,
    allInEv: true,
    wonWithSd: true,
    wonWithoutSd: true,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const toggleLine = (k: LineKey) => {
    setVisible((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const { points, totalWinLoss, totalEv, totalSd, totalNsd } = summary;
  const totals: Record<LineKey, number> = {
    winLoss: totalWinLoss,
    allInEv: totalEv,
    wonWithSd: totalSd,
    wonWithoutSd: totalNsd,
  };

  const W = 820;
  const H = 310;
  const PAD_L = 16;
  const PAD_R = 52;
  const PAD_T = 20;
  const PAD_B = 28;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const { minY, maxY, yTicks, xTicks, paths, winAreaPath } = useMemo(() => {
    if (points.length === 0) {
      return {
        minY: -10,
        maxY: 10,
        yTicks: [-10, -5, 0, 5, 10],
        xTicks: [],
        paths: {} as Record<LineKey, string>,
        winAreaPath: '',
      };
    }

    let lo = 0;
    let hi = 0;
    for (const p of points) {
      for (const cfg of LINE_CONFIG) {
        if (!visible[cfg.key]) continue;
        const val = p[cfg.key];
        if (val < lo) lo = val;
        if (val > hi) hi = val;
      }
    }
    if (lo === hi) {
      lo -= 10;
      hi += 10;
    }
    const pad = (hi - lo) * 0.12;
    const minVal = lo - pad;
    const maxVal = hi + pad;

    const toX = (i: number) =>
      points.length === 1
        ? PAD_L + plotW / 2
        : PAD_L + (i / (points.length - 1)) * plotW;
    const toY = (v: number) =>
      PAD_T + ((maxVal - v) / (maxVal - minVal)) * plotH;

    const builtPaths = {} as Record<LineKey, string>;
    for (const cfg of LINE_CONFIG) {
      if (!visible[cfg.key]) continue;
      const d = points
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p[cfg.key]).toFixed(1)}`)
        .join(' ');
      builtPaths[cfg.key] = d;
    }

    const yt: number[] = [];
    const steps = 5;
    for (let s = 0; s <= steps; s++) {
      yt.push(minVal + ((maxVal - minVal) * s) / steps);
    }

    const xt: { x: number; label: string }[] = [];
    const xCount = Math.min(8, points.length);
    if (xCount > 1) {
      for (let i = 0; i < xCount; i++) {
        const idx = Math.round((i / (xCount - 1)) * (points.length - 1));
        xt.push({ x: toX(idx), label: String(points[idx].index) });
      }
    } else if (points.length === 1) {
      xt.push({ x: toX(0), label: '1' });
    }

    const zY = Math.max(PAD_T, Math.min(PAD_T + plotH, toY(0)));
    const areaPath =
      visible.winLoss && points.length > 1
        ? `${builtPaths.winLoss} L${toX(points.length - 1).toFixed(1)},${zY.toFixed(1)} L${toX(0).toFixed(1)},${zY.toFixed(1)} Z`
        : '';

    return { minY: minVal, maxY: maxVal, yTicks: yt, xTicks: xt, paths: builtPaths, winAreaPath: areaPath };
  }, [points, visible]);

  const toY = (v: number) =>
    PAD_T + ((maxY - v) / (maxY - minY || 1)) * plotH;
  const toX = (i: number) =>
    points.length <= 1
      ? PAD_L + plotW / 2
      : PAD_L + (i / (points.length - 1)) * plotW;

  const zeroY = toY(0);
  const hoverPt = hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const clamped = Math.max(PAD_L, Math.min(PAD_L + plotW, relX));
    const idx = Math.round(((clamped - PAD_L) / plotW) * (points.length - 1));
    setHoverIdx(Math.max(0, Math.min(points.length - 1, idx)));
  };

  return (
    <div
      style={{
        backgroundColor: '#12141a',
        border: '1px solid #222631',
        borderRadius: 8,
        padding: '12px 14px',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 280,
      }}
    >
      {/* GTO Wizard style vertical stacked KPI overlay top-left */}
      <div
        style={{
          position: 'absolute',
          top: 14,
          left: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 3,
          pointerEvents: 'auto',
        }}
      >
        {LINE_CONFIG.map((cfg) => {
          const active = visible[cfg.key];
          return (
            <button
              key={cfg.key}
              onClick={() => toggleLine(cfg.key)}
              style={{
                background: 'rgba(18, 20, 26, 0.82)',
                border: 'none',
                borderLeft: `3px solid ${active ? cfg.color : '#374151'}`,
                padding: '2px 10px',
                textAlign: 'left',
                cursor: 'pointer',
                opacity: active ? 1 : 0.4,
                transition: 'opacity 0.15s',
              }}
              title="Click to toggle line"
            >
              <div style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600, letterSpacing: 0.4 }}>
                {cfg.label}
              </div>
              <div
                className="tabular-nums"
                style={{ fontSize: 15, fontWeight: 700, color: '#f3f4f6', marginTop: 1 }}
              >
                {fmtBB(totals[cfg.key])}
              </div>
            </button>
          );
        })}
      </div>

      {/* SVG Graph */}
      <div style={{ flex: 1, position: 'relative', minHeight: 220 }}>
        {points.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#64748b',
            }}
          >
            No hands match the current filters
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: '100%', height: '100%', display: 'block' }}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="winLossAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22c55e" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#22c55e" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Gridlines & Y labels */}
            {yTicks.map((val, idx) => {
              const y = toY(val);
              return (
                <g key={idx}>
                  <line
                    x1={PAD_L}
                    x2={W - PAD_R}
                    y1={y}
                    y2={y}
                    stroke="#1e2330"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={W - PAD_R + 6}
                    y={y + 3}
                    fill="#64748b"
                    fontSize={10}
                    className="tabular-nums"
                  >
                    {Math.abs(val) >= 1000
                      ? `${(val / 1000).toFixed(1)}K`
                      : val.toFixed(0)}
                  </text>
                </g>
              );
            })}

            {/* Zero baseline */}
            {zeroY >= PAD_T && zeroY <= PAD_T + plotH && (
              <line
                x1={PAD_L}
                x2={W - PAD_R}
                y1={zeroY}
                y2={zeroY}
                stroke="#334155"
                strokeWidth={1}
              />
            )}

            {/* X-axis labels */}
            {xTicks.map((xt, idx) => (
              <text
                key={idx}
                x={xt.x}
                y={H - 8}
                fill="#64748b"
                fontSize={10}
                textAnchor="middle"
                className="tabular-nums"
              >
                {xt.label}
              </text>
            ))}

            {/* Win/Loss subtle area gradient */}
            {visible.winLoss && winAreaPath && (
              <path d={winAreaPath} fill="url(#winLossAreaGrad)" />
            )}

            {/* Series lines */}
            {LINE_CONFIG.map(
              (cfg) =>
                visible[cfg.key] &&
                paths[cfg.key] && (
                  <path
                    key={cfg.key}
                    d={paths[cfg.key]}
                    fill="none"
                    stroke={cfg.color}
                    strokeWidth={1.75}
                    strokeLinejoin="round"
                  />
                )
            )}

            {/* Hover crosshair & dots */}
            {hoverIdx !== null && hoverPt && (
              <g>
                <line
                  x1={toX(hoverIdx)}
                  x2={toX(hoverIdx)}
                  y1={PAD_T}
                  y2={PAD_T + plotH}
                  stroke="#475569"
                  strokeDasharray="3 3"
                />
                {LINE_CONFIG.map(
                  (cfg) =>
                    visible[cfg.key] && (
                      <circle
                        key={cfg.key}
                        cx={toX(hoverIdx)}
                        cy={toY(hoverPt[cfg.key])}
                        r={3.5}
                        fill={cfg.color}
                        stroke="#0e1015"
                        strokeWidth={1.5}
                      />
                    )
                )}
              </g>
            )}
          </svg>
        )}

        {/* Hover Tooltip */}
        {hoverPt && (
          <div
            style={{
              position: 'absolute',
              top: 8,
              right: 60,
              backgroundColor: 'rgba(15, 18, 25, 0.94)',
              border: '1px solid #2d3548',
              borderRadius: 6,
              padding: '8px 10px',
              fontSize: 11,
              pointerEvents: 'none',
              boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
            }}
          >
            <div style={{ color: '#94a3b8', fontWeight: 600, marginBottom: 4 }}>
              Hand #{hoverPt.index} ({hoverPt.handId})
            </div>
            {LINE_CONFIG.map((cfg) => (
              <div
                key={cfg.key}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 14,
                  color: cfg.color,
                }}
              >
                <span>{cfg.label.replace(' (bb)', '')}:</span>
                <span className="tabular-nums" style={{ fontWeight: 700 }}>
                  {fmtBB(hoverPt[cfg.key])} bb
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
