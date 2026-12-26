import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HORSE_ROSTER,
  LUCKY_WHEEL_SEGMENTS,
  MEMORY_MAX_MOVES,
  MEMORY_SYMBOLS,
  createFruitPopBoard,
  createMemoryBoard,
  getCardMatchOdds,
  isRocketCashoutValid,
  rollCardMatch,
  rollHorseRace,
  rollLuckyWheel,
  rollRocketCrashPoint,
  scoreMemoryCompletion,
} from './miniGamesEngine.ts';

test('rollHorseRace always produces a valid winner and finish order ending at 100%', () => {
  const result = rollHorseRace(50, HORSE_ROSTER[0].id);
  assert.equal(result.finishOrder.length, HORSE_ROSTER.length);
  assert.equal(result.finishOrder[0], result.winnerHorseId);
  assert.equal(result.frames.length, 10);
  assert.equal(result.frames[9][result.winnerHorseId], 100);
  if (result.won) {
    assert.equal(result.payout, Math.round(50 * HORSE_ROSTER[0].odds));
  } else {
    assert.equal(result.payout, 0);
  }
});

test('rollCardMatch computes consistent odds and payouts', () => {
  const odds = getCardMatchOdds(7);
  assert.ok(odds.high > 1 && odds.low > 1 && odds.same > 5);
  const res = rollCardMatch(100, 'high', 7);
  assert.equal(res.baseCard.value, 7);
  assert.equal(res.won, res.drawnCard.value > 7);
  assert.equal(res.payout, res.won ? Math.round(100 * odds.high) : 0);
});

test('rollRocketCrashPoint stays within safe bounds and validates cashout', () => {
  for (let i = 0; i < 40; i += 1) {
    const cp = rollRocketCrashPoint();
    assert.ok(cp >= 1.0 && cp <= 25.0);
  }
  assert.equal(isRocketCashoutValid(2.0, 2.5), true);
  assert.equal(isRocketCashoutValid(2.6, 2.5), false);
  assert.equal(isRocketCashoutValid(1.01, 5.0), false);
});

test('createFruitPopBoard always places exact bomb count in 9 tiles', () => {
  const board = createFruitPopBoard();
  assert.equal(board.length, 9);
  assert.equal(board.filter((t) => t === 'bomb').length, 2);
});

test('memory board and scoring validate pairs and move limits', () => {
  const board = createMemoryBoard();
  assert.equal(board.length, MEMORY_SYMBOLS.length * 2);
  for (const sym of MEMORY_SYMBOLS) {
    assert.equal(board.filter((s) => s === sym).length, 2);
  }
  assert.equal(scoreMemoryCompletion(8, 100, true).payout, 320);
  assert.equal(scoreMemoryCompletion(MEMORY_MAX_MOVES + 1, 100, true).payout, 0);
  assert.equal(scoreMemoryCompletion(8, 100, false).payout, 0);
});

test('rollLuckyWheel returns a valid segment and exact multiplier payout', () => {
  const res = rollLuckyWheel(40);
  const seg = LUCKY_WHEEL_SEGMENTS[res.segmentIndex];
  assert.ok(seg);
  assert.equal(res.multiplier, seg.multiplier);
  assert.equal(res.payout, Math.round(40 * seg.multiplier));
});
