import React, { useEffect, useState } from 'react';
import {
  X,
  Coins,
  Gift,
  Copy,
  Check,
  ShieldCheck,
  Send,
  History,
  Headphones,
  Megaphone,
  Store,
  Users,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type {
  ApprovedSellerProfile,
  ReferralOverview,
  SystemSettings,
  UserPublic,
} from '../shared/types.ts';
import { REFERRAL_REWARD_CHIPS, WITHDRAWAL_LIMITS } from '../shared/types.ts';
import { api, createIdempotencyKey } from '../lib/api.ts';

const SHOP_EXTRA_PACKAGES = [
  { amount: 100, bonus: 5 },
  { amount: 300, bonus: 24 },
  { amount: 500, bonus: 50 },
  { amount: 1000, bonus: 120 },
  { amount: 5000, bonus: 750 },
];

const SHOP_NORMAL_PACKAGES = [
  { amount: 100, bonus: 0 },
  { amount: 300, bonus: 0 },
  { amount: 500, bonus: 0 },
  { amount: 1000, bonus: 0 },
  { amount: 5000, bonus: 0 },
];

function fmt(n: number) {
  return Math.round(n).toLocaleString('tr-TR');
}

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#11182c] border border-[#f5c542]/35 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-2 px-4 pt-4 pb-3 bg-[#11182c]/95 backdrop-blur border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-black text-gold-gradient tracking-wide">{title}</h2>
            {subtitle && <p className="text-[11px] text-[#cbd5e1] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[36px] min-w-[36px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#cbd5e1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

// 1. MAĞAZA (Screenshot 3 style)
export function ShopModal({
  user,
  onClose,
  onRequireAuth,
  onOpenDealers,
  onOpenHistory,
  supportTelegram,
}: {
  user: UserPublic | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onOpenDealers: () => void;
  onOpenHistory: () => void;
  supportTelegram?: string;
}) {
  const [tab, setTab] = useState<'extra' | 'normal'>('extra');
  const [busyAmt, setBusyAmt] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const packages = tab === 'extra' ? SHOP_EXTRA_PACKAGES : SHOP_NORMAL_PACKAGES;

  const handleOrder = async (amount: number, bonus: number) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setNotice(null);
    setBusyAmt(amount);
    try {
      const note =
        bonus > 0
          ? `Mağaza Ekstra Fiş talebi: ${amount} + ${bonus} bonus (Yönetici Onaylı)`
          : `Mağaza Normal Fiş talebi: ${amount} (Yönetici Onaylı)`;
      const res = await api.createDepositOrder(amount, note, createIdempotencyKey('shop'));
      setNotice(`${res.order.orderCode} oluşturuldu · ${res.message}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Talep oluşturulamadı.');
    } finally {
      setBusyAmt(null);
    }
  };

  return (
    <ModalShell
      title="MAĞAZA"
      subtitle="Sanal yükleme talepleri yönetici onayından sonra tanımlanır"
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab('extra')}
            className={`min-h-[42px] rounded-xl text-xs font-black transition cursor-pointer ${
              tab === 'extra'
                ? 'bg-gradient-to-b from-[#fbbf24] to-[#d97706] text-[#171003]'
                : 'bg-[#1a2645] text-[#cbd5e1] border border-white/10'
            }`}
          >
            Ekstra Fiş ile
          </button>
          <button
            type="button"
            onClick={() => setTab('normal')}
            className={`min-h-[42px] rounded-xl text-xs font-black transition cursor-pointer ${
              tab === 'normal'
                ? 'bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-white'
                : 'bg-[#1a2645] text-[#cbd5e1] border border-white/10'
            }`}
          >
            Normal Fişler
          </button>
        </div>

        <p className="rounded-xl bg-[#0a1326] border border-sky-400/25 px-3 py-2 text-[11px] text-sky-200 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <span>
            <strong>Yönetici Onaylı Sanal Talep:</strong> Bu ekranda oluşturulan siparişler gerçek banka veya kart çekimi yapmaz; onay bekleyen kayıt oluşturur.
          </span>
        </p>

        {notice && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3 py-2 text-xs text-emerald-200">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="space-y-2.5">
          {packages.map((pkg) => (
            <div
              key={pkg.amount}
              className="rounded-2xl bg-gradient-to-r from-[#0d4ea6] via-[#0c68c4] to-[#0a4b9e] border border-sky-300/35 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-md"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5 text-[#fde68a]" />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-black text-base text-white font-mono-num">
                    {fmt(pkg.amount)}
                  </p>
                  {pkg.bonus > 0 ? (
                    <span className="inline-block px-1.5 py-0.5 rounded-full bg-emerald-500 text-[10px] font-black text-white">
                      Hediye +{fmt(pkg.bonus)}
                    </span>
                  ) : (
                    <span className="text-[10px] text-sky-100/80">Standart paket</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={busyAmt === pkg.amount}
                onClick={() => void handleOrder(pkg.amount, pkg.bonus)}
                className="min-h-[38px] px-4 rounded-full bg-gradient-to-b from-[#fde68a] to-[#d97706] text-[#171003] font-black text-xs font-mono-num shadow hover:brightness-105 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {busyAmt === pkg.amount ? '...' : `TL ${fmt(pkg.amount)}`}
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenDealers();
          }}
          className="w-full min-h-[42px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-[#fde68a] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Store className="w-4 h-4" />
          Yetkili Bayi Listesini Gör
        </button>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-bold text-[#fde68a]">
          {supportTelegram ? (
            <a
              href={supportTelegram}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:underline"
            >
              <Headphones className="w-3.5 h-3.5" />
              DESTEK İLE İLETİŞİM
            </a>
          ) : (
            <span className="flex items-center gap-1 text-[#94a3b8]">
              <Headphones className="w-3.5 h-3.5" />
              DESTEK İLE İLETİŞİM
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenHistory();
            }}
            className="flex items-center gap-1 hover:underline cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            YÜKLEME KAYDI
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// 2. Para Çekme (Screenshot 2 style)
export function WithdrawModal({
  user,
  onClose,
  onRequireAuth,
  onOpenDealers,
  onOpenHistory,
  onUserChange,
}: {
  user: UserPublic | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onOpenDealers: () => void;
  onOpenHistory: () => void;
  onUserChange: (u: UserPublic) => void;
}) {
  const [method, setMethod] = useState<'bank' | 'usdt' | 'seller'>('bank');
  const [selectedAmt, setSelectedAmt] = useState<number>(WITHDRAWAL_LIMITS[1]);
  const [fullName, setFullName] = useState(user?.payoutProfile?.fullName ?? '');
  const [accountInput, setAccountInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSaveProfile = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.savePayoutProfile(fullName.trim(), accountInput.trim());
      onUserChange(res.user);
      setAccountInput('');
      setNotice('Örnek ödeme profili maskelenerek kaydedildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profil kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (method === 'seller') {
      onClose();
      onOpenDealers();
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await api.createWithdrawal(
        selectedAmt,
        `${method === 'usdt' ? 'TRC20 etiketi' : 'Banka IBAN'} · ROYALORA VİP sanal çekim talebi`,
        createIdempotencyKey('wdr')
      );
      onUserChange(res.user);
      setNotice(
        `${fmt(selectedAmt)} TL sanal çekim talebiniz alındı (Onay Bekliyor). Yönetici veya yetkili bayi incelemesi sonrası işlenir.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Çekim talebi oluşturulamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title="Para Çekme"
      subtitle="Sanal çekim talepleri yönetici veya yetkili bayi onayı ile işlenir"
      onClose={onClose}
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0a0f1e] border border-white/10">
          {([
            ['bank', 'Banka'],
            ['usdt', 'USDT'],
            ['seller', 'Çip Satıcısı'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMethod(key)}
              className={`min-h-[38px] rounded-lg text-xs font-bold transition cursor-pointer ${
                method === key
                  ? 'bg-gradient-to-r from-[#fbbf24] to-[#d97706] text-[#171003]'
                  : 'text-[#94a3b8] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-gradient-to-r from-emerald-500/80 to-teal-700/85 p-3.5 border border-white/20 text-white">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{method === 'usdt' ? 'TRON (TRC20) Etiketi' : method === 'bank' ? 'Örnek TR IBAN' : 'Yetkili Bayi'}</span>
            <Wallet className="w-4 h-4" />
          </div>
          <p className="font-mono-num text-sm mt-2 tracking-wider">
            {user?.payoutProfile?.maskedIban ?? 'Henüz hesap etiketi kaydedilmedi'}
          </p>
        </div>

        <div className="rounded-xl bg-[#0c1222] border border-white/10 p-3 flex items-center justify-between">
          <span className="text-xs text-[#cbd5e1]">Çekilebilir Bakiye</span>
          <span className="font-mono-num text-base font-black text-[#fde68a]">
            {fmt(user?.withdrawableBalance ?? 0)} TL
          </span>
        </div>

        {method !== 'seller' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {WITHDRAWAL_LIMITS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSelectedAmt(amt)}
                  className={`min-h-[54px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                    selectedAmt === amt
                      ? 'bg-emerald-500 border-emerald-300 text-[#052316]'
                      : 'bg-[#172038] border-white/10 text-white hover:border-[#f5c542]/45'
                  }`}
                >
                  <Coins className={`w-4 h-4 ${selectedAmt === amt ? 'text-[#052316]' : 'text-[#fde68a]'}`} />
                  <span className="font-mono-num text-xs font-black">{fmt(amt)}</span>
                </button>
              ))}
            </div>

            {!user?.payoutProfile && (
              <div className="rounded-xl bg-[#0c1222] border border-white/10 p-3 space-y-2">
                <p className="text-[11px] font-bold text-[#fde68a]">
                  Örnek Ödeme Bilgisi Kaydet ({method === 'usdt' ? 'TRC20 etiketi' : 'TR IBAN'})
                </p>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ad Soyad"
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#070b16] border border-white/15 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={accountInput}
                  onChange={(e) => setAccountInput(e.target.value)}
                  placeholder={method === 'usdt' ? 'T... (TRC20 örnek etiketi)' : 'TR00 0000 0000 0000 0000 0000 01'}
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#070b16] border border-white/15 text-xs text-white outline-none"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveProfile()}
                  className="w-full min-h-[38px] rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  Hesap Etiketini Kaydet
                </button>
              </div>
            )}
          </>
        )}

        <p className="text-[11px] text-[#94a3b8] leading-relaxed">
          Bu bölümde otomatik banka veya kripto transferi yapılmaz; yalnızca yönetici onaylı sanal talep kaydı oluşturulur.
        </p>

        {notice && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3 py-2 text-xs text-emerald-200">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleWithdraw()}
          className="w-full min-h-[46px] rounded-full bg-gradient-to-b from-[#fde68a] to-[#f59e0b] text-[#171003] font-black text-sm cursor-pointer hover:brightness-105 disabled:opacity-60"
        >
          {method === 'seller' ? 'Yetkili Bayileri Aç' : 'Gönder'}
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenHistory();
          }}
          className="w-full text-center text-[11px] font-bold text-[#fde68a] hover:underline cursor-pointer"
        >
          ÇEKİM KAYDI &gt;&gt;
        </button>
      </div>
    </ModalShell>
  );
}

// 3. Bayi Yüklemesi (Screenshot 1 style)
export function DealerTopupModal({
  user,
  onClose,
  onRequireAuth,
  onOpenChat,
}: {
  user: UserPublic | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onOpenChat: (sellerId?: string) => void;
}) {
  const [sellers, setSellers] = useState<ApprovedSellerProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getApprovedSellersDirectory()
      .then((res) => {
        if (active) setSellers(res.sellers);
      })
      .catch(() => {
        if (active) setSellers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ModalShell
      title="Bayi Yüklemesi"
      subtitle="Yalnızca yönetici tarafından onaylanmış yetkili bayiler listelenir"
      onClose={onClose}
    >
      <div className="space-y-2.5">
        {loading ? (
          <p className="text-xs text-[#94a3b8] text-center py-6">Bayi listesi yükleniyor...</p>
        ) : sellers.length === 0 ? (
          <div className="rounded-xl bg-[#0c1222] border border-white/10 p-4 text-center space-y-2">
            <Store className="w-7 h-7 text-[#f5c542] mx-auto opacity-80" />
            <p className="text-xs text-[#cbd5e1]">
              Şu anda aktif onaylı bayi bulunmuyor. Yönetici panelinden bayi eklendiğinde burada görünür.
            </p>
          </div>
        ) : (
          sellers.map((s, idx) => (
            <div
              key={s.id}
              className="rounded-2xl bg-[#19233c] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono-num text-sm font-black text-[#fde68a] w-4 text-center">
                  {idx + 1}
                </span>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#7c3aed] to-[#f5c542] flex items-center justify-center font-black text-white text-sm shrink-0">
                  {(s.sellerLabel || s.username).slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{s.sellerLabel || s.username}</p>
                  <p className="text-[10px] text-[#94a3b8]">
                    {s.contactStatus === 'available' ? 'Onaylı bayi · Aktif' : 'Çevrimdışı'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onRequireAuth();
                      return;
                    }
                    onClose();
                    onOpenChat(s.id);
                  }}
                  className="min-h-[34px] px-3 rounded-full bg-[#334155] hover:bg-[#475569] text-[11px] font-bold text-white cursor-pointer"
                >
                  Yükleme Yap
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onRequireAuth();
                      return;
                    }
                    onClose();
                    onOpenChat(s.id);
                  }}
                  className="min-h-[34px] px-3 rounded-full bg-gradient-to-r from-[#fbbf24] to-[#f59e0b] text-[#171003] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  Mesaj Yaz
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </ModalShell>
  );
}

// 4. Eğlenerek Kazan (Automatic Referral Rewards Modal)
export function ReferralModal({
  user,
  onClose,
  onRequireAuth,
}: {
  user: UserPublic | null;
  onClose: () => void;
  onRequireAuth: () => void;
}) {
  const [data, setData] = useState<ReferralOverview | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .getReferrals()
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user]);

  const code = data?.referralCode ?? user?.referralCode ?? '';
  const inviteLink =
    typeof window !== 'undefined' && code ? `${window.location.origin}/?ref=${code}` : '';

  const copyText = (text: string) => {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ModalShell
      title="Eğlenerek Kazan"
      subtitle={`Her doğrulanan davet için otomatik +${REFERRAL_REWARD_CHIPS} TL oyun bakiyesi!`}
      onClose={onClose}
    >
      {!user ? (
        <div className="text-center py-5 space-y-3">
          <Gift className="w-10 h-10 text-[#f5c542] mx-auto" />
          <p className="text-xs text-[#cbd5e1] leading-relaxed">
            Kişisel davet bağlantını almak ve her arkadaş daveti başına otomatik{' '}
            <strong className="text-[#fde68a]">{REFERRAL_REWARD_CHIPS} TL</strong> kazanmak için giriş yap.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequireAuth();
            }}
            className="min-h-[44px] px-6 rounded-full bg-gradient-to-r from-[#fde68a] to-[#d97706] text-[#171003] font-black text-xs cursor-pointer"
          >
            Giriş Yap / Üye Ol
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="rounded-2xl bg-gradient-to-r from-[#3b1d70] to-[#1a1f4b] border border-[#f5c542]/40 p-4 text-center">
            <p className="text-[11px] font-bold text-[#fde68a] uppercase tracking-wider">Senin Davet Kodun</p>
            <p className="font-mono-num text-2xl font-black text-white mt-1 tracking-widest">{code}</p>
            <div className="flex gap-2 mt-3">
              <button
                type="button"
                onClick={() => copyText(code)}
                className="flex-1 min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Kodu Kopyala
              </button>
              <button
                type="button"
                onClick={() => copyText(inviteLink)}
                className="flex-1 min-h-[38px] rounded-xl bg-gradient-to-r from-[#fde68a] to-[#f59e0b] text-[#171003] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Linki Kopyala
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[#0c1222] border border-white/10 p-3 text-center">
              <Users className="w-4 h-4 text-sky-400 mx-auto mb-1" />
              <p className="font-mono-num text-lg font-black text-white">{data?.referralCount ?? user.referralCount ?? 0}</p>
              <p className="text-[10px] text-[#94a3b8]">Toplam Davet</p>
            </div>
            <div className="rounded-xl bg-[#0c1222] border border-white/10 p-3 text-center">
              <Coins className="w-4 h-4 text-[#fde68a] mx-auto mb-1" />
              <p className="font-mono-num text-lg font-black text-[#fde68a]">
                +{fmt(data?.totalEarned ?? user.referralEarnedChips ?? 0)} TL
              </p>
              <p className="text-[10px] text-[#94a3b8]">Otomatik Kazanılan</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#cbd5e1]">Davet Ödülü Geçmişi</p>
            {data && data.rewards.length > 0 ? (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {data.rewards.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl bg-[#0c1222] border border-white/10 px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="text-white font-semibold">{r.inviteeUsername}</span>
                    <span className="font-mono-num font-bold text-emerald-400">+{fmt(r.amount)} TL</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-[#94a3b8] bg-[#0c1222] rounded-xl p-3 border border-white/10">
                Henüz tamamlanan davet ödülü yok. Arkadaşın kodunla doğrulanmış üyelik oluşturduğunda ödül otomatik hesabına eklenir.
              </p>
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
}

// 5. Haberler Modal
export function NewsModal({
  settings,
  onClose,
}: {
  settings: SystemSettings;
  onClose: () => void;
}) {
  return (
    <ModalShell title="Haberler & Duyurular" onClose={onClose}>
      <div className="space-y-3">
        <div className="rounded-2xl bg-[#18223c] border border-[#f5c542]/30 p-3.5 space-y-1.5">
          <p className="text-xs font-black text-[#fde68a] flex items-center gap-1.5">
            <Megaphone className="w-4 h-4" />
            ROYALORA VİP Güncel Duyuru
          </p>
          <p className="text-xs text-[#e2e8f0] leading-relaxed">{settings.siteAnnouncement}</p>
        </div>
        <div className="rounded-2xl bg-[#0c1222] border border-white/10 p-3.5 space-y-1 text-xs text-[#cbd5e1]">
          <p className="font-bold text-white">6 Yeni Özgün Mini Oyun Yayında!</p>
          <p className="text-[11px] text-[#94a3b8] leading-relaxed">
            At Yarışı, Kart Eşleştirme, Roket Macerası, Meyve Patlatma, Hafıza Oyunu ve Şans Çarkı ana sayfaya eklendi. Mevcut 22 slot ve 12 özel oyun eksiksiz korunmuştur.
          </p>
        </div>
        <div className="rounded-2xl bg-[#0c1222] border border-emerald-400/25 p-3.5 space-y-1 text-xs text-[#cbd5e1]">
          <p className="font-bold text-emerald-300">Otomatik Davet Ödülü Aktif</p>
          <p className="text-[11px] text-[#94a3b8] leading-relaxed">
            Davet linkinle katılıp hesabını doğrulayan her yeni arkadaşın için hesabına otomatik olarak +{REFERRAL_REWARD_CHIPS} TL oyun bakiyesi eklenir.
          </p>
        </div>
      </div>
    </ModalShell>
  );
}
