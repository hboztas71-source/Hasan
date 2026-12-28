import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackStandings,
  computeReadyOpenSummary,
  isOkeyWildTile,
  resolveClientTile,
  sortRackByPairs,
  sortRackBySeri,
} from './okeyClientHelpers';
import type { OkeyRoundPublicState, OkeyTile } from '../shared/types';

function tile(id: string, color: OkeyTile['color'], value: number, isFakeJoker = false): OkeyTile {
  return { id, color, value, isFakeJoker, isJoker: false };
}

test('resolveClientTile treats real okey as wild and fake joker as okey reference value', () => {
  const okeyRef = { color: 'red' as const, value: 5 };
  assert.equal(isOkeyWildTile(tile('j1', 'red', 5), okeyRef), true);
  assert.deepEqual(resolveClientTile(tile('f1', 'joker', 0, true), okeyRef), {
    isWild: false,
    color: 'red',
    value: 5,
  });
  assert.equal(isOkeyWildTile(tile('n1', 'blue', 5), okeyRef), false);
});

test('sortRackBySeri groups valid runs and sets before remaining tiles and wilds', () => {
  const okeyRef = { color: 'yellow' as const, value: 1 };
  const hand = [
    tile('x1', 'black', 2),
    tile('r11', 'red', 11),
    tile('r12', 'red', 12),
    tile('r13', 'red', 13),
    tile('j1', 'yellow', 1),
    tile('x2', 'blue', 4),
  ];
  const sorted = sortRackBySeri(hand, okeyRef);
  assert.equal(sorted.length, hand.length);
  assert.deepEqual(
    sorted.slice(0, 3).map((t) => t.id),
    ['r11', 'r12', 'r13']
  );
  assert.equal(sorted[sorted.length - 1].id, 'j1');
});

test('sortRackByPairs places matching pairs adjacent first', () => {
  const okeyRef = { color: 'yellow' as const, value: 1 };
  const hand = [
    tile('a', 'blue', 8),
    tile('b', 'black', 3),
    tile('c', 'blue', 8),
    tile('d', 'red', 12),
    tile('e', 'red', 12),
  ];
  const sorted = sortRackByPairs(hand, okeyRef);
  assert.deepEqual(
    sorted.slice(0, 4).map((t) => t.id),
    ['a', 'c', 'd', 'e']
  );
});

test('computeReadyOpenSummary detects seri points and pair counts accurately', () => {
  const okeyRef = { color: 'yellow' as const, value: 1 };
  const hand = [
    tile('r11', 'red', 11), tile('r12', 'red', 12), tile('r13', 'red', 13), // 36
    tile('b11', 'blue', 11), tile('b12', 'blue', 12), tile('b13', 'blue', 13), // 36
    tile('k10', 'black', 10), tile('k11', 'black', 11), tile('k12', 'black', 12), // 33
  ];
  const summary = computeReadyOpenSummary(hand, okeyRef, 101, 5);
  assert.equal(summary.seriPoints, 105);
  assert.equal(summary.seriCount, 3);
  assert.equal(summary.canOpenSeri, true);
  assert.equal(summary.canOpenCift, false);
});

test('buildFallbackStandings returns winner first and populates penalty points for legacy rounds', () => {
  const mockRound = {
    roundId: 'legacy-1',
    mode: 'katlamasiz',
    turboStars: null,
    entryBet: 50,
    pot: 200,
    firstPlacePrize: 200,
    secondPlacePrize: 0,
    quitPenaltyAmount: 50,
    minOpenPoints: 101,
    highestSeriOpened: 0,
    minOpenPairs: 5,
    highestCiftOpened: 0,
    status: 'lost',
    phase: 'draw',
    turnCount: 10,
    deckCount: 0,
    gosterge: tile('g', 'red', 4),
    okeyRef: { color: 'red', value: 5 },
    topDiscard: null,
    discardHistoryCount: 40,
    hand: [tile('h1', 'black', 10), tile('h2', 'blue', 7)],
    playerOpenedType: 'seri',
    playerOpenedPoints: 105,
    playerMelds: [],
    opponents: [
      { id: 'top', name: 'Gamze', avatarKey: 'gamze', isBot: true, chips: 1000, tileCount: 0, openedType: 'seri', openedPoints: 110, melds: [] },
      { id: 'left', name: 'Emre', avatarKey: 'emre', isBot: true, chips: 1000, tileCount: 8, openedType: 'none', openedPoints: 0, melds: [] },
      { id: 'right', name: 'Derya', avatarKey: 'derya', isBot: true, chips: 1000, tileCount: 5, openedType: 'cift', openedPoints: 60, melds: [] },
    ],
    chat: [],
    statusMessage: 'Bitti',
    winnerSeat: 'top',
    payout: 0,
    seedHash: 'abc',
    botThinkRangeSec: [1, 4],
    startedAt: '',
    updatedAt: '',
  } as OkeyRoundPublicState;

  const standings = buildFallbackStandings(mockRound, 'Oyuncu');
  assert.equal(standings.length, 4);
  assert.equal(standings[0].name, 'Gamze');
  assert.equal(standings[0].totalPenalty, 0);
  assert.equal(standings.find((s) => s.seatId === 'player')?.totalPenalty, 17);
});
