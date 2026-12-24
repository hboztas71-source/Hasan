export type SlotCategory = 'popular' | 'new' | 'classic' | 'jackpot' | 'adventure' | 'luxury';

export type SymbolRole = 'normal' | 'wild' | 'scatter' | 'bonus';

export type GameMechanicType =
  | 'classic-3x3'
  | 'paylines'
  | 'ways-cascade'
  | 'cluster-cascade';

export type BonusFeatureType =
  | 'wild-streak'
  | 'expanding-wild-freespins'
  | 'jackpot-tiers'
  | 'cluster-multipliers'
  | 'multiplier-respin'
  | 'book-freespins'
  | 'bonus-wheel'
  | 'dragon-fire-wilds'
  | 'avalanche-multiplier'
  | 'stampede-expanding'
  | 'royal-multiplier'
  | 'neon-laser-wilds'
  | 'inferno-wheel'
  | 'arcane-spell-meter'
  | 'treasure-pick'
  | 'safari-roar-wilds'
  | 'mechanical-bells'
  | 'warp-freespins'
  | 'vault-jackpot'
  | 'baron-mega-wheel';

export type CabinetStyle =
  | 'vegas-chrome'
  | 'egypt-temple'
  | 'crystal-vault'
  | 'fruit-pop'
  | 'oriental-pagoda'
  | 'relic-library'
  | 'luxury-deco'
  | 'dragon-forge'
  | 'aztec-stone'
  | 'western-timber'
  | 'royal-palace'
  | 'cyber-neon'
  | 'inferno-box'
  | 'arcane-circle'
  | 'pirate-ship'
  | 'safari-gold'
  | 'retro-diner'
  | 'space-cockpit'
  | 'steel-vault'
  | 'baron-throne';

export type SpinAnimationStyle =
  | 'vertical'
  | 'mechanical'
  | 'cascade-drop'
  | 'energy-flip'
  | 'warp-zoom'
  | 'flame-slam';

export type WinEffectType =
  | 'coins'
  | 'gems'
  | 'flames'
  | 'stars'
  | 'lightning'
  | 'confetti'
  | 'aurora'
  | 'crown'
  | 'sand'
  | 'bubbles'
  | 'petals'
  | 'lasers';

export type MusicStyle =
  | 'vegas'
  | 'egypt'
  | 'crystal'
  | 'tropical'
  | 'oriental'
  | 'mystic'
  | 'luxury'
  | 'dragon'
  | 'aztec'
  | 'western'
  | 'royal'
  | 'synthwave'
  | 'inferno'
  | 'arcane'
  | 'pirate'
  | 'safari'
  | 'retro'
  | 'space'
  | 'vault'
  | 'baron';

export interface SlotSymbol {
  id: string;
  label: string;
  glyph: string;
  color: string;
  accent: string;
  role: SymbolRole;
  weight: number;
  payouts: {
    3: number;
    4: number;
    5: number;
  };
}

export interface GameAudioProfile {
  style: MusicStyle;
  scale: number[];
  tempoBpm: number;
  wave: 'sine' | 'triangle' | 'sawtooth' | 'square';
  winAccent: number;
}

export interface JackpotTierDef {
  id: 'mini' | 'minor' | 'major' | 'grand';
  label: string;
  multiplier: number;
  color: string;
}

export interface SlotGameConfig {
  id: string;
  number: number;
  name: string;
  tagline: string;
  description: string;
  category: SlotCategory;
  isPopular: boolean;
  isNew: boolean;
  volatility: 'Düşük' | 'Orta' | 'Yüksek';
  coverImage?: string;
  grid: {
    cols: number;
    rows: number;
  };
  mechanic: GameMechanicType;
  mechanicLabel: string;
  paylinesCount: number;
  bonusFeature: BonusFeatureType;
  bonusTitle: string;
  bonusDescription: string;
  cabinetStyle: CabinetStyle;
  spinAnimation: SpinAnimationStyle;
  hasJackpot?: boolean;
  jackpotTiers?: JackpotTierDef[];
  wheelMultipliers?: number[];
  theme: {
    bgFrom: string;
    bgVia: string;
    bgTo: string;
    primary: string;
    secondary: string;
    accent: string;
    cabinetFrame: string;
    reelBg: string;
    reelBorder: string;
    cellBg: string;
    glow: string;
  };
  winEffect: WinEffectType;
  audio: GameAudioProfile;
  symbols: SlotSymbol[];
}

export interface PublicGameStatus {
  id: string;
  active: boolean;
  totalSpins: number;
}

export type UserRole = 'user' | 'seller' | 'admin';

export const WITHDRAWAL_LIMITS = [200, 300, 500, 1000] as const;
export const MIN_MEMBER_CHIP_SELL = 200;
export const WITHDRAWABLE_WIN_RATE = 0.2;

export interface PayoutProfilePublic {
  fullName: string;
  maskedIban: string;
  updatedAt: string;
}

export interface PublicSellerDirectoryItem {
  id: string;
  username: string;
  sellerLabel: string;
}

export interface WithdrawalRequest {
  id: string;
  idempotencyKey: string;
  userId: string;
  username: string;
  amount: number;
  fullName: string;
  maskedIban: string;
  status: 'pending' | 'approved' | 'rejected';
  handledBySellerId?: string;
  handledByUsername?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export type DepositOrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'expired';

export interface DepositOrder {
  id: string;
  orderCode: string;
  idempotencyKey: string;
  userId: string;
  username: string;
  amount: number;
  currency: 'TRY';
  note: string;
  status: DepositOrderStatus;
  gatewayProvider: string;
  checkoutUrl: string | null;
  gatewayRef?: string;
  failureReason?: string;
  verifiedBy?: 'webhook' | 'admin';
  verifiedByUsername?: string;
  credited: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
}

export interface PaymentGatewayStatus {
  configured: boolean;
  provider: string;
  webhookConfigured: boolean;
  checkoutConfigured: boolean;
  minAmount: number;
  maxAmount: number;
}

export interface UserPublic {
  id: string;
  username: string;
  email: string;
  avatarUrl: string;
  role: UserRole;
  status: 'active' | 'suspended';
  chips: number;
  withdrawableBalance: number;
  chipStock?: number;
  sellerLabel?: string;
  payoutProfile?: PayoutProfilePublic | null;
  favorites: string[];
  freeSpinsByGame?: Record<string, number>;
  createdAt: string;
  lastActiveAt: string;
  lastDailyBonusAt: string | null;
  totalSpins: number;
  totalWon: number;
  totalWagered: number;
  biggestWin: number;
}

export interface ChipTransaction {
  id: string;
  userId: string;
  type:
    | 'welcome'
    | 'daily_bonus'
    | 'spin_bet'
    | 'spin_win'
    | 'admin_grant'
    | 'admin_deduct'
    | 'seller_transfer_in'
    | 'seller_purchase'
    | 'seller_sell_to_member'
    | 'seller_buy_from_member'
    | 'deposit_3d_sim'
    | 'deposit_card_verified'
    | 'withdraw_request'
    | 'withdraw_refund'
    | 'withdrawable_bonus';
  amount: number;
  balanceAfter: number;
  description: string;
  gameId?: string;
  actorId?: string;
  createdAt: string;
}

export interface SellerTransactionRecord {
  id: string;
  idempotencyKey: string;
  sellerId: string;
  sellerUsername: string;
  targetUserId?: string;
  targetUsername?: string;
  type:
    | 'seller_purchase'
    | 'seller_transfer'
    | 'seller_sell_to_member'
    | 'seller_buy_from_member'
    | 'withdraw_approved'
    | 'admin_seller_grant'
    | 'admin_seller_deduct';
  amount: number;
  sellerBalanceAfter: number;
  targetBalanceAfter?: number;
  targetWithdrawableAfter?: number;
  note: string;
  createdAt: string;
}

export interface SellerMemberItem {
  id: string;
  username: string;
  avatarUrl: string;
  status: 'active' | 'suspended';
  chips: number;
  withdrawableBalance: number;
}

export interface SellerOverview {
  seller: UserPublic;
  chipStock: number;
  totalSoldToMembers: number;
  totalBoughtFromMembers: number;
  totalTransferred: number;
  totalPurchased: number;
  transferCount: number;
  pendingWithdrawalsCount: number;
  members: SellerMemberItem[];
  withdrawals: WithdrawalRequest[];
  transactions: SellerTransactionRecord[];
}

export interface PaylineWin {
  lineIndex: number;
  symbolId: string;
  symbolLabel: string;
  count: number;
  payout: number;
  positions: Array<{ reel: number; row: number }>;
}

export interface ScatterWin {
  symbolId: string;
  symbolLabel: string;
  count: number;
  payout: number;
  positions: Array<{ reel: number; row: number }>;
}

export interface CascadeStep {
  grid: string[][]; // [col][row]
  winningPositions: Array<{ reel: number; row: number }>;
  stepWin: number;
  multiplier: number;
  cellMultipliers?: Array<{ reel: number; row: number; value: number }>;
}

export interface WheelBonusResult {
  type: 'wheel';
  segments: number[];
  winningIndex: number;
  multiplier: number;
  payout: number;
}

export interface PickBonusResult {
  type: 'pick';
  chests: number[]; // payout multipliers for 3 chests
  winningIndex: number;
  multiplier: number;
  payout: number;
}

export type BonusResult = WheelBonusResult | PickBonusResult;

export interface SpinRecord {
  id: string;
  userId: string;
  gameId: string;
  gameName: string;
  bet: number;
  isFreeSpin?: boolean;
  cols: number;
  rows: number;
  mechanic: GameMechanicType;
  totalWin: number;
  netDelta: number;
  winTier: 'loss' | 'win' | 'big' | 'mega' | 'jackpot';
  grid: string[][]; // final [col][row] symbol IDs
  winningLines: PaylineWin[];
  scatterWin: ScatterWin | null;
  cascadeSteps?: CascadeStep[];
  expandedReels?: number[];
  wildOverlayPositions?: Array<{ reel: number; row: number }>;
  multiplierApplied?: number;
  freeSpinsAwarded?: number;
  freeSpinsRemaining?: number;
  jackpotHit?: JackpotTierDef | null;
  bonusResult?: BonusResult | null;
  bonusLabel?: string;
  withdrawableAdded?: number;
  createdAt: string;
}

export interface SystemSettings {
  siteAnnouncement: string;
  welcomeChips: number;
  dailyBonusChips: number;
  minBet: number;
  maxBet: number;
  maintenanceMode: boolean;
  entertainmentNotice: string;
}

export interface AdminSetupState {
  envPasscodeConfigured: boolean;
  adminClaimed: boolean;
  requiresBootstrap: boolean;
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers15m: number;
  totalGames: number;
  activeGames: number;
  totalSpins: number;
  totalChipsInCirculation: number;
  totalChipsAwarded: number;
  suspendedUsers: number;
  settings: SystemSettings;
  users: UserPublic[];
  sellers: UserPublic[];
  sellerTransactions: SellerTransactionRecord[];
  withdrawals: WithdrawalRequest[];
  depositOrders: DepositOrder[];
  paymentGateway: PaymentGatewayStatus;
  gameStatuses: Record<string, PublicGameStatus>;
  recentTransactions: Array<ChipTransaction & { username: string }>;
}
