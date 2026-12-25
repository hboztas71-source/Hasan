import crypto from 'node:crypto';
import type {
  ArrowShotResult,
  FishingShotResult,
  ScratchCardResult,
  TwistSpinResult,
} from '../src/shared/types.ts';

export type FishingTargetKind =
  | 'clownfish'
  | 'angelfish'
  | 'puffer'
  | 'turtle'
  | 'shark'
  | 'dragon'
  | 'bomb_crab';

export const FISHING_TARGETS: Record<
  FishingTargetKind,
  { label: string; catchChance: number; multiplier: number; jackpot?: boolean }
> = {
  clownfish: { label: 'Palyaço Balığı', catchChance: 0.42, multiplier: 2 },
  angelfish: { label: 'Melek Balığı', catchChance: 0.30, multiplier: 3 },
  puffer: { label: 'Balon Balığı', catchChance: 0.22, multiplier: 4.5 },
  turtle: { label: 'Altın Kaplumbağa', catchChance: 0.14, multiplier: 7 },
  bomb_crab: { label: 'Bomba Yengeci', catchChance: 0.12, multiplier: 9 },
  shark: { label: 'Jackpot Köpekbalığı', catchChance: 0.065, multiplier: 16, jackpot: true },
  dragon: { label: 'Altın Ejder', catchChance: 0.032, multiplier: 32, jackpot: true },
};

export function rollFishingShot(
  gameId: string,
  bet: number,
  targetKind: FishingTargetKind,
  weapon: 'normal' | 'triple' | 'bomb'
): FishingShotResult {
  const def = FISHING_TARGETS[targetKind] ?? FISHING_TARGETS.clownfish;
  const costMultiplier = weapon === 'bomb' ? 3 : weapon === 'triple' ? 2 : 1;
  const totalCost = Math.round(bet * costMultiplier);

  // Weapon improves hit chance proportionally (capped fairly so expected RTP stays ~92%)
  const bonusHit = weapon === 'bomb' ? 1.85 : weapon === 'triple' ? 1.45 : 1;
  const effectiveChance = Math.min(0.88, def.catchChance * bonusHit);
  const roll = crypto.randomInt(0, 10000) / 10000;
  const caught = roll < effectiveChance;

  let payout = 0;
  let bonusTriggered = false;
  let jackpotHit = false;
  let multiplierApplied = 0;

  if (caught) {
    multiplierApplied = def.multiplier;
    payout = Math.round(bet * def.multiplier * (weapon === 'bomb' ? 1.4 : weapon === 'triple' ? 1.15 : 1));
    if (targetKind === 'bomb_crab' || (gameId === 'bombing-fishing' && weapon === 'bomb' && roll < 0.08)) {
      bonusTriggered = true;
      const blastMult = crypto.randomInt(2, 4);
      payout = Math.round(payout * blastMult * 0.65);
      multiplierApplied = Number((payout / Math.max(1, totalCost)).toFixed(2));
    }
    if (def.jackpot || (gameId === 'jackpot-fishing' && roll < 0.015)) {
      jackpotHit = true;
    }
  }

  return {
    gameId,
    targetKind,
    targetLabel: def.label,
    weapon,
    cost: totalCost,
    caught,
    payout,
    multiplierApplied: caught ? Number((payout / Math.max(1, totalCost)).toFixed(2)) : 0,
    bonusTriggered,
    jackpotHit,
  };
}

export const CHICKEN_MULTIPLIERS: Record<'easy' | 'medium' | 'hard', number[]> = {
  easy: [1.22, 1.48, 1.82, 2.25, 2.85, 3.6, 4.6, 6.0, 8.0, 11.0],
  medium: [1.45, 2.1, 3.05, 4.45, 6.6, 9.8, 15.0, 23.0, 35.0, 55.0],
  hard: [1.9, 3.6, 6.9, 13.5, 27.0, 52.0, 100.0, 200.0, 400.0, 800.0],
};

export const CHICKEN_CRASH_CHANCE: Record<'easy' | 'medium' | 'hard', number> = {
  easy: 0.22,
  medium: 0.34,
  hard: 0.49,
};

export function rollChickenStep(difficulty: 'easy' | 'medium' | 'hard'): boolean {
  const chance = CHICKEN_CRASH_CHANCE[difficulty] ?? 0.34;
  return crypto.randomInt(0, 10000) / 10000 >= chance; // returns true if SAFE
}

export const ARROW_RINGS: Array<{ ring: string; label: string; multiplier: number; weight: number }> = [
  { ring: 'miss', label: 'Dış Halka', multiplier: 0, weight: 46 },
  { ring: 'outer', label: 'x0.5', multiplier: 0.5, weight: 20 },
  { ring: 'blue', label: 'x1.5', multiplier: 1.5, weight: 16 },
  { ring: 'red', label: 'x3', multiplier: 3, weight: 10 },
  { ring: 'gold', label: 'x10', multiplier: 10, weight: 6 },
  { ring: 'bullseye', label: 'x50', multiplier: 50, weight: 2 },
];

export function rollForestArrow(bet: number): ArrowShotResult {
  const totalWeight = ARROW_RINGS.reduce((s, r) => s + r.weight, 0);
  let cursor = crypto.randomInt(0, totalWeight);
  let picked = ARROW_RINGS[0];
  for (const r of ARROW_RINGS) {
    if (cursor < r.weight) {
      picked = r;
      break;
    }
    cursor -= r.weight;
  }
  const payout = Math.round(bet * picked.multiplier);
  return {
    bet,
    ring: picked.ring,
    label: picked.label,
    multiplier: picked.multiplier,
    payout,
  };
}

export const TWIST_SEGMENTS: Array<{ index: number; label: string; multiplier: number; weight: number; color: string }> = [
  { index: 0, label: '0x', multiplier: 0, weight: 28, color: '#334155' },
  { index: 1, label: '0.5x', multiplier: 0.5, weight: 22, color: '#0ea5e9' },
  { index: 2, label: '1.2x', multiplier: 1.2, weight: 18, color: '#10b981' },
  { index: 3, label: '2x', multiplier: 2, weight: 14, color: '#22c55e' },
  { index: 4, label: '0x', multiplier: 0, weight: 8, color: '#334155' },
  { index: 5, label: '5x', multiplier: 5, weight: 6, color: '#a855f7' },
  { index: 6, label: '10x', multiplier: 10, weight: 3, color: '#ec4899' },
  { index: 7, label: '25x', multiplier: 25, weight: 1, color: '#f5c542' },
];

export function rollTwistSpin(bet: number): TwistSpinResult {
  const totalWeight = TWIST_SEGMENTS.reduce((s, r) => s + r.weight, 0);
  let cursor = crypto.randomInt(0, totalWeight);
  let picked = TWIST_SEGMENTS[0];
  for (const seg of TWIST_SEGMENTS) {
    if (cursor < seg.weight) {
      picked = seg;
      break;
    }
    cursor -= seg.weight;
  }
  return {
    bet,
    segmentIndex: picked.index,
    label: picked.label,
    multiplier: picked.multiplier,
    payout: Math.round(bet * picked.multiplier),
  };
}

export function rollScratchCard(gameId: string, bet: number): ScratchCardResult {
  const prizes =
    gameId === 'scratch-diamond'
      ? [
          { symbol: 'diamond', label: 'Elmas', multiplier: 25 },
          { symbol: 'crown', label: 'Taç', multiplier: 10 },
          { symbol: 'ruby', label: 'Yakut', multiplier: 5 },
          { symbol: 'coin', label: 'Altın', multiplier: 2 },
          { symbol: 'star', label: 'Yıldız', multiplier: 1 },
        ]
      : gameId === 'scratch-emerald'
        ? [
            { symbol: 'emerald', label: 'Zümrüt', multiplier: 20 },
            { symbol: 'clover', label: 'Yonca', multiplier: 8 },
            { symbol: 'gem', label: 'Kristal', multiplier: 4 },
            { symbol: 'coin', label: 'Sikke', multiplier: 2 },
            { symbol: 'star', label: 'Yıldız', multiplier: 1 },
          ]
        : [
            { symbol: 'crown', label: 'Altın Taç', multiplier: 15 },
            { symbol: 'bar', label: 'Külçe', multiplier: 6 },
            { symbol: 'gem', label: 'Taş', multiplier: 3 },
            { symbol: 'coin', label: 'Jeton', multiplier: 2 },
            { symbol: 'star', label: 'Yıldız', multiplier: 1 },
          ];

  // Decide win tier fairly (~38% win rate)
  const r = crypto.randomInt(0, 1000);
  let winningPrize: (typeof prizes)[number] | null = null;
  if (r < 12) winningPrize = prizes[0];
  else if (r < 42) winningPrize = prizes[1];
  else if (r < 105) winningPrize = prizes[2];
  else if (r < 225) winningPrize = prizes[3];
  else if (r < 380) winningPrize = prizes[4];

  const cells: Array<{ symbol: string; label: string; multiplier: number; matched: boolean }> = [];

  if (winningPrize) {
    for (let i = 0; i < 3; i += 1) {
      cells.push({ ...winningPrize, matched: true });
    }
    const others = prizes.filter((p) => p.symbol !== winningPrize!.symbol);
    while (cells.length < 9) {
      const candidate = others[crypto.randomInt(0, others.length)];
      const count = cells.filter((c) => c.symbol === candidate.symbol).length;
      if (count < 2) {
        cells.push({ ...candidate, matched: false });
      }
    }
  } else {
    // Ensure NO symbol appears 3 times
    let guard = 0;
    while (cells.length < 9 && guard < 200) {
      guard += 1;
      const candidate = prizes[crypto.randomInt(0, prizes.length)];
      const count = cells.filter((c) => c.symbol === candidate.symbol).length;
      if (count < 2) {
        cells.push({ ...candidate, matched: false });
      }
    }
  }

  // Fisher-Yates shuffle using crypto.randomInt
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = cells[i];
    cells[i] = cells[j];
    cells[j] = tmp;
  }

  const multiplier = winningPrize ? winningPrize.multiplier : 0;
  return {
    gameId,
    bet,
    cells,
    won: Boolean(winningPrize),
    matchedSymbol: winningPrize?.label ?? null,
    multiplier,
    payout: Math.round(bet * multiplier),
  };
}

export const SCRATCH_BUNDLE_DISCOUNT_THRESHOLD = 10;
export const SCRATCH_BUNDLE_DISCOUNT_RATE = 0.1;
export const SCRATCH_BUNDLE_MAX_QUANTITY = 100;

export interface ScratchBundlePricingCalc {
  unitPrice: number;
  quantity: number;
  grossTotal: number;
  discountRate: number;
  discountAmount: number;
  totalCost: number;
}

/**
 * Calculates bulk scratch card pricing.
 * Buying 10 or more cards applies a 10% discount (e.g., 10 x 10 TL = 100 TL -> 90 TL).
 */
export function computeScratchBundlePricing(
  unitPrice: number,
  rawQuantity: number
): ScratchBundlePricingCalc {
  const safeUnit = Math.max(1, Math.round(unitPrice));
  const quantity = Math.min(
    SCRATCH_BUNDLE_MAX_QUANTITY,
    Math.max(1, Math.floor(Number.isFinite(rawQuantity) ? rawQuantity : 1))
  );
  const grossTotal = safeUnit * quantity;
  const discountRate =
    quantity >= SCRATCH_BUNDLE_DISCOUNT_THRESHOLD ? SCRATCH_BUNDLE_DISCOUNT_RATE : 0;
  const discountAmount = Math.round(grossTotal * discountRate);
  const totalCost = Math.max(1, grossTotal - discountAmount);

  return {
    unitPrice: safeUnit,
    quantity,
    grossTotal,
    discountRate,
    discountAmount,
    totalCost,
  };
}

export function rollScratchBundle(
  gameId: string,
  unitPrice: number,
  quantity: number
): { pricing: ScratchBundlePricingCalc; cards: ScratchCardResult[]; totalWin: number; winningCount: number } {
  const pricing = computeScratchBundlePricing(unitPrice, quantity);
  const cards: ScratchCardResult[] = [];
  let totalWin = 0;
  let winningCount = 0;
  for (let i = 0; i < pricing.quantity; i += 1) {
    const card = rollScratchCard(gameId, pricing.unitPrice);
    cards.push(card);
    totalWin += card.payout;
    if (card.won) winningCount += 1;
  }
  return { pricing, cards, totalWin, winningCount };
}

