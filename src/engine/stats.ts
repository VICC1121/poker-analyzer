import {
  BreakdownRow,
  FilterState,
  ParsedHand,
  Position,
  PotType,
} from '../types/poker';

export const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];

export const ALL_POSITIONS: Position[] = [
  'UTG',
  'UTG+1',
  'UTG+2',
  'LJ',
  'HJ',
  'CO',
  'BTN',
  'SB',
  'BB',
];

export const ALL_POT_TYPES: PotType[] = ['Limped', 'SRP', '3BP', '4BP+'];

export function filterHands(hands: ParsedHand[], f: FilterState): ParsedHand[] {
  return hands.filter((h) => {
    if (f.gameType !== 'All' && h.gameType !== f.gameType) return false;
    if (f.dateFrom && h.dateStr.slice(0, 10) < f.dateFrom) return false;
    if (f.dateTo && h.dateStr.slice(0, 10) > f.dateTo) return false;
    if (f.positions.length > 0 && !f.positions.includes(h.heroPos)) return false;
    if (f.potTypes.length > 0 && !f.potTypes.includes(h.potType)) return false;
    if (f.buyIns.length > 0 && !f.buyIns.includes(h.buyIn)) return false;
    if (f.months.length > 0 && !f.months.includes(h.monthStr)) return false;
    if (f.combo && h.heroCombo !== f.combo) return false;
    if (f.streetAction === 'Saw Flop' && h.board.length < 3) return false;
    if (f.streetAction === 'All-In' && !h.isAllIn) return false;
    if (f.streetAction === 'Showdown' && !h.wentToShowdown) return false;
    if (f.streetAction === '3-Bet+' && h.potType !== '3BP' && h.potType !== '4BP+') return false;
    if (f.search) {
      const q = f.search.toLowerCase();
      const hit =
        h.id.toLowerCase().includes(q) ||
        h.tournamentName.toLowerCase().includes(q) ||
        h.heroCombo.toLowerCase().includes(q) ||
        h.heroPos.toLowerCase().includes(q) ||
        (h.note || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });
}

export interface GraphPoint {
  index: number;
  handId: string;
  winLoss: number;
  allInEv: number;
  wonWithSd: number;
  wonWithoutSd: number;
}

export interface GraphSummary {
  points: GraphPoint[];
  totalWinLoss: number;
  totalEv: number;
  totalSd: number;
  totalNsd: number;
}

export function buildGraphSeries(hands: ParsedHand[]): GraphSummary {
  let wl = 0;
  let ev = 0;
  let sd = 0;
  let nsd = 0;
  const rawPoints: GraphPoint[] = [];

  for (let i = 0; i < hands.length; i++) {
    const h = hands[i];
    wl += h.netBB;
    ev += h.evBB;
    sd += h.sdBB;
    nsd += h.nsdBB;
    rawPoints.push({
      index: i + 1,
      handId: h.id,
      winLoss: wl,
      allInEv: ev,
      wonWithSd: sd,
      wonWithoutSd: nsd,
    });
  }

  // Downsample to max 600 points for smooth rendering if huge dataset
  let points = rawPoints;
  if (rawPoints.length > 600) {
    const step = rawPoints.length / 600;
    const sampled: GraphPoint[] = [];
    for (let i = 0; i < 600; i++) {
      sampled.push(rawPoints[Math.floor(i * step)]);
    }
    sampled[sampled.length - 1] = rawPoints[rawPoints.length - 1];
    points = sampled;
  }

  return {
    points,
    totalWinLoss: wl,
    totalEv: ev,
    totalSd: sd,
    totalNsd: nsd,
  };
}

export type BreakdownTab = 'Position' | 'Pot Type' | 'Buy-In' | 'Month';

export function buildBreakdown(
  hands: ParsedHand[],
  tab: BreakdownTab
): BreakdownRow[] {
  const map = new Map<string, { hands: number; bb: number; ev: number }>();

  for (const h of hands) {
    const key =
      tab === 'Position'
        ? h.heroPos
        : tab === 'Pot Type'
        ? h.potType
        : tab === 'Buy-In'
        ? h.buyIn
        : h.monthStr;
    const cur = map.get(key) || { hands: 0, bb: 0, ev: 0 };
    cur.hands += 1;
    cur.bb += h.netBB;
    cur.ev += h.evBB;
    map.set(key, cur);
  }

  const orderList: string[] =
    tab === 'Position'
      ? ALL_POSITIONS
      : tab === 'Pot Type'
      ? ALL_POT_TYPES
      : Array.from(map.keys()).sort();

  const rows: BreakdownRow[] = [];
  for (const key of orderList) {
    const v = map.get(key);
    if (!v) continue;
    rows.push({
      key,
      hands: v.hands,
      bbWon: v.bb,
      evBB: v.ev,
      bb100: v.hands > 0 ? (v.bb / v.hands) * 100 : 0,
      evBB100: v.hands > 0 ? (v.ev / v.hands) * 100 : 0,
    });
  }
  return rows;
}

export interface HeatmapCell {
  combo: string;
  hands: number;
  bbWon: number;
  evBB: number;
}

export function buildHeatmap(hands: ParsedHand[]): Map<string, HeatmapCell> {
  const map = new Map<string, HeatmapCell>();
  for (const h of hands) {
    const cur = map.get(h.heroCombo) || {
      combo: h.heroCombo,
      hands: 0,
      bbWon: 0,
      evBB: 0,
    };
    cur.hands += 1;
    cur.bbWon += h.netBB;
    cur.evBB += h.evBB;
    map.set(h.heroCombo, cur);
  }
  return map;
}

export function getComboAt(row: number, col: number): string {
  const r1 = RANKS[row];
  const r2 = RANKS[col];
  if (row === col) return `${r1}${r2}`;
  if (row < col) return `${r1}${r2}s`;
  return `${r2}${r1}o`;
}

export interface ActionToken {
  code: 'F' | 'X' | 'C' | 'B' | 'R';
  isHero: boolean;
}

export interface StreetSequences {
  preflop: ActionToken[];
  flop: ActionToken[];
  turn: ActionToken[];
  river: ActionToken[];
}

export function getStreetSequences(hand: ParsedHand): StreetSequences {
  const seq: StreetSequences = { preflop: [], flop: [], turn: [], river: [] };
  for (const a of hand.actions) {
    let code: ActionToken['code'] | null = null;
    if (a.type === 'fold') code = 'F';
    else if (a.type === 'check') code = 'X';
    else if (a.type === 'call') code = 'C';
    else if (a.type === 'bet') code = 'B';
    else if (a.type === 'raise') code = 'R';
    if (!code) continue;
    seq[a.street].push({ code, isHero: a.player === hand.heroName });
  }
  return seq;
}

export function getHandPotBB(hand: ParsedHand): number {
  const totalCollected = hand.players.reduce((s, p) => s + p.collected, 0);
  const lastPot = hand.actions.length > 0 ? hand.actions[hand.actions.length - 1].potAfter : 0;
  const potChips = Math.max(totalCollected, lastPot);
  return hand.bb > 0 ? potChips / hand.bb : 0;
}

