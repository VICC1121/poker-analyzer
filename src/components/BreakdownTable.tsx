import React from 'react';
import { BreakdownTab } from '../engine/stats';
import { BreakdownRow } from '../types/poker';

interface BreakdownTableProps {
  tab: BreakdownTab;
  onTabChange: (t: BreakdownTab) => void;
  rows: BreakdownRow[];
  selectedKeys: string[];
  onToggleKey: (key: string) => void;
}

const TABS: BreakdownTab[] = ['Position', 'Pot Type', 'Buy-In', 'Month'];

function colorVal(v: number): string {
  if (v > 0.001) return '#22c55e';
  if (v < -0.001) return '#ef4444';
  return '#94a3b8';
}

export const BreakdownTable: React.FC<BreakdownTableProps> = ({
  tab,
  onTabChange,
  rows,
  selectedKeys,
  onToggleKey,
}) => {
  const totalHands = rows.reduce((s, r) => s + r.hands, 0);
  const totalBB = rows.reduce((s, r) => s + r.bbWon, 0);
  const totalEV = rows.reduce((s, r) => s + r.evBB, 0);
  const totalBB100 = totalHands > 0 ? (totalBB / totalHands) * 100 : 0;
  const totalEV100 = totalHands > 0 ? (totalEV / totalHands) * 100 : 0;

  const maxAbsBB = Math.max(1, ...rows.map((r) => Math.abs(r.bbWon)));

  return (
    <div
      style={{
        backgroundColor: '#12141a',
        border: '1px solid #222631',
        borderRadius: 8,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: '#cbd5e1' }}>
          BREAKDOWN
        </span>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          gap: 4,
          backgroundColor: '#0e1015',
          padding: 3,
          borderRadius: 6,
          marginBottom: 8,
        }}
      >
        {TABS.map((t) => {
          const active = tab === t;
          return (
            <button
              key={t}
              onClick={() => onTabChange(t)}
              style={{
                flex: 1,
                padding: '5px 8px',
                fontSize: 11,
                fontWeight: 600,
                borderRadius: 4,
                border: 'none',
                cursor: 'pointer',
                backgroundColor: active ? '#222736' : 'transparent',
                color: active ? '#f8fafc' : '#94a3b8',
              }}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ color: '#64748b', fontSize: 10, textAlign: 'right', borderBottom: '1px solid #1e2330' }}>
              <th style={{ textAlign: 'left', padding: '5px 4px' }}>{tab.toUpperCase()}</th>
              <th style={{ padding: '5px 4px' }}>HANDS</th>
              <th style={{ padding: '5px 4px' }}>BB WON</th>
              <th style={{ padding: '5px 4px' }}>ALL-IN EV</th>
              <th style={{ padding: '5px 4px' }}>BB/100</th>
              <th style={{ padding: '5px 4px' }}>EV/100</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const checked = selectedKeys.includes(r.key);
              const barPct = Math.min(100, (Math.abs(r.bbWon) / maxAbsBB) * 100);
              const barBg = r.bbWon >= 0 ? 'rgba(34, 197, 94, 0.10)' : 'rgba(239, 68, 68, 0.10)';
              return (
                <tr
                  key={r.key}
                  onClick={() => onToggleKey(r.key)}
                  style={{
                    borderBottom: '1px solid #191d28',
                    cursor: 'pointer',
                    backgroundImage: `linear-gradient(90deg, ${barBg} ${barPct}%, transparent ${barPct}%)`,
                    backgroundColor: checked ? 'rgba(34, 197, 94, 0.12)' : 'transparent',
                  }}
                >
                  <td style={{ padding: '6px 4px', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {}}
                      style={{ accentColor: '#22c55e', cursor: 'pointer' }}
                    />
                    <span style={{ fontWeight: 600, color: '#e2e8f0' }}>{r.key}</span>
                  </td>
                  <td className="tabular-nums" style={{ padding: '6px 4px', textAlign: 'right', color: '#cbd5e1' }}>
                    {r.hands.toLocaleString()}
                  </td>
                  <td className="tabular-nums" style={{ padding: '6px 4px', textAlign: 'right', color: colorVal(r.bbWon), fontWeight: 600 }}>
                    {r.bbWon.toFixed(1)}
                  </td>
                  <td className="tabular-nums" style={{ padding: '6px 4px', textAlign: 'right', color: colorVal(r.evBB) }}>
                    {r.evBB.toFixed(1)}
                  </td>
                  <td className="tabular-nums" style={{ padding: '6px 4px', textAlign: 'right', color: colorVal(r.bb100) }}>
                    {r.bb100.toFixed(1)}
                  </td>
                  <td className="tabular-nums" style={{ padding: '6px 4px', textAlign: 'right', color: colorVal(r.evBB100) }}>
                    {r.evBB100.toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: '1px solid #2d3548', fontWeight: 700, fontSize: 12 }}>
              <td style={{ padding: '7px 4px', textAlign: 'left', color: '#f8fafc' }}>Total</td>
              <td className="tabular-nums" style={{ padding: '7px 4px', textAlign: 'right', color: '#f8fafc' }}>
                {totalHands.toLocaleString()}
              </td>
              <td className="tabular-nums" style={{ padding: '7px 4px', textAlign: 'right', color: colorVal(totalBB) }}>
                {totalBB.toFixed(1)}
              </td>
              <td className="tabular-nums" style={{ padding: '7px 4px', textAlign: 'right', color: colorVal(totalEV) }}>
                {totalEV.toFixed(1)}
              </td>
              <td className="tabular-nums" style={{ padding: '7px 4px', textAlign: 'right', color: colorVal(totalBB100) }}>
                {totalBB100.toFixed(1)}
              </td>
              <td className="tabular-nums" style={{ padding: '7px 4px', textAlign: 'right', color: colorVal(totalEV100) }}>
                {totalEV100.toFixed(1)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
