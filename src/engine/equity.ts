// Fast 7-card Texas Hold'em evaluator & All-in Equity calculator

const RANK_MAP: Record<string, number> = {
  '2': 0, '3': 1, '4': 2, '5': 3, '6': 4, '7': 5, '8': 6,
  '9': 7, 'T': 8, 'J': 9, 'Q': 10, 'K': 11, 'A': 12,
};

const SUIT_MAP: Record<string, number> = {
  c: 0, d: 1, h: 2, s: 3,
};

export function cardToInt(card: string): number {
  if (!card || card.length < 2) return -1;
  const r = RANK_MAP[card[0].toUpperCase()];
  const s = SUIT_MAP[card[1].toLowerCase()];
  if (r === undefined || s === undefined) return -1;
  return r * 4 + s;
}

// Evaluates 5..7 cards (encoded 0..51) and returns a numeric score (higher is better)
export function evaluateCards(cards: number[]): number {
  let rankMask = 0;
  const rankCount = new Int32Array(13);
  const suitCount = new Int32Array(4);
  const suitMasks = new Int32Array(4);

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    const r = c >> 2;
    const s = c & 3;
    rankMask |= 1 << r;
    rankCount[r]++;
    suitCount[s]++;
    suitMasks[s] |= 1 << r;
  }

  // Check flush / straight flush
  for (let s = 0; s < 4; s++) {
    if (suitCount[s] >= 5) {
      const m = suitMasks[s];
      const sfHigh = findStraightHigh(m);
      if (sfHigh >= 0) {
        return (8 << 20) | sfHigh;
      }
      return (5 << 20) | topNBitsScore(m, 5);
    }
  }

  let quads = -1;
  let trips1 = -1;
  let trips2 = -1;
  let pair1 = -1;
  let pair2 = -1;

  for (let r = 12; r >= 0; r--) {
    const cnt = rankCount[r];
    if (cnt === 4) {
      quads = r;
    } else if (cnt === 3) {
      if (trips1 < 0) trips1 = r;
      else if (trips2 < 0) trips2 = r;
    } else if (cnt === 2) {
      if (pair1 < 0) pair1 = r;
      else if (pair2 < 0) pair2 = r;
    }
  }

  if (quads >= 0) {
    let kicker = -1;
    for (let r = 12; r >= 0; r--) {
      if (r !== quads && rankCount[r] > 0) {
        kicker = r;
        break;
      }
    }
    return (7 << 20) | (quads << 4) | kicker;
  }

  if (trips1 >= 0 && (trips2 >= 0 || pair1 >= 0)) {
    const fhPair = trips2 >= 0 ? trips2 : pair1;
    return (6 << 20) | (trips1 << 4) | fhPair;
  }

  const stHigh = findStraightHigh(rankMask);
  if (stHigh >= 0) {
    return (4 << 20) | stHigh;
  }

  if (trips1 >= 0) {
    let k1 = -1;
    let k2 = -1;
    for (let r = 12; r >= 0; r--) {
      if (r !== trips1 && rankCount[r] > 0) {
        if (k1 < 0) k1 = r;
        else { k2 = r; break; }
      }
    }
    return (3 << 20) | (trips1 << 8) | (k1 << 4) | k2;
  }

  if (pair1 >= 0 && pair2 >= 0) {
    let k = -1;
    for (let r = 12; r >= 0; r--) {
      if (r !== pair1 && r !== pair2 && rankCount[r] > 0) {
        k = r;
        break;
      }
    }
    return (2 << 20) | (pair1 << 8) | (pair2 << 4) | k;
  }

  if (pair1 >= 0) {
    let score = (1 << 20) | (pair1 << 12);
    let shift = 8;
    for (let r = 12; r >= 0 && shift >= 0; r--) {
      if (r !== pair1 && rankCount[r] > 0) {
        score |= r << shift;
        shift -= 4;
      }
    }
    return score;
  }

  return topNBitsScore(rankMask, 5);
}

function findStraightHigh(mask: number): number {
  for (let high = 12; high >= 4; high--) {
    const window = 0x1f << (high - 4);
    if ((mask & window) === window) return high;
  }
  // Wheel: A-2-3-4-5 => bits 12,0,1,2,3
  if ((mask & 0x100f) === 0x100f) return 3;
  return -1;
}

function topNBitsScore(mask: number, n: number): number {
  let score = 0;
  let count = 0;
  for (let r = 12; r >= 0 && count < n; r--) {
    if ((mask & (1 << r)) !== 0) {
      score = (score << 4) | r;
      count++;
    }
  }
  return score;
}

/**
 * Computes each player's equity share [0..1] given their 2-card hands and the known board (0, 3, 4, or 5 cards).
 * Uses exact enumeration for Turn (44) and Flop (~990), and deterministic Monte Carlo for Preflop.
 */
export function computeEquities(
  playerHands: [string, string][],
  knownBoard: string[]
): number[] {
  const n = playerHands.length;
  if (n === 0) return [];
  if (n === 1) return [1];

  const handsInt = playerHands.map((h) => [cardToInt(h[0]), cardToInt(h[1])]);
  const boardInt = knownBoard.map(cardToInt).filter((c) => c >= 0);
  if (handsInt.some((h) => h[0] < 0 || h[1] < 0)) {
    return playerHands.map(() => 1 / n);
  }

  const used = new Set<number>(boardInt);
  for (const h of handsInt) {
    used.add(h[0]);
    used.add(h[1]);
  }

  const deck: number[] = [];
  for (let c = 0; c < 52; c++) {
    if (!used.has(c)) deck.push(c);
  }

  const shares = new Float64Array(n);
  const cardsNeeded = Math.max(0, 5 - boardInt.length);
  const sevenCards = new Array<number>(7);

  const scoreRunout = (extra: number[]) => {
    let best = -1;
    let winners: number[] = [];
    for (let p = 0; p < n; p++) {
      sevenCards[0] = handsInt[p][0];
      sevenCards[1] = handsInt[p][1];
      let idx = 2;
      for (let b = 0; b < boardInt.length; b++) sevenCards[idx++] = boardInt[b];
      for (let e = 0; e < extra.length; e++) sevenCards[idx++] = extra[e];
      const sc = evaluateCards(sevenCards);
      if (sc > best) {
        best = sc;
        winners = [p];
      } else if (sc === best) {
        winners.push(p);
      }
    }
    const share = 1 / winners.length;
    for (const w of winners) shares[w] += share;
  };

  if (cardsNeeded === 0) {
    scoreRunout([]);
    return Array.from(shares);
  }

  if (cardsNeeded === 1) {
    for (let i = 0; i < deck.length; i++) {
      scoreRunout([deck[i]]);
    }
    const total = deck.length;
    return Array.from(shares, (s) => s / total);
  }

  if (cardsNeeded === 2) {
    let total = 0;
    for (let i = 0; i < deck.length; i++) {
      for (let j = i + 1; j < deck.length; j++) {
        scoreRunout([deck[i], deck[j]]);
        total++;
      }
    }
    return Array.from(shares, (s) => s / total);
  }

  // Preflop (or < 3 board cards): deterministic LCG Monte Carlo (1800 samples)
  let seed = 0x13572468;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const samples = 1800;
  const extra = new Array<number>(cardsNeeded);
  for (let s = 0; s < samples; s++) {
    for (let k = 0; k < cardsNeeded; k++) {
      const r = k + Math.floor(rand() * (deck.length - k));
      const tmp = deck[k];
      deck[k] = deck[r];
      deck[r] = tmp;
      extra[k] = deck[k];
    }
    scoreRunout(extra);
  }
  return Array.from(shares, (s) => s / samples);
}
