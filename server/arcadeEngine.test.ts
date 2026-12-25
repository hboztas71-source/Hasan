import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARROW_RINGS,
  CHICKEN_CRASH_CHANCE,
  CHICKEN_MULTIPLIERS,
  FISHING_TARGETS,
  TWIST_SEGMENTS,
  computeScratchBundlePricing,
  rollChickenStep,
  rollFishingShot,
  rollForestArrow,
  rollScratchBundle,
  rollScratchCard,
  rollTwistSpin,
} from './arcadeEngine';

test('rollFishingShot computes accurate cost and non-negative payouts', () => {
  const normal = rollFishingShot('bombing-fishing', 10, 'clownfish', 'normal');
  assert.equal(normal.cost, 10);
  assert.equal(normal.targetKind, 'clownfish');
  assert.ok(normal.payout >= 0);

  const triple = rollFishingShot('one-shot-fishing', 10, 'shark', 'triple');
  assert.equal(triple.cost, 20);
  assert.ok(triple.payout >= 0);

  const bomb = rollFishingShot('bombing-fishing', 15, 'bomb_crab', 'bomb');
  assert.equal(bomb.cost, 45);
  assert.ok(bomb.payout >= 0);

  assert.ok(Object.keys(FISHING_TARGETS).length >= 7);
});

test('Chicken Road multiplier ladders and step RNG are valid', () => {
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const mults = CHICKEN_MULTIPLIERS[diff];
    assert.equal(mults.length, 10);
    for (let i = 1; i < mults.length; i += 1) {
      assert.ok(mults[i] > mults[i - 1], `Multipliers must increase for ${diff}`);
    }
    assert.ok(CHICKEN_CRASH_CHANCE[diff] > 0 && CHICKEN_CRASH_CHANCE[diff] < 1);
    const res = rollChickenStep(diff);
    assert.equal(typeof res, 'boolean');
  }
});

test('rollForestArrow returns valid ring and exact payout math', () => {
  const validRings = new Set(ARROW_RINGS.map((r) => r.ring));
  for (let i = 0; i < 40; i += 1) {
    const res = rollForestArrow(20);
    assert.ok(validRings.has(res.ring));
    assert.equal(res.payout, Math.round(20 * res.multiplier));
  }
});

test('rollTwistSpin returns valid wheel segment and exact payout math', () => {
  const validIndexes = new Set(TWIST_SEGMENTS.map((s) => s.index));
  for (let i = 0; i < 40; i += 1) {
    const res = rollTwistSpin(25);
    assert.ok(validIndexes.has(res.segmentIndex));
    assert.equal(res.payout, Math.round(25 * res.multiplier));
  }
});

test('rollScratchCard preserves 9-cell 3-of-a-kind match integrity', () => {
  for (const gameId of ['scratch-gold', 'scratch-emerald', 'scratch-diamond']) {
    for (let i = 0; i < 60; i += 1) {
      const card = rollScratchCard(gameId, 10);
      assert.equal(card.cells.length, 9);
      const counts = new Map<string, number>();
      for (const c of card.cells) {
        counts.set(c.symbol, (counts.get(c.symbol) ?? 0) + 1);
      }
      const triples = [...counts.values()].filter((n) => n >= 3);
      if (card.won) {
        assert.equal(triples.length, 1, 'Winning card must have exactly one 3-of-a-kind');
        assert.equal(card.cells.filter((c) => c.matched).length, 3);
        assert.equal(card.payout, Math.round(10 * card.multiplier));
        assert.ok(card.multiplier > 0);
        assert.ok(card.matchedSymbol !== null);
      } else {
        assert.equal(triples.length, 0, 'Losing card must have no 3-of-a-kind');
        assert.equal(card.cells.filter((c) => c.matched).length, 0);
        assert.equal(card.payout, 0);
        assert.equal(card.multiplier, 0);
        assert.equal(card.matchedSymbol, null);
      }
    }
  }
});

test('computeScratchBundlePricing applies 10% discount for 10+ cards', () => {
  // Single card: no discount
  const p1 = computeScratchBundlePricing(10, 1);
  assert.equal(p1.grossTotal, 10);
  assert.equal(p1.discountAmount, 0);
  assert.equal(p1.totalCost, 10);

  // 9 cards: no discount
  const p9 = computeScratchBundlePricing(10, 9);
  assert.equal(p9.discountAmount, 0);
  assert.equal(p9.totalCost, 90);

  // 10 cards @ 10 TL -> 90 TL
  const p10 = computeScratchBundlePricing(10, 10);
  assert.equal(p10.grossTotal, 100);
  assert.equal(p10.discountAmount, 10);
  assert.equal(p10.totalCost, 90);

  // 20 cards @ 10 TL -> 180 TL
  const p20 = computeScratchBundlePricing(10, 20);
  assert.equal(p20.totalCost, 180);

  // 30 cards @ 10 TL -> 270 TL
  const p30 = computeScratchBundlePricing(10, 30);
  assert.equal(p30.totalCost, 270);

  // Clamps max quantity to 100
  const pMax = computeScratchBundlePricing(10, 999);
  assert.equal(pMax.quantity, 100);
  assert.equal(pMax.totalCost, 900);
});

test('rollScratchBundle generates accurate card count, totalWin, and winningCount', () => {
  const b = rollScratchBundle('scratch-gold', 10, 10);
  assert.equal(b.pricing.totalCost, 90);
  assert.equal(b.cards.length, 10);
  const sum = b.cards.reduce((acc, c) => acc + c.payout, 0);
  const wins = b.cards.filter((c) => c.won).length;
  assert.equal(b.totalWin, sum);
  assert.equal(b.winningCount, wins);
});

