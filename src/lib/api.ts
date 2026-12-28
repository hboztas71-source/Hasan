import type {
  AbuseReport,
  AccountAppeal,
  AccountStatus,
  AdminAuditLog,
  AdminMarketplaceOverview,
  AdminOverview,
  AdminSecurityOverview,
  AdminSetupState,
  ApprovedSellerProfile,
  ArrowShotResult,
  BaccaratBetType,
  BaccaratRoundResult,
  BlackjackRoundState,
  CardMatchResult,
  ChatConversationSummary,
  ChatMessage,
  ChickenRoundState,
  ChipTransaction,
  DatabaseStatus,
  DepositOrder,
  EmailStatus,
  FishingShotResult,
  FruitPopRoundState,
  GoogleAuthStatus,
  HorseRaceResult,
  LuckyWheelResult,
  MemoryRoundState,
  PaymentGatewayStatus,
  PublicGameStatus,
  PublicSellerDirectoryItem,
  ReferralOverview,
  RocketRoundState,
  RouletteBetType,
  RouletteRoundResult,
  ScratchBundleResult,
  ScratchCardResult,
  SellerApplication,
  SellerOverview,
  SellerTransactionRecord,
  SmsStatus,
  SpinRecord,
  SystemSettings,
  TwistSpinResult,
  UserPublic,
  WelcomeBonusGrant,
  WithdrawalRequest,
} from '../shared/types.ts';

const DEVICE_ID_STORAGE_KEY = 'baronbet_device_id_v1';

export function getOrCreateConsentedDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,80}$/.test(existing)) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
  }
}

export function createIdempotencyKey(prefix = 'op'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  remainingMs?: number;

  constructor(message: string, status: number, code?: string, remainingMs?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.remainingMs = remainingMs;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller && !options.signal
      ? window.setTimeout(() => controller.abort(), 12000)
      : undefined;

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      credentials: 'include',
      headers,
      signal: options.signal ?? controller?.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(
        'Sunucu API bağlantısı zaman aşımına uğradı.',
        504,
        'BACKEND_UNAVAILABLE'
      );
    }
    throw err;
  } finally {
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId);
    }
  }

  const contentType = res.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');

  let data: Record<string, unknown> = {};
  if (isJson) {
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      if (res.ok) {
        throw new ApiError(
          'Sunucudan geçersiz yanıt alındı.',
          res.status || 502,
          'INVALID_RESPONSE'
        );
      }
    }
  } else if (res.ok) {
    throw new ApiError(
      'Sunucu API bağlantısı şu anda kullanılamıyor.',
      503,
      'BACKEND_UNAVAILABLE'
    );
  }

  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string'
        ? data.error
        : !isJson
          ? 'Sunucu API bağlantısı şu anda kullanılamıyor.'
          : 'İstek tamamlanamadı.',
      res.status,
      typeof data.code === 'string' ? data.code : !isJson ? 'BACKEND_UNAVAILABLE' : undefined,
      typeof data.remainingMs === 'number' ? data.remainingMs : undefined
    );
  }
  return data as T;
}

export const api = {
  bootstrap() {
    return request<{
      settings: SystemSettings;
      gameStatuses: Record<string, PublicGameStatus>;
      adminSetup: AdminSetupState;
      smsStatus?: SmsStatus;
      emailStatus?: EmailStatus;
      googleAuth?: GoogleAuthStatus;
      dbStatus?: DatabaseStatus;
      sessionSecretPersistent?: boolean;
      token?: string | null;
      user: UserPublic | null;
    }>('/api/bootstrap');
  },

  getSmsStatus() {
    return request<SmsStatus>('/api/auth/sms-status');
  },

  getEmailStatus() {
    return request<EmailStatus>('/api/auth/email-status');
  },

  sendEmailOtp(email: string, purpose: 'register' | 'password_reset') {
    return request<{
      challengeId: string;
      provider: string;
      expiresInSec: number;
      message: string;
    }>('/api/auth/email/send-code', {
      method: 'POST',
      body: JSON.stringify({ email, purpose }),
    });
  },

  verifyEmailRegister(payload: {
    challengeId: string;
    code: string;
    username: string;
    password: string;
    phone?: string;
    avatarUrl: string;
    referralCode?: string;
    consentDeviceId?: boolean;
    deviceId?: string;
  }) {
    return request<{
      token: string | null;
      user: UserPublic;
      underReview?: boolean;
      restrictionReason?: string;
      welcomeBonusGranted?: boolean;
      message?: string;
    }>('/api/auth/email/verify-register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  confirmPasswordReset(payload: { email: string; code: string; newPassword: string }) {
    return request<{ ok: boolean; message: string }>('/api/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitPublicAppeal(payload: { identifier: string; password: string; message: string }) {
    return request<{ appeal: AccountAppeal; message: string }>('/api/auth/appeals/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMySecurityStatus() {
    return request<{
      emailVerified: boolean;
      phoneVerified: boolean;
      welcomeBonusGranted: boolean;
      welcomeBonusTxId: string | null;
      status: AccountStatus;
      reviewStatus: string;
      restrictionReason: string | null;
      appeals: AccountAppeal[];
    }>('/api/me/security-status');
  },

  claimWelcomeBonus() {
    return request<{ user: UserPublic; grant: WelcomeBonusGrant }>('/api/me/welcome-bonus/claim', {
      method: 'POST',
    });
  },

  submitAppeal(message: string) {
    return request<{ appeal: AccountAppeal }>('/api/me/appeals', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  register(payload: { username: string; email: string; phone?: string; password: string; avatarUrl: string }) {
    return request<{ token: string; user: UserPublic }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  registerPhone(payload: {
    phone: string;
    username: string;
    password: string;
    passwordConfirm: string;
    avatarUrl: string;
    referralCode?: string;
  }) {
    return request<{ token: string; user: UserPublic }>('/api/auth/register-phone', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  sendPhoneOtp(phone: string) {
    return request<{
      challengeId: string;
      maskedPhone: string;
      provider: string;
      expiresInSec: number;
      message: string;
    }>('/api/auth/phone/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },

  verifyPhoneRegister(payload: {
    challengeId: string;
    code: string;
    username: string;
    password: string;
    email?: string;
    avatarUrl: string;
    referralCode?: string;
  }) {
    return request<{ token: string; user: UserPublic }>('/api/auth/phone/verify-register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { identifier: string; password: string }) {
    return request<{ token: string; user: UserPublic; mustChangePassword?: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginWithGoogle(payload: { credential: string; referralCode?: string }) {
    return request<{ token: string; user: UserPublic; isNewUser?: boolean }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  refreshSession() {
    return request<{ token: string; user: UserPublic }>('/api/auth/refresh', {
      method: 'POST',
    });
  },

  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },

  getMe() {
    return request<{ user: UserPublic }>('/api/me');
  },

  updateProfile(payload: { username?: string; avatarUrl?: string; phone?: string }) {
    return request<{ user: UserPublic }>('/api/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  changePassword(payload: {
    currentPassword?: string;
    newPassword: string;
    newPasswordConfirm: string;
  }) {
    return request<{ ok: boolean; token: string; user: UserPublic; message: string }>(
      '/api/me/change-password',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  toggleFavorite(gameId: string) {
    return request<{ favorites: string[]; added: boolean }>(`/api/me/favorites/${encodeURIComponent(gameId)}`, {
      method: 'POST',
    });
  },

  claimDailyBonus() {
    return request<{ user: UserPublic; bonus: number; transaction: ChipTransaction }>('/api/me/daily-bonus', {
      method: 'POST',
    });
  },

  getTransactions() {
    return request<{ transactions: ChipTransaction[] }>('/api/me/transactions');
  },

  getSpins(gameId?: string) {
    const q = gameId ? `?gameId=${encodeURIComponent(gameId)}` : '';
    return request<{ spins: SpinRecord[] }>(`/api/me/spins${q}`);
  },

  spin(gameId: string, bet: number) {
    return request<{ spin: SpinRecord; user: UserPublic }>(`/api/games/${encodeURIComponent(gameId)}/spin`, {
      method: 'POST',
      body: JSON.stringify({ bet }),
    });
  },

  // -------------------- Fishing, Arcade & Scratch Cards --------------------
  fishingShoot(
    gameId: string,
    payload: { bet: number; weapon: 'normal' | 'triple' | 'bomb'; targetKind: string }
  ) {
    return request<{ result: FishingShotResult; user: UserPublic }>(
      `/api/arcade/fishing/${encodeURIComponent(gameId)}/shoot`,
      { method: 'POST', body: JSON.stringify(payload) }
    );
  },

  chickenStart(bet: number, difficulty: 'easy' | 'medium' | 'hard') {
    return request<{ round: ChickenRoundState; user: UserPublic }>('/api/arcade/chicken/start', {
      method: 'POST',
      body: JSON.stringify({ bet, difficulty }),
    });
  },

  chickenStep(roundId: string) {
    return request<{ round: ChickenRoundState; safe: boolean; user: UserPublic }>(
      '/api/arcade/chicken/step',
      { method: 'POST', body: JSON.stringify({ roundId }) }
    );
  },

  chickenCashout(roundId: string) {
    return request<{ round: ChickenRoundState; user: UserPublic }>('/api/arcade/chicken/cashout', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    });
  },

  arrowShoot(bet: number) {
    return request<{ result: ArrowShotResult; user: UserPublic }>('/api/arcade/arrow/shoot', {
      method: 'POST',
      body: JSON.stringify({ bet }),
    });
  },

  twistSpin(bet: number) {
    return request<{ result: TwistSpinResult; user: UserPublic }>('/api/arcade/twist/spin', {
      method: 'POST',
      body: JSON.stringify({ bet }),
    });
  },

  scratchPlay(gameId: string, bet: number, quantity = 1) {
    return request<{ result: ScratchCardResult; bundle?: ScratchBundleResult; user: UserPublic }>(
      `/api/arcade/scratch/${encodeURIComponent(gameId)}/play`,
      { method: 'POST', body: JSON.stringify({ bet, quantity }) }
    );
  },

  // -------------------- Live Casino (Roulette, Blackjack, Baccarat) --------------------
  casinoRouletteBet(bet: number, betType: RouletteBetType) {
    return request<{ result: RouletteRoundResult; user: UserPublic }>('/api/casino/roulette/bet', {
      method: 'POST',
      body: JSON.stringify({ bet, betType }),
    });
  },

  casinoBlackjackStart(bet: number) {
    return request<{ round: BlackjackRoundState; user: UserPublic }>('/api/casino/blackjack/start', {
      method: 'POST',
      body: JSON.stringify({ bet }),
    });
  },

  casinoBlackjackAction(roundId: string, action: 'hit' | 'stand' | 'double') {
    return request<{ round: BlackjackRoundState; user: UserPublic }>('/api/casino/blackjack/action', {
      method: 'POST',
      body: JSON.stringify({ roundId, action }),
    });
  },

  casinoBaccaratBet(bet: number, betType: BaccaratBetType) {
    return request<{ result: BaccaratRoundResult; user: UserPublic }>('/api/casino/baccarat/bet', {
      method: 'POST',
      body: JSON.stringify({ bet, betType }),
    });
  },

  // -------------------- ROYALORA VİP Referrals & Mini Games --------------------
  getReferrals() {
    return request<ReferralOverview>('/api/me/referrals');
  },

  miniHorseRaceRun(bet: number, horseId: string) {
    return request<{ result: HorseRaceResult; user: UserPublic }>('/api/minigames/horse-race/run', {
      method: 'POST',
      body: JSON.stringify({ bet, horseId }),
    });
  },

  miniCardMatchPlay(bet: number, guess: 'high' | 'low' | 'same', previousValue?: number) {
    return request<{ result: CardMatchResult; user: UserPublic }>('/api/minigames/card-match/play', {
      method: 'POST',
      body: JSON.stringify({ bet, guess, previousValue }),
    });
  },

  miniRocketStart(bet: number) {
    return request<{ round: { id: string; bet: number; status: 'active' }; crashAt: number; user: UserPublic }>(
      '/api/minigames/rocket/start',
      { method: 'POST', body: JSON.stringify({ bet }) }
    );
  },

  miniRocketCashout(roundId: string, multiplier: number) {
    return request<{ round: RocketRoundState; user: UserPublic }>('/api/minigames/rocket/cashout', {
      method: 'POST',
      body: JSON.stringify({ roundId, multiplier }),
    });
  },

  miniFruitPopStart(bet: number) {
    return request<{ round: FruitPopRoundState; user: UserPublic }>('/api/minigames/fruit-pop/start', {
      method: 'POST',
      body: JSON.stringify({ bet }),
    });
  },

  miniFruitPopPick(roundId: string, tileIndex: number) {
    return request<{ round: FruitPopRoundState; user: UserPublic }>('/api/minigames/fruit-pop/pick', {
      method: 'POST',
      body: JSON.stringify({ roundId, tileIndex }),
    });
  },

  miniFruitPopCashout(roundId: string) {
    return request<{ round: FruitPopRoundState; user: UserPublic }>('/api/minigames/fruit-pop/cashout', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    });
  },

  miniMemoryStart(bet: number) {
    return request<{ round: MemoryRoundState; user: UserPublic }>('/api/minigames/memory/start', {
      method: 'POST',
      body: JSON.stringify({ bet }),
    });
  },

  miniMemoryComplete(roundId: string, moves: number, won: boolean) {
    return request<{ round: MemoryRoundState; user: UserPublic }>('/api/minigames/memory/complete', {
      method: 'POST',
      body: JSON.stringify({ roundId, moves, won }),
    });
  },

  miniLuckyWheelSpin(bet: number) {
    return request<{ result: LuckyWheelResult; user: UserPublic }>('/api/minigames/lucky-wheel/spin', {
      method: 'POST',
      body: JSON.stringify({ bet }),
    });
  },

  getAdminStatus() {
    return request<AdminSetupState>('/api/admin/status');
  },

  bootstrapAdmin(payload: { passcode: string; username?: string; email?: string }) {
    return request<{ token: string; user: UserPublic; adminSetup: AdminSetupState }>('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  unlockAdmin(passcode: string) {
    return request<{ token: string; user: UserPublic }>('/api/admin/unlock', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },

  getAdminOverview() {
    return request<AdminOverview>('/api/admin/overview');
  },

  adjustUserChips(userId: string, amount: number, reason: string, idempotencyKey?: string) {
    return request<{ user: UserPublic; transaction: ChipTransaction; duplicate?: boolean }>(
      `/api/admin/users/${encodeURIComponent(userId)}/chips`,
      {
        method: 'POST',
        body: JSON.stringify({ amount, reason, idempotencyKey: idempotencyKey ?? createIdempotencyKey('adm') }),
      }
    );
  },

  setUserStatus(userId: string, status: 'active' | 'suspended', reason?: string) {
    return request<{ user: UserPublic }>(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  },

  setUserRole(userId: string, role: 'user' | 'seller') {
    return request<{ user: UserPublic }>(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  adminResetUserPassword(userId: string) {
    return request<{ tempPassword: string; expiresAt: string; user: UserPublic; message: string }>(
      `/api/admin/users/${encodeURIComponent(userId)}/reset-password`,
      { method: 'POST' }
    );
  },

  getAdminSecurity() {
    return request<AdminSecurityOverview>('/api/admin/security');
  },

  adminReviewUser(
    userId: string,
    payload: { status: 'active' | 'under_review' | 'suspended' | 'banned'; reason?: string; confirmPermanentBan?: boolean }
  ) {
    return request<{ user: UserPublic; auditLog: AdminAuditLog }>(
      `/api/admin/users/${encodeURIComponent(userId)}/review`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    );
  },

  adminResolveAppeal(appealId: string, decision: 'approved' | 'rejected', adminNote: string) {
    return request<{ appeal: AccountAppeal; user: UserPublic | null }>(
      `/api/admin/appeals/${encodeURIComponent(appealId)}/resolve`,
      { method: 'POST', body: JSON.stringify({ decision, adminNote }) }
    );
  },

  setGameActive(gameId: string, active: boolean) {
    return request<{ gameStatus: PublicGameStatus }>(`/api/admin/games/${encodeURIComponent(gameId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    });
  },

  updateSettings(settings: Partial<SystemSettings>) {
    return request<{ settings: SystemSettings }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
  },

  // -------------------- Admin Seller Management --------------------
  createSeller(payload: {
    username: string;
    email: string;
    password: string;
    sellerLabel?: string;
    initialBalance?: number;
  }) {
    return request<{ seller: UserPublic }>('/api/admin/sellers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateSeller(
    sellerId: string,
    payload: {
      username?: string;
      email?: string;
      password?: string;
      sellerLabel?: string;
      status?: 'active' | 'suspended';
    }
  ) {
    return request<{ seller: UserPublic }>(`/api/admin/sellers/${encodeURIComponent(sellerId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  adjustSellerBalance(sellerId: string, amount: number, note: string, idempotencyKey?: string) {
    return request<{ seller: UserPublic; transaction: SellerTransactionRecord; duplicate?: boolean }>(
      `/api/admin/sellers/${encodeURIComponent(sellerId)}/balance`,
      {
        method: 'POST',
        body: JSON.stringify({ amount, note, idempotencyKey: idempotencyKey ?? createIdempotencyKey('adms') }),
      }
    );
  },

  // -------------------- Member Wallet, Verified 3D Card Orders & Withdrawals --------------------
  getWalletOverview() {
    return request<{
      user: UserPublic;
      withdrawalLimits: number[];
      minMemberChipSell: number;
      withdrawableWinRate: number;
      sellers: PublicSellerDirectoryItem[];
      withdrawals: WithdrawalRequest[];
      depositOrders: DepositOrder[];
      paymentGateway: PaymentGatewayStatus;
    }>('/api/wallet/overview');
  },

  savePayoutProfile(fullName: string, iban: string) {
    return request<{ user: UserPublic }>('/api/me/payout-profile', {
      method: 'PUT',
      body: JSON.stringify({ fullName, iban }),
    });
  },

  createDepositOrder(amount: number, note: string, idempotencyKey: string) {
    return request<{
      order: DepositOrder;
      paymentGateway: PaymentGatewayStatus;
      duplicate?: boolean;
      message: string;
    }>('/api/wallet/deposit/orders', {
      method: 'POST',
      body: JSON.stringify({ amount, note, idempotencyKey }),
    });
  },

  getDepositOrder(orderId: string) {
    return request<{ order: DepositOrder; user: UserPublic }>(
      `/api/wallet/deposit/orders/${encodeURIComponent(orderId)}`
    );
  },

  cancelDepositOrder(orderId: string) {
    return request<{ order: DepositOrder }>(
      `/api/wallet/deposit/orders/${encodeURIComponent(orderId)}/cancel`,
      { method: 'POST' }
    );
  },

  adminDecideDepositOrder(
    orderId: string,
    payload: {
      decision: 'mark_paid' | 'mark_failed';
      gatewayRef?: string;
      failureReason?: string;
      idempotencyKey: string;
    }
  ) {
    return request<{
      order: DepositOrder;
      user?: UserPublic;
      duplicate?: boolean;
    }>(`/api/admin/deposits/${encodeURIComponent(orderId)}/decision`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createWithdrawal(amount: number, note: string, idempotencyKey: string) {
    return request<{ user: UserPublic; withdrawal: WithdrawalRequest; duplicate?: boolean }>(
      '/api/wallet/withdraw',
      {
        method: 'POST',
        body: JSON.stringify({ amount, note, idempotencyKey }),
      }
    );
  },

  memberSellToSeller(sellerId: string, amount: number, note: string, idempotencyKey: string) {
    return request<{ user: UserPublic; transaction: SellerTransactionRecord; duplicate?: boolean }>(
      '/api/wallet/sell-to-seller',
      {
        method: 'POST',
        body: JSON.stringify({ sellerId, amount, note, idempotencyKey }),
      }
    );
  },

  // -------------------- Seller Panel Routes --------------------
  getSellerOverview() {
    return request<SellerOverview>('/api/seller/overview');
  },

  sellerSellToMember(targetUserId: string, amount: number, note: string, idempotencyKey: string) {
    return request<{
      seller: UserPublic;
      member: { id: string; username: string; chips: number; withdrawableBalance: number };
      transaction: SellerTransactionRecord;
      duplicate?: boolean;
    }>('/api/seller/sell-to-member', {
      method: 'POST',
      body: JSON.stringify({ targetUserId, amount, note, idempotencyKey }),
    });
  },

  sellerBuyFromMember(
    targetUserId: string,
    amount: number,
    source: 'withdrawable' | 'chips',
    note: string,
    idempotencyKey: string
  ) {
    return request<{
      seller: UserPublic;
      member: { id: string; username: string; chips: number; withdrawableBalance: number };
      transaction: SellerTransactionRecord;
      duplicate?: boolean;
    }>('/api/seller/buy-from-member', {
      method: 'POST',
      body: JSON.stringify({ targetUserId, amount, source, note, idempotencyKey }),
    });
  },

  sellerDecideWithdrawal(
    withdrawalId: string,
    decision: 'approve' | 'reject',
    note: string,
    idempotencyKey: string
  ) {
    return request<{ seller: UserPublic; withdrawal: WithdrawalRequest; duplicate?: boolean }>(
      `/api/seller/withdrawals/${encodeURIComponent(withdrawalId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, note, idempotencyKey }),
      }
    );
  },

  // -------------------- Chip Sellers Directory, Applications & Private Messaging --------------------
  getApprovedSellersDirectory() {
    return request<{ sellers: ApprovedSellerProfile[]; currentUserId: string }>('/api/sellers/directory');
  },

  getMySellerApplication() {
    return request<{ application: SellerApplication | null }>('/api/sellers/my-application');
  },

  applyAsSeller(payload: { displayName: string; description: string; contactInfo: string }) {
    return request<{ application: SellerApplication }>('/api/sellers/apply', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getUnreadMessagesCount() {
    return request<{ unreadCount: number }>('/api/messages/unread-count');
  },

  getMessageConversations() {
    return request<{ conversations: ChatConversationSummary[] }>('/api/messages/conversations');
  },

  getMessageThread(partnerId: string) {
    return request<{
      conversationId: string;
      partner: { id: string; username: string; role: string; sellerLabel?: string; status: AccountStatus };
      canReply: boolean;
      messages: ChatMessage[];
    }>(`/api/messages/thread/${encodeURIComponent(partnerId)}`);
  },

  sendDirectMessage(recipientId: string, body: string) {
    return request<{ message: ChatMessage }>('/api/messages/send', {
      method: 'POST',
      body: JSON.stringify({ recipientId, body }),
    });
  },

  reportChatAbuse(payload: {
    reportedUserId: string;
    conversationId: string;
    messageId?: string | null;
    reason: string;
  }) {
    return request<{ report: AbuseReport }>('/api/messages/report', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // -------------------- Admin Marketplace Management --------------------
  getAdminMarketplace() {
    return request<AdminMarketplaceOverview>('/api/admin/marketplace');
  },

  adminDecideSellerApplication(appId: string, decision: 'approve' | 'reject', note: string) {
    return request<{ application: SellerApplication; user: UserPublic }>(
      `/api/admin/seller-applications/${encodeURIComponent(appId)}/decision`,
      { method: 'POST', body: JSON.stringify({ decision, note }) }
    );
  },

  adminSetSellerStatus(sellerId: string, status: 'active' | 'suspended', note: string) {
    return request<{ seller: UserPublic }>(`/api/admin/sellers/${encodeURIComponent(sellerId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  },

  adminResolveAbuseReport(reportId: string, status: 'resolved' | 'dismissed', note: string) {
    return request<{ report: AbuseReport }>(`/api/admin/abuse-reports/${encodeURIComponent(reportId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ status, note }),
    });
  },

  // -------------------- 101 Okey Luxury Table & Fairness --------------------
  getGamesFairness() {
    return request<import('../shared/types').GameFairnessInfo>('/api/games/fairness');
  },

  okeyActive() {
    return request<{ round: import('../shared/types').OkeyRoundPublicState | null }>('/api/okey/active');
  },

  okeyStart(payload: {
    bet: number;
    mode?: import('../shared/types').OkeyMode;
    turboStars?: import('../shared/types').OkeyTurboStar | null;
    idempotencyKey?: string;
  }) {
    return request<{
      round: import('../shared/types').OkeyRoundPublicState;
      user: UserPublic;
      reused?: boolean;
    }>('/api/okey/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  okeyDraw(roundId: string, source: 'deck' | 'discard') {
    return request<{
      round: import('../shared/types').OkeyRoundPublicState;
      user: UserPublic;
      drawnTile: import('../shared/types').OkeyTile | null;
    }>('/api/okey/draw', {
      method: 'POST',
      body: JSON.stringify({ roundId, source }),
    });
  },

  okeyOpen(roundId: string, kind: 'seri' | 'cift', tileIds?: string[]) {
    return request<{
      round: import('../shared/types').OkeyRoundPublicState;
      user: UserPublic;
      addedMelds: import('../shared/types').OkeyMeld[];
    }>('/api/okey/open', {
      method: 'POST',
      body: JSON.stringify({ roundId, kind, tileIds }),
    });
  },

  okeyLayoff(roundId: string, tileId: string, targetMeldId?: string) {
    return request<{ round: import('../shared/types').OkeyRoundPublicState; user: UserPublic }>(
      '/api/okey/layoff',
      {
        method: 'POST',
        body: JSON.stringify({ roundId, tileId, targetMeldId }),
      }
    );
  },

  okeyAbandon(roundId: string) {
    return request<{
      penaltyApplied: number;
      round: import('../shared/types').OkeyRoundPublicState;
      user: UserPublic;
    }>('/api/okey/abandon', {
      method: 'POST',
      body: JSON.stringify({ roundId }),
    });
  },

  okeyDiscard(roundId: string, tileId: string) {
    return request<{ round: import('../shared/types').OkeyRoundPublicState; user: UserPublic }>('/api/okey/discard', {
      method: 'POST',
      body: JSON.stringify({ roundId, tileId }),
    });
  },

  okeyChat(roundId: string, text: string) {
    return request<{
      entry: import('../shared/types').OkeyChatEntry;
      round: import('../shared/types').OkeyRoundPublicState;
    }>('/api/okey/chat', {
      method: 'POST',
      body: JSON.stringify({ roundId, text }),
    });
  },
};
