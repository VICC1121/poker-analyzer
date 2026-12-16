import React from 'react';

interface CardBadgeProps {
  card: string;
  size?: 'sm' | 'md' | 'lg';
}

const SUIT_STYLES: Record<string, { bg: string; border: string; text: string; symbol: string }> = {
  s: { bg: 'linear-gradient(180deg, #2d3342, #1c202b)', border: '#475569', text: '#f8fafc', symbol: '♠' },
  h: { bg: 'linear-gradient(180deg, #b91c1c, #7f1d1d)', border: '#ef4444', text: '#fef2f2', symbol: '♥' },
  d: { bg: 'linear-gradient(180deg, #1d4ed8, #1e3a8a)', border: '#3b82f6', text: '#eff6ff', symbol: '♦' },
  c: { bg: 'linear-gradient(180deg, #15803d, #14532d)', border: '#22c55e', text: '#f0fdf4', symbol: '♣' },
};

export const CardBadge: React.FC<CardBadgeProps> = ({ card, size = 'sm' }) => {
  if (!card || card.length < 2) return null;
  const rank = card[0].toUpperCase();
  const suit = card[1].toLowerCase();
  const st = SUIT_STYLES[suit] || SUIT_STYLES.s;

  const dims =
    size === 'sm'
      ? { width: 22, height: 28, fontSize: 10, suitSize: 9 }
      : size === 'md'
      ? { width: 30, height: 40, fontSize: 13, suitSize: 11 }
      : { width: 38, height: 50, fontSize: 16, suitSize: 13 };

  return (
    <span
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: dims.width,
        height: dims.height,
        background: st.bg,
        border: `1px solid ${st.border}`,
        color: st.text,
        borderRadius: 4,
        fontWeight: 700,
        lineHeight: 1.02,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 2px 4px rgba(0,0,0,0.4)',
        userSelect: 'none',
        flexShrink: 0,
      }}
      title={card}
    >
      <span style={{ fontSize: dims.fontSize }}>{rank}</span>
      <span style={{ fontSize: dims.suitSize, opacity: 0.92 }}>{st.symbol}</span>
    </span>
  );
};
