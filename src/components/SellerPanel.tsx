import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Store,
  Wallet,
  Send,
  ArrowDownLeft,
  History,
  Search,
  RefreshCw,
  LogOut,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Users,
  Banknote,
  Lock,
} from 'lucide-react';
import {
  MIN_MEMBER_CHIP_SELL,
  type SellerOverview,
  type SellerTransactionRecord,
  type UserPublic,
} from '../shared/types.ts';
import { api, createIdempotencyKey } from '../lib/api.ts';
import { UserAvatar } from './SlotGlyphs.tsx';

interface SellerPanelProps {
  user: UserPublic | null;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
  onLogout: () => void;
  onOpenAdmin: () => void;
}

const TX_TYPE_LABELS: Record<SellerTransactionRecord['type'], { label: string; color: string; isDebit: boolean }> = {
  seller_purchase: { label: 'Bakiye Alımı', color: 'text-[#38bdf8]', isDebit: false },
  seller_transfer: { label: 'Üyeye TL Satışı', color: 'text-[#fb7185]', isDebit: true },
  seller_sell_to_member: { label: 'Üyeye TL Satışı', color: 'text-[#fb7185]', isDebit: true },
  seller_buy_from_member: { label: 'Üyeden TL Alımı', color: 'text-[#4ade80]', isDebit: false },
  withdraw_approved: { label: 'Çekim Onayı (+Stok)', color: 'text-[#38bdf8]', isDebit: false },
  admin_seller_grant: { label: 'Admin TL Ekleme', color: 'text-[#4ade80]', isDebit: false },
  admin_seller_deduct: { label: 'Admin TL Düşümü', color: 'text-[#f59e0b]', isDebit: true },
};

export function SellerPanel({
  user,
  onUserUpdated,
  onRequireAuth,
  onLogout,
  onOpenAdmin,
}: SellerPanelProps) {
  const [tab, setTab] = useState<'trade' | 'withdrawals' | 'history'>('trade');
  const [overview, setOverview] = useState<SellerOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Member search & buy/sell drafts
  const [search, setSearch] = useState('');
  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [buySourceDrafts, setBuySourceDrafts] = useState<Record<string, 'withdrawable' | 'chips'>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Withdrawal decision notes
  const [wdrNotes, setWdrNotes] = useState<Record<string, string>>({});

  // Double-click lock
  const lockRef = useRef(false);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'seller') return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getSellerOverview();
      setOverview(data);
      onUserUpdated(data.seller);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satıcı verileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [user, onUserUpdated]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = overview?.members ?? [];
    if (!q) return list;
    return list.filter((m) => m.username.toLowerCase().includes(q));
  }, [overview?.members, search]);

  const currentStock = overview?.chipStock ?? user?.chipStock ?? user?.chips ?? 0;

  // Seller SELLS TL to member (Seller stock decreases, Member chips increase)
  const handleSellToMember = async (memberId: string, memberName: string) => {
    if (lockRef.current || !overview) return;
    const raw = Number(amountDrafts[memberId] ?? '');
    if (!Number.isInteger(raw) || raw <= 0) {
      setError('Lütfen 0’dan büyük geçerli bir tam sayı TL tutarı girin.');
      return;
    }
    if (raw > currentStock) {
      setError('Yetersiz çip stoğu! Ana yönetici hesabından stok eklenmesi gerekiyor.');
      return;
    }
    lockRef.current = true;
    setBusyKey(`sell:${memberId}`);
    setError(null);
    setNotice(null);
    try {
      const key = createIdempotencyKey('s2m');
      const note = (noteDrafts[memberId] ?? '').trim() || 'Üyeye TL satışı';
      const res = await api.sellerSellToMember(memberId, raw, note, key);
      setAmountDrafts((prev) => ({ ...prev, [memberId]: '' }));
      setNoteDrafts((prev) => ({ ...prev, [memberId]: '' }));
      setNotice(
        `${memberName} üyesine ${raw.toLocaleString('tr-TR')} TL satıldı. Yeni çip stoğunuz: ${(res.seller.chipStock ?? res.seller.chips).toLocaleString('tr-TR')} TL`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TL satışı tamamlanamadı.');
    } finally {
      lockRef.current = false;
      setBusyKey(null);
    }
  };

  // Seller BUYS TL/chips from member (Member withdrawable/chips decreases, Seller stock increases)
  const handleBuyFromMember = async (memberId: string, memberName: string, memberChips: number, memberWithdrawable: number) => {
    if (lockRef.current || !overview) return;
    const source = buySourceDrafts[memberId] ?? 'withdrawable';
    const raw = Number(amountDrafts[memberId] ?? '');
    if (!Number.isInteger(raw) || raw < MIN_MEMBER_CHIP_SELL) {
      setError(`Üyeden TL/çip alım alt limiti ${MIN_MEMBER_CHIP_SELL} TL’dir.`);
      return;
    }
    if (source === 'withdrawable' && raw > memberWithdrawable) {
      setError(`${memberName} üyesinin çekilebilir TL bakiyesi yetersiz (${memberWithdrawable.toLocaleString('tr-TR')} TL).`);
      return;
    }
    if (source === 'chips' && raw > memberChips) {
      setError(`${memberName} üyesinin oyun bakiyesi yetersiz (${memberChips.toLocaleString('tr-TR')} TL).`);
      return;
    }
    lockRef.current = true;
    setBusyKey(`buy:${memberId}`);
    setError(null);
    setNotice(null);
    try {
      const key = createIdempotencyKey('m2s');
      const note =
        (noteDrafts[memberId] ?? '').trim() ||
        (source === 'withdrawable' ? 'Üyeden çekilebilir TL alımı' : 'Üyeden oyun bakiyesi alımı');
      const res = await api.sellerBuyFromMember(memberId, raw, source, note, key);
      setAmountDrafts((prev) => ({ ...prev, [memberId]: '' }));
      setNoteDrafts((prev) => ({ ...prev, [memberId]: '' }));
      setNotice(
        `${memberName} üyesinden ${raw.toLocaleString('tr-TR')} TL alındı. Yeni çip stoğunuz: ${(res.seller.chipStock ?? res.seller.chips).toLocaleString('tr-TR')} TL`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TL alımı tamamlanamadı.');
    } finally {
      lockRef.current = false;
      setBusyKey(null);
    }
  };

  const handleWithdrawalDecision = async (withdrawalId: string, decision: 'approve' | 'reject', username: string, amount: number) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setBusyKey(`wdr:${withdrawalId}`);
    setError(null);
    setNotice(null);
    try {
      const key = createIdempotencyKey('wd');
      const note = (wdrNotes[withdrawalId] ?? '').trim();
      const res = await api.sellerDecideWithdrawal(withdrawalId, decision, note, key);
      setWdrNotes((prev) => ({ ...prev, [withdrawalId]: '' }));
      setNotice(
        decision === 'approve'
          ? `${username} (${amount.toLocaleString('tr-TR')} TL) çekim talebi onaylandı. Çip stoğunuz: ${(res.seller.chipStock ?? res.seller.chips).toLocaleString('tr-TR')} TL`
          : `${username} (${amount.toLocaleString('tr-TR')} TL) çekim talebi reddedildi ve tutar üyenin çekilebilir TL bakiyesine iade edildi.`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Talep güncellenemedi.');
    } finally {
      lockRef.current = false;
      setBusyKey(null);
    }
  };

  // Unauthorized state
  if (!user || user.role !== 'seller') {
    return (
      <div className="max-w-lg mx-auto px-4 py-10">
        <div className="rounded-2xl bg-[#0e1224] border border-[#f5c542]/30 p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#f5c542]/15 border border-[#f5c542]/45 flex items-center justify-center text-[#f5c542]">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#fff3c4]">Satıcı Paneli</h1>
              <p className="text-xs text-[#a8b0c6]">Yalnızca yetkili 3 satıcı hesabı giriş yapabilir</p>
            </div>
          </div>

          {!user ? (
            <>
              <p className="text-sm text-[#cbd5e1]">
                Çip stoğunuzu, üye alım-satım işlemlerini ve çekim taleplerini yönetmek için satıcı hesabınızla giriş yapın.
              </p>
              <button
                onClick={onRequireAuth}
                className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-[#171003] bg-[#f5c542] hover:brightness-105 transition cursor-pointer"
              >
                Satıcı Hesabıyla Giriş Yap
              </button>
            </>
          ) : user.role === 'admin' ? (
            <>
              <p className="text-sm text-[#cbd5e1]">
                Şu anda ana yönetici hesabıyla ({user.username}) oturum açmış durumdasınız. 3 satıcı hesabının çip stoklarını (TL Ekle / TL Düşür) ve tüm işlemlerini Yönetici Paneli’nden yönetebilirsiniz.
              </p>
              <button
                onClick={onOpenAdmin}
                className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-white bg-[#7c3aed] hover:bg-[#8b5cf6] flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Yönetici Paneline Git
              </button>
            </>
          ) : (
            <p className="text-sm text-[#fecaca] bg-[#ef4444]/15 border border-[#ef4444]/35 rounded-xl p-3">
              Bu hesap ({user.username}) satıcı yetkisine sahip değildir. Yetkisiz erişim engellenmiştir.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#f5c542]/15 border border-[#f5c542]/40 flex items-center justify-center text-[#f5c542] shrink-0">
            <Store className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-gold-gradient truncate">
              {user.sellerLabel || user.username} — Satıcı Paneli
            </h1>
            <p className="text-xs sm:text-sm text-[#a8b0c6] flex items-center gap-1.5 flex-wrap">
              <Lock className="w-3.5 h-3.5 text-[#f5c542] shrink-0" />
              Sadece kendi çip stoğunuzu ve işlemlerinizi görürsünüz · TL Ekle/Düşür yalnızca ana admindedir
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void loadOverview()}
            disabled={loading}
            className="min-h-[42px] px-4 rounded-xl bg-[#141930] border border-[#f5c542]/30 text-sm font-medium text-[#fff3c4] hover:border-[#f5c542] flex items-center gap-2 transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Yenile
          </button>
          <button
            onClick={onLogout}
            className="min-h-[42px] px-4 rounded-xl bg-white/5 border border-white/15 text-[#fecaca] hover:bg-[#ef4444]/15 text-sm font-medium flex items-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Çıkış
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#101529] border border-[#f5c542]/35 p-4">
          <p className="text-xs text-[#a8b0c6] flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-[#f5c542]" />
            Hem eğlen hem kazan · Stok
          </p>
          <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#f5c542] mt-1">
            {currentStock.toLocaleString('tr-TR')} TL
          </p>
        </div>
        <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
          <p className="text-xs text-[#a8b0c6]">Üyelere Satılan TL</p>
          <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#fb7185] mt-1">
            {(overview?.totalSoldToMembers ?? 0).toLocaleString('tr-TR')} TL
          </p>
        </div>
        <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
          <p className="text-xs text-[#a8b0c6]">Üyelerden Alınan TL</p>
          <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#4ade80] mt-1">
            {(overview?.totalBoughtFromMembers ?? 0).toLocaleString('tr-TR')} TL
          </p>
        </div>
        <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
          <p className="text-xs text-[#a8b0c6]">Bekleyen Çekim</p>
          <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#38bdf8] mt-1">
            {(overview?.pendingWithdrawalsCount ?? 0).toLocaleString('tr-TR')}
          </p>
        </div>
      </div>

      {/* Social-Only Mode Notice */}
      <div className="px-4 py-3 rounded-xl text-xs flex items-start gap-2.5 border bg-[#7c3aed]/15 border-[#a855f7]/40 text-[#e9d5ff]">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#c084fc]" />
        <span>
          <strong>Sosyal Oyun Modu:</strong> Nakit karşılığı çip alım/satım ve para çekme onay işlemleri devre dışıdır. Satıcı mesajlaşması ve geçmiş işlem kayıtları salt okunur olarak korunmaktadır.
        </span>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0c1020] border border-white/10 overflow-x-auto no-scrollbar w-fit max-w-full">
        {[
          { id: 'trade', label: 'Üye Alım / Satım', icon: Users },
          {
            id: 'withdrawals',
            label: `Para Çekme Talepleri (${overview?.pendingWithdrawalsCount ?? 0})`,
            icon: Banknote,
          },
          { id: 'history', label: 'İşlem Geçmişim', icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`min-h-[40px] px-4 rounded-lg text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition cursor-pointer ${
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

      {/* Member Buy / Sell Tab */}
      {tab === 'trade' && (
        <div className="rounded-2xl bg-[#101529] border border-white/10 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#fff3c4]">Üye Arama ve TL Alım / Satım</h2>
              <p className="text-xs text-[#9aa3b8]">
                Üyeye TL satışında stoğunuz azalır ve üyenin oyun bakiyesi artar. Üyeden TL alımında (alt limit {MIN_MEMBER_CHIP_SELL} TL) üyenin bakiyesi azalır ve stoğunuz artar.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#8d96ad] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Üye kullanıcı adı ara..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <p className="text-sm text-[#a8b0c6] py-8 text-center">Aramanızla eşleşen üye bulunamadı.</p>
          ) : (
            <div className="space-y-3">
              {filteredMembers.map((m) => {
                const source = buySourceDrafts[m.id] ?? 'withdrawable';
                const sellBusy = busyKey === `sell:${m.id}`;
                const buyBusy = busyKey === `buy:${m.id}`;
                const disabled = m.status !== 'active' || sellBusy || buyBusy;
                return (
                  <div
                    key={m.id}
                    className="rounded-xl bg-[#0b0f1e] border border-white/10 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar avatarUrl={m.avatarUrl} username={m.username} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white truncate">{m.username}</span>
                          <span className={`text-xs font-medium ${m.status === 'active' ? 'text-[#4ade80]' : 'text-[#fb7185]'}`}>
                            {m.status === 'active' ? 'Aktif' : 'Askıda'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs font-mono-num mt-0.5">
                          <span className="text-[#f5c542]">
                            Oyun Bakiyesi: {m.chips.toLocaleString('tr-TR')} TL
                          </span>
                          <span className="text-[#4ade80]">
                            Çekilebilir TL: {m.withdrawableBalance.toLocaleString('tr-TR')} TL
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={amountDrafts[m.id] ?? ''}
                        onChange={(e) => setAmountDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        placeholder="Tutar (TL)"
                        disabled={disabled}
                        className="w-28 min-h-[38px] px-3 rounded-lg bg-[#141930] border border-white/15 focus:border-[#f5c542] outline-none text-xs font-mono-num text-white disabled:opacity-50"
                      />
                      <select
                        value={source}
                        onChange={(e) =>
                          setBuySourceDrafts((prev) => ({
                            ...prev,
                            [m.id]: e.target.value === 'chips' ? 'chips' : 'withdrawable',
                          }))
                        }
                        disabled={disabled}
                        title="Üyeden TL alım kaynağı"
                        className="min-h-[38px] px-2.5 rounded-lg bg-[#141930] border border-white/15 text-xs text-[#cbd5e1] disabled:opacity-50"
                      >
                        <option value="withdrawable">Alım: Çekilebilir TL</option>
                        <option value="chips">Alım: Oyun Bakiyesi</option>
                      </select>
                      <input
                        type="text"
                        maxLength={120}
                        value={noteDrafts[m.id] ?? ''}
                        onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        placeholder="Not (isteğe bağlı)"
                        disabled={disabled}
                        className="w-36 min-h-[38px] px-3 rounded-lg bg-[#141930] border border-white/15 focus:border-[#f5c542] outline-none text-xs text-white disabled:opacity-50"
                      />
                      <button
                        onClick={() => void handleSellToMember(m.id, m.username)}
                        disabled={disabled}
                        className="min-h-[38px] px-3.5 rounded-lg bg-[#f5c542] text-[#171003] font-semibold text-xs flex items-center gap-1.5 hover:brightness-105 disabled:opacity-50 transition cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sellBusy ? 'Satılıyor...' : 'Üyeye TL Sat'}
                      </button>
                      <button
                        onClick={() => void handleBuyFromMember(m.id, m.username, m.chips, m.withdrawableBalance)}
                        disabled={disabled}
                        className="min-h-[38px] px-3.5 rounded-lg bg-[#16a34a]/20 border border-[#22c55e]/50 text-[#bbf7d0] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#16a34a]/30 disabled:opacity-50 transition cursor-pointer"
                      >
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        {buyBusy ? 'Alınıyor...' : `Üyeden Al (≥${MIN_MEMBER_CHIP_SELL})`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Withdrawals Tab */}
      {tab === 'withdrawals' && (
        <div className="rounded-2xl bg-[#101529] border border-white/10 p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Para Çekme Talepleri & Çekilebilir TL</h2>
            <p className="text-xs text-[#9aa3b8]">
              Onayladığınız çekim talebi çip stoğunuza eklenir. Reddederseniz tutar üyenin çekilebilir TL bakiyesine otomatik iade edilir.
            </p>
          </div>

          {!overview || overview.withdrawals.length === 0 ? (
            <p className="text-sm text-[#a8b0c6] py-8 text-center">Şu anda bekleyen veya sonuçlandırdığınız çekim talebi yok.</p>
          ) : (
            <div className="space-y-3">
              {overview.withdrawals.map((w) => {
                const busy = busyKey === `wdr:${w.id}`;
                return (
                  <div
                    key={w.id}
                    className="rounded-xl bg-[#0b0f1e] border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{w.username}</span>
                        <span className="font-mono-num text-sm font-bold text-[#4ade80]">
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
                      <p className="text-xs text-[#cbd5e1]">
                        Alıcı: <strong>{w.fullName}</strong> · <span className="font-mono-num">{w.maskedIban}</span>
                      </p>
                      <p className="text-[11px] text-[#8d96ad]">
                        {new Date(w.createdAt).toLocaleString('tr-TR')}
                        {w.note ? ` · ${w.note}` : ''}
                        {w.handledByUsername ? ` · İşleyen: ${w.handledByUsername}` : ''}
                      </p>
                    </div>

                    {w.status === 'pending' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          maxLength={120}
                          value={wdrNotes[w.id] ?? ''}
                          onChange={(e) => setWdrNotes((prev) => ({ ...prev, [w.id]: e.target.value }))}
                          placeholder="Not (isteğe bağlı)"
                          disabled={busy}
                          className="w-40 min-h-[38px] px-3 rounded-lg bg-[#141930] border border-white/15 text-xs text-white"
                        />
                        <button
                          onClick={() => void handleWithdrawalDecision(w.id, 'approve', w.username, w.amount)}
                          disabled={busy}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#16a34a]/25 border border-[#22c55e]/55 text-[#bbf7d0] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#16a34a]/35 disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Onayla (+Stok)
                        </button>
                        <button
                          onClick={() => void handleWithdrawalDecision(w.id, 'reject', w.username, w.amount)}
                          disabled={busy}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#dc2626]/20 border border-[#ef4444]/45 text-[#fecaca] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#dc2626]/30 disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reddet (İade)
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Member Withdrawable Balances Summary inside Seller Withdrawal Section */}
          <div className="pt-4 border-t border-white/10">
            <h3 className="font-display text-sm font-bold text-[#fde68a] mb-2.5">Üyelerin Çekilebilir TL Bakiyeleri</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(overview?.members ?? []).map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#080b16] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-medium text-white truncate">{m.username}</span>
                  <span className="font-mono-num text-xs font-bold text-[#4ade80] whitespace-nowrap">
                    {m.withdrawableBalance.toLocaleString('tr-TR')} TL
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Own Transaction History */}
      {tab === 'history' && (
        <div className="rounded-2xl bg-[#101529] border border-white/10 p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-[#fff3c4] mb-3">Satıcı İşlem Geçmişim</h2>
          {!overview || overview.transactions.length === 0 ? (
            <p className="text-sm text-[#a8b0c6] py-6">Henüz kayıtlı işleminiz bulunmuyor.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#8d96ad] border-b border-white/10">
                    <th className="py-2 pr-3">Tarih</th>
                    <th className="py-2 px-3">İşlem</th>
                    <th className="py-2 px-3">Hedef Üye / Not</th>
                    <th className="py-2 px-3 text-right">Stok Değişimi</th>
                    <th className="py-2 pl-3 text-right">Kalan Stok</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.transactions.map((t) => {
                    const meta = TX_TYPE_LABELS[t.type];
                    const signedAmount =
                      t.type === 'seller_transfer' || t.type === 'seller_sell_to_member'
                        ? -Math.abs(t.amount)
                        : t.amount;
                    return (
                      <tr key={t.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2.5 pr-3 text-xs text-[#a8b0c6] whitespace-nowrap">
                          {new Date(t.createdAt).toLocaleString('tr-TR')}
                        </td>
                        <td className={`py-2.5 px-3 text-xs font-semibold whitespace-nowrap ${meta.color}`}>
                          {meta.label}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#cbd5e1]">
                          {t.targetUsername && <span className="font-semibold text-white">{t.targetUsername} · </span>}
                          {t.note}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                            meta.isDebit || signedAmount < 0 ? 'text-[#fb7185]' : 'text-[#4ade80]'
                          }`}
                        >
                          {signedAmount > 0 ? '+' : ''}
                          {signedAmount.toLocaleString('tr-TR')} TL
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono-num text-[#f5c542] whitespace-nowrap">
                          {t.sellerBalanceAfter.toLocaleString('tr-TR')} TL
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
