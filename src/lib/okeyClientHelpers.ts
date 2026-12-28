import type {
  OkeyColor,
  OkeyRoundPublicState,
  OkeyStandingEntry,
  OkeyTile,
} from '../shared/types';

export type OkeyRealColor = Exclude<OkeyColor, 'joker'>;

const COLOR_ORDER: Record<OkeyColor, number> = {
  red: 0,
  blue: 1,
  black: 2,
  yellow: 3,
  joker: 4,
};

export function resolveClientTile(
  tile: OkeyTile,
  okeyRef: { color: OkeyRealColor; value: number }
): { isWild: boolean; color: OkeyRealColor; value: number } {
  if (tile.isFakeJoker) {
    return { isWild: false, color: okeyRef.color, value: okeyRef.value };
  }
  if (tile.isJoker || (tile.color === okeyRef.color && tile.value === okeyRef.value)) {
    return { isWild: true, color: okeyRef.color, value: okeyRef.value };
  }
  return {
    isWild: false,
    color: tile.color as OkeyRealColor,
    value: tile.value,
  };
}

export function isOkeyWildTile(
  tile: OkeyTile,
  okeyRef: { color: OkeyRealColor; value: number }
): boolean {
  return resolveClientTile(tile, okeyRef).isWild;
}

export function computeHandPenaltyClient(
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): number {
  return hand.reduce((sum, tile) => {
    const r = resolveClientTile(tile, okeyRef);
    return sum + (r.isWild ? 25 : r.value);
  }, 0);
}

/**
 * Groups consecutive same-color runs (including 12-13-1), then same-value sets,
 * then remaining tiles ordered by color and value, with wild jokers grouped clearly.
 */
export function sortRackBySeri(
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): OkeyTile[] {
  const used = new Set<string>();
  const groups: OkeyTile[][] = [];

  for (const color of ['red', 'blue', 'black', 'yellow'] as const) {
    const tiles = hand
      .filter((t) => {
        const r = resolveClientTile(t, okeyRef);
        return !used.has(t.id) && !r.isWild && r.color === color;
      })
      .sort((a, b) => resolveClientTile(a, okeyRef).value - resolveClientTile(b, okeyRef).value);

    const byVal = new Map<number, OkeyTile[]>();
    for (const t of tiles) {
      const v = resolveClientTile(t, okeyRef).value;
      const arr = byVal.get(v) ?? [];
      arr.push(t);
      byVal.set(v, arr);
    }

    let found = true;
    while (found) {
      found = false;
      const vals = [...byVal.keys()]
        .filter((v) => (byVal.get(v)?.length ?? 0) > 0)
        .sort((a, b) => a - b);
      let run: number[] = [];
      for (const v of vals) {
        if (run.length === 0 || v === run[run.length - 1] + 1) {
          run.push(v);
        } else {
          if (run.length >= 3) break;
          run = [v];
        }
      }
      if (run.length >= 3) {
        const grp: OkeyTile[] = [];
        for (const v of run) {
          const t = byVal.get(v)?.shift();
          if (t) {
            grp.push(t);
            used.add(t.id);
          }
        }
        groups.push(grp);
        found = true;
      }
    }
  }

  for (let v = 13; v >= 1; v -= 1) {
    const byColor = new Map<OkeyRealColor, OkeyTile>();
    for (const t of hand) {
      if (used.has(t.id)) continue;
      const r = resolveClientTile(t, okeyRef);
      if (!r.isWild && r.value === v && !byColor.has(r.color)) {
        byColor.set(r.color, t);
      }
    }
    if (byColor.size >= 3) {
      const grp = [...byColor.values()].slice(0, 4);
      grp.forEach((t) => used.add(t.id));
      groups.push(grp);
    }
  }

  const wilds = hand.filter((t) => !used.has(t.id) && resolveClientTile(t, okeyRef).isWild);
  wilds.forEach((t) => used.add(t.id));

  const rest = hand
    .filter((t) => !used.has(t.id))
    .sort((a, b) => {
      const ra = resolveClientTile(a, okeyRef);
      const rb = resolveClientTile(b, okeyRef);
      if (COLOR_ORDER[ra.color] !== COLOR_ORDER[rb.color]) {
        return COLOR_ORDER[ra.color] - COLOR_ORDER[rb.color];
      }
      return ra.value - rb.value;
    });

  return [...groups.flat(), ...rest, ...wilds];
}

/**
 * Places matching pairs right next to each other first, followed by remaining
 * tiles sorted by number and color, and wild jokers at the end.
 */
export function sortRackByPairs(
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): OkeyTile[] {
  const used = new Set<string>();
  const paired: OkeyTile[] = [];
  const wilds: OkeyTile[] = [];

  for (let i = 0; i < hand.length; i += 1) {
    const ti = hand[i];
    if (used.has(ti.id)) continue;
    const ri = resolveClientTile(ti, okeyRef);
    if (ri.isWild) {
      used.add(ti.id);
      wilds.push(ti);
      continue;
    }
    for (let j = i + 1; j < hand.length; j += 1) {
      const tj = hand[j];
      if (used.has(tj.id)) continue;
      const rj = resolveClientTile(tj, okeyRef);
      if (!rj.isWild && ri.color === rj.color && ri.value === rj.value) {
        used.add(ti.id);
        used.add(tj.id);
        paired.push(ti, tj);
        break;
      }
    }
  }

  const rest = hand
    .filter((t) => !used.has(t.id))
    .sort((a, b) => {
      const ra = resolveClientTile(a, okeyRef);
      const rb = resolveClientTile(b, okeyRef);
      if (ra.value !== rb.value) return ra.value - rb.value;
      return COLOR_ORDER[ra.color] - COLOR_ORDER[rb.color];
    });

  return [...paired, ...rest, ...wilds];
}

export interface ReadyOpenSummary {
  seriPoints: number;
  seriCount: number;
  pairCount: number;
  canOpenSeri: boolean;
  canOpenCift: boolean;
}

export function computeReadyOpenSummary(
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number },
  minOpenPoints: number,
  minOpenPairs: number
): ReadyOpenSummary {
  const used = new Set<string>();
  let seriPoints = 0;
  let seriCount = 0;

  // Count runs (same color, 3+)
  for (const color of ['red', 'blue', 'black', 'yellow'] as const) {
    const byVal = new Map<number, OkeyTile[]>();
    for (const t of hand) {
      const r = resolveClientTile(t, okeyRef);
      if (!used.has(t.id) && !r.isWild && r.color === color) {
        const arr = byVal.get(r.value) ?? [];
        arr.push(t);
        byVal.set(r.value, arr);
      }
    }
    let found = true;
    while (found) {
      found = false;
      const vals = [...byVal.keys()]
        .filter((v) => (byVal.get(v)?.length ?? 0) > 0)
        .sort((a, b) => a - b);
      let run: number[] = [];
      for (const v of vals) {
        if (run.length === 0 || v === run[run.length - 1] + 1) run.push(v);
        else {
          if (run.length >= 3) break;
          run = [v];
        }
      }
      if (run.length >= 3) {
        for (const v of run) {
          const t = byVal.get(v)?.shift();
          if (t) used.add(t.id);
        }
        seriPoints += run.reduce((s, v) => s + v, 0);
        seriCount += 1;
        found = true;
      }
    }
  }

  // Wraparound 12-13-1
  for (const color of ['red', 'blue', 'black', 'yellow'] as const) {
    const t12 = hand.find((t) => {
      if (used.has(t.id)) return false;
      const r = resolveClientTile(t, okeyRef);
      return !r.isWild && r.color === color && r.value === 12;
    });
    const t13 = hand.find((t) => {
      if (used.has(t.id)) return false;
      const r = resolveClientTile(t, okeyRef);
      return !r.isWild && r.color === color && r.value === 13;
    });
    const t1 = hand.find((t) => {
      if (used.has(t.id)) return false;
      const r = resolveClientTile(t, okeyRef);
      return !r.isWild && r.color === color && r.value === 1;
    });
    if (t12 && t13 && t1) {
      [t12, t13, t1].forEach((t) => used.add(t.id));
      seriPoints += 26;
      seriCount += 1;
    }
  }

  // Sets (same value, distinct colors)
  for (let v = 13; v >= 1; v -= 1) {
    const byColor = new Map<OkeyRealColor, OkeyTile>();
    for (const t of hand) {
      if (used.has(t.id)) continue;
      const r = resolveClientTile(t, okeyRef);
      if (!r.isWild && r.value === v && !byColor.has(r.color)) byColor.set(r.color, t);
    }
    if (byColor.size >= 3) {
      const grp = [...byColor.values()].slice(0, 4);
      grp.forEach((t) => used.add(t.id));
      seriPoints += v * grp.length;
      seriCount += 1;
    }
  }

  // Count pairs independently
  const pairUsed = new Set<string>();
  let pairCount = 0;
  for (let i = 0; i < hand.length; i += 1) {
    if (pairUsed.has(hand[i].id)) continue;
    const a = resolveClientTile(hand[i], okeyRef);
    if (a.isWild) continue;
    for (let j = i + 1; j < hand.length; j += 1) {
      if (pairUsed.has(hand[j].id)) continue;
      const b = resolveClientTile(hand[j], okeyRef);
      if (!b.isWild && a.color === b.color && a.value === b.value) {
        pairUsed.add(hand[i].id);
        pairUsed.add(hand[j].id);
        pairCount += 1;
        break;
      }
    }
  }

  return {
    seriPoints,
    seriCount,
    pairCount,
    canOpenSeri: seriPoints >= minOpenPoints && seriCount > 0,
    canOpenCift: pairCount >= minOpenPairs,
  };
}

export function buildFallbackStandings(
  round: OkeyRoundPublicState,
  playerName: string
): OkeyStandingEntry[] {
  if (round.finalStandings && round.finalStandings.length > 0) {
    return round.finalStandings;
  }
  const winnerSeat = round.winnerSeat;
  const rows: OkeyStandingEntry[] = [
    {
      seatId: 'player',
      name: round.playerName || playerName,
      isBot: false,
      isWinner: winnerSeat === 'player',
      rank: 1,
      openedType: round.playerOpenedType,
      openedPoints: round.playerOpenedPoints,
      remainingTiles: round.hand.length,
      handPenalty: computeHandPenaltyClient(round.hand, round.okeyRef),
      totalPenalty:
        winnerSeat === 'player'
          ? 0
          : round.playerOpenedType === 'none' && round.deckCount > 0
          ? 202
          : computeHandPenaltyClient(round.hand, round.okeyRef),
      prize: winnerSeat === 'player' ? round.firstPlacePrize : 0,
    },
    ...round.opponents.map((opp) => ({
      seatId: opp.id,
      name: opp.name,
      isBot: true,
      isWinner: winnerSeat === opp.id,
      rank: 2,
      openedType: opp.openedType,
      openedPoints: opp.openedPoints,
      remainingTiles: opp.tileCount,
      handPenalty: 0,
      totalPenalty: winnerSeat === opp.id ? 0 : opp.openedType === 'none' ? 202 : 0,
      prize: winnerSeat === opp.id ? round.firstPlacePrize : 0,
    })),
  ];

  rows.sort((a, b) => {
    if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
    return a.totalPenalty - b.totalPenalty;
  });

  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}
