import React, { useEffect, useMemo, useState } from 'react';
import { ParsedHand, Street } from '../types/poker';
import { CardBadge } from './CardBadge';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';

interface HandReplayerProps {
  hand: ParsedHand;
  onClose: () => void;
  onSaveNote: (handId: string, note: string) => void;
  onDeleteHand: (handId: string) => void;
}

const ChipStackIcon: React.FC<{ bb: number }> = ({ bb }) => {
  const count = bb > 8 ? 3 : bb > 2 ? 2 : 1;
  return (
    <svg width="18" height={12 + count * 4} viewBox={`0 0 18 ${12 + count * 4}`} style={{ display: 'block' }}>
      {Array.from({ length: count }).map((_, idx) => {
        const y = (count - 1 - idx) * 4 + 6;
        return (
          <g key={idx}>
            <ellipse cx="9" cy={y + 2} rx="7.5" ry="4" fill="#14532d" stroke="#22c55e" strokeWidth="1" />
            <ellipse cx="9" cy={y} rx="7.5" ry="4" fill="#22c55e" stroke="#86efac" strokeWidth="0.9" />
            <ellipse cx="9" cy={y} rx="4.2" ry="2.1" fill="none" stroke="#dcfce7" strokeWidth="0.7" strokeDasharray="2 1.5" />
          </g>
        );
      })}
    </svg>
  );
};

function fmtChipBB(v: number): string {
  if (v >= 10) return v.toFixed(1).replace(/\.0$/, '');
  return v.toFixed(2).replace(/\.?0+$/, '');
}

export const HandReplayer: React.FC<HandReplayerProps> = ({
  hand,
  onClose,
  onSaveNote,
  onDeleteHand,
}) => {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [note, setNote] = useState(hand.note || '');

  const { forcedPosts, actions } = useMemo(() => {
    const forced = hand.actions.filter(
      (a) => a.type === 'ante' || a.type === 'sb' || a.type === 'bb'
    );
    const decisions = hand.actions.filter(
      (a) => a.type !== 'ante' && a.type !== 'sb' && a.type !== 'bb'
    );
    return { forcedPosts: forced, actions: decisions };
  }, [hand]);

  const maxStep = actions.length;

  useEffect(() => {
    setStep(0);
    setPlaying(false);
    setNote(hand.note || '');
  }, [hand]);

  useEffect(() => {
    if (!playing) return;
    if (step >= maxStep) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => Math.min(maxStep, s + 1)), 650);
    return () => clearTimeout(t);
  }, [playing, step, maxStep]);

  const { currentStreet, potBB, playerStates, visibleBoard } = useMemo(() => {
    let st: Street = 'preflop';
    let pot = 0;
    const folded = new Set<string>();
    const lastAct = new Map<string, string>();
    const invested = new Map<string, number>();
    let streetBet = new Map<string, number>();

    // Always apply forced posts (ante / sb / bb) at Step 0
    for (const a of forcedPosts) {
      pot = a.potAfter;
      if (a.type === 'sb' || a.type === 'bb') {
        streetBet.set(a.player, (streetBet.get(a.player) || 0) + a.amount);
      }
      invested.set(a.player, (invested.get(a.player) || 0) + a.amount);
    }

    for (let i = 0; i < step; i++) {
      const a = actions[i];
      if (a.street !== st) {
        st = a.street;
        streetBet = new Map();
      }
      pot = a.potAfter;
      if (a.type === 'fold') {
        folded.add(a.player);
        lastAct.set(a.player, 'Fold');
      } else if (a.type === 'check') {
        lastAct.set(a.player, 'Check');
      } else if (a.type === 'call') {
        streetBet.set(a.player, (streetBet.get(a.player) || 0) + a.amount);
        lastAct.set(a.player, a.isAllIn ? 'All-In' : 'Call');
      } else if (a.type === 'bet') {
        streetBet.set(a.player, (streetBet.get(a.player) || 0) + a.amount);
        lastAct.set(a.player, a.isAllIn ? 'All-In' : 'Bet');
      } else if (a.type === 'raise') {
        streetBet.set(a.player, a.toAmount ?? (streetBet.get(a.player) || 0) + a.amount);
        lastAct.set(a.player, a.isAllIn ? 'All-In' : 'Raise');
      }
      invested.set(a.player, (invested.get(a.player) || 0) + a.amount);
    }

    const vb =
      st === 'preflop'
        ? []
        : st === 'flop'
        ? hand.board.slice(0, 3)
        : st === 'turn'
        ? hand.board.slice(0, 4)
        : hand.board;

    return {
      currentStreet: st,
      potBB: hand.bb > 0 ? pot / hand.bb : 0,
      playerStates: { folded, lastAct, invested, streetBet },
      visibleBoard: vb,
    };
  }, [step, forcedPosts, actions, hand]);

  // Rotate players so Hero is always at bottom center (6 o'clock)
  const seatPositions = useMemo(() => {
    const players = hand.players;
    const n = players.length;
    const heroIdx = Math.max(
      0,
      players.findIndex((p) => p.name === hand.heroName)
    );
    const rotated = [...players.slice(heroIdx), ...players.slice(0, heroIdx)];

    return rotated.map((p, idx) => {
      const angle = (idx / n) * Math.PI * 2 + Math.PI / 2;
      const x = 50 + 39 * Math.cos(angle);
      const y = 50 + 34 * Math.sin(angle);
      const chipX = 50 + (x - 50) * 0.58;
      const chipY = 50 + (y - 50) * 0.56;
      return { player: p, x, y, chipX, chipY };
    });
  }, [hand.players, hand.heroName]);

  const currentAction = step > 0 ? actions[step - 1] : null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.78)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: '#12141a',
          border: '1px solid #262b38',
          borderRadius: 10,
          width: 920,
          maxWidth: '95vw',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #1e222d',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#f3f4f6' }}>
              Hand #{hand.id} — {hand.tournamentName}
            </div>
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
              {hand.dateStr} | Blinds {hand.sb.toLocaleString()}/{hand.bb.toLocaleString()} (Ante {hand.ante.toLocaleString()}) | Hero: {hand.heroPos} ({hand.heroCombo}) | Net:{' '}
              <span style={{ color: hand.netBB >= 0 ? '#22c55e' : '#ef4444', fontWeight: 700 }}>
                {hand.netBB >= 0 ? '+' : ''}
                {hand.netBB.toFixed(2)}bb
              </span>
              {hand.isAllIn && (
                <span>
                  {' '}
                  | All-in EV:{' '}
                  <span style={{ color: '#eab308', fontWeight: 700 }}>
                    {hand.evBB >= 0 ? '+' : ''}
                    {hand.evBB.toFixed(2)}bb
                  </span>
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => {
                if (window.confirm(`Delete hand #${hand.id}?`)) {
                  onDeleteHand(hand.id);
                }
              }}
              style={{
                background: 'transparent',
                border: '1px solid #3f2228',
                color: '#ef4444',
                borderRadius: 6,
                padding: '5px 10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
              }}
              title="Delete hand"
            >
              <Trash2 size={14} />
              Delete
            </button>
            <button
              onClick={() => setShowRaw((r) => !r)}
              style={{
                background: showRaw ? '#222631' : 'transparent',
                border: '1px solid #2b303e',
                color: '#d1d5db',
                borderRadius: 6,
                padding: '5px 10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
              }}
            >
              <FileText size={14} />
              Raw Text
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#9ca3af',
                cursor: 'pointer',
                padding: 4,
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        {showRaw ? (
          <pre
            style={{
              flex: 1,
              margin: 0,
              padding: 16,
              overflowY: 'auto',
              fontSize: 12,
              lineHeight: 1.5,
              color: '#d1d5db',
              backgroundColor: '#0b0c10',
              fontFamily: 'Consolas, Monaco, monospace',
            }}
          >
            {hand.rawText}
          </pre>
        ) : (
          <div style={{ padding: 16, flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Minimalist GTO Wizard Poker Table */}
            <div
              style={{
                position: 'relative',
                height: 390,
                backgroundColor: '#0e1014',
                borderRadius: 10,
                border: '1px solid #1e222d',
                overflow: 'hidden',
              }}
            >
              {/* Thin dark oval */}
              <div
                style={{
                  position: 'absolute',
                  left: '13%',
                  right: '13%',
                  top: '17%',
                  bottom: '17%',
                  borderRadius: '999px',
                  backgroundColor: '#12141a',
                  border: '1.5px solid #272c38',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="tabular-nums" style={{ fontSize: 14, fontWeight: 700, color: '#f3f4f6' }}>
                    {potBB.toFixed(1)}bb
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>
                    {currentStreet}
                  </span>
                </div>

                {visibleBoard.length > 0 && (
                  <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    {visibleBoard.map((c, idx) => (
                      <CardBadge key={idx} card={c} size="md" />
                    ))}
                  </div>
                )}
              </div>

              {/* In-front Bet Chips */}
              {seatPositions.map(({ player, chipX, chipY }) => {
                const betChips = playerStates.streetBet.get(player.name) || 0;
                if (betChips <= 0 || !hand.bb) return null;
                const betBB = betChips / hand.bb;
                return (
                  <div
                    key={`chip-${player.seat}`}
                    style={{
                      position: 'absolute',
                      left: `${chipX}%`,
                      top: `${chipY}%`,
                      transform: 'translate(-50%, -50%)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 2,
                      pointerEvents: 'none',
                      zIndex: 3,
                    }}
                  >
                    <ChipStackIcon bb={betBB} />
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#f3f4f6',
                        textShadow: '0 1px 3px rgba(0,0,0,0.9)',
                      }}
                    >
                      {fmtChipBB(betBB)}
                    </span>
                  </div>
                );
              })}

              {/* Circular Seats */}
              {seatPositions.map(({ player, x, y }) => {
                const isHero = player.name === hand.heroName;
                const isFolded = playerStates.folded.has(player.name);
                const actText = playerStates.lastAct.get(player.name);
                const isActive = currentAction?.player === player.name;
                const stackBB = Math.max(
                  0,
                  (player.chips - (playerStates.invested.get(player.name) || 0)) / (hand.bb || 1)
                );

                return (
                  <div
                    key={player.seat}
                    style={{
                      position: 'absolute',
                      left: `${x}%`,
                      top: `${y}%`,
                      transform: 'translate(-50%, -50%)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      opacity: isFolded ? 0.32 : 1,
                      zIndex: isHero ? 5 : 4,
                    }}
                  >
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 5 }}>
                      {/* Dealer Button */}
                      {player.seat === hand.buttonSeat && (
                        <span
                          style={{
                            position: 'absolute',
                            top: -2,
                            left: -6,
                            backgroundColor: '#f3f4f6',
                            color: '#0b0c10',
                            fontWeight: 800,
                            borderRadius: '50%',
                            width: 17,
                            height: 17,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 10,
                            boxShadow: '0 2px 6px rgba(0,0,0,0.6)',
                            zIndex: 6,
                          }}
                        >
                          D
                        </span>
                      )}

                      {/* Circular Avatar / Stack */}
                      <div
                        style={{
                          width: 58,
                          height: 58,
                          borderRadius: '50%',
                          backgroundColor: isHero ? '#171b22' : '#1a1d25',
                          border: isHero
                            ? '2px solid #4ade80'
                            : isActive
                            ? '2px solid #eab308'
                            : '1.5px solid #2e3444',
                          boxShadow: isHero
                            ? '0 0 16px rgba(74, 222, 128, 0.35)'
                            : '0 4px 12px rgba(0,0,0,0.45)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          lineHeight: 1.15,
                        }}
                      >
                        <span style={{ fontSize: 11, fontWeight: 700, color: isHero ? '#f3f4f6' : '#d1d5db' }}>
                          {player.position}
                        </span>
                        <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 700, color: '#f3f4f6', marginTop: 1 }}>
                          {stackBB.toFixed(1)}
                        </span>
                      </div>

                      {/* Cards next to seat */}
                      {!isFolded && (
                        player.cards && (isHero || step === maxStep) ? (
                          <div style={{ display: 'flex', gap: 2 }}>
                            <CardBadge card={player.cards[0]} size="md" />
                            <CardBadge card={player.cards[1]} size="md" />
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: 2 }}>
                            <span style={cardBackStyle} />
                            <span style={cardBackStyle} />
                          </div>
                        )
                      )}
                    </div>

                    {/* Player Name / Action Tag */}
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: 0.4,
                        color: actText ? '#eab308' : isHero ? '#9ca3af' : '#6b7280',
                        textTransform: 'uppercase',
                      }}
                    >
                      {actText ? actText : isHero ? 'HERO' : player.name}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Playback Controls */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button style={ctrlBtn} onClick={() => { setPlaying(false); setStep(0); }} title="Start">
                  <SkipBack size={15} />
                </button>
                <button style={ctrlBtn} onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }} title="Previous">
                  <ChevronLeft size={16} />
                </button>
                <button
                  style={{ ...ctrlBtn, backgroundColor: '#22c55e', color: '#052e16', border: 'none' }}
                  onClick={() => setPlaying((p) => !p)}
                  title="Play / Pause"
                >
                  {playing ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <button style={ctrlBtn} onClick={() => { setPlaying(false); setStep((s) => Math.min(maxStep, s + 1)); }} title="Next">
                  <ChevronRight size={16} />
                </button>
                <button style={ctrlBtn} onClick={() => { setPlaying(false); setStep(maxStep); }} title="Showdown / End">
                  <SkipForward size={15} />
                </button>
                <span className="tabular-nums" style={{ marginLeft: 8, fontSize: 12, color: '#9ca3af' }}>
                  Step {step} / {maxStep}
                </span>
              </div>

              {/* Note Input */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, maxWidth: 420 }}>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Add hand note..."
                  style={{
                    flex: 1,
                    backgroundColor: '#0b0c10',
                    border: '1px solid #262b38',
                    borderRadius: 6,
                    padding: '6px 10px',
                    color: '#e5e7eb',
                    fontSize: 12,
                  }}
                />
                <button
                  onClick={() => onSaveNote(hand.id, note)}
                  style={{
                    backgroundColor: '#1f232e',
                    border: '1px solid #303647',
                    color: '#e5e7eb',
                    borderRadius: 6,
                    padding: '6px 12px',
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Save Note
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const cardBackStyle: React.CSSProperties = {
  width: 20,
  height: 28,
  borderRadius: 4,
  backgroundColor: '#1f232d',
  border: '1px solid #2f3545',
  display: 'inline-block',
};

const ctrlBtn: React.CSSProperties = {
  backgroundColor: '#191c24',
  border: '1px solid #2a303d',
  color: '#e5e7eb',
  borderRadius: 6,
  padding: '6px 10px',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};
