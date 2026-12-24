import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Wallet,
  CreditCard,
  Banknote,
  Store,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  Landmark,
  Sparkles,
  Info,
  Clock,
  ExternalLink,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  MIN_MEMBER_CHIP_SELL,
  WITHDRAWAL_LIMITS,
  type DepositOrder,
  type PaymentGatewayStatus,
  type PublicSellerDirectoryItem,
  type UserPublic,
  type WithdrawalRequest,
} from '../shared/types.ts';
import { api, createIdempotencyKey } from '../lib/api.ts';
import { BaronCrownLogo } from './SlotGlyphs.tsx';

interface WalletViewProps {
  user: UserPublic;
  initialTab?: 'deposit' | 'withdraw' | 'sell' | 'iban';
  onUserUpdated: (user: UserPublic) => void;
  onBackToGames: () => void;
}

const DEPOSIT_PRESETS = [50, 100, 200, 300, 500, 1000, 2500];

export function WalletView({
  user,
  initialTab = 'deposit',
  onUserUpdated,
  onBackToGames,
}: WalletViewProps) {
  const [tab, setTab] = useState<'deposit' | 'withdraw' | 'sell' | 'iban'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [sellers, setSellers] = useState<PublicSellerDirectoryItem[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [depositOrders, setDepositOrders] = useState<DepositOrder[]>([]);
  const [paymentGateway, setPaymentGateway] = useState<PaymentGatewayStatus>({
    configured: false,
    provider: 'Yapılandırılmadı',
    webhookConfigured: false,
    checkoutConfigured: false,
    minAmount: 10,
    maxAmount: 50000,
  });

  // 3D Secure Card Deposit Order states (NEVER credits until verified payment arrives)
  const [depositAmount, setDepositAmount] = useState('200');
  const [depositNote, setDepositNote] = useState('');
  const [activeOrder, setActiveOrder] = useState<DepositOrder | null>(null);
  const [depositBusy, setDepositBusy] = useState(false);
  const [checkingOrderId, setCheckingOrderId] = useState<string | null>(null);

  // Withdrawal states
  const [withdrawAmount, setWithdrawAmount] = useState<number>(200);
  const [withdrawNote, setWithdrawNote] = useState('');
  const [withdrawBusy, setWithdrawBusy] = useState(false);

  // Sell chips to seller (min 200 TL from withdrawableBalance)
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [sellAmount, setSellAmount] = useState('200');
  const [sellNote, setSellNote] = useState('');
  const [sellBusy, setSellBusy] = useState(false);

  // Payout Profile (Demo Ad Soyad + IBAN)
  const [fullName, setFullName] = useState(user.payoutProfile?.fullName ?? '');
  const [ibanInput, setIbanInput] = useState('');
  const [ibanBusy, setIbanBusy] = useState(false);

  const lockRef = useRef(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (user.payoutProfile?.fullName && !fullName) {
      setFullName(user.payoutProfile.fullName);
    }
  }, [user.payoutProfile, fullName]);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getWalletOverview();
      onUserUpdated(res.user);
      setSellers(res.sellers);
      setWithdrawals(res.withdrawals);
      setDepositOrders(res.depositOrders ?? []);
      if (res.paymentGateway) {
        setPaymentGateway(res.paymentGateway);
      }
      if (!selectedSellerId && res.sellers.length > 0) {
        setSelectedSellerId(res.sellers[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cüzdan bilgileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [onUserUpdated, selectedSellerId]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  // Step 1: Create a strict pending_payment 3D card deposit order (adds 0 TL until payment is confirmed)
  const handleCreateDepositOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockRef.current) return;
    const raw = Number(depositAmount);
    if (
      !Number.isInteger(raw) ||
      raw < paymentGateway.minAmount ||
      raw > paymentGateway.maxAmount
    ) {
      setError(
        `Yükleme tutarı ${paymentGateway.minAmount.toLocaleString('tr-TR')} ile ${paymentGateway.maxAmount.toLocaleString('tr-TR')} TL arasında tam sayı olmalıdır.`
      );
      return;
    }
    lockRef.current = true;
    setDepositBusy(true);
    setError(null);
    setNotice(null);
    try {
      const key = createIdempotencyKey('dep');
      const res = await api.createDepositOrder(raw, depositNote.trim(), key);
      setActiveOrder(res.order);
      setPaymentGateway(res.paymentGateway);
      setDepositNote('');
      setNotice(res.message);
      await loadWallet();
    } catch (err) {
      setError(err instanceof Error ? err.message : '3D ödeme siparişi oluşturulamadı.');
    } finally {
      lockRef.current = false;
      setDepositBusy(false);
    }
  };

  // Read-only status check — NEVER adds TL unless payment is actually marked paid by webhook/admin
  const handleCheckOrderStatus = async (orderId: string) => {
    setCheckingOrderId(orderId);
    setError(null);
    try {
      const res = await api.getDepositOrder(orderId);
      onUserUpdated(res.user);
      setActiveOrder((prev) => (prev && prev.id === res.order.id ? res.order : prev));
      setDepositOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      if (res.order.status === 'paid' && res.order.credited) {
        setNotice(
          `Ödeme onaylandı! +${res.order.amount.toLocaleString('tr-TR')} TL hesabınıza eklendi (Ref: ${res.order.gatewayRef ?? '-'}).`
        );
      } else if (res.order.status === 'pending_payment') {
        setNotice(
          `Sipariş ${res.order.orderCode} hâlâ "Ödeme Bekleniyor" durumunda. Ödeme ulaşmadan TL eklenmez.`
        );
      } else if (res.order.status === 'failed') {
        setError(
          `Ödeme gelmedi / reddedildi (${res.order.orderCode}). Hesabınıza TL eklenmedi.`
        );
      } else if (res.order.status === 'expired') {
        setError(
          `Sipariş süresi doldu (${res.order.orderCode}). Hesabınıza TL eklenmedi.`
        );
      } else if (res.order.status === 'cancelled') {
        setNotice(`Sipariş ${res.order.orderCode} iptal edildi. Hesabınıza TL eklenmedi.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sipariş durumu kontrol edilemedi.');
    } finally {
      setCheckingOrderId(null);
    }
  };

  // Player cancels an unpaid pending order (0 TL added)
  const handleCancelOrder = async (orderId: string) => {
    setCheckingOrderId(orderId);
    setError(null);
    try {
      const res = await api.cancelDepositOrder(orderId);
      setActiveOrder((prev) => (prev && prev.id === res.order.id ? res.order : prev));
      setDepositOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      setNotice(`Sipariş ${res.order.orderCode} iptal edildi. Hesabınıza TL eklenmedi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sipariş iptal edilemedi.');
    } finally {
      setCheckingOrderId(null);
    }
  };

  // Withdrawal Request (200 / 300 / 500 / 1000 TL from withdrawableBalance)
  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockRef.current) return;
    if (!user.payoutProfile) {
      setError('Çekim talebi için önce IBAN / Ad Soyad sekmesinden demo alıcı bilginizi kaydedin.');
      setTab('iban');
      return;
    }
    if (user.withdrawableBalance < withdrawAmount) {
      setError(
        `Yetersiz Çekilebilir TL! Mevcut: ${user.withdrawableBalance.toLocaleString('tr-TR')} TL. Slot kazançlarınızın %20'si otomatik eklenir.`
      );
      return;
    }
    lockRef.current = true;
    setWithdrawBusy(true);
    setError(null);
    setNotice(null);
    try {
      const key = createIdempotencyKey('wdr');
      const res = await api.createWithdrawal(withdrawAmount, withdrawNote.trim(), key);
      onUserUpdated(res.user);
      setWithdrawNote('');
      setNotice(
        `${withdrawAmount.toLocaleString('tr-TR')} TL çekim talebiniz oluşturuldu ve satıcı paneline iletildi.`
      );
      await loadWallet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Çekim talebi oluşturulamadı.');
    } finally {
      lockRef.current = false;
      setWithdrawBusy(false);
    }
  };

  // Sell withdrawable TL directly to an authorized seller (min 200 TL)
  const handleSellToSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockRef.current) return;
    const raw = Number(sellAmount);
    if (!selectedSellerId) {
      setError('Lütfen bir yetkili satıcı seçin.');
      return;
    }
    if (!Number.isInteger(raw) || raw < MIN_MEMBER_CHIP_SELL) {
      setError(`Satıcıya çip satış alt limiti ${MIN_MEMBER_CHIP_SELL} TL’dir.`);
      return;
    }
    if (user.withdrawableBalance < raw) {
      setError(`Yetersiz Çekilebilir TL! Mevcut: ${user.withdrawableBalance.toLocaleString('tr-TR')} TL.`);
      return;
    }
    lockRef.current = true;
    setSellBusy(true);
    setError(null);
    setNotice(null);
    try {
      const key = createIdempotencyKey('msl');
      const res = await api.memberSellToSeller(selectedSellerId, raw, sellNote.trim(), key);
      onUserUpdated(res.user);
      setSellNote('');
      setNotice(
        `${raw.toLocaleString('tr-TR')} TL çekilebilir bakiyeniz seçtiğiniz satıcıya aktarıldı.`
      );
      await loadWallet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satış işlemi tamamlanamadı.');
    } finally {
      lockRef.current = false;
      setSellBusy(false);
    }
  };

  // Save Demo Payout Profile (Ad Soyad + IBAN)
  const handleSaveIban = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockRef.current) return;
    const cleanIban = ibanInput.replace(/\s+/g, '').toUpperCase();
    if (!/^TR\d{24}$/.test(cleanIban)) {
      setError('Lütfen TR ile başlayan 26 karakterlik demo IBAN formatı girin (ör. TR000000000000000000000000).');
      return;
    }
    lockRef.current = true;
    setIbanBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.savePayoutProfile(fullName.trim(), cleanIban);
      onUserUpdated(res.user);
      setIbanInput('');
      setNotice('Demo alıcı bilginiz maskelenmiş şekilde güvenli olarak kaydedildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bilgiler kaydedilemedi.');
    } finally {
      lockRef.current = false;
      setIbanBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#f5c542]/15 border border-[#f5c542]/40 flex items-center justify-center text-[#f5c542] shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-gold-gradient truncate">
              Cüzdan — Para Yatır &amp; Çek
            </h1>
            <p className="text-xs sm:text-sm text-[#a8b0c6]">
              3D Secure doğrulanmış ödeme akışı · Ödeme gelmediğinde hesabınıza TL eklenmez
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void loadWallet()}
            disabled={loading}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#141930] border border-[#f5c542]/30 text-xs font-medium text-[#fff3c4] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Yenile
          </button>
          <button
            onClick={onBackToGames}
            className="min-h-[40px] px-3.5 rounded-xl bg-white/5 border border-white/15 text-xs font-medium text-[#cbd5e1] hover:text-white cursor-pointer"
          >
            Oyunlara Dön
          </button>
        </div>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#101529] border border-[#f5c542]/30 p-5">
          <p className="text-xs text-[#a8b0c6]">Oyun Bakiyesi (Sanal TL)</p>
          <p className="font-mono-num text-3xl font-extrabold text-[#f5c542] mt-1">
            {user.chips.toLocaleString('tr-TR')} TL
          </p>
          <p className="text-[11px] text-[#8d96ad] mt-1.5">
            Slot oyunlarında bahis oynamak için kullanılan sanal bakiyeniz
          </p>
        </div>
        <div className="rounded-2xl bg-[#101529] border border-[#22c55e]/35 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#bbf7d0] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#4ade80]" />
              Çekilebilir TL Bakiyesi
            </p>
            <span className="text-[11px] font-semibold text-[#4ade80]">Kazançların %20’si</span>
          </div>
          <p className="font-mono-num text-3xl font-extrabold text-[#4ade80] mt-1">
            {(user.withdrawableBalance ?? 0).toLocaleString('tr-TR')} TL
          </p>
          <p className="text-[11px] text-[#8d96ad] mt-1.5">
            Sadece çekim talebi (200/300/500/1.000 TL) veya satıcıya satış (min 200 TL) için kullanılır
          </p>
        </div>
      </div>

      {/* PCI & Verification Notice */}
      <div
        className={`px-4 py-3 rounded-xl text-xs flex items-start gap-2.5 border ${
          paymentGateway.configured
            ? 'bg-[#16a34a]/12 border-[#22c55e]/35 text-[#bbf7d0]'
            : 'bg-[#f59e0b]/12 border-[#f59e0b]/35 text-[#fde68a]'
        }`}
      >
        {paymentGateway.configured ? (
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#4ade80]" />
        ) : (
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#fbbf24]" />
        )}
        <span>
          {paymentGateway.configured
            ? `3D Secure ödeme sağlayıcısı (${paymentGateway.provider}) bağlı. Kart bilgileriniz sitemizde istenmez; doğrudan ödeme sağlayıcının güvenli 3D ekranında girilir ve yalnızca onaylı ödeme bildirimi geldiğinde TL eklenir.`
            : 'Ödeme sağlayıcısı (ör. iyzico, PayTR, Stripe) henüz yapılandırılmamıştır. Güvenliğiniz için kart numarası veya CVV sitemizde alınmaz. Oluşturulan talepler "Ödeme Bekleniyor" olarak kaydedilir; doğrulanmış ödeme gelmediğinde hesabınıza kesinlikle TL eklenmez.'}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0c1020] border border-white/10 overflow-x-auto no-scrollbar w-fit max-w-full">
        {[
          { id: 'deposit', label: '3D Para Yatır', icon: CreditCard },
          { id: 'withdraw', label: 'Para Çek', icon: Banknote },
          { id: 'sell', label: 'Satıcıya Sat (Min 200)', icon: Store },
          { id: 'iban', label: 'IBAN / Ad Soyad', icon: Landmark },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setTab(item.id as typeof tab);
                setError(null);
              }}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition cursor-pointer ${
                active ? 'bg-[#f5c542] text-[#171003]' : 'text-[#b5bdd2] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/40 text-sm text-[#fecaca]">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-xl bg-[#16a34a]/15 border border-[#22c55e]/35 text-sm text-[#bbf7d0] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {notice}
          </span>
          <button onClick={() => setNotice(null)} className="text-xs underline cursor-pointer">
            Kapat
          </button>
        </div>
      )}

      {/* Verified 3D Secure Card Deposit Order Tab */}
      {tab === 'deposit' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Visual 3D Order Card (No raw PAN / CVV collected here) */}
            <div className="lg:col-span-5">
              <div
                className="relative w-full aspect-[1.58/1] rounded-2xl p-5 flex flex-col justify-between shadow-2xl border border-[#f5c542]/45"
                style={{
                  background:
                    'linear-gradient(135deg, #1b1335 0%, #0d1226 50%, #241908 100%)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BaronCrownLogo className="w-7 h-7" />
                    <span className="font-display font-bold tracking-wider text-gold-gradient text-sm">
                      BARONBET 3D
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg border ${
                      activeOrder?.status === 'paid'
                        ? 'bg-[#16a34a]/20 text-[#86efac] border-[#22c55e]/45'
                        : 'bg-[#f59e0b]/15 text-[#fde68a] border-[#f59e0b]/40'
                    }`}
                  >
                    {activeOrder?.status === 'paid'
                      ? 'ÖDEME ONAYLANDI'
                      : activeOrder?.status === 'failed'
                        ? 'ÖDEME GELMEDİ'
                        : activeOrder?.status === 'cancelled'
                          ? 'İPTAL EDİLDİ'
                          : activeOrder?.status === 'expired'
                            ? 'SÜRESİ DOLDU'
                            : 'ÖDEME BEKLİYOR'}
                  </span>
                </div>

                <div>
                  <div className="text-[10px] text-[#9aa3b8] tracking-widest uppercase">
                    3D Secure Sipariş Kodu
                  </div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-[#fff3c4] tracking-wider mt-1">
                    {activeOrder ? activeOrder.orderCode : 'ORD-••••••••'}
                  </div>
                  <p className="text-[10px] text-[#94a3b8] mt-1">
                    Kart numarası ve CVV bu sitede alınmaz; yalnızca lisanslı 3D ödeme ekranında işlenir.
                  </p>
                </div>

                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-[10px] text-[#8d96ad]">Oyuncu</div>
                    <div className="text-xs sm:text-sm font-semibold text-white uppercase truncate max-w-[160px]">
                      {user.username}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-[#8d96ad]">Talep Tutarı</div>
                    <div className="font-mono-num text-base sm:text-lg font-extrabold text-[#f5c542]">
                      {(activeOrder ? activeOrder.amount : Number(depositAmount || 0)).toLocaleString('tr-TR')} TL
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Deposit Order Creation Form / Active Order Panel */}
            <div className="lg:col-span-7 rounded-2xl bg-[#101529] border border-white/10 p-5 sm:p-6">
              {!activeOrder || activeOrder.status !== 'pending_payment' ? (
                <form onSubmit={handleCreateDepositOrder} className="space-y-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#fff3c4]">
                      3D Secure Kart ile TL Yükleme
                    </h2>
                    <p className="text-xs text-[#9aa3b8] mt-0.5">
                      Tutar seçip ödeme talebi oluşturun. Gerçek ödeme onayı gelmediği sürece hesabınıza kesinlikle TL eklenmez.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {DEPOSIT_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setDepositAmount(String(amt))}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-mono-num font-semibold border transition cursor-pointer ${
                          Number(depositAmount) === amt
                            ? 'bg-[#f5c542] text-[#171003] border-[#fde68a]'
                            : 'bg-[#0b0f1e] text-[#cbd5e1] border-white/10 hover:border-[#f5c542]/45'
                        }`}
                      >
                        {amt.toLocaleString('tr-TR')} TL
                      </button>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="deposit-amount-input"
                      className="block text-xs text-[#cbd5e1] mb-1"
                    >
                      Yüklenecek Tutar (TL · {paymentGateway.minAmount.toLocaleString('tr-TR')} -{' '}
                      {paymentGateway.maxAmount.toLocaleString('tr-TR')} TL)
                    </label>
                    <input
                      id="deposit-amount-input"
                      type="number"
                      required
                      min={paymentGateway.minAmount}
                      max={paymentGateway.maxAmount}
                      value={depositAmount}
                      onChange={(e) => setDepositAmount(e.target.value)}
                      className="w-full min-h-[46px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none font-mono-num text-base font-bold text-[#f5c542]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="deposit-note-input"
                      className="block text-xs text-[#cbd5e1] mb-1"
                    >
                      Ödeme Açıklaması (isteğe bağlı)
                    </label>
                    <input
                      id="deposit-note-input"
                      type="text"
                      maxLength={120}
                      value={depositNote}
                      onChange={(e) => setDepositNote(e.target.value)}
                      placeholder="Ör. Kart ile TL yükleme"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                    />
                  </div>

                  <div className="rounded-xl bg-[#080b16] border border-white/10 p-3 text-[11px] text-[#9aa3b8] flex items-start gap-2">
                    <Info className="w-4 h-4 text-[#f5c542] shrink-0 mt-0.5" />
                    <span>
                      Sipariş oluşturduğunuzda bakiye hemen <strong>artmaz</strong>. Ödeme sağlayıcıdan imzalı onay veya yönetici dekont doğrulaması tamamlandığında tutar tek seferlik olarak hesabınıza eklenir.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={depositBusy}
                    className="w-full min-h-[48px] rounded-xl font-semibold text-sm text-[#171003] bg-gradient-to-r from-[#fde68a] to-[#f5c542] hover:brightness-105 disabled:opacity-60 flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    {depositBusy
                      ? 'Sipariş Oluşturuluyor...'
                      : '3D Güvenli Ödeme Talebi Oluştur'}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#fde68a] flex items-center gap-2">
                        <Clock className="w-5 h-5" />
                        Ödeme Bekleniyor
                      </h2>
                      <p className="text-xs text-[#9aa3b8] mt-1">
                        Sipariş Kodu:{' '}
                        <strong className="font-mono-num text-white">{activeOrder.orderCode}</strong> ·{' '}
                        Tutar:{' '}
                        <strong className="font-mono-num text-[#f5c542]">
                          {activeOrder.amount.toLocaleString('tr-TR')} TL
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveOrder(null)}
                      className="text-xs text-[#9aa3b8] hover:text-white underline cursor-pointer shrink-0"
                    >
                      Yeni Talep
                    </button>
                  </div>

                  <div className="rounded-xl bg-[#f59e0b]/10 border border-[#f59e0b]/35 p-3.5 text-xs text-[#fde68a] space-y-1.5">
                    <p className="font-semibold">
                      Bu işlem için hesabınıza henüz 0 TL eklendi.
                    </p>
                    <p className="text-[#fcd34d]/90">
                      {activeOrder.checkoutUrl
                        ? 'Aşağıdaki bağlantıdan lisanslı 3D Secure ödeme ekranına geçip ödemenizi tamamlayın. Sağlayıcıdan onay geldikten sonra "Durumu Kontrol Et" ile bakiyenizi yenileyin.'
                        : 'Ödeme sağlayıcısı henüz bağlanmadığı için bu talep "Ödeme Bekleniyor" durumunda tutulmaktadır. Gerçek ödeme teyit edildiğinde yönetici veya ödeme webhook’u üzerinden onaylanır; ödeme gelmediğinde TL eklenmez.'}
                    </p>
                  </div>

                  {activeOrder.checkoutUrl && (
                    <a
                      href={activeOrder.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[48px] rounded-xl font-semibold text-sm text-[#171003] bg-gradient-to-r from-[#fde68a] to-[#f5c542] hover:brightness-105 flex items-center justify-center gap-2 transition"
                    >
                      <ExternalLink className="w-4 h-4" />
                      3D Secure Ödeme Ekranına Git
                    </a>
                  )}

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={checkingOrderId === activeOrder.id}
                      onClick={() => void handleCheckOrderStatus(activeOrder.id)}
                      className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#141930] border border-[#f5c542]/40 text-xs font-semibold text-[#fff3c4] hover:border-[#f5c542] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${checkingOrderId === activeOrder.id ? 'animate-spin' : ''}`}
                      />
                      Durumu Kontrol Et
                    </button>
                    <button
                      type="button"
                      disabled={checkingOrderId === activeOrder.id}
                      onClick={() => void handleCancelOrder(activeOrder.id)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/40 text-xs font-semibold text-[#fecaca] hover:bg-[#ef4444]/25 disabled:opacity-60 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Talebi İptal Et
                    </button>
                  </div>

                  <p className="text-[11px] text-[#8d96ad]">
                    Son geçerlilik: {new Date(activeOrder.expiresAt).toLocaleString('tr-TR')}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Deposit Orders History */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-lg font-bold text-[#fff3c4]">
                3D Ödeme Taleplerim
              </h2>
              <span className="text-xs text-[#8d96ad] font-mono-num">
                {depositOrders.length} kayıt
              </span>
            </div>
            {depositOrders.length === 0 ? (
              <p className="text-sm text-[#a8b0c6] py-4">
                Henüz 3D kart ödeme talebiniz bulunmuyor.
              </p>
            ) : (
              <div className="space-y-2.5">
                {depositOrders.map((order) => {
                  const statusMeta: Record<
                    DepositOrder['status'],
                    { label: string; cls: string }
                  > = {
                    pending_payment: {
                      label: 'Ödeme Bekleniyor',
                      cls: 'bg-[#f59e0b]/20 text-[#fde68a] border border-[#f59e0b]/35',
                    },
                    paid: {
                      label: 'Onaylandı (+TL)',
                      cls: 'bg-[#16a34a]/20 text-[#86efac] border border-[#22c55e]/35',
                    },
                    failed: {
                      label: 'Ödeme Gelmedi',
                      cls: 'bg-[#ef4444]/20 text-[#fca5a5] border border-[#ef4444]/35',
                    },
                    cancelled: {
                      label: 'İptal Edildi',
                      cls: 'bg-white/10 text-[#cbd5e1] border border-white/15',
                    },
                    expired: {
                      label: 'Süresi Doldu',
                      cls: 'bg-white/10 text-[#94a3b8] border border-white/15',
                    },
                  };
                  const badge = statusMeta[order.status];
                  return (
                    <div
                      key={order.id}
                      className="rounded-xl bg-[#0b0f1e] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-sm font-bold text-[#f5c542]">
                            {order.amount.toLocaleString('tr-TR')} TL
                          </span>
                          <span className="font-mono-num text-xs text-[#cbd5e1]">
                            {order.orderCode}
                          </span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9aa3b8]">
                          {order.note}
                          {order.gatewayRef ? ` · Ref: ${order.gatewayRef}` : ''}
                          {order.failureReason ? ` · ${order.failureReason}` : ''}
                        </p>
                        <p className="text-[11px] text-[#727c96]">
                          {new Date(order.createdAt).toLocaleString('tr-TR')} ·{' '}
                          {order.credited ? 'Bakiyeye eklendi' : 'Bakiyeye eklenmedi (0 TL)'}
                        </p>
                      </div>

                      {order.status === 'pending_payment' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={checkingOrderId === order.id}
                            onClick={() => void handleCheckOrderStatus(order.id)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#141930] border border-[#f5c542]/35 text-[11px] font-semibold text-[#fff3c4] hover:border-[#f5c542] disabled:opacity-60 cursor-pointer"
                          >
                            Kontrol Et
                          </button>
                          <button
                            type="button"
                            disabled={checkingOrderId === order.id}
                            onClick={() => void handleCancelOrder(order.id)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#ef4444]/15 border border-[#ef4444]/35 text-[11px] font-semibold text-[#fecaca] hover:bg-[#ef4444]/25 disabled:opacity-60 cursor-pointer"
                          >
                            İptal Et
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Withdrawal Tab */}
      {tab === 'withdraw' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleWithdraw}
            className="lg:col-span-6 rounded-2xl bg-[#101529] border border-white/10 p-5 sm:p-6 space-y-4 h-fit"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[#fff3c4]">Para Çekme Talebi</h2>
              <p className="text-xs text-[#9aa3b8] mt-0.5">
                Çekim yalnızca <strong>Çekilebilir TL</strong> bakiyenizden yapılır. İzin verilen limitler: 200, 300, 500 veya 1.000 TL.
              </p>
            </div>

            {user.payoutProfile ? (
              <div className="rounded-xl bg-[#080b16] border border-[#22c55e]/30 p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#4ade80] font-semibold">Kayıtlı Demo Alıcı Bilgisi</span>
                  <button
                    type="button"
                    onClick={() => setTab('iban')}
                    className="text-[#f5c542] underline cursor-pointer"
                  >
                    Güncelle
                  </button>
                </div>
                <p className="text-white font-medium">{user.payoutProfile.fullName}</p>
                <p className="font-mono-num text-[#cbd5e1]">{user.payoutProfile.maskedIban}</p>
              </div>
            ) : (
              <div className="rounded-xl bg-[#f59e0b]/15 border border-[#f59e0b]/40 p-3.5 text-xs text-[#fde68a] flex items-center justify-between gap-3">
                <span>Henüz Ad Soyad ve demo IBAN kaydetmediniz.</span>
                <button
                  type="button"
                  onClick={() => setTab('iban')}
                  className="px-3 py-1.5 rounded-lg bg-[#f5c542] text-[#171003] font-semibold shrink-0 cursor-pointer"
                >
                  Bilgi Ekle
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs text-[#cbd5e1] mb-2">Çekim Limiti Seçin</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WITHDRAWAL_LIMITS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setWithdrawAmount(amt)}
                    className={`min-h-[46px] rounded-xl font-mono-num text-sm font-bold border transition cursor-pointer ${
                      withdrawAmount === amt
                        ? 'bg-[#4ade80] text-[#052e16] border-[#bbf7d0]'
                        : 'bg-[#0b0f1e] text-[#cbd5e1] border-white/10 hover:border-[#4ade80]/50'
                    }`}
                  >
                    {amt.toLocaleString('tr-TR')} TL
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Not (isteğe bağlı)</label>
              <input
                type="text"
                maxLength={120}
                value={withdrawNote}
                onChange={(e) => setWithdrawNote(e.target.value)}
                placeholder="Ör. Çekim talebim"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#4ade80] outline-none text-sm text-white"
              />
            </div>

            <button
              type="submit"
              disabled={withdrawBusy || user.role !== 'user'}
              className="w-full min-h-[48px] rounded-xl font-semibold text-sm text-[#052e16] bg-[#4ade80] hover:brightness-105 disabled:opacity-55 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Banknote className="w-4 h-4" />
              {withdrawBusy ? 'Gönderiliyor...' : `${withdrawAmount.toLocaleString('tr-TR')} TL Çekim Talebi Oluştur`}
            </button>
          </form>

          {/* My Withdrawal Requests History */}
          <div className="lg:col-span-6 rounded-2xl bg-[#101529] border border-white/10 p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#fff3c4] mb-3">Çekim Taleplerim</h2>
            {withdrawals.length === 0 ? (
              <p className="text-sm text-[#a8b0c6] py-6">Henüz çekim talebiniz bulunmuyor.</p>
            ) : (
              <div className="space-y-2.5">
                {withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl bg-[#0b0f1e] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-bold text-[#4ade80]">
                          {w.amount.toLocaleString('tr-TR')} TL
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                            w.status === 'pending'
                              ? 'bg-[#f59e0b]/20 text-[#fde68a]'
                              : w.status === 'approved'
                                ? 'bg-[#16a34a]/20 text-[#4ade80]'
                                : 'bg-[#ef4444]/20 text-[#fca5a5]'
                          }`}
                        >
                          {w.status === 'pending' ? 'Bekliyor' : w.status === 'approved' ? 'Onaylandı' : 'Reddedildi'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9aa3b8] font-mono-num truncate mt-0.5">
                        {w.fullName} · {w.maskedIban}
                      </p>
                      <p className="text-[11px] text-[#727c96]">
                        {new Date(w.createdAt).toLocaleString('tr-TR')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sell Chips to Seller Tab (Min 200 TL) */}
      {tab === 'sell' && (
        <form
          onSubmit={handleSellToSeller}
          className="max-w-xl rounded-2xl bg-[#101529] border border-white/10 p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Çip Satıcıya Sat (Min {MIN_MEMBER_CHIP_SELL} TL)</h2>
            <p className="text-xs text-[#9aa3b8] mt-0.5">
              Çekilebilir TL bakiyenizden en az {MIN_MEMBER_CHIP_SELL} TL’yi yetkili bir satıcıya satabilirsiniz. Satıcı çip stoğu artar, çekilebilir bakiyeniz azalır.
            </p>
          </div>

          {sellers.length === 0 ? (
            <p className="text-sm text-[#fde68a] bg-[#f59e0b]/15 border border-[#f59e0b]/35 rounded-xl p-3.5">
              Şu anda aktif satıcı hesabı bulunmuyor.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">Yetkili Satıcı Seçin</label>
                <select
                  value={selectedSellerId}
                  onChange={(e) => setSelectedSellerId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                >
                  {sellers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.sellerLabel} ({s.username})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">
                  Tutar (TL · Alt limit {MIN_MEMBER_CHIP_SELL} TL · Mevcut: {(user.withdrawableBalance ?? 0).toLocaleString('tr-TR')} TL)
                </label>
                <input
                  type="number"
                  required
                  min={MIN_MEMBER_CHIP_SELL}
                  max={100000}
                  value={sellAmount}
                  onChange={(e) => setSellAmount(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none font-mono-num text-base font-bold text-[#4ade80]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">Not (isteğe bağlı)</label>
                <input
                  type="text"
                  maxLength={120}
                  value={sellNote}
                  onChange={(e) => setSellNote(e.target.value)}
                  placeholder="Ör. Çekilebilir TL satışı"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={sellBusy || user.role !== 'user'}
                className="w-full min-h-[48px] rounded-xl font-semibold text-sm text-[#171003] bg-[#f5c542] hover:brightness-105 disabled:opacity-55 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Store className="w-4 h-4" />
                {sellBusy ? 'Satılıyor...' : 'Çekilebilir TL’yi Satıcıya Sat'}
              </button>
            </>
          )}
        </form>
      )}

      {/* IBAN / Full Name Save Tab */}
      {tab === 'iban' && (
        <form
          onSubmit={handleSaveIban}
          className="max-w-xl rounded-2xl bg-[#101529] border border-white/10 p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Ad Soyad ve Demo IBAN Kaydı</h2>
            <p className="text-xs text-[#9aa3b8] mt-0.5">
              Para çekme taleplerinde görünecek alıcı bilginizi kaydedin. Güvenliğiniz için IBAN otomatik maskelenerek saklanır; lütfen gerçek banka bilgisi girmeyin.
            </p>
          </div>

          {user.payoutProfile && (
            <div className="rounded-xl bg-[#080b16] border border-[#22c55e]/30 p-3.5 text-xs space-y-1">
              <div className="text-[#4ade80] font-semibold">Kayıtlı Bilgi</div>
              <div className="text-white font-medium">{user.payoutProfile.fullName}</div>
              <div className="font-mono-num text-[#cbd5e1]">{user.payoutProfile.maskedIban}</div>
            </div>
          )}

          <div>
            <label className="block text-xs text-[#cbd5e1] mb-1">Ad Soyad</label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ör. Ahmet Yılmaz"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-[#cbd5e1] mb-1">Demo IBAN (TR + 24 rakam)</label>
            <input
              type="text"
              required
              maxLength={34}
              value={ibanInput}
              onChange={(e) => setIbanInput(e.target.value)}
              placeholder="TR00 0000 0000 0000 0000 0000 00"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none font-mono-num text-sm text-white uppercase"
            />
          </div>

          <button
            type="submit"
            disabled={ibanBusy}
            className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-[#171003] bg-[#f5c542] hover:brightness-105 disabled:opacity-60 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Landmark className="w-4 h-4" />
            {ibanBusy ? 'Kaydediliyor...' : 'Alıcı Bilgilerini Kaydet'}
          </button>
        </form>
      )}
    </div>
  );
}
