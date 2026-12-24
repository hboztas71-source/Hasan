import type {
  AdminOverview,
  AdminSetupState,
  ChipTransaction,
  DepositOrder,
  PaymentGatewayStatus,
  PublicGameStatus,
  PublicSellerDirectoryItem,
  SellerOverview,
  SellerTransactionRecord,
  SpinRecord,
  SystemSettings,
  UserPublic,
  WithdrawalRequest,
} from '../shared/types.ts';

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
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller && !options.signal
      ? window.setTimeout(() => controller.abort(), 10000)
      : undefined;

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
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
      user: UserPublic | null;
    }>('/api/bootstrap');
  },

  register(payload: { username: string; email: string; password: string; avatarUrl: string }) {
    return request<{ token: string; user: UserPublic }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { identifier: string; password: string }) {
    return request<{ token: string; user: UserPublic }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe() {
    return request<{ user: UserPublic }>('/api/me');
  },

  updateProfile(payload: { username?: string; avatarUrl?: string }) {
    return request<{ user: UserPublic }>('/api/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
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

  setUserStatus(userId: string, status: 'active' | 'suspended') {
    return request<{ user: UserPublic }>(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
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
};
