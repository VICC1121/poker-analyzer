import React, { useMemo, useState } from 'react';
import { getComboAt, HeatmapCell } from '../engine/stats';

interface HeatmapProps {
  data: Map<string, HeatmapCell>;
  selectedCombo: string | null;
  onSelectCombo: (combo: string | null) => void;
}

export const Heatmap: React.FC<HeatmapProps> = ({
  data,
  selectedCombo,
  onSelectCombo,
}) => {
  const [hovered, setHovered] = useState<HeatmapCell | null>(null);

  const maxAbs = useMemo(() => {
    let m = 5;
    for (const c of data.values()) {
      const a = Math.abs(c.bbWon);
      if (a > m) m = a;
    }
    return m;
  }, [data]);

  const getCellBg = (bb: number | undefined) => {
    if (bb === undefined || Math.abs(bb) < 0.01) return '#171921';
    const ratio = Math.min(1, Math.max(0.18, Math.abs(bb) / maxAbs));
    if (bb > 0) {
      return `rgba(16, 185, 129, ${(0.16 + ratio * 0.48).toFixed(2)})`;
    }
    return `rgba(239, 68, 68, ${(0.14 + ratio * 0.42).toFixed(2)})`;
  };

  return (
    <div
      style={{
        backgroundColor: '#12141a',
        border: '1px solid rgba(255,255,255,0.07)',
        borderRadius: 8,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.6, color: '#cbd5e1' }}>
          WIN/LOSS HEATMAP
        </span>
        {hovered ? (
          <span className="tabular-nums" style={{ fontSize: 11, color: '#cbd5e1' }}>
            <strong>{hovered.combo}</strong>: {hovered.hands} hands |{' '}
            <span style={{ color: hovered.bbWon >= 0 ? '#22c55e' : '#ef4444', fontWeight: 600 }}>
              {hovered.bbWon >= 0 ? '+' : ''}
              {hovered.bbWon.toFixed(1)}bb
            </span>
          </span>
        ) : (
          <span style={{ fontSize: 11, color: '#64748b' }}>
            {selectedCombo ? `Filtered: ${selectedCombo} (click to clear)` : 'Click cell to filter'}
          </span>
        )}
      </div>

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(13, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(13, minmax(0, 1fr))',
          gap: 2,
          minHeight: 0,
        }}
      >
        {Array.from({ length: 13 }).map((_, r) =>
          Array.from({ length: 13 }).map((__, c) => {
            const combo = getComboAt(r, c);
            const cell = data.get(combo);
            const isSelected = selectedCombo === combo;
            const bb = cell?.bbWon;
            return (
              <button
                key={combo}
                onClick={() => onSelectCombo(isSelected ? null : combo)}
                onMouseEnter={() =>
                  setHovered(
                    cell || { combo, hands: 0, bbWon: 0, evBB: 0 }
                  )
                }
                onMouseLeave={() => setHovered(null)}
                style={{
                  backgroundColor: getCellBg(bb),
                  border: isSelected
                    ? '1.5px solid #f8fafc'
                    : '1px solid rgba(255,255,255,0.04)',
                  borderRadius: 3,
                  padding: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  lineHeight: 1.05,
                }}
              >
                <span style={{ fontSize: 9, fontWeight: 700, color: cell ? '#f8fafc' : '#64748b' }}>
                  {combo}
                </span>
                {cell && (
                  <span
                    className="tabular-nums"
                    style={{ fontSize: 8, color: 'rgba(248,250,252,0.85)' }}
                  >
                    {bb! >= 0 ? `+${bb!.toFixed(0)}` : bb!.toFixed(0)}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
