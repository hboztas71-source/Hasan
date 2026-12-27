import { createHash, randomBytes, randomInt } from 'node:crypto';
import {
  OKEY_ENTRY_BETS,
  OKEY_TURBO_TABLES,
  type OkeyBotPlayStyle,
  type OkeyBotTurnSummary,
  type OkeyChatEntry,
  type OkeyColor,
  type OkeyMeld,
  type OkeyMode,
  type OkeyOpponentPublic,
  type OkeyRoundPublicState,
  type OkeySeatId,
  type OkeyTile,
  type OkeyTurboStar,
} from '../src/shared/types.ts';

export type OkeyRealColor = Exclude<OkeyColor, 'joker'>;

export const OKEY_COLORS: readonly OkeyRealColor[] = ['red', 'blue', 'black', 'yellow'];
export { OKEY_ENTRY_BETS, OKEY_TURBO_TABLES };
export const BOT_THINK_MIN_SEC = 10;
export const BOT_THINK_MAX_SEC = 15;

export interface BotProfileCandidate {
  name: string;
  avatarKey: string;
}

export const TURKISH_BOT_NAME_POOL: readonly BotProfileCandidate[] = [
  { name: 'Mehmet', avatarKey: 'emre' },
  { name: 'Ahmet', avatarKey: 'emre' },
  { name: 'Emre', avatarKey: 'emre' },
  { name: 'Gamze', avatarKey: 'gamze' },
  { name: 'Merve', avatarKey: 'derya' },
  { name: 'Burak', avatarKey: 'emre' },
  { name: 'Zeynep', avatarKey: 'gamze' },
  { name: 'Derya', avatarKey: 'derya' },
  { name: 'Can', avatarKey: 'emre' },
  { name: 'Elif', avatarKey: 'gamze' },
  { name: 'Murat', avatarKey: 'emre' },
  { name: 'Selin', avatarKey: 'derya' },
  { name: 'Deniz', avatarKey: 'derya' },
  { name: 'Kaan', avatarKey: 'emre' },
  { name: 'Ece', avatarKey: 'gamze' },
];

const BOT_STYLES: readonly OkeyBotPlayStyle[] = ['seri_master', 'pair_hunter', 'tactical_defender'];

export interface OkeyOpponentInternal extends OkeyOpponentPublic {
  hand: OkeyTile[];
  playStyle: OkeyBotPlayStyle;
}

export interface OkeyRoundInternal {
  roundId: string;
  userId: string;
  idempotencyKey?: string;
  mode: OkeyMode;
  turboStars: OkeyTurboStar | null;
  entryBet: number;
  pot: number;
  firstPlacePrize: number;
  secondPlacePrize: number;
  quitPenaltyAmount: number;
  minOpenPoints: number;
  highestSeriOpened: number;
  minOpenPairs: number;
  highestCiftOpened: number;
  status: 'active' | 'won' | 'lost' | 'abandoned';
  phase: 'draw' | 'discard';
  turnCount: number;
  deck: OkeyTile[];
  gosterge: OkeyTile;
  okeyRef: { color: OkeyRealColor; value: number };
  discardPile: OkeyTile[];
  hand: OkeyTile[];
  playerOpenedType: 'none' | 'seri' | 'cift';
  playerOpenedPoints: number;
  playerMelds: OkeyMeld[];
  opponents: OkeyOpponentInternal[];
  chat: OkeyChatEntry[];
  lastBotTurns: OkeyBotTurnSummary[];
  statusMessage: string;
  winnerSeat?: OkeySeatId;
  payout?: number;
  withdrawableAdded?: number;
  usedFromWithdrawable?: number;
  payoutSettled?: boolean;
  seedHash: string;
  startedAt: string;
  updatedAt: string;
}

type RngFn = (max: number) => number;
const defaultRng: RngFn = (max) => randomInt(0, max);

const AI_CHAT_LINES = [
  'Güzel masa oldu, bol şans!',
  'Bu taş işime yaradı, aldım.',
  'Sıra bende, bakalım ne gelecek.',
  'Seri açmaya çok yaklaştım!',
  'Katlamalı elde dikkatli ol.',
  'İyi oyunlar!',
  'Harika bir el geliyor.',
  'Taş işlemek için fırsat kolluyorum.',
];

function makeId(prefix: string): string {
  return `${prefix}_${randomBytes(5).toString('hex')}`;
}

export function computeTablePrizes(
  entryBet: number,
  turboStars: OkeyTurboStar | null
): { pot: number; firstPlacePrize: number; secondPlacePrize: number } {
  if (!turboStars) {
    const pot = entryBet * 4;
    return { pot, firstPlacePrize: pot, secondPlacePrize: 0 };
  }
  const tier = OKEY_TURBO_TABLES.find((t) => t.stars === turboStars) ?? OKEY_TURBO_TABLES[0];
  const pot = entryBet * tier.potMultiplier;
  const secondPlacePrize = Math.round((pot * tier.secondPlacePct) / 100);
  const firstPlacePrize = pot - secondPlacePrize;
  return { pot, firstPlacePrize, secondPlacePrize };
}

export function buildOkeyDeck(rng: RngFn = defaultRng): OkeyTile[] {
  const tiles: OkeyTile[] = [];
  for (const color of OKEY_COLORS) {
    for (let value = 1; value <= 13; value += 1) {
      for (let copy = 0; copy < 2; copy += 1) {
        tiles.push({
          id: `${color}-${value}-${copy}-${randomBytes(2).toString('hex')}`,
          color,
          value,
          isJoker: false,
          isFakeJoker: false,
        });
      }
    }
  }
  for (let i = 0; i < 2; i += 1) {
    tiles.push({
      id: `fake-joker-${i}-${randomBytes(2).toString('hex')}`,
      color: 'joker',
      value: 0,
      isJoker: false,
      isFakeJoker: true,
    });
  }
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = rng(i + 1);
    const tmp = tiles[i];
    tiles[i] = tiles[j];
    tiles[j] = tmp;
  }
  return tiles;
}

export function resolveOkeyTile(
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

function tagJokers(
  tiles: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): OkeyTile[] {
  return tiles.map((t) => ({
    ...t,
    isJoker: !t.isFakeJoker && t.color === okeyRef.color && t.value === okeyRef.value,
  }));
}

export function validateSeriMeld(
  tiles: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): { valid: boolean; points: number } {
  if (tiles.length < 3 || tiles.length > 13) return { valid: false, points: 0 };

  const resolved = tiles.map((t) => resolveOkeyTile(t, okeyRef));
  const wildCount = resolved.filter((r) => r.isWild).length;
  const normals = resolved.filter((r) => !r.isWild);

  if (normals.length === 0) {
    return { valid: true, points: tiles.length * okeyRef.value };
  }

  // Set (same value, distinct colors, 3-4 tiles)
  if (tiles.length <= 4) {
    const firstVal = normals[0].value;
    const allSameVal = normals.every((n) => n.value === firstVal);
    const colors = new Set(normals.map((n) => n.color));
    if (allSameVal && colors.size === normals.length) {
      return { valid: true, points: firstVal * tiles.length };
    }
  }

  // Run (same color, consecutive values; supports 12-13-1 wrap)
  const firstColor = normals[0].color;
  if (normals.every((n) => n.color === firstColor)) {
    const tryStartValues = (values: number[], allowHighAce: boolean): number | null => {
      const sorted = [...values].sort((a, b) => a - b);
      for (let i = 1; i < sorted.length; i += 1) {
        if (sorted[i] === sorted[i - 1]) return null;
      }
      const span = sorted[sorted.length - 1] - sorted[0] + 1;
      const gaps = span - sorted.length;
      if (gaps > wildCount) return null;
      const extraWilds = wildCount - gaps;
      let start = sorted[0];
      let end = sorted[sorted.length - 1];
      let rem = extraWilds;
      while (rem > 0 && end < (allowHighAce ? 14 : 13)) {
        end += 1;
        rem -= 1;
      }
      while (rem > 0 && start > 1) {
        start -= 1;
        rem -= 1;
      }
      if (rem > 0 || end - start + 1 !== tiles.length) return null;
      let pts = 0;
      for (let v = start; v <= end; v += 1) {
        pts += v === 14 ? 1 : v;
      }
      return pts;
    };

    const normalPts = tryStartValues(
      normals.map((n) => n.value),
      false
    );
    if (normalPts !== null) return { valid: true, points: normalPts };

    if (normals.some((n) => n.value === 1)) {
      const highAceVals = normals.map((n) => (n.value === 1 ? 14 : n.value));
      const wrapPts = tryStartValues(highAceVals, true);
      if (wrapPts !== null) return { valid: true, points: wrapPts };
    }
  }

  return { valid: false, points: 0 };
}

export function validateCiftMeld(
  tiles: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): { valid: boolean; points: number } {
  if (tiles.length !== 2) return { valid: false, points: 0 };
  const a = resolveOkeyTile(tiles[0], okeyRef);
  const b = resolveOkeyTile(tiles[1], okeyRef);
  if (a.isWild && b.isWild) return { valid: true, points: okeyRef.value * 2 };
  if (a.isWild) return { valid: true, points: b.value * 2 };
  if (b.isWild) return { valid: true, points: a.value * 2 };
  if (a.color === b.color && a.value === b.value) {
    return { valid: true, points: a.value * 2 };
  }
  return { valid: false, points: 0 };
}

export function detectBestMelds(
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number },
  ownerSeat?: OkeySeatId
): OkeyMeld[] {
  const used = new Set<string>();
  const melds: OkeyMeld[] = [];

  for (const color of OKEY_COLORS) {
    const colorTiles = hand
      .filter((t) => {
        const r = resolveOkeyTile(t, okeyRef);
        return !used.has(t.id) && !r.isWild && r.color === color;
      })
      .sort((a, b) => resolveOkeyTile(a, okeyRef).value - resolveOkeyTile(b, okeyRef).value);

    const byVal = new Map<number, OkeyTile[]>();
    for (const t of colorTiles) {
      const v = resolveOkeyTile(t, okeyRef).value;
      const arr = byVal.get(v) ?? [];
      arr.push(t);
      byVal.set(v, arr);
    }

    let madeRun = true;
    while (madeRun) {
      madeRun = false;
      const vals = [...byVal.keys()].filter((v) => (byVal.get(v)?.length ?? 0) > 0).sort((a, b) => a - b);
      let runVals: number[] = [];
      for (const v of vals) {
        if (runVals.length === 0 || v === runVals[runVals.length - 1] + 1) {
          runVals.push(v);
        } else {
          if (runVals.length >= 3) break;
          runVals = [v];
        }
      }
      if (runVals.length >= 3) {
        const picked: OkeyTile[] = [];
        for (const v of runVals) {
          const t = byVal.get(v)?.shift();
          if (t) {
            picked.push(t);
            used.add(t.id);
          }
        }
        const check = validateSeriMeld(picked, okeyRef);
        if (check.valid) {
          melds.push({ id: makeId('m'), ownerSeat, kind: 'seri', tiles: picked, points: check.points });
          madeRun = true;
        }
      }
    }
  }

  for (let v = 13; v >= 1; v -= 1) {
    const byColor = new Map<OkeyRealColor, OkeyTile>();
    for (const t of hand) {
      if (used.has(t.id)) continue;
      const r = resolveOkeyTile(t, okeyRef);
      if (!r.isWild && r.value === v && !byColor.has(r.color)) {
        byColor.set(r.color, t);
      }
    }
    if (byColor.size >= 3) {
      const picked = [...byColor.values()].slice(0, 4);
      const check = validateSeriMeld(picked, okeyRef);
      if (check.valid) {
        picked.forEach((t) => used.add(t.id));
        melds.push({ id: makeId('m'), ownerSeat, kind: 'seri', tiles: picked, points: check.points });
      }
    }
  }

  const jokers = hand.filter((t) => !used.has(t.id) && resolveOkeyTile(t, okeyRef).isWild);
  if (jokers.length > 0) {
    for (let v = 13; v >= 1 && jokers.length > 0; v -= 1) {
      const byColor = new Map<OkeyRealColor, OkeyTile>();
      for (const t of hand) {
        if (used.has(t.id)) continue;
        const r = resolveOkeyTile(t, okeyRef);
        if (!r.isWild && r.value === v && !byColor.has(r.color)) {
          byColor.set(r.color, t);
        }
      }
      if (byColor.size === 2) {
        const j = jokers.shift()!;
        const picked = [...byColor.values(), j];
        const check = validateSeriMeld(picked, okeyRef);
        if (check.valid) {
          picked.forEach((t) => used.add(t.id));
          melds.push({ id: makeId('m'), ownerSeat, kind: 'seri', tiles: picked, points: check.points });
        }
      }
    }
  }

  return melds;
}

export function detectPairs(
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number },
  ownerSeat?: OkeySeatId
): OkeyMeld[] {
  const used = new Set<string>();
  const melds: OkeyMeld[] = [];
  for (let i = 0; i < hand.length; i += 1) {
    if (used.has(hand[i].id)) continue;
    const a = resolveOkeyTile(hand[i], okeyRef);
    if (a.isWild) continue;
    for (let j = i + 1; j < hand.length; j += 1) {
      if (used.has(hand[j].id)) continue;
      const b = resolveOkeyTile(hand[j], okeyRef);
      if (!b.isWild && a.color === b.color && a.value === b.value) {
        used.add(hand[i].id);
        used.add(hand[j].id);
        melds.push({
          id: makeId('p'),
          ownerSeat,
          kind: 'cift',
          tiles: [hand[i], hand[j]],
          points: a.value * 2,
        });
        break;
      }
    }
  }
  return melds;
}

export function calculateHandPenalty(
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): number {
  return hand.reduce((sum, tile) => {
    const r = resolveOkeyTile(tile, okeyRef);
    if (r.isWild) return sum + 25;
    return sum + r.value;
  }, 0);
}

/**
 * Checks whether a single tile can extend an opened 'seri' meld (run or set).
 */
export function tryExtendMeld(
  meld: OkeyMeld,
  tile: OkeyTile,
  okeyRef: { color: OkeyRealColor; value: number }
): { ok: true; updatedTiles: OkeyTile[]; points: number } | { ok: false } {
  if (meld.kind !== 'seri') return { ok: false };
  const candidate = [...meld.tiles, tile];
  const check = validateSeriMeld(candidate, okeyRef);
  if (!check.valid) return { ok: false };
  return { ok: true, updatedTiles: candidate, points: check.points };
}

function getAllOpenMelds(round: OkeyRoundInternal): OkeyMeld[] {
  return [
    ...round.playerMelds,
    ...round.opponents.flatMap((o) => o.melds),
  ];
}

function applyOpeningThresholdUpdate(
  round: OkeyRoundInternal,
  kind: 'seri' | 'cift',
  openedTotalPoints: number,
  openedTotalPairs: number
): void {
  if (kind === 'seri') {
    if (openedTotalPoints > round.highestSeriOpened) {
      round.highestSeriOpened = openedTotalPoints;
    }
    if (round.mode === 'katlamali') {
      round.minOpenPoints = Math.max(round.minOpenPoints, openedTotalPoints + 1);
    }
  } else {
    if (openedTotalPairs > round.highestCiftOpened) {
      round.highestCiftOpened = openedTotalPairs;
    }
    if (round.mode === 'katlamali') {
      round.minOpenPairs = Math.max(round.minOpenPairs, openedTotalPairs + 1);
    }
  }
}

export interface CreateOkeyOptions {
  mode?: OkeyMode;
  turboStars?: OkeyTurboStar | null;
  idempotencyKey?: string;
  excludeNames?: string[];
}

export function createOkeyRound(
  userId: string,
  entryBet: number,
  rng: RngFn = defaultRng,
  options: CreateOkeyOptions = {}
): OkeyRoundInternal {
  const now = new Date().toISOString();
  const mode: OkeyMode = options.mode === 'katlamali' ? 'katlamali' : 'katlamasiz';
  const turboStars: OkeyTurboStar | null =
    options.turboStars && options.turboStars >= 1 && options.turboStars <= 6
      ? (options.turboStars as OkeyTurboStar)
      : null;

  const { pot, firstPlacePrize, secondPlacePrize } = computeTablePrizes(entryBet, turboStars);
  const deck = buildOkeyDeck(rng);
  const seedHash = createHash('sha256')
    .update(deck.map((t) => `${t.color}:${t.value}:${t.isFakeJoker ? 1 : 0}`).join('|'))
    .digest('hex')
    .slice(0, 16);

  const gIdx = deck.findIndex((t) => !t.isFakeJoker);
  const gosterge = deck.splice(gIdx >= 0 ? gIdx : 0, 1)[0];
  const okeyRef = {
    color: gosterge.color as OkeyRealColor,
    value: gosterge.value === 13 ? 1 : gosterge.value + 1,
  };

  const taggedDeck = tagJokers(deck, okeyRef);
  const playerHand = taggedDeck.splice(0, 22);
  const topHand = taggedDeck.splice(0, 21);
  const leftHand = taggedDeck.splice(0, 21);
  const rightHand = taggedDeck.splice(0, 21);

  const excludedLower = new Set(
    (options.excludeNames ?? []).map((n) => n.trim().toLowerCase()).filter(Boolean)
  );
  const availableProfiles = TURKISH_BOT_NAME_POOL.filter(
    (p) => !excludedLower.has(p.name.toLowerCase())
  );
  const fallbackPool =
    availableProfiles.length >= 3
      ? [...availableProfiles]
      : [
          { name: 'Oyuncu_Kuzey', avatarKey: 'gamze' },
          { name: 'Oyuncu_Bati', avatarKey: 'emre' },
          { name: 'Oyuncu_Dogu', avatarKey: 'derya' },
        ];
  // Fisher-Yates shuffle with rng so bot names vary cleanly between games
  for (let i = fallbackPool.length - 1; i > 0; i -= 1) {
    const j = rng(i + 1);
    const tmp = fallbackPool[i];
    fallbackPool[i] = fallbackPool[j];
    fallbackPool[j] = tmp;
  }
  const styles = [...BOT_STYLES];
  for (let i = styles.length - 1; i > 0; i -= 1) {
    const j = rng(i + 1);
    const tmp = styles[i];
    styles[i] = styles[j];
    styles[j] = tmp;
  }
  const pickedProfiles = fallbackPool.slice(0, 3);
  const startingChips = [
    125000 + rng(90) * 1000,
    118000 + rng(95) * 1000,
    132000 + rng(85) * 1000,
  ];

  const opponents: OkeyOpponentInternal[] = [
    {
      id: 'top',
      name: pickedProfiles[0].name,
      avatarKey: pickedProfiles[0].avatarKey,
      isBot: true,
      playStyle: styles[0],
      chips: startingChips[0],
      tileCount: topHand.length,
      openedType: 'none',
      openedPoints: 0,
      melds: [],
      hand: topHand,
      lastMessage: 'Bol şans, keyifli oyun!',
    },
    {
      id: 'left',
      name: pickedProfiles[1].name,
      avatarKey: pickedProfiles[1].avatarKey,
      isBot: true,
      playStyle: styles[1],
      chips: startingChips[1],
      tileCount: leftHand.length,
      openedType: 'none',
      openedPoints: 0,
      melds: [],
      hand: leftHand,
    },
    {
      id: 'right',
      name: pickedProfiles[2].name,
      avatarKey: pickedProfiles[2].avatarKey,
      isBot: true,
      playStyle: styles[2],
      chips: startingChips[2],
      tileCount: rightHand.length,
      openedType: 'none',
      openedPoints: 0,
      melds: [],
      hand: rightHand,
    },
  ];

  const modeLabel = mode === 'katlamali' ? 'Katlamalı 101' : 'Katlamasız 101';
  const turboLabel = turboStars ? ` · ${turboStars}★ Turbo` : '';

  return {
    roundId: makeId('okey'),
    userId,
    idempotencyKey: options.idempotencyKey,
    mode,
    turboStars,
    entryBet,
    pot,
    firstPlacePrize,
    secondPlacePrize,
    quitPenaltyAmount: entryBet,
    minOpenPoints: 101,
    highestSeriOpened: 0,
    minOpenPairs: 5,
    highestCiftOpened: 0,
    status: 'active',
    phase: 'discard', // First player gets 22 tiles and starts by discarding!
    turnCount: 1,
    deck: taggedDeck,
    gosterge,
    okeyRef,
    discardPile: [],
    hand: playerHand,
    playerOpenedType: 'none',
    playerOpenedPoints: 0,
    playerMelds: [],
    opponents,
    chat: [
      {
        id: makeId('msg'),
        senderId: 'top',
        senderName: pickedProfiles[0].name,
        isBot: true,
        text: `${modeLabel}${turboLabel} masasına hoş geldin! Bol şans.`,
        createdAt: now,
      },
    ],
    lastBotTurns: [],
    statusMessage: `22 taş elinde! (${modeLabel}${turboLabel}) Seri/Çift açabilir veya bir taş atabilirsin.`,
    seedHash,
    startedAt: now,
    updatedAt: now,
  };
}

export function drawOkeyTile(
  round: OkeyRoundInternal,
  source: 'deck' | 'discard'
): { ok: true; tile: OkeyTile } | { ok: false; error: string } {
  if (round.status !== 'active') return { ok: false, error: 'Bu el tamamlandı.' };
  if (round.phase !== 'draw') return { ok: false, error: 'Önce elinden bir taş atmalısın.' };

  let tile: OkeyTile | undefined;
  if (source === 'discard') {
    if (round.discardPile.length === 0) {
      return { ok: false, error: 'Yandan alınacak taş yok.' };
    }
    tile = round.discardPile.pop();
    round.statusMessage = 'Yandan atılan taşı aldın! Seri/Çift aç, taş işle veya bir taş at.';
  } else {
    if (round.deck.length === 0) {
      settleDeckEmpty(round);
      return { ok: false, error: 'Deste bitti, el puanlara göre sonuçlandı.' };
    }
    tile = round.deck.pop();
    round.statusMessage = 'Desteden taş çektin! Bir taş seçip Yere At.';
  }

  if (!tile) return { ok: false, error: 'Taş çekilemedi.' };
  round.hand.push(tile);
  round.phase = 'discard';
  round.updatedAt = new Date().toISOString();
  return { ok: true, tile };
}

export function openOkeyMelds(
  round: OkeyRoundInternal,
  kind: 'seri' | 'cift',
  selectedTileIds?: string[]
): { ok: true; addedMelds: OkeyMeld[]; totalPoints: number } | { ok: false; error: string } {
  if (round.status !== 'active') return { ok: false, error: 'Bu el tamamlandı.' };

  if (round.playerOpenedType !== 'none' && round.playerOpenedType !== kind) {
    return {
      ok: false,
      error:
        round.playerOpenedType === 'seri'
          ? 'Seri açtığın için bu elde Çift açamazsın.'
          : 'Çift açtığın için bu elde Seri açamazsın.',
    };
  }

  let candidateMelds: OkeyMeld[] = [];
  if (selectedTileIds && selectedTileIds.length > 0) {
    const selectedSet = new Set(selectedTileIds);
    const chosen = round.hand.filter((t) => selectedSet.has(t.id));
    if (chosen.length === 0) {
      return { ok: false, error: 'Seçilen taşlar bulunamadı.' };
    }
    if (kind === 'seri') {
      const check = validateSeriMeld(chosen, round.okeyRef);
      if (!check.valid) {
        return {
          ok: false,
          error: 'Seçili taşlar geçerli bir seri (ardışık aynı renk veya farklı renk aynı sayı) oluşturmuyor.',
        };
      }
      candidateMelds = [{ id: makeId('m'), ownerSeat: 'player', kind: 'seri', tiles: chosen, points: check.points }];
    } else {
      const check = validateCiftMeld(chosen, round.okeyRef);
      if (!check.valid) {
        return { ok: false, error: 'Çift açmak için aynı renk ve aynı sayıda 2 taş seçmelisin.' };
      }
      candidateMelds = [{ id: makeId('p'), ownerSeat: 'player', kind: 'cift', tiles: chosen, points: check.points }];
    }
  } else {
    candidateMelds =
      kind === 'seri'
        ? detectBestMelds(round.hand, round.okeyRef, 'player')
        : detectPairs(round.hand, round.okeyRef, 'player');
  }

  if (candidateMelds.length === 0) {
    return {
      ok: false,
      error:
        kind === 'seri'
          ? 'Elinde açmaya hazır geçerli bir seri (min. 3 taş) bulunamadı.'
          : 'Elinde açmaya hazır çift bulunamadı.',
    };
  }

  const newPoints = candidateMelds.reduce((s, m) => s + m.points, 0);
  const combinedPoints = round.playerOpenedPoints + newPoints;
  const combinedPairs = round.playerMelds.length + candidateMelds.length;

  if (round.playerOpenedType === 'none') {
    if (kind === 'seri' && combinedPoints < round.minOpenPoints) {
      return {
        ok: false,
        error: `${round.mode === 'katlamali' ? 'Katlamalı modda' : 'Bu masada'} Seri açmak için en az ${round.minOpenPoints} puan gerekiyor (Hazır: ${combinedPoints}).`,
      };
    }
    if (kind === 'cift' && combinedPairs < round.minOpenPairs) {
      return {
        ok: false,
        error: `${round.mode === 'katlamali' ? 'Katlamalı modda' : 'Bu masada'} Çift açmak için en az ${round.minOpenPairs} çift gerekiyor (Hazır: ${combinedPairs}).`,
      };
    }
  }

  const removeIds = new Set(candidateMelds.flatMap((m) => m.tiles.map((t) => t.id)));
  round.hand = round.hand.filter((t) => !removeIds.has(t.id));
  round.playerMelds.push(...candidateMelds);
  round.playerOpenedType = kind;
  round.playerOpenedPoints = combinedPoints;

  applyOpeningThresholdUpdate(round, kind, combinedPoints, combinedPairs);

  round.statusMessage =
    kind === 'seri'
      ? `Harika! ${newPoints} puanlık seri açtın (Toplam: ${combinedPoints}${round.mode === 'katlamali' ? ` · Yeni sınır: ${round.minOpenPoints}` : ''}).`
      : `Harika! ${candidateMelds.length} çift açtın (Toplam: ${combinedPairs} çift).`;
  round.updatedAt = new Date().toISOString();

  if (round.hand.length === 0) {
    round.status = 'won';
    round.winnerSeat = 'player';
    round.payout = round.firstPlacePrize;
    round.statusMessage = `Tebrikler! Elindeki tüm taşları bitirdin ve ${round.firstPlacePrize.toLocaleString('tr-TR')} TL kazandın!`;
  }

  return { ok: true, addedMelds: candidateMelds, totalPoints: combinedPoints };
}

/**
 * Lay off (taş işleme) a single tile from the player's hand onto ANY opened 'seri' meld on the table.
 */
export function layOffOkeyTile(
  round: OkeyRoundInternal,
  tileId: string,
  targetMeldId?: string
): { ok: true; meld: OkeyMeld; tile: OkeyTile } | { ok: false; error: string } {
  if (round.status !== 'active') return { ok: false, error: 'Bu el tamamlandı.' };
  if (round.playerOpenedType === 'none') {
    return { ok: false, error: 'Taş işlemek için önce kendi elini (Seri veya Çift) açmalısın.' };
  }
  const tileIdx = round.hand.findIndex((t) => t.id === tileId);
  if (tileIdx < 0) return { ok: false, error: 'Seçilen taş elinde bulunamadı.' };
  const tile = round.hand[tileIdx];

  const allMelds = getAllOpenMelds(round);
  const candidates = targetMeldId
    ? allMelds.filter((m) => m.id === targetMeldId)
    : allMelds.filter((m) => m.kind === 'seri');

  for (const meld of candidates) {
    const ext = tryExtendMeld(meld, tile, round.okeyRef);
    if (ext.ok) {
      meld.tiles = ext.updatedTiles;
      meld.points = ext.points;
      round.hand.splice(tileIdx, 1);
      round.statusMessage = `${tile.isFakeJoker ? 'Sahte Okey' : `${tile.value}`} taşı açılan seriye işlendi!`;
      round.updatedAt = new Date().toISOString();

      if (round.hand.length === 0) {
        round.status = 'won';
        round.winnerSeat = 'player';
        round.payout = round.firstPlacePrize;
        round.statusMessage = `Tebrikler! Taş işleyip bitirdin ve ${round.firstPlacePrize.toLocaleString('tr-TR')} TL kazandın!`;
      }
      return { ok: true, meld, tile };
    }
  }

  return {
    ok: false,
    error: 'Bu taş masadaki açılmış herhangi bir seriye işlenemiyor.',
  };
}

function countAdjacentSynergy(
  tile: OkeyTile,
  hand: OkeyTile[],
  okeyRef: { color: OkeyRealColor; value: number }
): number {
  const r = resolveOkeyTile(tile, okeyRef);
  if (r.isWild) return 100;
  let score = 0;
  for (const other of hand) {
    if (other.id === tile.id) continue;
    const o = resolveOkeyTile(other, okeyRef);
    if (o.isWild) continue;
    // Same color consecutive or 1-gap connector
    if (o.color === r.color) {
      const diff = Math.abs(o.value - r.value);
      if (diff === 1 || (r.value === 1 && o.value === 13) || (r.value === 13 && o.value === 1)) {
        score += 4;
      } else if (diff === 2) {
        score += 2;
      } else if (diff === 0) {
        score += 3; // pair synergy
      }
    } else if (o.value === r.value) {
      score += 3; // set synergy
    }
  }
  return score;
}

function shouldBotTakeDiscard(
  opp: OkeyOpponentInternal,
  discardTile: OkeyTile,
  round: OkeyRoundInternal,
  rng: RngFn
): boolean {
  const okeyRef = round.okeyRef;
  if (resolveOkeyTile(discardTile, okeyRef).isWild) return true;

  // If already opened, take if it can immediately lay off onto any open table meld
  if (opp.openedType !== 'none') {
    const canLayOff = getAllOpenMelds(round).some(
      (m) => m.kind === 'seri' && tryExtendMeld(m, discardTile, okeyRef).ok
    );
    if (canLayOff) return true;
  }

  const currentMeldsPts = detectBestMelds(opp.hand, okeyRef).reduce((s, m) => s + m.points, 0);
  const currentPairs = detectPairs(opp.hand, okeyRef).length;
  const withTile = [...opp.hand, discardTile];
  const nextMeldsPts = detectBestMelds(withTile, okeyRef).reduce((s, m) => s + m.points, 0);
  const nextPairs = detectPairs(withTile, okeyRef).length;
  const synergy = countAdjacentSynergy(discardTile, opp.hand, okeyRef);

  if (opp.playStyle === 'pair_hunter') {
    if (nextPairs > currentPairs) return true;
    if (nextMeldsPts >= currentMeldsPts + 18) return true;
    return synergy >= 6 && rng(100) < 35;
  }

  if (opp.playStyle === 'seri_master') {
    if (nextMeldsPts > currentMeldsPts + 2) return true;
    if (nextPairs > currentPairs && currentPairs >= 3) return true;
    return synergy >= 5 && rng(100) < 40;
  }

  // tactical_defender: conservative unless high value gain
  if (nextMeldsPts >= currentMeldsPts + 12) return true;
  if (nextPairs > currentPairs && currentPairs >= 4) return true;
  return false;
}

function pickSmartBotDiscardIndex(
  opp: OkeyOpponentInternal,
  round: OkeyRoundInternal,
  rng: RngFn
): number {
  const hand = opp.hand;
  const okeyRef = round.okeyRef;
  const activeMelds = detectBestMelds(hand, okeyRef);
  const pairMelds = detectPairs(hand, okeyRef);
  const protectedSeriIds = new Set(activeMelds.flatMap((m) => m.tiles.map((t) => t.id)));
  const protectedPairIds = new Set(pairMelds.flatMap((m) => m.tiles.map((t) => t.id)));

  // Track frequencies of tiles already discarded/opened on table to avoid feeding opponents
  const seenCounts = new Map<string, number>();
  for (const dt of round.discardPile) {
    const r = resolveOkeyTile(dt, okeyRef);
    const key = `${r.color}:${r.value}`;
    seenCounts.set(key, (seenCounts.get(key) ?? 0) + 1);
  }
  for (const meld of getAllOpenMelds(round)) {
    for (const mt of meld.tiles) {
      const r = resolveOkeyTile(mt, okeyRef);
      const key = `${r.color}:${r.value}`;
      seenCounts.set(key, (seenCounts.get(key) ?? 0) + 1);
    }
  }

  const tableSeris = getAllOpenMelds(round).filter((m) => m.kind === 'seri');

  // Rank non-wild candidate tiles by how expendable they are (higher score = safer/better to discard)
  const candidates: Array<{ idx: number; score: number }> = [];
  for (let i = 0; i < hand.length; i += 1) {
    const t = hand[i];
    const r = resolveOkeyTile(t, okeyRef);
    if (r.isWild) continue;

    let score = r.value; // High isolated tiles incur heavier penalties if unplayed
    const inSeri = protectedSeriIds.has(t.id);
    const inPair = protectedPairIds.has(t.id);

    if (inSeri) {
      score -= opp.playStyle === 'pair_hunter' ? 28 : 45;
    }
    if (inPair) {
      score -= opp.playStyle === 'pair_hunter' ? 42 : 16;
    }

    // Protect connectors (adjacent / 1-gap / same-number tiles)
    const synergy = countAdjacentSynergy(t, hand, okeyRef);
    score -= synergy * (opp.playStyle === 'tactical_defender' ? 2.8 : 2.2);

    // Defensive bonus: if tile copy already seen on table, safer to discard
    const seen = seenCounts.get(`${r.color}:${r.value}`) ?? 0;
    if (opp.playStyle === 'tactical_defender') {
      score += seen * 5;
    } else {
      score += seen * 2;
    }

    // If bot hasn't opened yet, avoid throwing a tile that directly extends an opponent's opened meld
    if (opp.openedType === 'none') {
      const feedsOpponent = tableSeris.some((m) => tryExtendMeld(m, t, okeyRef).ok);
      if (feedsOpponent) {
        score -= opp.playStyle === 'tactical_defender' ? 14 : 5;
      }
    }

    // Slight controlled variance so decisions aren't identical deterministic loops
    score += rng(4);
    candidates.push({ idx: i, score });
  }

  if (candidates.length === 0) return 0;
  candidates.sort((a, b) => b.score - a.score);

  // Occasionally pick the 2nd best discard when scores are close for natural human-like variation
  if (candidates.length >= 2 && candidates[0].score - candidates[1].score <= 3 && rng(100) < 28) {
    return candidates[1].idx;
  }
  return candidates[0].idx;
}

function settleDeckEmpty(round: OkeyRoundInternal): void {
  const ranked: Array<{ seat: OkeySeatId; penalty: number }> = [
    {
      seat: 'player' as OkeySeatId,
      penalty: calculateHandPenalty(round.hand, round.okeyRef) - round.playerOpenedPoints * 0.4,
    },
    ...round.opponents.map((opp) => ({
      seat: opp.id as OkeySeatId,
      penalty: calculateHandPenalty(opp.hand, round.okeyRef) - opp.openedPoints * 0.4,
    })),
  ].sort((a, b) => a.penalty - b.penalty);

  const first = ranked[0];
  const second = ranked[1];
  round.winnerSeat = first.seat;

  if (first.seat === 'player') {
    round.status = 'won';
    round.payout = round.firstPlacePrize;
    round.statusMessage = `Deste bitti! 1. oldun ve ${round.firstPlacePrize.toLocaleString('tr-TR')} TL kazandın!`;
  } else if (second?.seat === 'player' && round.secondPlacePrize > 0) {
    round.status = 'won';
    round.payout = round.secondPlacePrize;
    round.statusMessage = `Deste bitti! 2. oldun ve ${round.secondPlacePrize.toLocaleString('tr-TR')} TL Turbo ödülü kazandın!`;
  } else {
    const winner = round.opponents.find((o) => o.id === first.seat);
    round.status = 'lost';
    round.payout = 0;
    round.statusMessage = `Deste bitti. Masayı ${winner?.name ?? 'Bot'} kazandı.`;
  }
  round.updatedAt = new Date().toISOString();
}

export function discardOkeyTile(
  round: OkeyRoundInternal,
  tileId: string,
  rng: RngFn = defaultRng
): { ok: true } | { ok: false; error: string } {
  if (round.status !== 'active') return { ok: false, error: 'Bu el tamamlandı.' };
  if (round.phase !== 'discard') {
    return { ok: false, error: 'Taş atmadan önce desteden veya yandan taş çekmelisin.' };
  }

  const idx = round.hand.findIndex((t) => t.id === tileId);
  if (idx < 0) return { ok: false, error: 'Seçtiğin taş elinde bulunamadı.' };

  const [discarded] = round.hand.splice(idx, 1);
  round.discardPile.push(discarded);
  round.updatedAt = new Date().toISOString();

  if (round.hand.length === 0) {
    round.status = 'won';
    round.winnerSeat = 'player';
    round.payout = round.firstPlacePrize;
    round.statusMessage = `Tebrikler! Son taşı attın ve ${round.firstPlacePrize.toLocaleString('tr-TR')} TL kazandın!`;
    return { ok: true };
  }

  const botTurns: OkeyBotTurnSummary[] = [];
  const order: Array<Exclude<OkeySeatId, 'player'>> = ['right', 'top', 'left'];

  for (const seatId of order) {
    const opp = round.opponents.find((o) => o.id === seatId);
    if (!opp) continue;

    const thinkSeconds = BOT_THINK_MIN_SEC + rng(BOT_THINK_MAX_SEC - BOT_THINK_MIN_SEC + 1);
    opp.thinkSeconds = thinkSeconds;

    let tookDiscard = false;
    const topDiscard = round.discardPile[round.discardPile.length - 1];
    if (topDiscard && shouldBotTakeDiscard(opp, topDiscard, round, rng)) {
      const taken = round.discardPile.pop()!;
      opp.hand.push(taken);
      tookDiscard = true;
    } else {
      if (round.deck.length === 0) {
        settleDeckEmpty(round);
        round.lastBotTurns = botTurns;
        return { ok: true };
      }
      opp.hand.push(round.deck.pop()!);
    }

    let openedKind: 'seri' | 'cift' | undefined;
    let openedPoints: number | undefined;
    let laidOffCount = 0;

    // Bot checks if it can open Seri or Cift legally respecting Katlamali/Katlamasiz rules and playStyle
    if (opp.openedType === 'none') {
      const bestSeri = detectBestMelds(opp.hand, round.okeyRef, opp.id);
      const seriPts = bestSeri.reduce((s, m) => s + m.points, 0);
      const bestPairs = detectPairs(opp.hand, round.okeyRef, opp.id);

      const preferPairs =
        opp.playStyle === 'pair_hunter' && bestPairs.length >= round.minOpenPairs;
      const canOpenSeri = seriPts >= round.minOpenPoints && bestSeri.length > 0;
      const canOpenCift = bestPairs.length >= round.minOpenPairs;

      if (preferPairs || (!canOpenSeri && canOpenCift)) {
        const usedIds = new Set(bestPairs.flatMap((m) => m.tiles.map((t) => t.id)));
        opp.hand = opp.hand.filter((t) => !usedIds.has(t.id));
        opp.melds.push(...bestPairs);
        opp.openedType = 'cift';
        opp.openedPoints = bestPairs.reduce((s, m) => s + m.points, 0);
        openedKind = 'cift';
        openedPoints = bestPairs.length;
        applyOpeningThresholdUpdate(round, 'cift', 0, bestPairs.length);
        const txt = `${bestPairs.length} Çift Açtım!`;
        opp.lastMessage = txt;
        round.chat.push({ id: makeId('msg'), senderId: opp.id, senderName: opp.name, isBot: true, text: txt, createdAt: new Date().toISOString() });
      } else if (canOpenSeri) {
        const usedIds = new Set(bestSeri.flatMap((m) => m.tiles.map((t) => t.id)));
        opp.hand = opp.hand.filter((t) => !usedIds.has(t.id));
        opp.melds.push(...bestSeri);
        opp.openedType = 'seri';
        opp.openedPoints = seriPts;
        openedKind = 'seri';
        openedPoints = seriPts;
        applyOpeningThresholdUpdate(round, 'seri', seriPts, 0);
        const txt = `${seriPts} puan ile Seri Açtım!`;
        opp.lastMessage = txt;
        round.chat.push({ id: makeId('msg'), senderId: opp.id, senderName: opp.name, isBot: true, text: txt, createdAt: new Date().toISOString() });
      }
    } else {
      // Bot can lay off compatible single tiles onto opened table seri melds
      const tableSeris = getAllOpenMelds(round).filter((m) => m.kind === 'seri');
      for (let hi = opp.hand.length - 1; hi >= 0; hi -= 1) {
        if (opp.hand.length <= 1) break; // keep 1 to discard
        const t = opp.hand[hi];
        for (const meld of tableSeris) {
          const ext = tryExtendMeld(meld, t, round.okeyRef);
          if (ext.ok) {
            meld.tiles = ext.updatedTiles;
            meld.points = ext.points;
            opp.hand.splice(hi, 1);
            laidOffCount += 1;
            break;
          }
        }
      }
    }

    // Smart discard
    const dropIdx = pickSmartBotDiscardIndex(opp, round, rng);
    const [oppDrop] = opp.hand.splice(dropIdx, 1);
    round.discardPile.push(oppDrop);
    opp.tileCount = opp.hand.length;

    const parts: string[] = [tookDiscard ? 'Yandan taş aldı' : 'Desteden çekti'];
    if (openedKind === 'seri') parts.push(`${openedPoints} puan Seri Açtı`);
    if (openedKind === 'cift') parts.push(`${openedPoints} Çift Açtı`);
    if (laidOffCount > 0) parts.push(`${laidOffCount} taş işledi`);
    const actionText = parts.join(' · ');
    opp.lastAction = actionText;

    botTurns.push({
      seatId: opp.id,
      name: opp.name,
      isBot: true,
      thinkSeconds,
      actionText,
      tookDiscard,
      openedKind,
      openedPoints,
      laidOffCount,
    });

    if (rng(100) < 15 && !openedKind) {
      const line = AI_CHAT_LINES[rng(AI_CHAT_LINES.length)];
      opp.lastMessage = line;
      round.chat.push({
        id: makeId('msg'),
        senderId: opp.id,
        senderName: opp.name,
        isBot: true,
        text: line,
        createdAt: new Date().toISOString(),
      });
    }

    if (opp.hand.length === 0) {
      round.status = 'lost';
      round.winnerSeat = opp.id;
      round.payout = 0;
      round.statusMessage = `${opp.name} elini bitirdi ve masayı kazandı.`;
      round.lastBotTurns = botTurns;
      round.updatedAt = new Date().toISOString();
      return { ok: true };
    }
  }

  if (round.chat.length > 35) round.chat = round.chat.slice(-35);
  round.lastBotTurns = botTurns;
  round.turnCount += 1;
  round.phase = 'draw';
  const lastDrop = round.discardPile[round.discardPile.length - 1];
  const leftOppName = round.opponents.find((o) => o.id === 'left')?.name ?? 'Rakip';
  round.statusMessage = lastDrop
    ? `Sıra sende! Desteden taş çek veya ${leftOppName} attığı taşı al.`
    : 'Sıra sende! Desteden taş çek.';
  round.updatedAt = new Date().toISOString();
  return { ok: true };
}

export function abandonOkeyRound(round: OkeyRoundInternal): { penaltyApplied: number } {
  if (round.status !== 'active') return { penaltyApplied: 0 };
  round.status = 'abandoned';
  round.payout = 0;
  round.winnerSeat = 'top';
  // Entry fee was already deducted at round start — we NEVER double-deduct or wipe remaining user balance!
  round.statusMessage = `Oyundan erken ayrıldın. Giriş ücreti (${round.entryBet.toLocaleString('tr-TR')} TL) ceza olarak yandı, kalan bakiyen korundu.`;
  round.updatedAt = new Date().toISOString();
  return { penaltyApplied: round.entryBet };
}

export function addPlayerChat(
  round: OkeyRoundInternal,
  senderName: string,
  text: string
): OkeyChatEntry {
  const entry: OkeyChatEntry = {
    id: makeId('msg'),
    senderId: 'player',
    senderName,
    isBot: false,
    text: text.slice(0, 140),
    createdAt: new Date().toISOString(),
  };
  round.chat.push(entry);
  if (round.chat.length > 35) round.chat = round.chat.slice(-35);
  round.updatedAt = entry.createdAt;
  return entry;
}

export function toOkeyPublicState(round: OkeyRoundInternal): OkeyRoundPublicState {
  return {
    roundId: round.roundId,
    mode: round.mode,
    turboStars: round.turboStars,
    entryBet: round.entryBet,
    pot: round.pot,
    firstPlacePrize: round.firstPlacePrize,
    secondPlacePrize: round.secondPlacePrize,
    quitPenaltyAmount: round.quitPenaltyAmount,
    minOpenPoints: round.minOpenPoints,
    highestSeriOpened: round.highestSeriOpened,
    minOpenPairs: round.minOpenPairs,
    highestCiftOpened: round.highestCiftOpened,
    status: round.status,
    phase: round.phase,
    turnCount: round.turnCount,
    deckCount: round.deck.length,
    gosterge: round.gosterge,
    okeyRef: round.okeyRef,
    topDiscard: round.discardPile.length > 0 ? round.discardPile[round.discardPile.length - 1] : null,
    discardHistoryCount: round.discardPile.length,
    hand: round.hand,
    playerOpenedType: round.playerOpenedType,
    playerOpenedPoints: round.playerOpenedPoints,
    playerMelds: round.playerMelds,
    opponents: round.opponents.map(({ hand: _hand, ...pub }) => pub),
    chat: round.chat,
    lastBotTurns: round.lastBotTurns,
    statusMessage: round.statusMessage,
    winnerSeat: round.winnerSeat,
    payout: round.payout,
    withdrawableAdded: round.withdrawableAdded,
    usedFromWithdrawable: round.usedFromWithdrawable,
    seedHash: round.seedHash,
    botThinkRangeSec: [BOT_THINK_MIN_SEC, BOT_THINK_MAX_SEC],
    startedAt: round.startedAt,
    updatedAt: round.updatedAt,
  };
}
