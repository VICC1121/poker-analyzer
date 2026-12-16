import React, { useEffect, useMemo, useState } from 'react';
import { ParsedHand } from '../types/poker';
import { ActionToken, getHandPotBB, getStreetSequences } from '../engine/stats';
import { CardBadge } from './CardBadge';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  MessageSquare,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface HandsPageProps {
  hands: ParsedHand[];
  onSelectHand: (hand: ParsedHand) => void;
  onDeleteHands: (handIds: string[]) => void;
  onAddNoteToHands: (handIds: string[], note: string) => void;
}

function tokenColor(t: ActionToken): string {
  if (!t.isHero) return '#cbd5e1';
  if (t.code === 'F') return '#22c55e';
  if (t.code === 'C') return '#3b82f6';
  if (t.code === 'B' || t.code === 'R') return '#ef4444';
  return '#eab308';
}

const ActionCell: React.FC<{ tokens: ActionToken[] }> = ({ tokens }) => {
  if (tokens.length === 0) return <span style={{ color: '#334155' }}></span>;
  const shown = tokens.slice(0, 8);
  return (
    <span style={{ fontFamily: 'Consolas, Monaco, monospace', fontWeight: 700, fontSize: 12, letterSpacing: 0.6 }}>
      {shown.map((t, i) => (
        <span key={i} style={{ color: tokenColor(t) }}>
          {t.code}
        </span>
      ))}
      {tokens.length > 8 ? <span style={{ color: '#64748b' }}>…</span> : null}
    </span>
  );
};

export const HandsPage: React.FC<HandsPageProps> = ({
  hands,
  onSelectHand,
  onDeleteHands,
  onAddNoteToHands,
}) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addingNote, setAddingNote] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const ordered = useMemo(() => [...hands].reverse(), [hands]);
  const totalPages = Math.max(1, Math.ceil(ordered.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = ordered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  useEffect(() => {
    setPage(0);
    setSelected(new Set());
    setConfirmDelete(false);
    setAddingNote(false);
  }, [hands.length]);

  const toggleOne = (id: string) => {
    setConfirmDelete(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allPageSelected =
    pageRows.length > 0 && pageRows.every((h) => selected.has(h.id));

  const togglePageAll = () => {
    setConfirmDelete(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        pageRows.forEach((h) => next.delete(h.id));
      } else {
        pageRows.forEach((h) => next.add(h.id));
      }
      return next;
    });
  };

  const totalNetBB = useMemo(
    () => hands.reduce((s, h) => s + h.netBB, 0),
    [hands]
  );

  return (
    <div
      style={{
        flex: 1,
        backgroundColor: '#14171f',
        border: '1px solid #222838',
        borderRadius: 10,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Table */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 1060 }}>
          <thead style={{ position: 'sticky', top: 0, backgroundColor: '#12151d', zIndex: 2 }}>
            <tr style={{ color: '#64748b', fontSize: 11, fontWeight: 600, borderBottom: '1px solid #1e2330', textAlign: 'left' }}>
              <th style={{ padding: '10px 10px', width: 34 }}>
                <input
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={togglePageAll}
                  style={{ accentColor: '#22c55e', cursor: 'pointer' }}
                />
              </th>
              <th style={{ padding: '10px 6px', width: 34 }}>Tag</th>
              <th style={{ padding: '10px 6px', width: 46 }}>Status</th>
              <th style={{ padding: '10px 8px', width: 125 }}>Date</th>
              <th style={{ padding: '10px 8px', width: 62 }}>Format</th>
              <th style={{ padding: '10px 8px', width: 58 }}>Position</th>
              <th style={{ padding: '10px 8px', width: 68 }}>Hand</th>
              <th style={{ padding: '10px 8px', width: 138 }}>Board</th>
              <th style={{ padding: '10px 8px', width: 72 }}>Pot Type</th>
              <th style={{ padding: '10px 8px', width: 92 }}>Preflop</th>
              <th style={{ padding: '10px 8px', width: 74 }}>Flop</th>
              <th style={{ padding: '10px 8px', width: 74 }}>Turn</th>
              <th style={{ padding: '10px 8px', width: 74 }}>River</th>
              <th style={{ padding: '10px 8px', width: 74, textAlign: 'right' }}>Pot (bb)</th>
              <th style={{ padding: '10px 12px', width: 88, textAlign: 'right' }}>Win/Loss (bb)</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((h) => {
              const isSel = selected.has(h.id);
              const seq = getStreetSequences(h);
              const potBB = getHandPotBB(h);
              const isWin = h.netBB > 0.001;
              const isLoss = h.netBB < -0.001;
              const potLabel =
                h.board.length === 0 && h.potType === 'Limped'
                  ? 'Preflop'
                  : h.potType === '3BP'
                  ? '3-Bet'
                  : h.potType === '4BP+'
                  ? '4-Bet+'
                  : h.potType;

              return (
                <tr
                  key={h.id}
                  onClick={() => onSelectHand(h)}
                  style={{
                    borderBottom: '1px solid #191d28',
                    cursor: 'pointer',
                    backgroundColor: isSel ? 'rgba(34, 197, 94, 0.09)' : 'transparent',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSel) e.currentTarget.style.backgroundColor = '#191e2a';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSel) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <td
                    style={{ padding: '7px 10px' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleOne(h.id);
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isSel}
                      onChange={() => {}}
                      style={{ accentColor: '#22c55e', cursor: 'pointer' }}
                    />
                  </td>
                  <td style={{ padding: '7px 6px', color: h.note ? '#eab308' : '#334155' }} title={h.note || ''}>
                    <MessageSquare size={13} />
                  </td>
                  <td style={{ padding: '7px 6px' }}>
                    <span style={{ color: h.isAllIn ? '#eab308' : h.wentToShowdown ? '#22c55e' : '#64748b' }}>
                      {h.isAllIn ? <Flame size={14} /> : h.wentToShowdown ? <Check size={14} /> : <Minus size={13} />}
                    </span>
                  </td>
                  <td className="tabular-nums" style={{ padding: '7px 8px', color: '#cbd5e1', fontSize: 11 }}>
                    {h.dateStr.slice(0, 16)}
                  </td>
                  <td style={{ padding: '7px 8px', color: '#94a3b8', fontWeight: 600 }}>
                    {h.gameType === 'Tournament' ? 'MTT' : 'Cash'}
                  </td>
                  <td style={{ padding: '7px 8px', color: '#e2e8f0', fontWeight: 700 }}>{h.heroPos}</td>
                  <td style={{ padding: '7px 8px' }}>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <CardBadge card={h.heroCards[0]} size="sm" />
                      <CardBadge card={h.heroCards[1]} size="sm" />
                    </div>
                  </td>
                  <td style={{ padding: '7px 8px' }}>
                    <div style={{ display: 'flex', gap: 2 }}>
                      {h.board.map((c, idx) => (
                        <CardBadge key={idx} card={c} size="sm" />
                      ))}
                    </div>
                  </td>
                  <td style={{ padding: '7px 8px', color: '#cbd5e1' }}>{potLabel}</td>
                  <td style={{ padding: '7px 8px' }}><ActionCell tokens={seq.preflop} /></td>
                  <td style={{ padding: '7px 8px' }}><ActionCell tokens={seq.flop} /></td>
                  <td style={{ padding: '7px 8px' }}><ActionCell tokens={seq.turn} /></td>
                  <td style={{ padding: '7px 8px' }}><ActionCell tokens={seq.river} /></td>
                  <td className="tabular-nums" style={{ padding: '7px 8px', textAlign: 'right', color: '#cbd5e1' }}>
                    {potBB.toFixed(2)}
                  </td>
                  <td
                    className="tabular-nums"
                    style={{
                      padding: '7px 12px',
                      textAlign: 'right',
                      fontWeight: 700,
                      color: isWin ? '#22c55e' : isLoss ? '#ef4444' : '#94a3b8',
                    }}
                  >
                    {isWin ? '+' : ''}
                    {h.netBB.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bottom Summary & Pagination */}
      <div
        style={{
          padding: '8px 14px',
          borderTop: '1px solid #1e2330',
          backgroundColor: '#11141c',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 12,
        }}
      >
        <span className="tabular-nums" style={{ color: '#94a3b8', fontWeight: 600 }}>
          {hands.length.toLocaleString()} hands
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8' }}>
            <span className="tabular-nums">
              Page {safePage + 1} / {totalPages}
            </span>
            <button
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              style={pagBtn(safePage === 0)}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              style={pagBtn(safePage >= totalPages - 1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <span
            className="tabular-nums"
            style={{
              fontWeight: 700,
              color: totalNetBB >= 0 ? '#22c55e' : '#ef4444',
            }}
          >
            {totalNetBB >= 0 ? '+' : ''}
            {totalNetBB.toFixed(2)} bb
          </span>
        </div>
      </div>

      {/* Floating Bottom Selection Bar (matching screenshot) */}
      {selected.size > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: 46,
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#1a1e29',
            border: '1px solid #2e364a',
            borderRadius: 10,
            padding: '8px 14px',
            boxShadow: '0 12px 32px rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            zIndex: 20,
            whiteSpace: 'nowrap',
          }}
        >
          {confirmDelete ? (
            <>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#f8fafc' }}>
                Are you sure about deleting the selected items permanently?
              </span>
              <button
                onClick={() => setConfirmDelete(false)}
                style={{
                  backgroundColor: '#252b3b',
                  border: '1px solid #3a435a',
                  color: '#e2e8f0',
                  borderRadius: 6,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Go Back
              </button>
              <button
                onClick={() => {
                  onDeleteHands(Array.from(selected));
                  setSelected(new Set());
                  setConfirmDelete(false);
                }}
                style={{
                  backgroundColor: '#ef4444',
                  border: 'none',
                  color: '#fff',
                  borderRadius: 6,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Trash2 size={13} />
                Delete selected hands
              </button>
            </>
          ) : addingNote ? (
            <>
              <input
                type="text"
                autoFocus
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Enter note for selected hands..."
                style={{
                  backgroundColor: '#0e1015',
                  border: '1px solid #334155',
                  borderRadius: 6,
                  padding: '5px 10px',
                  color: '#f8fafc',
                  fontSize: 12,
                  width: 240,
                }}
              />
              <button
                onClick={() => {
                  onAddNoteToHands(Array.from(selected), noteText);
                  setNoteText('');
                  setAddingNote(false);
                }}
                style={{
                  backgroundColor: '#22c55e',
                  border: 'none',
                  color: '#052e16',
                  borderRadius: 6,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Save
              </button>
              <button onClick={() => setAddingNote(false)} style={barBtn}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 700, color: '#f8fafc' }}>
                {selected.size} {selected.size === 1 ? 'hand' : 'hands'} selected
              </span>
              <button
                onClick={() => setConfirmDelete(true)}
                style={{ ...barBtn, color: '#f87171' }}
              >
                <Trash2 size={13} />
                Delete selected
              </button>
              <button onClick={() => setSelected(new Set())} style={barBtn}>
                <X size={13} />
                Clear
              </button>
              <button onClick={() => setAddingNote(true)} style={barBtn}>
                <Plus size={13} />
                Add note
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

const pagBtn = (disabled: boolean): React.CSSProperties => ({
  backgroundColor: '#1a1e29',
  border: '1px solid #2a3142',
  color: disabled ? '#334155' : '#cbd5e1',
  borderRadius: 5,
  padding: '3px 6px',
  cursor: disabled ? 'default' : 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
});

const barBtn: React.CSSProperties = {
  backgroundColor: '#242938',
  border: '1px solid #333c52',
  color: '#cbd5e1',
  borderRadius: 6,
  padding: '5px 10px',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
};
