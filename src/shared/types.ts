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

export const WITHDRAWAL_LIMITS = [200, 300, 500, 1000, 2000, 5000] as const;
export const MIN_MEMBER_CHIP_SELL = 200;
export const WITHDRAWABLE_WIN_RATE = 0;
export const SOCIAL_ONLY_MODE = true;
export const REFERRAL_REWARD_CHIPS = 25;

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

export type AccountStatus =
  | 'pending_verification'
  | 'active'
  | 'under_review'
  | 'suspended'
  | 'banned';

export type ReviewStatus = 'clear' | 'under_review' | 'cleared' | 'restricted';
export type RiskLevel = 'low' | 'medium' | 'high';

export interface UserPublic {
  id: string;
  username: string;
  email: string;
  emailVerified?: boolean;
  phone?: string | null;
  phoneVerified?: boolean;
  avatarUrl: string;
  role: UserRole;
  status: AccountStatus;
  reviewStatus?: ReviewStatus;
  riskScore?: number;
  riskLevel?: RiskLevel;
  riskReasons?: string[];
  restrictionReason?: string | null;
  welcomeBonusGranted?: boolean;
  welcomeBonusTxId?: string | null;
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
  referralCode?: string;
  referredByUserId?: string | null;
  referralCount?: number;
  referralEarnedChips?: number;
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
    | 'withdrawable_bonus'
    | 'arcade_bet'
    | 'arcade_win'
    | 'referral_bonus';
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
  status: AccountStatus;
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
  supportTelegram?: string;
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

// -------------------- Lobby Categories, SMS OTP & Arcade/Fishing/Scratch Types --------------------

export type LobbyCategory = 'for-u' | 'mini' | 'scratch' | 'slots' | 'fishing' | 'arcade' | 'casino';

export type SpecialGameKind =
  | 'fishing'
  | 'chicken'
  | 'arrow'
  | 'twist'
  | 'scratch'
  | 'roulette'
  | 'blackjack'
  | 'baccarat'
  | 'horse-race'
  | 'card-match'
  | 'rocket'
  | 'fruit-pop'
  | 'memory'
  | 'lucky-wheel';

export interface SpecialGameDef {
  id: string;
  name: string;
  shortTitle: string;
  kind: SpecialGameKind;
  category: 'mini' | 'fishing' | 'arcade' | 'scratch' | 'casino';
  tagline: string;
  description: string;
  coverImage: string;
  heatCount: number;
  accentColor: string;
  badge?: string;
  highlighted?: boolean;
}

// -------------------- Original Mini Games (Horse Race, Card Match, Rocket, Fruit Pop, Memory, Lucky Wheel) --------------------

export interface HorseDefinition {
  id: string;
  number: number;
  name: string;
  odds: number;
  weight: number;
  color: string;
}

export interface HorseRaceResult {
  bet: number;
  selectedHorseId: string;
  winnerHorseId: string;
  winnerHorseName: string;
  odds: number;
  won: boolean;
  payout: number;
  finishOrder: string[];
  frames: Array<Record<string, number>>;
}

export interface CardMatchResult {
  bet: number;
  guess: 'high' | 'low' | 'same';
  baseCard: PlayingCard;
  drawnCard: PlayingCard;
  won: boolean;
  multiplier: number;
  payout: number;
}

export interface RocketRoundState {
  roundId: string;
  bet: number;
  status: 'active' | 'crashed' | 'cashed_out';
  crashPoint?: number;
  cashoutMultiplier?: number;
  payout: number;
}

export type FruitPopTile = 'cherry' | 'lemon' | 'grape' | 'star' | 'bomb';

export interface FruitPopRoundState {
  roundId: string;
  bet: number;
  status: 'active' | 'busted' | 'cashed_out';
  revealed: Record<number, FruitPopTile>;
  safeHits: number;
  currentMultiplier: number;
  potentialPayout: number;
  multipliers: number[];
  payout: number;
}

export type MemorySymbolId = 'star' | 'crown' | 'gem' | 'clover' | 'cherry' | 'bolt';

export interface MemoryRoundState {
  roundId: string;
  bet: number;
  board: MemorySymbolId[];
  maxMoves: number;
  status: 'active' | 'completed' | 'failed';
  movesUsed?: number;
  multiplier?: number;
  payout: number;
}

export interface LuckyWheelSegment {
  index: number;
  label: string;
  multiplier: number;
  weight: number;
  color: string;
}

export interface LuckyWheelResult {
  bet: number;
  segmentIndex: number;
  label: string;
  multiplier: number;
  payout: number;
}

export interface ReferralRewardRecord {
  id: string;
  referrerUserId: string;
  referrerUsername: string;
  inviteeUserId: string;
  inviteeUsername: string;
  referralCode: string;
  amount: number;
  txId: string;
  createdAt: string;
}

export interface ReferralOverview {
  referralCode: string;
  rewardPerInvite: number;
  referralCount: number;
  totalEarned: number;
  rewards: ReferralRewardRecord[];
}

export interface PlayingCard {
  rank: string;
  suit: 'spades' | 'hearts' | 'diamonds' | 'clubs';
  value: number;
}

export type RouletteBetType = 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | 'green';

export interface RouletteRoundResult {
  bet: number;
  betType: RouletteBetType;
  pocket: number;
  color: 'red' | 'black' | 'green';
  wheelIndex: number;
  won: boolean;
  multiplier: number;
  payout: number;
}

export type BlackjackOutcome = 'active' | 'player_win' | 'dealer_win' | 'push' | 'blackjack';

export interface BlackjackRoundState {
  roundId: string;
  bet: number;
  playerCards: PlayingCard[];
  dealerCards: PlayingCard[];
  dealerHiddenCount: number;
  playerScore: number;
  dealerScore: number;
  canDouble: boolean;
  status: BlackjackOutcome;
  payout: number;
}

export type BaccaratBetType = 'player' | 'banker' | 'tie';

export interface BaccaratRoundResult {
  bet: number;
  betType: BaccaratBetType;
  playerCards: PlayingCard[];
  bankerCards: PlayingCard[];
  playerScore: number;
  bankerScore: number;
  winner: 'player' | 'banker' | 'tie';
  won: boolean;
  push: boolean;
  multiplier: number;
  payout: number;
}

export interface SmsStatus {
  configured: boolean;
  provider: string;
  missingMessage?: string;
}

export interface FishingShotResult {
  gameId: string;
  targetKind: string;
  targetLabel: string;
  weapon: 'normal' | 'triple' | 'bomb';
  cost: number;
  caught: boolean;
  payout: number;
  multiplierApplied: number;
  bonusTriggered: boolean;
  jackpotHit: boolean;
}

export interface ChickenRoundState {
  roundId: string;
  bet: number;
  difficulty: 'easy' | 'medium' | 'hard';
  step: number;
  maxSteps: number;
  currentMultiplier: number;
  potentialPayout: number;
  multipliers: number[];
  status: 'active' | 'crashed' | 'cashed_out';
  payout: number;
}

export interface ArrowShotResult {
  bet: number;
  ring: string;
  label: string;
  multiplier: number;
  payout: number;
}

export interface TwistSpinResult {
  bet: number;
  segmentIndex: number;
  label: string;
  multiplier: number;
  payout: number;
}

export interface ScratchCardResult {
  gameId: string;
  bet: number;
  cells: Array<{ symbol: string; label: string; multiplier: number; matched: boolean }>;
  won: boolean;
  matchedSymbol: string | null;
  multiplier: number;
  payout: number;
}

export interface ScratchBundlePricing {
  unitPrice: number;
  quantity: number;
  grossTotal: number;
  discountRate: number;
  discountAmount: number;
  totalCost: number;
}

export interface ScratchBundleResult {
  gameId: string;
  pricing: ScratchBundlePricing;
  cards: ScratchCardResult[];
  totalWin: number;
  winningCount: number;
  netDelta: number;
}

// -------------------- Email Verification, Database, Fraud Review & Audit Types --------------------

export interface EmailStatus {
  configured: boolean;
  provider: string;
  fromConfigured: boolean;
  missingMessage?: string;
}

export interface DatabaseStatus {
  mode: 'local_file' | 'postgres';
  configured: boolean;
  connected: boolean;
  isVercel?: boolean;
  missingEnvVars?: string[];
  envSource?: string | null;
  errorCode?: string;
  error?: string;
  persistentWarning?: string;
}

export interface WelcomeBonusGrant {
  id: string;
  userId: string;
  username?: string;
  verifiedEmailLower: string;
  verifiedPhoneE164?: string | null;
  amount: number;
  txId: string;
  grantedAt: string;
}

export interface AccountAppeal {
  id: string;
  userId: string;
  username: string;
  reasonShown: string;
  message: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string | null;
  resolvedBy?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface RiskSignal {
  id: string;
  userId?: string | null;
  signalType: string;
  severity: 'info' | 'low' | 'medium' | 'high';
  scoreDelta: number;
  detail: string;
  meta?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminAuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  targetId?: string | null;
  targetName?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface AdminSecurityOverview {
  dbStatus: DatabaseStatus;
  emailStatus: EmailStatus;
  sessionSecretPersistent: boolean;
  flaggedUsers: UserPublic[];
  welcomeBonusGrants: WelcomeBonusGrant[];
  appeals: AccountAppeal[];
  riskSignals: RiskSignal[];
  auditLogs: AdminAuditLog[];
  stats: {
    pendingVerification: number;
    underReview: number;
    suspended: number;
    banned: number;
    pendingAppeals: number;
    totalBonusGrants: number;
  };
}

// -------------------- Chip Sellers Directory, Applications, Private Messaging & Abuse Reports --------------------

export interface ApprovedSellerProfile {
  id: string;
  username: string;
  sellerLabel: string;
  description: string;
  contactStatus: 'available';
  approvedAt: string;
  avatarUrl: string;
}

export interface SellerApplication {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  description: string;
  contactInfo: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string | null;
  reviewedBy?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  memberId: string;
  sellerId: string;
  senderId: string;
  senderUsername: string;
  senderRole: UserRole;
  recipientId: string;
  body: string;
  readAt?: string | null;
  createdAt: string;
}

export interface ChatConversationSummary {
  conversationId: string;
  partnerId: string;
  partnerUsername: string;
  partnerRole: UserRole;
  partnerLabel?: string;
  lastMessageBody: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface AbuseReport {
  id: string;
  reporterId: string;
  reporterUsername: string;
  reportedUserId: string;
  reportedUsername: string;
  conversationId: string;
  messageId?: string | null;
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  adminNote?: string | null;
  resolvedBy?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface AdminMarketplaceOverview {
  applications: SellerApplication[];
  sellers: Array<{
    id: string;
    username: string;
    sellerLabel: string;
    status: AccountStatus;
    chipStock: number;
    avatarUrl: string;
    createdAt: string;
    lastActiveAt: string;
  }>;
  abuseReports: AbuseReport[];
  auditLogs: AdminAuditLog[];
}

