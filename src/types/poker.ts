export type Street = 'preflop' | 'flop' | 'turn' | 'river';

export type PotType = 'Limped' | 'SRP' | '3BP' | '4BP+';

export type Position =
  | 'UTG'
  | 'UTG+1'
  | 'UTG+2'
  | 'LJ'
  | 'HJ'
  | 'CO'
  | 'BTN'
  | 'SB'
  | 'BB';

export interface HandAction {
  player: string;
  position: Position;
  street: Street;
  type: 'ante' | 'sb' | 'bb' | 'fold' | 'check' | 'call' | 'bet' | 'raise';
  amount: number;
  toAmount?: number;
  isAllIn?: boolean;
  potAfter: number;
}

export interface PlayerSeat {
  seat: number;
  name: string;
  chips: number;
  position: Position;
  cards?: [string, string];
  invested: number;
  collected: number;
}

export interface ParsedHand {
  id: string;
  tournamentId?: string;
  tournamentName: string;
  buyIn: string;
  gameType: 'Tournament' | 'Cash';
  timestamp: number;
  dateStr: string;
  monthStr: string;
  sb: number;
  bb: number;
  ante: number;
  tableName: string;
  maxSeats: number;
  buttonSeat: number;
  players: PlayerSeat[];
  heroName: string;
  heroPos: Position;
  heroCards: [string, string];
  heroCombo: string;
  board: string[];
  actions: HandAction[];
  potType: PotType;
  wentToShowdown: boolean;
  isAllIn: boolean;
  allInStreet?: Street;
  heroInvested: number;
  heroCollected: number;
  netChips: number;
  netBB: number;
  evBB: number;
  sdBB: number;
  nsdBB: number;
  note?: string;
  rawText: string;
}

export interface FilterState {
  gameType: 'All' | 'Tournament' | 'Cash';
  dateFrom: string;
  dateTo: string;
  positions: Position[];
  potTypes: PotType[];
  buyIns: string[];
  months: string[];
  combo: string | null;
  search: string;
  streetAction: 'All' | 'Saw Flop' | 'All-In' | 'Showdown' | '3-Bet+';
}

export interface BreakdownRow {
  key: string;
  hands: number;
  bbWon: number;
  evBB: number;
  bb100: number;
  evBB100: number;
}
