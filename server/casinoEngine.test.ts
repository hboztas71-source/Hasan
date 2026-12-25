import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ROULETTE_WHEEL_ORDER,
  createShuffledDeck,
  dealBaccaratRound,
  evaluateBaccaratPayout,
  evaluateRouletteBet,
  getRouletteColor,
  rollRouletteRound,
  scoreBaccaratHand,
  scoreBlackjackHand,
  settleBlackjackOutcome,
  shouldBankerDraw,
} from './casinoEngine.ts';
import type { PlayingCard } from '../src/shared/types.ts';

const c = (rank: string, suit: PlayingCard['suit'] = 'spades'): PlayingCard => ({
  rank,
  suit,
  value: rank === 'A' ? 11 : ['J', 'Q', 'K'].includes(rank) ? 10 : Number(rank),
});

test('European roulette wheel order has 37 unique pockets 0..36 and accurate payout rules', () => {
  assert.equal(ROULETTE_WHEEL_ORDER.length, 37);
  assert.equal(new Set(ROULETTE_WHEEL_ORDER).size, 37);
  assert.equal(getRouletteColor(0), 'green');
  assert.equal(getRouletteColor(1), 'red');
  assert.equal(getRouletteColor(2), 'black');

  assert.deepEqual(evaluateRouletteBet('green', 0), { won: true, multiplier: 36 });
  assert.deepEqual(evaluateRouletteBet('red', 0), { won: false, multiplier: 0 });
  assert.deepEqual(evaluateRouletteBet('red', 32), { won: true, multiplier: 2 });
  assert.deepEqual(evaluateRouletteBet('black', 15), { won: true, multiplier: 2 });
  assert.deepEqual(evaluateRouletteBet('odd', 17), { won: true, multiplier: 2 });
  assert.deepEqual(evaluateRouletteBet('even', 18), { won: true, multiplier: 2 });
  assert.deepEqual(evaluateRouletteBet('low', 1), { won: true, multiplier: 2 });
  assert.deepEqual(evaluateRouletteBet('high', 36), { won: true, multiplier: 2 });

  for (let i = 0; i < 60; i += 1) {
    const res = rollRouletteRound(50, 'red');
    assert.ok(res.pocket >= 0 && res.pocket <= 36);
    assert.ok(res.wheelIndex >= 0 && res.wheelIndex < 37);
    assert.equal(res.payout, res.won ? 100 : 0);
  }
});

test('Blackjack deck, soft Ace scoring, and 3:2 natural payouts are exact', () => {
  const deck = createShuffledDeck(4);
  assert.equal(deck.length, 208);

  assert.equal(scoreBlackjackHand([c('A'), c('K')]), 21);
  assert.equal(scoreBlackjackHand([c('A'), c('9'), c('5')]), 15);
  assert.equal(scoreBlackjackHand([c('A'), c('A'), c('9')]), 21);
  assert.equal(scoreBlackjackHand([c('K'), c('Q'), c('5')]), 25);

  assert.deepEqual(settleBlackjackOutcome([c('A'), c('J')], [c('10'), c('8')], 100), {
    outcome: 'blackjack',
    payout: 250,
  });
  assert.deepEqual(settleBlackjackOutcome([c('A'), c('K')], [c('A'), c('Q')], 100), {
    outcome: 'push',
    payout: 100,
  });
  assert.deepEqual(settleBlackjackOutcome([c('10'), c('9')], [c('10'), c('7')], 100), {
    outcome: 'player_win',
    payout: 200,
  });
  assert.deepEqual(settleBlackjackOutcome([c('10'), c('K'), c('5')], [c('5'), c('6')], 100), {
    outcome: 'dealer_win',
    payout: 0,
  });
  assert.deepEqual(settleBlackjackOutcome([c('10'), c('6')], [c('10'), c('6'), c('8')], 100), {
    outcome: 'player_win',
    payout: 200,
  });
});

test('Baccarat Punto Banco scoring, third-card rules, and payouts are exact', () => {
  assert.equal(scoreBaccaratHand([c('K'), c('9')]), 9);
  assert.equal(scoreBaccaratHand([c('7'), c('8')]), 5);
  assert.equal(scoreBaccaratHand([c('A'), c('10'), c('Q')]), 1);

  assert.equal(shouldBankerDraw(2, 8), true);
  assert.equal(shouldBankerDraw(3, 8), false);
  assert.equal(shouldBankerDraw(4, 5), true);
  assert.equal(shouldBankerDraw(4, 8), false);
  assert.equal(shouldBankerDraw(6, 6), true);
  assert.equal(shouldBankerDraw(6, 5), false);
  assert.equal(shouldBankerDraw(7, 2), false);

  assert.deepEqual(evaluateBaccaratPayout(100, 'player', 'player'), {
    won: true,
    push: false,
    multiplier: 2,
    payout: 200,
  });
  assert.deepEqual(evaluateBaccaratPayout(100, 'banker', 'banker'), {
    won: true,
    push: false,
    multiplier: 1.95,
    payout: 195,
  });
  assert.deepEqual(evaluateBaccaratPayout(100, 'tie', 'tie'), {
    won: true,
    push: false,
    multiplier: 9,
    payout: 900,
  });
  assert.deepEqual(evaluateBaccaratPayout(100, 'player', 'tie'), {
    won: false,
    push: true,
    multiplier: 1,
    payout: 100,
  });

  for (let i = 0; i < 60; i += 1) {
    const res = dealBaccaratRound(100, 'banker');
    assert.ok(res.playerCards.length >= 2 && res.playerCards.length <= 3);
    assert.ok(res.bankerCards.length >= 2 && res.bankerCards.length <= 3);
    assert.ok(res.playerScore >= 0 && res.playerScore <= 9);
    assert.ok(res.bankerScore >= 0 && res.bankerScore <= 9);
    assert.ok(res.payout >= 0);
  }
});
