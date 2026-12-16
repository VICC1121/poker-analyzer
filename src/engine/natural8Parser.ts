import {
  HandAction,
  ParsedHand,
  PlayerSeat,
  Position,
  PotType,
  Street,
} from '../types/poker';
import { computeEquities } from './equity';

const POSITIONS_BY_COUNT: Record<number, Position[]> = {
  2: ['BTN', 'BB'],
  3: ['BTN', 'SB', 'BB'],
  4: ['BTN', 'SB', 'BB', 'CO'],
  5: ['BTN', 'SB', 'BB', 'HJ', 'CO'],
  6: ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'],
  7: ['BTN', 'SB', 'BB', 'UTG', 'LJ', 'HJ', 'CO'],
  8: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'LJ', 'HJ', 'CO'],
  9: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'UTG+2', 'LJ', 'HJ', 'CO'],
};

const RANK_ORDER = 'AKQJT98765432';

export function toCanonicalCombo(c1: string, c2: string): string {
  if (!c1 || !c2) return '??';
  const r1 = c1[0].toUpperCase();
  const s1 = c1[1].toLowerCase();
  const r2 = c2[0].toUpperCase();
  const s2 = c2[1].toLowerCase();
  const i1 = RANK_ORDER.indexOf(r1);
  const i2 = RANK_ORDER.indexOf(r2);
  if (i1 === i2) return `${r1}${r2}`;
  const high = i1 < i2 ? r1 : r2;
  const low = i1 < i2 ? r2 : r1;
  return `${high}${low}${s1 === s2 ? 's' : 'o'}`;
}

function parseNum(s: string | undefined): number {
  if (!s) return 0;
  return Number(s.replace(/,/g, '')) || 0;
}

function extractBuyIn(name: string): string {
  const m = name.match(/\$[\d,.]+/);
  return m ? m[0] : 'Other';
}

export function parseNatural8Text(raw: string): ParsedHand[] {
  const blocks = raw
    .split(/(?=Poker Hand #)/g)
    .map((b) => b.trim())
    .filter((b) => b.startsWith('Poker Hand #'));

  const hands: ParsedHand[] = [];
  for (const block of blocks) {
    try {
      const h = parseSingleHand(block);
      if (h) hands.push(h);
    } catch {
      // Skip malformed hand blocks gracefully
    }
  }
  // Sort chronologically (oldest first)
  hands.sort((a, b) => a.timestamp - b.timestamp);
  return hands;
}

function parseSingleHand(block: string): ParsedHand | null {
  const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 5) return null;

  const header = lines[0];
  let id = '';
  let tournamentId: string | undefined;
  let tournamentName = 'Cash Game';
  let gameType: 'Tournament' | 'Cash' = 'Tournament';
  let sb = 0;
  let bb = 1;
  let ante = 0;
  let dateRaw = '';

  const tmMatch = header.match(
    /^Poker Hand #([A-Z0-9]+): Tournament #(\d+),\s*(.+?)\s+Hold'em No Limit - Level\d+\(([\d,]+)\/([\d,]+)(?:\(([\d,]+)\))?\) - (\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})/
  );
  if (tmMatch) {
    id = tmMatch[1];
    tournamentId = tmMatch[2];
    tournamentName = tmMatch[3].trim();
    sb = parseNum(tmMatch[4]);
    bb = parseNum(tmMatch[5]);
    ante = parseNum(tmMatch[6]);
    dateRaw = tmMatch[7];
  } else {
    const cashMatch = header.match(
      /^Poker Hand #([A-Z0-9]+):\s*(.+?)\s*\(\$?([\d.,]+)\/\$?([\d.,]+)\)\s*-\s*(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})/
    );
    if (!cashMatch) return null;
    id = cashMatch[1];
    gameType = 'Cash';
    tournamentName = cashMatch[2].trim();
    sb = parseNum(cashMatch[3]);
    bb = parseNum(cashMatch[4]);
    dateRaw = cashMatch[5];
  }

  const dateStr = dateRaw.replace(/\//g, '-');
  const monthStr = dateStr.slice(0, 7);
  const timestamp = new Date(dateStr.replace(' ', 'T')).getTime() || Date.now();
  const buyIn = gameType === 'Tournament' ? extractBuyIn(tournamentName) : `$${bb}`;

  let tableName = '';
  let maxSeats = 6;
  let buttonSeat = 1;
  const seatMap = new Map<number, { seat: number; name: string; chips: number }>();

  let lineIdx = 1;
  if (lines[lineIdx]?.startsWith('Table ')) {
    const tblMatch = lines[lineIdx].match(/^Table '([^']+)'\s+(\d+)-max\s+Seat #(\d+) is the button/);
    if (tblMatch) {
      tableName = tblMatch[1];
      maxSeats = Number(tblMatch[2]);
      buttonSeat = Number(tblMatch[3]);
    }
    lineIdx++;
  }

  while (lineIdx < lines.length && lines[lineIdx].startsWith('Seat ')) {
    const sm = lines[lineIdx].match(/^Seat (\d+): (.+?) \(([\d,.]+) in chips\)/);
    if (sm) {
      seatMap.set(Number(sm[1]), {
        seat: Number(sm[1]),
        name: sm[2].trim(),
        chips: parseNum(sm[3]),
      });
    }
    lineIdx++;
  }

  const sortedSeats = Array.from(seatMap.values()).sort((a, b) => a.seat - b.seat);
  if (sortedSeats.length < 2) return null;

  const btnIdx = Math.max(
    0,
    sortedSeats.findIndex((s) => s.seat === buttonSeat)
  );
  const rotated = [
    ...sortedSeats.slice(btnIdx),
    ...sortedSeats.slice(0, btnIdx),
  ];
  const posList = POSITIONS_BY_COUNT[rotated.length] || POSITIONS_BY_COUNT[9];

  const playerSeatMap = new Map<string, PlayerSeat>();
  rotated.forEach((s, idx) => {
    playerSeatMap.set(s.name, {
      seat: s.seat,
      name: s.name,
      chips: s.chips,
      position: posList[idx] || 'UTG',
      invested: 0,
      collected: 0,
    });
  });

  let heroName = 'Hero';
  let heroCards: [string, string] = ['As', 'Ah'];
  let street: Street = 'preflop';
  let pot = 0;
  let streetInvested = new Map<string, number>();
  const actions: HandAction[] = [];
  const board: string[] = [];
  let preflopRaises = 0;
  let wentToShowdown = false;
  let heroFolded = false;
  let anyAllIn = false;
  let allInStreet: Street | undefined;
  let boardAtAllIn: string[] = [];

  for (; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];

    if (line.startsWith('*** HOLE CARDS ***')) {
      street = 'preflop';
      continue;
    }
    if (line.startsWith('*** FLOP ***')) {
      street = 'flop';
      streetInvested = new Map();
      const fm = line.match(/\[([^\]]+)\]/);
      if (fm) {
        board.push(...fm[1].trim().split(/\s+/));
      }
      continue;
    }
    if (line.startsWith('*** TURN ***')) {
      street = 'turn';
      streetInvested = new Map();
      const matches = [...line.matchAll(/\[([^\]]+)\]/g)];
      if (matches.length >= 2) {
        board.push(matches[1][1].trim());
      }
      continue;
    }
    if (line.startsWith('*** RIVER ***')) {
      street = 'river';
      streetInvested = new Map();
      const matches = [...line.matchAll(/\[([^\]]+)\]/g)];
      if (matches.length >= 2) {
        board.push(matches[1][1].trim());
      }
      continue;
    }
    if (line.startsWith('*** SHOWDOWN ***')) {
      wentToShowdown = true;
      continue;
    }
    if (line.startsWith('*** SUMMARY ***')) {
      break;
    }

    // Dealt to Hero [Kc 3d]
    const dealtMatch = line.match(/^Dealt to (.+?)\s+\[([^\]]+)\]/);
    if (dealtMatch) {
      heroName = dealtMatch[1].trim();
      const cards = dealtMatch[2].trim().split(/\s+/);
      if (cards.length === 2) {
        heroCards = [cards[0], cards[1]];
        const ps = playerSeatMap.get(heroName);
        if (ps) ps.cards = heroCards;
      }
      continue;
    }
    if (line.startsWith('Dealt to ')) continue;

    // Uncalled bet
    const uncalledMatch = line.match(/^Uncalled bet \(([\d,.]+)\) returned to (.+)$/);
    if (uncalledMatch) {
      const amt = parseNum(uncalledMatch[1]);
      const pName = uncalledMatch[2].trim();
      const ps = playerSeatMap.get(pName);
      if (ps) {
        ps.invested = Math.max(0, ps.invested - amt);
        pot = Math.max(0, pot - amt);
      }
      continue;
    }

    // Collected
    const colMatch = line.match(/^(.+?) collected ([\d,.]+) from pot/);
    if (colMatch) {
      const pName = colMatch[1].trim();
      const amt = parseNum(colMatch[2]);
      const ps = playerSeatMap.get(pName);
      if (ps) ps.collected += amt;
      continue;
    }

    // Shows
    const showMatch = line.match(/^(.+?): shows \[([^\]]+)\]/);
    if (showMatch) {
      const pName = showMatch[1].trim();
      const cards = showMatch[2].trim().split(/\s+/);
      const ps = playerSeatMap.get(pName);
      if (ps && cards.length === 2) {
        ps.cards = [cards[0], cards[1]];
      }
      continue;
    }

    // Player actions
    const colonIdx = line.indexOf(': ');
    if (colonIdx > 0) {
      const pName = line.slice(0, colonIdx).trim();
      const rest = line.slice(colonIdx + 2).trim();
      const ps = playerSeatMap.get(pName);
      if (!ps) continue;

      const isAllIn = rest.includes('and is all-in');

      if (rest.startsWith('posts the ante ')) {
        const amt = parseNum(rest.replace('posts the ante ', ''));
        ps.invested += amt;
        pot += amt;
        actions.push({ player: pName, position: ps.position, street, type: 'ante', amount: amt, potAfter: pot });
      } else if (rest.startsWith('posts small blind ')) {
        const amt = parseNum(rest.replace('posts small blind ', ''));
        ps.invested += amt;
        streetInvested.set(pName, (streetInvested.get(pName) || 0) + amt);
        pot += amt;
        actions.push({ player: pName, position: ps.position, street, type: 'sb', amount: amt, potAfter: pot });
      } else if (rest.startsWith('posts big blind ')) {
        const amt = parseNum(rest.replace('posts big blind ', ''));
        ps.invested += amt;
        streetInvested.set(pName, (streetInvested.get(pName) || 0) + amt);
        pot += amt;
        actions.push({ player: pName, position: ps.position, street, type: 'bb', amount: amt, potAfter: pot });
      } else if (rest.startsWith('folds')) {
        if (pName === heroName) heroFolded = true;
        actions.push({ player: pName, position: ps.position, street, type: 'fold', amount: 0, potAfter: pot });
      } else if (rest.startsWith('checks')) {
        actions.push({ player: pName, position: ps.position, street, type: 'check', amount: 0, potAfter: pot });
      } else if (rest.startsWith('calls ')) {
        const m = rest.match(/^calls ([\d,.]+)/);
        const amt = parseNum(m?.[1]);
        ps.invested += amt;
        streetInvested.set(pName, (streetInvested.get(pName) || 0) + amt);
        pot += amt;
        if (isAllIn) {
          anyAllIn = true;
          if (!allInStreet) {
            allInStreet = street;
            boardAtAllIn = [...board];
          }
        }
        actions.push({ player: pName, position: ps.position, street, type: 'call', amount: amt, isAllIn, potAfter: pot });
      } else if (rest.startsWith('bets ')) {
        const m = rest.match(/^bets ([\d,.]+)/);
        const amt = parseNum(m?.[1]);
        ps.invested += amt;
        streetInvested.set(pName, (streetInvested.get(pName) || 0) + amt);
        pot += amt;
        if (isAllIn) {
          anyAllIn = true;
          if (!allInStreet) {
            allInStreet = street;
            boardAtAllIn = [...board];
          }
        }
        actions.push({ player: pName, position: ps.position, street, type: 'bet', amount: amt, isAllIn, potAfter: pot });
      } else if (rest.startsWith('raises ')) {
        const m = rest.match(/^raises ([\d,.]+) to ([\d,.]+)/);
        const toAmt = parseNum(m?.[2]);
        const prev = streetInvested.get(pName) || 0;
        const delta = Math.max(0, toAmt - prev);
        ps.invested += delta;
        streetInvested.set(pName, toAmt);
        pot += delta;
        if (street === 'preflop') preflopRaises++;
        if (isAllIn) {
          anyAllIn = true;
          if (!allInStreet) {
            allInStreet = street;
            boardAtAllIn = [...board];
          }
        }
        actions.push({ player: pName, position: ps.position, street, type: 'raise', amount: delta, toAmount: toAmt, isAllIn, potAfter: pot });
      }
    }
  }

  const players = Array.from(playerSeatMap.values());
  const heroSeat = playerSeatMap.get(heroName);
  if (!heroSeat) return null;

  const potType: PotType =
    preflopRaises === 0 ? 'Limped' : preflopRaises === 1 ? 'SRP' : preflopRaises === 2 ? '3BP' : '4BP+';

  const netChips = heroSeat.collected - heroSeat.invested;
  const netBB = bb > 0 ? netChips / bb : 0;

  // All-in EV calculation
  let evBB = netBB;
  const heroWentToShowdown = wentToShowdown && !heroFolded;
  if (heroWentToShowdown && anyAllIn && allInStreet && allInStreet !== 'river') {
    const showdownPlayers = players.filter((p) => p.cards && p.collected >= 0 && (p.name === heroName || p.invested > 0));
    if (showdownPlayers.length >= 2) {
      const heroIdx = showdownPlayers.findIndex((p) => p.name === heroName);
      if (heroIdx >= 0) {
        const equities = computeEquities(
          showdownPlayers.map((p) => p.cards!),
          boardAtAllIn
        );
        // Eligible main pot for Hero (capped at heroSeat.invested per opponent)
        const eligiblePot = players.reduce((sum, p) => sum + Math.min(p.invested, heroSeat.invested), 0);
        const evChips = equities[heroIdx] * eligiblePot - heroSeat.invested;
        evBB = bb > 0 ? evChips / bb : netBB;
      }
    }
  }

  return {
    id,
    tournamentId,
    tournamentName,
    buyIn,
    gameType,
    timestamp,
    dateStr,
    monthStr,
    sb,
    bb,
    ante,
    tableName,
    maxSeats,
    buttonSeat,
    players,
    heroName,
    heroPos: heroSeat.position,
    heroCards,
    heroCombo: toCanonicalCombo(heroCards[0], heroCards[1]),
    board,
    actions,
    potType,
    wentToShowdown: heroWentToShowdown,
    isAllIn: anyAllIn && !heroFolded,
    allInStreet,
    heroInvested: heroSeat.invested,
    heroCollected: heroSeat.collected,
    netChips,
    netBB,
    evBB,
    sdBB: heroWentToShowdown ? netBB : 0,
    nsdBB: heroWentToShowdown ? 0 : netBB,
    rawText: block,
  };
}
