import { ParsedHand, Position, PotType } from '../types/poker';
import { toCanonicalCombo } from './natural8Parser';

const SUITS = ['s', 'h', 'd', 'c'];
const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
const POSITIONS: Position[] = ['UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const POT_TYPES: PotType[] = ['Limped', 'SRP', '3BP', '4BP+'];
const BUY_INS = ['$3.20', '$5', '$10.80', '$15'];

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateDemoHands(count = 240): ParsedHand[] {
  const rand = seededRandom(20261217);
  const hands: ParsedHand[] = [];
  const baseTime = new Date('2026-12-10T14:00:00').getTime();

  for (let i = 0; i < count; i++) {
    // Pick 2 distinct hero cards
    const r1 = Math.floor(rand() * 13);
    const s1 = Math.floor(rand() * 4);
    let r2 = Math.floor(rand() * 13);
    let s2 = Math.floor(rand() * 4);
    if (r1 === r2 && s1 === s2) s2 = (s2 + 1) % 4;
    const c1 = `${RANKS[r1]}${SUITS[s1]}`;
    const c2 = `${RANKS[r2]}${SUITS[s2]}`;
    const combo = toCanonicalCombo(c1, c2);

    const pos = POSITIONS[Math.floor(rand() * POSITIONS.length)];
    const potType = POT_TYPES[Math.floor(rand() * 10) < 1 ? 0 : Math.floor(rand() * 10) < 7 ? 1 : Math.floor(rand() * 10) < 9 ? 2 : 3];
    const buyIn = BUY_INS[Math.floor(rand() * BUY_INS.length)];

    // Generate realistic outcome biased slightly by card strength
    const strength = (13 - r1) + (13 - r2) + (r1 === r2 ? 8 : 0) + (s1 === s2 ? 2 : 0);
    const roll = rand();
    const wentToShowdown = roll > 0.72;
    const isAllIn = roll > 0.88;

    let netBB = 0;
    let evBB = 0;
    if (!wentToShowdown) {
      // Small blind/ante losses or small steals
      netBB = rand() > 0.68 ? +(1.5 + rand() * 4.5).toFixed(2) : -(0.12 + rand() * 2.2);
      evBB = netBB;
    } else {
      const won = rand() < 0.42 + strength * 0.012;
      const potSize = isAllIn ? 18 + rand() * 45 : 6 + rand() * 18;
      netBB = won ? +potSize.toFixed(2) : -+(potSize * 0.85).toFixed(2);
      evBB = isAllIn ? +(netBB * 0.65 + (won ? -4 : 6) + (rand() - 0.5) * 8).toFixed(2) : netBB;
    }

    const boardLen = !wentToShowdown && rand() < 0.55 ? 0 : rand() < 0.2 ? 3 : rand() < 0.4 ? 4 : 5;
    const used = new Set([c1, c2]);
    const board: string[] = [];
    while (board.length < boardLen) {
      const bc = `${RANKS[Math.floor(rand() * 13)]}${SUITS[Math.floor(rand() * 4)]}`;
      if (!used.has(bc)) {
        used.add(bc);
        board.push(bc);
      }
    }

    const ts = baseTime + i * 185_000;
    const d = new Date(ts);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    const bb = 1000;
    const sb = 500;
    const ante = 125;

    hands.push({
      id: `DEMO${100001 + i}`,
      tournamentId: '9990001',
      tournamentName: `Daily Hyper ${buyIn}`,
      buyIn,
      gameType: 'Tournament',
      timestamp: ts,
      dateStr,
      monthStr: dateStr.slice(0, 7),
      sb,
      bb,
      ante,
      tableName: '1',
      maxSeats: 8,
      buttonSeat: 1,
      players: [
        { seat: 1, name: 'Villain1', chips: 25000, position: 'BTN', invested: 1000, collected: netBB < 0 ? 2000 : 0 },
        { seat: 2, name: 'Hero', chips: 22000, position: pos, cards: [c1, c2], invested: Math.max(125, Math.round(Math.abs(netBB) * bb * 0.5)), collected: netBB > 0 ? Math.round(netBB * bb) : 0 },
        { seat: 3, name: 'Villain2', chips: 31000, position: 'BB', invested: 1000, collected: 0 },
      ],
      heroName: 'Hero',
      heroPos: pos,
      heroCards: [c1, c2],
      heroCombo: combo,
      board,
      actions: [
        { player: 'Hero', position: pos, street: 'preflop', type: 'raise', amount: 2200, toAmount: 2200, potAfter: 3825 },
        ...(board.length >= 3
          ? [{ player: 'Hero', position: pos, street: 'flop' as const, type: 'bet' as const, amount: 1800, isAllIn, potAfter: 7425 }]
          : []),
      ],
      potType,
      wentToShowdown,
      isAllIn,
      heroInvested: Math.abs(netBB) * bb,
      heroCollected: netBB > 0 ? netBB * bb : 0,
      netChips: netBB * bb,
      netBB: +netBB.toFixed(2),
      evBB: +evBB.toFixed(2),
      sdBB: wentToShowdown ? +netBB.toFixed(2) : 0,
      nsdBB: wentToShowdown ? 0 : +netBB.toFixed(2),
      rawText: `Demo Hand #DEMO${100001 + i} (${pos} | ${combo} | ${netBB >= 0 ? '+' : ''}${netBB.toFixed(2)}bb)`,
    });
  }

  return hands;
}
