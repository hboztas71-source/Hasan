import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOT_THINK_MAX_SEC,
  BOT_THINK_MIN_SEC,
  abandonOkeyRound,
  buildOkeyDeck,
  computeTablePrizes,
  createOkeyRound,
  detectBestMelds,
  detectPairs,
  discardOkeyTile,
  drawOkeyTile,
  layOffOkeyTile,
  openOkeyMelds,
  toOkeyPublicState,
  validateCiftMeld,
  validateSeriMeld,
} from './okeyEngine.ts';
import type { OkeyTile } from '../src/shared/types.ts';

function tile(id: string, color: OkeyTile['color'], value: number, isFakeJoker = false): OkeyTile {
  return { id, color, value, isFakeJoker, isJoker: false };
}

function makeRng(seedStart = 1337) {
  let seed = seedStart;
  return (max: number) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed % max;
  };
}

test('buildOkeyDeck creates exactly 106 tiles including 2 fake jokers', () => {
  const deck = buildOkeyDeck(makeRng(7));
  assert.equal(deck.length, 106);
  assert.equal(deck.filter((t) => t.isFakeJoker).length, 2);
});

test('validateSeriMeld validates runs, sets, wraparound 12-13-1, and jokers', () => {
  const okeyRef = { color: 'red' as const, value: 6 };
  assert.deepEqual(validateSeriMeld([tile('a', 'blue', 4), tile('b', 'blue', 5), tile('c', 'blue', 6)], okeyRef), { valid: true, points: 15 });
  assert.deepEqual(validateSeriMeld([tile('a', 'red', 10), tile('b', 'blue', 10), tile('c', 'black', 10)], okeyRef), { valid: true, points: 30 });
  assert.deepEqual(validateSeriMeld([tile('a', 'black', 12), tile('b', 'black', 13), tile('c', 'black', 1)], okeyRef), { valid: true, points: 26 });
  assert.deepEqual(validateSeriMeld([tile('a', 'blue', 7), tile('b', 'red', 6), tile('c', 'blue', 9)], okeyRef), { valid: true, points: 24 });
  assert.equal(validateSeriMeld([tile('a', 'blue', 7), tile('b', 'blue', 9), tile('c', 'black', 10)], okeyRef).valid, false);
});

test('validateCiftMeld accepts matching pairs and rejects mismatched tiles', () => {
  const okeyRef = { color: 'yellow' as const, value: 2 };
  assert.deepEqual(validateCiftMeld([tile('1', 'red', 11), tile('2', 'red', 11)], okeyRef), { valid: true, points: 22 });
  assert.equal(validateCiftMeld([tile('1', 'red', 11), tile('2', 'blue', 11)], okeyRef).valid, false);
});

test('createOkeyRound deals 22/21, sets SHA-256 seedHash, marks bots explicitly, and hides opponent hands', () => {
  const round = createOkeyRound('u1', 100, makeRng(11), { mode: 'katlamali', turboStars: 4 });
  assert.equal(round.hand.length, 22);
  assert.equal(round.phase, 'discard');
  assert.equal(round.mode, 'katlamali');
  assert.equal(round.turboStars, 4);
  assert.equal(round.pot, 800);
  assert.equal(round.seedHash.length, 16);
  for (const opp of round.opponents) {
    assert.equal(opp.hand.length, 21);
    assert.equal(opp.isBot, true);
  }
  const pub = toOkeyPublicState(round);
  assert.equal('hand' in pub.opponents[0], false);
  assert.equal(pub.deckCount, 106 - 1 - 22 - 63);
});

test('Turbo star prize pools scale monotonically from 1 to 6 stars', () => {
  let prevPot = 0;
  for (const s of [1, 2, 3, 4, 5, 6] as const) {
    const p = computeTablePrizes(100, s);
    assert.ok(p.pot >= prevPot);
    assert.equal(p.firstPlacePrize + p.secondPlacePrize, p.pot);
    prevPot = p.pot;
  }
  assert.equal(computeTablePrizes(100, 6).pot, 1200);
});

test('discard + real Bot turn loop uses fast non-blocking think range, distinct play styles, natural names, and leaves discard ready', () => {
  const rng = makeRng(1337);
  const excludeNames = ['Gamze', 'Emre', 'Derya', 'Hboztas39', 'TestOyuncu1'];
  const round = createOkeyRound('u1', 100, rng, { excludeNames, playerName: 'TestDeneme' });
  assert.equal(BOT_THINK_MIN_SEC, 1);
  assert.equal(BOT_THINK_MAX_SEC, 4);
  const styles = new Set(round.opponents.map((o) => o.playStyle));
  assert.equal(styles.size, 3);
  const oppNames = round.opponents.map((o) => o.name);
  assert.equal(new Set(oppNames).size, 3);
  for (const n of oppNames) {
    assert.equal(excludeNames.includes(n), false);
    assert.equal(/bot/i.test(n), false);
  }
  const out = discardOkeyTile(round, round.hand[0].id, rng);
  assert.equal(out.ok, true);
  assert.equal(round.phase, 'draw');
  assert.equal(round.turnCount, 2);
  assert.equal(round.lastBotTurns.length, 3);
  // Each seat plays exactly once per cycle (no consecutive same-bot turns)
  const seats = round.lastBotTurns.map((bt) => bt.seatId);
  assert.equal(new Set(seats).size, 3);
  for (const bt of round.lastBotTurns) {
    assert.equal(bt.isBot, true);
    assert.ok(bt.thinkSeconds >= BOT_THINK_MIN_SEC && bt.thinkSeconds <= BOT_THINK_MAX_SEC);
    assert.equal(/\[bot\]|\(bot\)/i.test(bt.actionText), false);
  }
  const drawn = drawOkeyTile(round, 'discard');
  assert.equal(drawn.ok, true);
  assert.equal(round.phase, 'discard');
});

test('katlamali mode escalates minOpenPoints after an opening while katlamasiz stays at 101', () => {
  const kat = createOkeyRound('u1', 50, makeRng(5), { mode: 'katlamali' });
  kat.okeyRef = { color: 'yellow', value: 1 };
  kat.hand = [
    tile('r11', 'red', 11), tile('r12', 'red', 12), tile('r13', 'red', 13),
    tile('b11', 'blue', 11), tile('b12', 'blue', 12), tile('b13', 'blue', 13),
    tile('k10', 'black', 10), tile('k11', 'black', 11), tile('k12', 'black', 12),
    tile('x1', 'red', 2),
  ];
  const openRes = openOkeyMelds(kat, 'seri');
  assert.equal(openRes.ok, true);
  assert.equal(kat.playerOpenedPoints, 105);
  assert.equal(kat.minOpenPoints, 106);

  const non = createOkeyRound('u1', 50, makeRng(5), { mode: 'katlamasiz' });
  non.okeyRef = { color: 'yellow', value: 1 };
  non.hand = [
    tile('r11', 'red', 11), tile('r12', 'red', 12), tile('r13', 'red', 13),
    tile('b11', 'blue', 11), tile('b12', 'blue', 12), tile('b13', 'blue', 13),
    tile('k10', 'black', 10), tile('k11', 'black', 11), tile('k12', 'black', 12),
    tile('x1', 'red', 2),
  ];
  const openNon = openOkeyMelds(non, 'seri');
  assert.equal(openNon.ok, true);
  assert.equal(non.minOpenPoints, 101);
});

test('openOkeyMelds and layOffOkeyTile reject illegal moves during draw phase', () => {
  const round = createOkeyRound('u1', 50, makeRng(21));
  round.phase = 'draw';
  assert.equal(openOkeyMelds(round, 'seri').ok, false);
  assert.equal(layOffOkeyTile(round, round.hand[0].id).ok, false);
});

test('layOffOkeyTile extends an opened seri meld, finishes, and populates finalStandings', () => {
  const round = createOkeyRound('u1', 50, makeRng(9), { playerName: 'Deneme' });
  round.okeyRef = { color: 'yellow', value: 1 };
  round.playerOpenedType = 'seri';
  round.playerOpenedPoints = 105;
  round.playerMelds = [
    {
      id: 'm1',
      ownerSeat: 'player',
      kind: 'seri',
      tiles: [tile('b10', 'blue', 10), tile('b11', 'blue', 11), tile('b12', 'blue', 12)],
      points: 33,
    },
  ];
  round.hand = [tile('b13', 'blue', 13)];

  const res = layOffOkeyTile(round, 'b13', 'm1');
  assert.equal(res.ok, true);
  assert.equal(round.playerMelds[0].tiles.length, 4);
  assert.equal(round.hand.length, 0);
  assert.equal(round.status, 'won');
  assert.equal(round.payout, round.firstPlacePrize);
  assert.equal(round.finishReason, 'normal');
  assert.equal(round.winnerName, 'Deneme');
  assert.equal(round.finalStandings?.length, 4);
  assert.equal(round.finalStandings?.[0].totalPenalty, 0);
  assert.equal(round.finalStandings?.[1].totalPenalty, 202);
});

test('discarding real wild okey as last tile triggers okey_finish with 2x penalty', () => {
  const round = createOkeyRound('u1', 50, makeRng(15), { playerName: 'OkeyUsta' });
  round.okeyRef = { color: 'red', value: 5 };
  round.phase = 'discard';
  round.playerOpenedType = 'seri';
  round.playerOpenedPoints = 110;
  round.hand = [tile('wild-last', 'red', 5)];
  const out = discardOkeyTile(round, 'wild-last', makeRng(15));
  assert.equal(out.ok, true);
  assert.equal(round.status, 'won');
  assert.equal(round.finishReason, 'okey_finish');
  assert.equal(round.finalStandings?.[0].seatId, 'player');
  assert.equal(round.finalStandings?.[1].totalPenalty, 404);
});

test('deck empty computes consistent winner and penalty standings from remaining hand values', () => {
  const round = createOkeyRound('u1', 50, makeRng(17), { playerName: 'OyuncuBir' });
  round.okeyRef = { color: 'yellow', value: 1 };
  round.phase = 'draw';
  round.deck = [];
  round.hand = [tile('p1', 'blue', 2)]; // 2 pts
  round.opponents[0].hand = [tile('t1', 'red', 13), tile('t2', 'black', 12)]; // 25 pts
  round.opponents[1].hand = [tile('l1', 'red', 10)]; // 10 pts
  round.opponents[2].hand = [tile('r1', 'black', 9)]; // 9 pts

  const drawRes = drawOkeyTile(round, 'deck');
  assert.equal(drawRes.ok, false);
  assert.equal(round.status, 'won');
  assert.equal(round.finishReason, 'deck_empty');
  assert.equal(round.winnerSeat, 'player');
  assert.equal(round.finalStandings?.[0].totalPenalty, 2);
  assert.equal(round.finalStandings?.[1].totalPenalty, 9);
  assert.equal(round.finalStandings?.[3].totalPenalty, 25);
});

test('abandonOkeyRound marks round abandoned and reports entry fee penalty without double charging', () => {
  const round = createOkeyRound('u1', 150, makeRng(3));
  const { penaltyApplied } = abandonOkeyRound(round);
  assert.equal(penaltyApplied, 150);
  assert.equal(round.status, 'abandoned');
  assert.equal(round.payout, 0);
  assert.equal(round.finishReason, 'abandoned');
  assert.equal(round.finalStandings?.length, 4);
  // Repeating abandon is idempotent
  assert.equal(abandonOkeyRound(round).penaltyApplied, 0);
});

test('detectPairs and detectBestMelds identify pairs, wraparound 12-13-1, and joker-filled runs cleanly', () => {
  const okeyRef = { color: 'red' as const, value: 3 };
  const hand = [
    tile('1', 'blue', 7), tile('2', 'blue', 7),
    tile('3', 'black', 9), tile('4', 'black', 9),
    tile('5', 'yellow', 4),
  ];
  assert.equal(detectPairs(hand, okeyRef).length, 2);
  assert.equal(detectBestMelds([tile('a', 'red', 10), tile('b', 'red', 11), tile('c', 'red', 12)], okeyRef).length, 1);
  assert.equal(detectBestMelds([tile('w1', 'black', 12), tile('w2', 'black', 13), tile('w3', 'black', 1)], okeyRef).length, 1);
  const jokerRun = detectBestMelds([tile('jr1', 'blue', 9), tile('jr2', 'red', 3), tile('jr3', 'blue', 11)], okeyRef);
  assert.equal(jokerRun.length, 1);
  assert.equal(jokerRun[0].points, 30);
});
