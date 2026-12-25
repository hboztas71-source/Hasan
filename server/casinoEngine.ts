import crypto from 'node:crypto';
import type {
  BaccaratBetType,
  BaccaratRoundResult,
  BlackjackOutcome,
  PlayingCard,
  RouletteBetType,
  RouletteRoundResult,
} from '../src/shared/types.ts';

// -------------------- Shared Deck Helpers --------------------

const SUITS: PlayingCard['suit'][] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function createShuffledDeck(decks = 4): PlayingCard[] {
  const cards: PlayingCard[] = [];
  for (let d = 0; d < decks; d += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        const value =
          rank === 'A' ? 11 : rank === 'J' || rank === 'Q' || rank === 'K' ? 10 : Number(rank);
        cards.push({ rank, suit, value });
      }
    }
  }
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = cards[i];
    cards[i] = cards[j];
    cards[j] = tmp;
  }
  return cards;
}

// -------------------- European Roulette --------------------

export const ROULETTE_WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

export const ROULETTE_RED_NUMBERS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function getRouletteColor(num: number): 'red' | 'black' | 'green' {
  if (num === 0) return 'green';
  return ROULETTE_RED_NUMBERS.has(num) ? 'red' : 'black';
}

export function evaluateRouletteBet(
  betType: RouletteBetType,
  pocket: number
): { won: boolean; multiplier: number } {
  if (pocket < 0 || pocket > 36) return { won: false, multiplier: 0 };
  switch (betType) {
    case 'green':
      return { won: pocket === 0, multiplier: pocket === 0 ? 36 : 0 };
    case 'red': {
      const won = getRouletteColor(pocket) === 'red';
      return { won, multiplier: won ? 2 : 0 };
    }
    case 'black': {
      const won = getRouletteColor(pocket) === 'black';
      return { won, multiplier: won ? 2 : 0 };
    }
    case 'odd': {
      const won = pocket !== 0 && pocket % 2 === 1;
      return { won, multiplier: won ? 2 : 0 };
    }
    case 'even': {
      const won = pocket !== 0 && pocket % 2 === 0;
      return { won, multiplier: won ? 2 : 0 };
    }
    case 'low': {
      const won = pocket >= 1 && pocket <= 18;
      return { won, multiplier: won ? 2 : 0 };
    }
    case 'high': {
      const won = pocket >= 19 && pocket <= 36;
      return { won, multiplier: won ? 2 : 0 };
    }
    default:
      return { won: false, multiplier: 0 };
  }
}

export function rollRouletteRound(bet: number, betType: RouletteBetType): RouletteRoundResult {
  const pocket = crypto.randomInt(0, 37);
  const wheelIndex = ROULETTE_WHEEL_ORDER.indexOf(pocket);
  const color = getRouletteColor(pocket);
  const { won, multiplier } = evaluateRouletteBet(betType, pocket);
  return {
    bet,
    betType,
    pocket,
    color,
    wheelIndex: wheelIndex >= 0 ? wheelIndex : 0,
    won,
    multiplier,
    payout: won ? Math.round(bet * multiplier) : 0,
  };
}

// -------------------- Blackjack (21) --------------------

export function scoreBlackjackHand(cards: PlayingCard[]): number {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') {
      total += 10;
    } else {
      total += Number(card.rank) || 0;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

export function isNaturalBlackjack(cards: PlayingCard[]): boolean {
  return cards.length === 2 && scoreBlackjackHand(cards) === 21;
}

export function settleBlackjackOutcome(
  playerCards: PlayingCard[],
  dealerCards: PlayingCard[],
  bet: number
): { outcome: BlackjackOutcome; payout: number } {
  const pScore = scoreBlackjackHand(playerCards);
  const dScore = scoreBlackjackHand(dealerCards);
  const pBj = isNaturalBlackjack(playerCards);
  const dBj = isNaturalBlackjack(dealerCards);

  if (pScore > 21) return { outcome: 'dealer_win', payout: 0 };
  if (pBj && dBj) return { outcome: 'push', payout: Math.round(bet) };
  if (pBj) return { outcome: 'blackjack', payout: Math.round(bet * 2.5) };
  if (dBj) return { outcome: 'dealer_win', payout: 0 };
  if (dScore > 21) return { outcome: 'player_win', payout: Math.round(bet * 2) };
  if (pScore > dScore) return { outcome: 'player_win', payout: Math.round(bet * 2) };
  if (pScore < dScore) return { outcome: 'dealer_win', payout: 0 };
  return { outcome: 'push', payout: Math.round(bet) };
}

// -------------------- Baccarat (Punto Banco) --------------------

export function baccaratCardValue(card: PlayingCard): number {
  if (card.rank === 'A') return 1;
  if (card.rank === '10' || card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 0;
  return Number(card.rank) || 0;
}

export function scoreBaccaratHand(cards: PlayingCard[]): number {
  return cards.reduce((sum, c) => sum + baccaratCardValue(c), 0) % 10;
}

export function shouldBankerDraw(bankerScore: number, playerThirdVal: number | null): boolean {
  if (playerThirdVal === null) return bankerScore <= 5;
  if (bankerScore <= 2) return true;
  if (bankerScore === 3) return playerThirdVal !== 8;
  if (bankerScore === 4) return playerThirdVal >= 2 && playerThirdVal <= 7;
  if (bankerScore === 5) return playerThirdVal >= 4 && playerThirdVal <= 7;
  if (bankerScore === 6) return playerThirdVal === 6 || playerThirdVal === 7;
  return false;
}

export function evaluateBaccaratPayout(
  bet: number,
  betType: BaccaratBetType,
  winner: 'player' | 'banker' | 'tie'
): { won: boolean; push: boolean; multiplier: number; payout: number } {
  if (winner === 'tie') {
    if (betType === 'tie') {
      return { won: true, push: false, multiplier: 9, payout: Math.round(bet * 9) };
    }
    return { won: false, push: true, multiplier: 1, payout: Math.round(bet) };
  }
  if (betType === winner) {
    const mult = betType === 'banker' ? 1.95 : 2;
    return { won: true, push: false, multiplier: mult, payout: Math.round(bet * mult) };
  }
  return { won: false, push: false, multiplier: 0, payout: 0 };
}

export function dealBaccaratRound(bet: number, betType: BaccaratBetType): BaccaratRoundResult {
  const deck = createShuffledDeck(6);
  const draw = () => deck.pop()!;

  const playerCards: PlayingCard[] = [draw(), draw()];
  const bankerCards: PlayingCard[] = [draw(), draw()];

  let pScore = scoreBaccaratHand(playerCards);
  let bScore = scoreBaccaratHand(bankerCards);

  const natural = pScore >= 8 || bScore >= 8;
  if (!natural) {
    let playerThirdVal: number | null = null;
    if (pScore <= 5) {
      const p3 = draw();
      playerCards.push(p3);
      playerThirdVal = baccaratCardValue(p3);
      pScore = scoreBaccaratHand(playerCards);
    }
    if (shouldBankerDraw(bScore, playerThirdVal)) {
      bankerCards.push(draw());
      bScore = scoreBaccaratHand(bankerCards);
    }
  }

  const winner: 'player' | 'banker' | 'tie' =
    pScore > bScore ? 'player' : bScore > pScore ? 'banker' : 'tie';

  const settlement = evaluateBaccaratPayout(bet, betType, winner);

  return {
    bet,
    betType,
    playerCards,
    bankerCards,
    playerScore: pScore,
    bankerScore: bScore,
    winner,
    won: settlement.won,
    push: settlement.push,
    multiplier: settlement.multiplier,
    payout: settlement.payout,
  };
}
