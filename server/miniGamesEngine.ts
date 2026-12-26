import crypto from 'node:crypto';
import type {
  CardMatchResult,
  FruitPopTile,
  HorseDefinition,
  HorseRaceResult,
  LuckyWheelResult,
  LuckyWheelSegment,
  MemorySymbolId,
} from '../src/shared/types.ts';

// 1. At Yarışı (Horse Racing Simulation)
export const HORSE_ROSTER: HorseDefinition[] = [
  { id: 'thunder', number: 1, name: 'Fırtına', odds: 2.0, weight: 32, color: '#f59e0b' },
  { id: 'emerald', number: 2, name: 'Zümrüt', odds: 2.8, weight: 23, color: '#10b981' },
  { id: 'comet', number: 3, name: 'Kuyruklu', odds: 3.8, weight: 17, color: '#38bdf8' },
  { id: 'ruby', number: 4, name: 'Yakut', odds: 5.2, weight: 12, color: '#ef4444' },
  { id: 'shadow', number: 5, name: 'Gölge', odds: 7.5, weight: 9, color: '#a855f7' },
  { id: 'crown', number: 6, name: 'Kral Taç', odds: 11.0, weight: 7, color: '#eab308' },
];

export function rollHorseRace(bet: number, selectedHorseId: string): HorseRaceResult {
  const safeBet = Math.max(1, Math.round(bet));
  const totalWeight = HORSE_ROSTER.reduce((sum, h) => sum + h.weight, 0);
  let cursor = crypto.randomInt(0, totalWeight);
  let winner = HORSE_ROSTER[0];
  for (const horse of HORSE_ROSTER) {
    if (cursor < horse.weight) {
      winner = horse;
      break;
    }
    cursor -= horse.weight;
  }

  // Deterministic smooth race track replay frames (10 checkpoints, 0 -> 100)
  const finishOrder: string[] = [winner.id];
  const remaining = HORSE_ROSTER.filter((h) => h.id !== winner.id).map((h) => ({
    id: h.id,
    score: crypto.randomInt(0, 1000) + h.weight * 8,
  }));
  remaining.sort((a, b) => b.score - a.score);
  for (const item of remaining) {
    finishOrder.push(item.id);
  }

  const finalProgress: Record<string, number> = {};
  finishOrder.forEach((id, rank) => {
    finalProgress[id] = rank === 0 ? 100 : Math.max(66, 95 - rank * 5 - crypto.randomInt(0, 3));
  });

  const checkpoints = 10;
  const frames: Array<Record<string, number>> = [];
  for (let step = 1; step <= checkpoints; step += 1) {
    const t = step / checkpoints;
    const frame: Record<string, number> = {};
    for (const horse of HORSE_ROSTER) {
      const target = finalProgress[horse.id];
      if (step === checkpoints) {
        frame[horse.id] = target;
      } else {
        const wobble = (crypto.randomInt(0, 11) - 5) * (1 - t * 0.65);
        frame[horse.id] = Math.max(2, Math.min(97, Math.round(target * t + wobble)));
      }
    }
    frames.push(frame);
  }

  const selected = HORSE_ROSTER.find((h) => h.id === selectedHorseId) ?? HORSE_ROSTER[0];
  const won = selected.id === winner.id;
  const payout = won ? Math.round(safeBet * selected.odds) : 0;

  return {
    bet: safeBet,
    selectedHorseId: selected.id,
    winnerHorseId: winner.id,
    winnerHorseName: winner.name,
    odds: selected.odds,
    won,
    payout,
    finishOrder,
    frames,
  };
}

// 2. Kart Eşleştirme (Card Matching Hi-Lo / Pair)
const CARD_SUITS: Array<'spades' | 'hearts' | 'diamonds' | 'clubs'> = [
  'spades',
  'hearts',
  'diamonds',
  'clubs',
];
const RANK_LABELS: Record<number, string> = {
  1: 'A',
  11: 'J',
  12: 'Q',
  13: 'K',
};

function makeCard(rankNum: number) {
  return {
    rank: RANK_LABELS[rankNum] ?? String(rankNum),
    suit: CARD_SUITS[crypto.randomInt(0, CARD_SUITS.length)],
    value: rankNum,
  };
}

export function getCardMatchOdds(baseValue: number): { high: number; low: number; same: number } {
  const highCount = Math.max(0, 13 - baseValue);
  const lowCount = Math.max(0, baseValue - 1);
  const calc = (count: number) => {
    if (count <= 0) return 0;
    const raw = (13 / count) * 0.92;
    return Number(Math.max(1.12, Math.min(11.5, raw)).toFixed(2));
  };
  return {
    high: calc(highCount),
    low: calc(lowCount),
    same: 10.5,
  };
}

export function rollCardMatch(
  bet: number,
  guess: 'high' | 'low' | 'same',
  previousValue?: number
): CardMatchResult {
  const safeBet = Math.max(1, Math.round(bet));
  const baseVal =
    typeof previousValue === 'number' && previousValue >= 1 && previousValue <= 13
      ? Math.round(previousValue)
      : crypto.randomInt(2, 13); // avoid guaranteed dead edge on first random draw
  const baseCard = makeCard(baseVal);
  const nextVal = crypto.randomInt(1, 14);
  const nextCard = makeCard(nextVal);
  const odds = getCardMatchOdds(baseVal);

  let won = false;
  let multiplier = 0;
  if (guess === 'high' && nextVal > baseVal) {
    won = true;
    multiplier = odds.high;
  } else if (guess === 'low' && nextVal < baseVal) {
    won = true;
    multiplier = odds.low;
  } else if (guess === 'same' && nextVal === baseVal) {
    won = true;
    multiplier = odds.same;
  }

  return {
    bet: safeBet,
    guess,
    baseCard,
    drawnCard: nextCard,
    won,
    multiplier,
    payout: won ? Math.round(safeBet * multiplier) : 0,
  };
}

// 3. Roket Macerası (Rocket Crash Game)
export const ROCKET_MAX_MULTIPLIER = 25;

export function rollRocketCrashPoint(): number {
  // Fair heavy-tail curve (~4% instant crash at 1.00x, up to 25.00x)
  const r = crypto.randomInt(1, 10001) / 10000;
  if (r <= 0.04) return 1.0;
  const raw = 0.96 / (1 - r * 0.955);
  return Number(Math.max(1.02, Math.min(ROCKET_MAX_MULTIPLIER, raw)).toFixed(2));
}

export function isRocketCashoutValid(claimedMultiplier: number, crashPoint: number): boolean {
  if (!Number.isFinite(claimedMultiplier) || claimedMultiplier < 1.05) return false;
  return claimedMultiplier <= crashPoint && claimedMultiplier <= ROCKET_MAX_MULTIPLIER;
}

// 4. Meyve Patlatma (Interactive 3x3 Fruit Pop grid with bombs & combos)
export const FRUIT_POP_GRID_SIZE = 9;
export const FRUIT_POP_BOMBS = 2;
export const FRUIT_POP_MULTIPLIERS = [1.22, 1.56, 2.08, 2.9, 4.3, 6.8, 12.0];
const FRUIT_POOL: Array<Exclude<FruitPopTile, 'bomb'>> = ['cherry', 'lemon', 'grape', 'star'];

export function createFruitPopBoard(): FruitPopTile[] {
  const board: FruitPopTile[] = [];
  for (let i = 0; i < FRUIT_POP_BOMBS; i += 1) {
    board.push('bomb');
  }
  for (let i = FRUIT_POP_BOMBS; i < FRUIT_POP_GRID_SIZE; i += 1) {
    board.push(FRUIT_POOL[crypto.randomInt(0, FRUIT_POOL.length)]);
  }
  for (let i = board.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = board[i];
    board[i] = board[j];
    board[j] = tmp;
  }
  return board;
}

// 5. Hafıza Oyunu (6-Pair / 12-Card Memory Board)
export const MEMORY_SYMBOLS: MemorySymbolId[] = [
  'star',
  'crown',
  'gem',
  'clover',
  'cherry',
  'bolt',
];
export const MEMORY_MAX_MOVES = 14;

export function createMemoryBoard(): MemorySymbolId[] {
  const deck: MemorySymbolId[] = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function scoreMemoryCompletion(
  moves: number,
  bet: number,
  won: boolean
): { multiplier: number; payout: number } {
  const safeBet = Math.max(1, Math.round(bet));
  if (!won || !Number.isFinite(moves) || moves < MEMORY_SYMBOLS.length || moves > MEMORY_MAX_MOVES) {
    return { multiplier: 0, payout: 0 };
  }
  if (moves <= 8) return { multiplier: 3.2, payout: Math.round(safeBet * 3.2) };
  if (moves <= 10) return { multiplier: 2.2, payout: Math.round(safeBet * 2.2) };
  if (moves <= 12) return { multiplier: 1.5, payout: Math.round(safeBet * 1.5) };
  return { multiplier: 1.15, payout: Math.round(safeBet * 1.15) };
}

// 6. Şans Çarkı (12-Slice Prize Wheel)
export const LUCKY_WHEEL_SEGMENTS: LuckyWheelSegment[] = [
  { index: 0, label: '0x', multiplier: 0, weight: 20, color: '#334155' },
  { index: 1, label: '0.5x', multiplier: 0.5, weight: 16, color: '#0284c7' },
  { index: 2, label: '1x', multiplier: 1, weight: 15, color: '#10b981' },
  { index: 3, label: '0x', multiplier: 0, weight: 14, color: '#475569' },
  { index: 4, label: '1.5x', multiplier: 1.5, weight: 10, color: '#0d9488' },
  { index: 5, label: '2x', multiplier: 2, weight: 8, color: '#22c55e' },
  { index: 6, label: '0.5x', multiplier: 0.5, weight: 6, color: '#0369a1' },
  { index: 7, label: '3x', multiplier: 3, weight: 5, color: '#a855f7' },
  { index: 8, label: '0x', multiplier: 0, weight: 2, color: '#334155' },
  { index: 9, label: '5x', multiplier: 5, weight: 2, color: '#ec4899' },
  { index: 10, label: '10x', multiplier: 10, weight: 1, color: '#f97316' },
  { index: 11, label: '25x', multiplier: 25, weight: 1, color: '#f5c542' },
];

export function rollLuckyWheel(bet: number): LuckyWheelResult {
  const safeBet = Math.max(1, Math.round(bet));
  const totalWeight = LUCKY_WHEEL_SEGMENTS.reduce((s, seg) => s + seg.weight, 0);
  let cursor = crypto.randomInt(0, totalWeight);
  let picked = LUCKY_WHEEL_SEGMENTS[0];
  for (const seg of LUCKY_WHEEL_SEGMENTS) {
    if (cursor < seg.weight) {
      picked = seg;
      break;
    }
    cursor -= seg.weight;
  }
  return {
    bet: safeBet,
    segmentIndex: picked.index,
    label: picked.label,
    multiplier: picked.multiplier,
    payout: Math.round(safeBet * picked.multiplier),
  };
}
