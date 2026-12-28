import React, { useEffect, useState } from 'react';
import { Gift, LogOut, Save, ShieldCheck, History, Coins, Trophy, Store, Wallet, KeyRound, Smartphone } from 'lucide-react';
import { PRESET_AVATARS } from '../shared/gamesCatalog.ts';
import type { ChipTransaction, SpinRecord, SystemSettings, UserPublic } from '../shared/types.ts';
import { api, setAuthToken } from '../lib/api.ts';
import { SlotGlyph, UserAvatar } from './SlotGlyphs.tsx';

interface ProfileViewProps {
  user: UserPublic;
  settings: SystemSettings;
  onUserUpdated: (user: UserPublic) => void;
  onClaimDailyBonus: () => Promise<void>;
  onLogout: () => void;
  onOpenAdmin: () => void;
  onOpenSeller: () => void;
  onOpenWallet: (tab?: 'deposit' | 'withdraw' | 'sell' | 'iban') => void;
  onPlayGame: (gameId: string) => void;
}

const TX_LABELS: Record<ChipTransaction['type'], string> = {
  welcome: 'Hoş Geldin Hediyesi',
  daily_bonus: 'Günlük Bonus',
  spin_bet: 'Slot Bahsi',
  spin_win: 'Slot Kazancı',
  admin_grant: 'Yönetici Eklemesi',
  admin_deduct: 'Yönetici Düşümü',
  seller_transfer_in: 'Satıcı Aktarımı',
  seller_purchase: 'Satıcı TL Alımı',
  seller_sell_to_member: 'Satıcıdan TL Alışı',
  seller_buy_from_member: 'Satıcıya TL Satışı',
  deposit_3d_sim: 'Eski 3D Demo Yatırma',
  deposit_card_verified: '3D Kart Yatırma (Onaylı)',
  withdraw_request: 'Çekim Talebi',
  withdraw_refund: 'Çekim İadesi',
  withdrawable_bonus: '%20 Çekilebilir TL',
  arcade_bet: 'Arcade / Balık Avı Bahsi',
  arcade_win: 'Arcade / Balık Avı Kazancı',
  referral_bonus: 'Otomatik Davet Ödülü',
};

export function ProfileView({
  user,
  settings,
  onUserUpdated,
  onClaimDailyBonus,
  onLogout,
  onOpenAdmin,
  onOpenSeller,
  onOpenWallet,
  onPlayGame,
}: ProfileViewProps) {
  const [subTab, setSubTab] = useState<'chips' | 'spins'>('chips');
  const [transactions, setTransactions] = useState<ChipTransaction[]>([]);
  const [spins, setSpins] = useState<SpinRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [username, setUsername] = useState(user.username);
  const [phoneInput, setPhoneInput] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const [customUrl, setCustomUrl] = useState(user.avatarUrl.startsWith('https://') ? user.avatarUrl : '');
  const [saveBusy, setSaveBusy] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const [bonusBusy, setBonusBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setUsername(user.username);
    setAvatarUrl(user.avatarUrl);
  }, [user.username, user.avatarUrl]);

  const loadHistory = async () => {
    setLoadingData(true);
    try {
      const [txRes, spRes] = await Promise.all([api.getTransactions(), api.getSpins()]);
      setTransactions(txRes.transactions);
      setSpins(spRes.spins);
    } catch {
      // Keep clean UI
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [user.totalSpins, user.chips]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveBusy(true);
    setFeedback(null);
    setError(null);
    try {
      const finalAvatar = customUrl.trim().startsWith('https://') ? customUrl.trim() : avatarUrl;
      const payload: { username: string; avatarUrl: string; phone?: string } = {
        username: username.trim(),
        avatarUrl: finalAvatar,
      };
      if (phoneInput.trim()) {
        payload.phone = phoneInput.trim();
      }
      const res = await api.updateProfile(payload);
      onUserUpdated(res.user);
      setPhoneInput('');
      setFeedback('Profil bilgilerin veritabanına kaydedildi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Profil kaydedilemedi.');
    } finally {
      setSaveBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setError(null);
    if (newPassword.length < 6) {
      setError('Yeni şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setError('Yeni şifre ve tekrarı eşleşmiyor.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await api.changePassword({
        currentPassword: user.mustChangePassword ? undefined : currentPassword,
        newPassword,
        newPasswordConfirm,
      });
      setAuthToken(res.token);
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordConfirm('');
      setFeedback(res.message || 'Şifreniz başarıyla güncellendi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şifre değiştirilemedi.');
    } finally {
      setPwBusy(false);
    }
  };

  const handleBonus = async () => {
    setBonusBusy(true);
    setFeedback(null);
    setError(null);
    try {
      await onClaimDailyBonus();
      setFeedback(`+${settings.dailyBonusChips.toLocaleString('tr-TR')} TL günlük bonus eklendi! Hem eğlen hem kazan!`);
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Günlük bonus alınamadı.');
    } finally {
      setBonusBusy(false);
    }
  };

  // Compute remaining daily cooldown cleanly
  const cooldownMs = user.lastDailyBonusAt
    ? Math.max(0, 24 * 60 * 60 * 1000 - (Date.now() - new Date(user.lastDailyBonusAt).getTime()))
    : 0;
  const hoursLeft = Math.floor(cooldownMs / (60 * 60 * 1000));
  const minsLeft = Math.floor((cooldownMs % (60 * 60 * 1000)) / (60 * 1000));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12 space-y-6">
      {/* Top Profile Header Card */}
      <div className="rounded-2xl bg-[#101529] border border-[#f5c542]/25 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <UserAvatar avatarUrl={user.avatarUrl} username={user.username} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2">
              <h1 className="font-display text-2xl font-bold text-[#fff3c4] truncate">{user.username}</h1>
              <span className="text-xs text-[#a8b0c6]">
                · {user.role === 'admin' ? 'Yönetici' : user.role === 'seller' ? 'Satıcı' : 'Üye'}
              </span>
            </div>
            {user.email ? <p className="text-sm text-[#94a3b8] truncate">{user.email}</p> : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-[#94a3b8]">
              <span className="font-mono-num">
                Üye ID: <strong className="text-[#e2e8f0] select-all">{user.id}</strong>
              </span>
              <span>
                Üyelik:{' '}
                <strong className="text-[#e2e8f0]">
                  {user.createdAt ? new Date(user.createdAt).toLocaleDateString('tr-TR') : '-'}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
              <span className="text-[#cbd5e1] flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-[#f5c542]" />
                {user.phone ? user.phone : 'Telefon eklenmemiş'}
              </span>
              <span className={user.phoneVerified ? 'text-[#4ade80]' : 'text-[#94a3b8]'}>
                {user.phoneVerified ? '✓ Telefon Doğrulandı' : '• SMS Doğrulama Kapalı'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-[#cbd5e1] font-mono-num">
              <span>Bakiye: <strong className="text-[#f5c542]">{user.chips.toLocaleString('tr-TR')} TL</strong></span>
              <span>Favori: <strong>{user.favorites.length}</strong></span>
              <span>Döndürme: <strong>{user.totalSpins.toLocaleString('tr-TR')}</strong></span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => void handleBonus()}
            disabled={bonusBusy || cooldownMs > 0}
            className="min-h-[44px] px-4 rounded-xl font-semibold text-sm text-[#171003] bg-gradient-to-r from-[#fde68a] to-[#f5c542] hover:brightness-105 disabled:opacity-55 flex items-center gap-2 transition cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            {cooldownMs > 0
              ? `Sonraki Bonus: ${hoursLeft}s ${minsLeft}d`
              : `Günlük +${settings.dailyBonusChips.toLocaleString('tr-TR')} TL`}
          </button>
          <button
            onClick={() => onOpenWallet('deposit')}
            className="min-h-[44px] px-4 rounded-xl bg-[#16a34a]/20 border border-[#22c55e]/50 text-[#bbf7d0] hover:bg-[#16a34a]/30 text-sm font-medium flex items-center gap-2 transition cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            Oyun Cüzdanı
          </button>
          {user.role === 'seller' && (
            <button
              onClick={onOpenSeller}
              className="min-h-[44px] px-4 rounded-xl bg-[#f5c542]/15 border border-[#f5c542]/50 text-[#fff3c4] hover:bg-[#f5c542]/25 text-sm font-medium flex items-center gap-2 transition cursor-pointer"
            >
              <Store className="w-4 h-4" />
              Satıcı Paneli
            </button>
          )}
          {user.role === 'admin' && (
            <button
              onClick={onOpenAdmin}
              className="min-h-[44px] px-4 rounded-xl bg-[#7c3aed]/25 border border-[#a855f7]/50 text-[#e9d5ff] hover:bg-[#7c3aed]/35 text-sm font-medium flex items-center gap-2 transition cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Yönetici
            </button>
          )}
          <button
            onClick={onLogout}
            className="min-h-[44px] px-4 rounded-xl bg-white/5 border border-white/15 text-[#fecaca] hover:bg-[#ef4444]/15 text-sm font-medium flex items-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Çıkış
          </button>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#0d1122] border border-white/10 p-4">
          <p className="text-xs text-[#a8b0c6]">Hem eğlen hem kazan</p>
          <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#f5c542] mt-1">
            {user.chips.toLocaleString('tr-TR')} TL
          </p>
        </div>
        <button
          onClick={() => onOpenWallet('withdraw')}
          className="text-left rounded-2xl bg-[#0d1122] border border-white/15 hover:border-[#f5c542]/50 p-4 transition cursor-pointer"
        >
          <p className="text-xs text-[#cbd5e1]">Ayrılmış Eski Bakiye</p>
          <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#94a3b8] mt-1">
            {(user.withdrawableBalance ?? 0).toLocaleString('tr-TR')} TL
          </p>
        </button>
        <div className="rounded-2xl bg-[#0d1122] border border-white/10 p-4">
          <p className="text-xs text-[#a8b0c6]">En Büyük Kazanç</p>
          <p className="font-mono-num text-xl sm:text-2xl font-bold text-white mt-1">
            {user.biggestWin.toLocaleString('tr-TR')}
          </p>
        </div>
        <div className="rounded-2xl bg-[#0d1122] border border-white/10 p-4">
          <p className="text-xs text-[#a8b0c6]">Toplam Kazanç</p>
          <p className="font-mono-num text-xl sm:text-2xl font-bold text-[#c084fc] mt-1">
            {user.totalWon.toLocaleString('tr-TR')}
          </p>
          {spins.length > 0 && (
            <p className="text-[10px] text-[#94a3b8] mt-1 font-mono-num">
              Son {spins.length} tur:{' '}
              <span className="text-[#4ade80] font-semibold">
                {spins.filter((s) => s.netDelta > 0).length} K
              </span>
              {' · '}
              <span className="text-[#fb7185] font-semibold">
                {spins.filter((s) => s.netDelta < 0).length} Y
              </span>
            </p>
          )}
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-xl bg-[#16a34a]/15 border border-[#22c55e]/35 text-sm text-[#bbf7d0]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/35 text-sm text-[#fecaca]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Edit Profile + Change Password */}
        <div className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl bg-[#101529] border border-white/10 p-5 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Profil Düzenle</h2>

            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Kullanıcı Adı</label>
              <input
                type="text"
                minLength={3}
                maxLength={24}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">
                Telefon Numarası Güncelle {user.phone ? `(Mevcut: ${user.phone})` : ''}
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="05XX XXX XX XX (değiştirmek için yazın)"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
              <p className="text-[10px] text-[#94a3b8] mt-1">
                SMS doğrulama kapalıdır; değişiklik sonrası numara &quot;doğrulanmadı&quot; olarak kaydedilir.
              </p>
            </div>

            <div>
              <label className="block text-xs text-[#cbd5e1] mb-2">Hazır Avatar Seç</label>
              <div className="grid grid-cols-6 gap-2">
                {PRESET_AVATARS.map((av) => {
                  const key = `preset:${av.id}`;
                  const active = avatarUrl === key && !customUrl.trim().startsWith('https://');
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => {
                        setAvatarUrl(key);
                        setCustomUrl('');
                      }}
                      title={av.label}
                      className={`aspect-square rounded-full bg-gradient-to-br ${av.bg} flex items-center justify-center transition border-2 cursor-pointer ${
                        active ? 'border-[#f5c542] scale-105' : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <SlotGlyph glyph={av.glyph} color="#fff4c4" accent="#f5c542" className="w-3/5 h-3/5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Profil Fotoğrafı Bağlantısı (HTTPS)</label>
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-xs text-white"
              />
            </div>

            <button
              type="submit"
              disabled={saveBusy}
              className="w-full min-h-[44px] rounded-xl font-semibold text-sm text-[#171003] bg-[#f5c542] hover:brightness-105 disabled:opacity-60 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saveBusy ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
            </button>
          </form>

          {/* Change Password Card */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl bg-[#101529] border border-white/10 p-5 space-y-3 h-fit"
          >
            <h2 className="font-display text-lg font-bold text-[#fff3c4] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#f5c542]" />
              Şifre Değiştir
            </h2>
            {!user.mustChangePassword && (
              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">Mevcut Şifre</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Yeni Şifre</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="En az 6 karakter"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Yeni Şifre Tekrarı</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                placeholder="Yeni şifreyi tekrar yazın"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={pwBusy}
              className="w-full min-h-[42px] rounded-xl font-semibold text-sm text-white bg-[#7c3aed] hover:bg-[#6d28d9] disabled:opacity-60 transition cursor-pointer"
            >
              {pwBusy ? 'Güncelleniyor...' : 'Şifreyi Güncelle'}
            </button>
          </form>
        </div>

        {/* Chip & Game Histories */}
        <div className="lg:col-span-8 rounded-2xl bg-[#101529] border border-white/10 p-5">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#080b16] border border-white/10 mb-4 w-fit">
            <button
              onClick={() => setSubTab('chips')}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition ${
                subTab === 'chips' ? 'bg-[#f5c542] text-[#171003]' : 'text-[#a8b0c6] hover:text-white'
              }`}
            >
              <Coins className="w-4 h-4" />
              Bakiye Geçmişi
            </button>
            <button
              onClick={() => setSubTab('spins')}
              className={`min-h-[38px] px-4 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition ${
                subTab === 'spins' ? 'bg-[#7c3aed] text-white' : 'text-[#a8b0c6] hover:text-white'
              }`}
            >
              <History className="w-4 h-4" />
              Oyun Geçmişi
            </button>
          </div>

          {loadingData ? (
            <p className="text-sm text-[#a8b0c6] py-6">Kayıtlar yükleniyor...</p>
          ) : subTab === 'chips' ? (
            transactions.length === 0 ? (
              <p className="text-sm text-[#a8b0c6] py-6">Henüz bakiye hareketi bulunmuyor.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-[#8d96ad] border-b border-white/10">
                      <th className="py-2 pr-3">İşlem</th>
                      <th className="py-2 px-3">Açıklama</th>
                      <th className="py-2 px-3 text-right">Miktar</th>
                      <th className="py-2 pl-3 text-right">Bakiye</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((t) => (
                      <tr key={t.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2.5 pr-3 whitespace-nowrap text-xs text-[#cbd5e1]">
                          {TX_LABELS[t.type]}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#a8b0c6]">
                          <div>{t.description}</div>
                          <div className="text-[11px] text-[#727c96]">
                            {new Date(t.createdAt).toLocaleString('tr-TR')}
                          </div>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                            t.amount >= 0 ? 'text-[#4ade80]' : 'text-[#fb7185]'
                          }`}
                        >
                          {t.amount > 0 ? '+' : ''}
                          {t.amount.toLocaleString('tr-TR')}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono-num text-[#f5c542] whitespace-nowrap">
                          {t.balanceAfter.toLocaleString('tr-TR')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : spins.length === 0 ? (
            <div className="py-8 text-center">
              <Trophy className="w-8 h-8 text-[#f5c542]/60 mx-auto mb-2" />
              <p className="text-sm text-[#a8b0c6]">Henüz hiç slot oyunu oynamadın.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#8d96ad] border-b border-white/10">
                    <th className="py-2 pr-3">Oyun</th>
                    <th className="py-2 px-3">Bahis</th>
                    <th className="py-2 px-3">Kazanç</th>
                    <th className="py-2 pl-3 text-right">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {spins.map((s) => (
                    <tr key={s.id} className="border-b border-white/5 last:border-0">
                      <td className="py-2.5 pr-3">
                        <button
                          onClick={() => onPlayGame(s.gameId)}
                          className="text-left font-medium text-[#fff3c4] hover:underline"
                        >
                          {s.gameName}
                        </button>
                        <div className="text-[11px] text-[#727c96]">
                          {new Date(s.createdAt).toLocaleString('tr-TR')}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[#cbd5e1]">
                        {s.bet.toLocaleString('tr-TR')}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[#f5c542]">
                        {s.totalWin.toLocaleString('tr-TR')}
                      </td>
                      <td
                        className={`py-2.5 pl-3 text-right font-mono-num font-semibold ${
                          s.netDelta > 0 ? 'text-[#4ade80]' : s.netDelta < 0 ? 'text-[#fb7185]' : 'text-[#94a3b8]'
                        }`}
                      >
                        {s.netDelta > 0 ? '+' : ''}
                        {s.netDelta.toLocaleString('tr-TR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
