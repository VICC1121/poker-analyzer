import React from 'react';
import { ParsedHand } from '../types/poker';
import { CardBadge } from './CardBadge';
import { Check, Flame, MessageSquare, Minus } from 'lucide-react';

interface HandsListProps {
  hands: ParsedHand[];
  onSelectHand: (hand: ParsedHand) => void;
}

export const HandsList: React.FC<HandsListProps> = ({ hands, onSelectHand }) => {
  // Show newest hands first in the list
  const ordered = [...hands].reverse();

  return (
    <div
      style={{
        backgroundColor: '#12141a',
        border: '1px solid #222631',
        borderRadius: 8,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '12px 14px 8px',
          borderBottom: '1px solid #1d202b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 700, color: '#f3f4f6' }} className="tabular-nums">
          {hands.length.toLocaleString()} hands
        </span>
        <span style={{ fontSize: 11, color: '#6b7280' }}>Click to replay</span>
      </div>

      {/* Header */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '28px 26px 40px 52px 1fr 76px',
          alignItems: 'center',
          padding: '7px 14px 7px 10px',
          fontSize: 10,
          fontWeight: 600,
          color: '#6b7280',
          borderBottom: '1px solid #1d202b',
          letterSpacing: 0.4,
        }}
      >
        <span>NOTE</span>
        <span>RES</span>
        <span>POS</span>
        <span>HAND</span>
        <span>BOARD</span>
        <span style={{ textAlign: 'right' }}>WIN/LOSS</span>
      </div>

      {/* Rows */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {ordered.slice(0, 500).map((h) => {
          const isWin = h.netBB > 0.001;
          const isLoss = h.netBB < -0.001;
          return (
            <div
              key={h.id}
              onClick={() => onSelectHand(h)}
              style={{
                display: 'grid',
                gridTemplateColumns: '28px 26px 40px 52px 1fr 76px',
                alignItems: 'center',
                padding: '6px 14px 6px 10px',
                borderBottom: '1px solid #171a23',
                cursor: 'pointer',
                transition: 'background-color 0.1s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#181b24')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              {/* Note */}
              <span style={{ color: h.note ? '#eab308' : '#374151', display: 'inline-flex', alignItems: 'center' }}>
                <MessageSquare size={12} />
              </span>

              {/* Result badge */}
              <span
                title={h.isAllIn ? 'All-In' : h.wentToShowdown ? 'Showdown' : 'Non-Showdown'}
                style={{
                  color: h.isAllIn ? '#eab308' : h.wentToShowdown ? '#22c55e' : '#6b7280',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                {h.isAllIn ? (
                  <Flame size={13} />
                ) : h.wentToShowdown ? (
                  <Check size={13} />
                ) : (
                  <Minus size={12} />
                )}
              </span>

              {/* Position */}
              <span style={{ fontSize: 10, fontWeight: 700, color: '#9ca3af' }}>
                {h.heroPos}
              </span>

              {/* Hero Cards */}
              <div style={{ display: 'flex', gap: 2 }}>
                <CardBadge card={h.heroCards[0]} size="sm" />
                <CardBadge card={h.heroCards[1]} size="sm" />
              </div>

              {/* Board */}
              <div style={{ display: 'flex', gap: 2 }}>
                {h.board.length > 0 ? (
                  h.board.map((c, idx) => <CardBadge key={idx} card={c} size="sm" />)
                ) : (
                  <span style={{ color: '#4b5563', fontSize: 12 }}>-</span>
                )}
              </div>

              {/* Win/Loss */}
              <span
                className="tabular-nums"
                style={{
                  textAlign: 'right',
                  fontSize: 12,
                  fontWeight: 600,
                  color: isWin ? '#22c55e' : isLoss ? '#ef4444' : '#9ca3af',
                }}
              >
                {isWin ? '+' : ''}
                {h.netBB.toFixed(2)}bb
              </span>
            </div>
          );
        })}
        {ordered.length > 500 && (
          <div style={{ padding: 10, textAlign: 'center', color: '#6b7280', fontSize: 11 }}>
            Showing latest 500 of {ordered.length.toLocaleString()} hands (use Filters or Hands tab to search all)
          </div>
        )}
      </div>
    </div>
  );
};
