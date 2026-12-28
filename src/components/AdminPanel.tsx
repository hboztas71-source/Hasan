import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Gamepad2,
  Coins,
  Settings,
  Search,
  RefreshCw,
  CheckCircle2,
  Ban,
  Plus,
  Minus,
  Store,
  Edit3,
  X,
  CreditCard,
  Check,
  ShieldAlert,
  Database,
  Mail,
  Send,
  KeyRound,
  Copy,
} from 'lucide-react';
import { SLOT_GAMES } from '../shared/gamesCatalog.ts';
import type {
  AdminMarketplaceOverview,
  AdminOverview,
  AdminSecurityOverview,
  AdminSetupState,
  DatabaseStatus,
  DepositOrder,
  PublicGameStatus,
  SellerTransactionRecord,
  SystemSettings,
  UserPublic,
} from '../shared/types.ts';
import { api, createIdempotencyKey, setAuthToken } from '../lib/api.ts';
import { UserAvatar } from './SlotGlyphs.tsx';

interface AdminPanelProps {
  user: UserPublic | null;
  adminSetup: AdminSetupState;
  dbStatus?: DatabaseStatus | null;
  sessionSecretPersistent?: boolean;
  onAuthUpdated: (user: UserPublic, setup?: AdminSetupState) => void;
  onStatusesUpdated: (statuses: Record<string, PublicGameStatus>) => void;
  onSettingsUpdated: (settings: SystemSettings) => void;
  onRequireAuth: () => void;
}

export function AdminPanel({
  user,
  adminSetup,
  dbStatus,
  sessionSecretPersistent,
  onAuthUpdated,
  onStatusesUpdated,
  onSettingsUpdated,
  onRequireAuth,
}: AdminPanelProps) {
  const [tab, setTab] = useState<'overview' | 'security' | 'deposits' | 'users' | 'sellers' | 'marketplace' | 'games' | 'settings'>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [securityData, setSecurityData] = useState<AdminSecurityOverview | null>(null);
  const [marketplaceData, setMarketplaceData] = useState<AdminMarketplaceOverview | null>(null);
  const [marketNotes, setMarketNotes] = useState<Record<string, string>>({});
  const [appealNotes, setAppealNotes] = useState<Record<string, string>>({});
  const [banConfirmId, setBanConfirmId] = useState<string | null>(null);
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Setup / unlock states
  const [bootUsername, setBootUsername] = useState('');
  const [bootEmail, setBootEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);

  // User management states
  const [search, setSearch] = useState('');
  const [chipDrafts, setChipDrafts] = useState<Record<string, string>>({});
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [resetPwBusyId, setResetPwBusyId] = useState<string | null>(null);
  const [issuedTempPw, setIssuedTempPw] = useState<{
    username: string;
    phone?: string;
    tempPassword: string;
    expiresAt: string;
  } | null>(null);
  const [tempPwCopied, setTempPwCopied] = useState(false);

  // Seller management states (max 3 sellers)
  const [newSellerUsername, setNewSellerUsername] = useState('');
  const [newSellerEmail, setNewSellerEmail] = useState('');
  const [newSellerPassword, setNewSellerPassword] = useState('');
  const [newSellerLabel, setNewSellerLabel] = useState('');
  const [newSellerBalance, setNewSellerBalance] = useState('5000');
  const [sellerBusy, setSellerBusy] = useState(false);
  const [editingSellerId, setEditingSellerId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ username: '', email: '', sellerLabel: '', password: '' });
  const [sellerBalDrafts, setSellerBalDrafts] = useState<Record<string, string>>({});
  const [sellerNoteDrafts, setSellerNoteDrafts] = useState<Record<string, string>>({});
  const [sellerTxFilter, setSellerTxFilter] = useState<string>('all');

  // 3D Card deposit verification states
  const [depositRefDrafts, setDepositRefDrafts] = useState<Record<string, string>>({});
  const [depositReasonDrafts, setDepositReasonDrafts] = useState<Record<string, string>>({});
  const [depositBusyId, setDepositBusyId] = useState<string | null>(null);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<SystemSettings | null>(null);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    setError(null);
    try {
      const [data, sec, market] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminSecurity().catch(() => null),
        api.getAdminMarketplace().catch(() => null),
      ]);
      setOverview(data);
      if (sec) setSecurityData(sec);
      if (market) setMarketplaceData(market);
      setSettingsForm(data.settings);
      onStatusesUpdated(data.gameStatuses);
      onSettingsUpdated(data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yönetici verileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [user, onStatusesUpdated, onSettingsUpdated]);

  const handleDecideSellerApp = async (appId: string, decision: 'approve' | 'reject') => {
    setError(null);
    setNotice(null);
    try {
      const note = marketNotes[appId]?.trim() || '';
      await api.adminDecideSellerApplication(appId, decision, note);
      setNotice(decision === 'approve' ? 'Satıcı başvurusu onaylandı.' : 'Satıcı başvurusu reddedildi.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Başvuru kararı kaydedilemedi.');
    }
  };

  const handleSellerSuspendToggle = async (sellerId: string, nextStatus: 'active' | 'suspended') => {
    setError(null);
    setNotice(null);
    try {
      const note = marketNotes[sellerId]?.trim() || '';
      await api.adminSetSellerStatus(sellerId, nextStatus, note);
      setNotice(nextStatus === 'suspended' ? 'Satıcı askıya alındı.' : 'Satıcı yeniden aktifleştirildi.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satıcı durumu güncellenemedi.');
    }
  };

  const handleResolveAbuseReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    setError(null);
    setNotice(null);
    try {
      const note = marketNotes[reportId]?.trim() || '';
      await api.adminResolveAbuseReport(reportId, status, note);
      setNotice(status === 'resolved' ? 'Şikâyet çözüldü olarak işaretlendi.' : 'Şikâyet reddedildi.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şikâyet güncellenemedi.');
    }
  };

  const handleReviewUser = async (
    targetId: string,
    status: 'active' | 'under_review' | 'suspended' | 'banned',
    confirmPermanentBan = false
  ) => {
    setError(null);
    setNotice(null);
    try {
      const reason = reviewReasons[targetId]?.trim() || undefined;
      const res = await api.adminReviewUser(targetId, { status, reason, confirmPermanentBan });
      setBanConfirmId(null);
      setNotice(`${res.user.username} güvenlik durumu "${status}" olarak güncellendi.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Güvenlik işlemi uygulanamadı.');
    }
  };

  const handleResolveAppeal = async (appealId: string, decision: 'approved' | 'rejected') => {
    setError(null);
    setNotice(null);
    try {
      const note = appealNotes[appealId]?.trim() || '';
      await api.adminResolveAppeal(appealId, decision, note);
      setNotice(decision === 'approved' ? 'İtiraz onaylandı ve hesap açıldı.' : 'İtiraz reddedildi.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İtiraz sonuçlandırılamadı.');
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockBusy(true);
    setError(null);
    try {
      const res = await api.bootstrapAdmin({
        passcode,
        username: user ? undefined : bootUsername,
        email: user ? undefined : bootEmail,
      });
      setAuthToken(res.token);
      onAuthUpdated(res.user, res.adminSetup);
      setPasscode('');
      setNotice('Yönetici hesabı başarıyla tanımlandı ve ilk kurulum kilitlendi.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kurulum tamamlanamadı.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockBusy(true);
    setError(null);
    try {
      const res = await api.unlockAdmin(passcode);
      setAuthToken(res.token);
      onAuthUpdated(res.user);
      setPasscode('');
      setNotice('Yönetici yetkisi doğrulandı.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Doğrulama başarısız.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleAdjustChips = async (targetUser: UserPublic, direction: 1 | -1) => {
    const raw = Number(chipDrafts[targetUser.id] || '100');
    if (!Number.isInteger(raw) || raw <= 0) {
      setError('Lütfen geçerli bir pozitif TL tutarı girin.');
      return;
    }
    setError(null);
    try {
      const reason = reasonDrafts[targetUser.id]?.trim() || (direction > 0 ? 'Yönetici TL eklemesi' : 'Yönetici TL düşümü');
      const res = await api.adjustUserChips(targetUser.id, raw * direction, reason, createIdempotencyKey('adm'));
      setNotice(`${res.user.username} bakiyesi güncellendi: ${res.user.chips.toLocaleString('tr-TR')} TL`);
      if (targetUser.id === user?.id) {
        onAuthUpdated(res.user);
      }
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bakiye güncellenemedi.');
    }
  };

  const handleCreateSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setSellerBusy(true);
    setError(null);
    setNotice(null);
    try {
      const initBal = Number(newSellerBalance || '0');
      const res = await api.createSeller({
        username: newSellerUsername.trim(),
        email: newSellerEmail.trim(),
        password: newSellerPassword,
        sellerLabel: newSellerLabel.trim(),
        initialBalance: Number.isInteger(initBal) && initBal >= 0 ? initBal : 0,
      });
      setNewSellerUsername('');
      setNewSellerEmail('');
      setNewSellerPassword('');
      setNewSellerLabel('');
      setNewSellerBalance('5000');
      setNotice(`Satıcı hesabı oluşturuldu: ${res.seller.username}`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satıcı oluşturulamadı.');
    } finally {
      setSellerBusy(false);
    }
  };

  const startEditSeller = (seller: UserPublic) => {
    setEditingSellerId(seller.id);
    setEditForm({
      username: seller.username,
      email: seller.email,
      sellerLabel: seller.sellerLabel ?? '',
      password: '',
    });
  };

  const handleSaveSellerEdit = async (sellerId: string) => {
    setSellerBusy(true);
    setError(null);
    try {
      const payload: { username?: string; email?: string; sellerLabel?: string; password?: string } = {
        username: editForm.username.trim(),
        email: editForm.email.trim(),
        sellerLabel: editForm.sellerLabel.trim(),
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password;
      }
      const res = await api.updateSeller(sellerId, payload);
      setEditingSellerId(null);
      setNotice(`Satıcı güncellendi: ${res.seller.username}`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satıcı güncellenemedi.');
    } finally {
      setSellerBusy(false);
    }
  };

  const handleToggleSellerStatus = async (seller: UserPublic) => {
    setError(null);
    const next = seller.status === 'active' ? 'suspended' : 'active';
    try {
      await api.updateSeller(seller.id, { status: next });
      setNotice(`${seller.username} satıcısı ${next === 'active' ? 'aktif edildi' : 'devre dışı bırakıldı'}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satıcı durumu değiştirilemedi.');
    }
  };

  const handleAdjustSellerBalance = async (seller: UserPublic, direction: 1 | -1) => {
    const raw = Number(sellerBalDrafts[seller.id] || '500');
    if (!Number.isInteger(raw) || raw <= 0) {
      setError('Lütfen geçerli bir pozitif TL tutarı girin.');
      return;
    }
    setError(null);
    try {
      const note =
        sellerNoteDrafts[seller.id]?.trim() ||
        (direction > 0 ? 'Yönetici satıcı bakiye eklemesi' : 'Yönetici satıcı bakiye düşümü');
      const res = await api.adjustSellerBalance(seller.id, raw * direction, note, createIdempotencyKey('adms'));
      setNotice(`${res.seller.username} satıcı bakiyesi: ${res.seller.chips.toLocaleString('tr-TR')} TL`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satıcı bakiyesi güncellenemedi.');
    }
  };

  const handleDepositDecision = async (order: DepositOrder, decision: 'mark_paid' | 'mark_failed') => {
    setError(null);
    setNotice(null);
    const refVal = (depositRefDrafts[order.id] ?? '').trim();
    if (decision === 'mark_paid' && refVal.length < 4) {
      setError('Ödemeyi onaylamak için en az 4 karakterlik POS / banka dekont referans numarası girin.');
      return;
    }
    setDepositBusyId(order.id);
    try {
      const res = await api.adminDecideDepositOrder(order.id, {
        decision,
        gatewayRef: decision === 'mark_paid' ? refVal : undefined,
        failureReason:
          decision === 'mark_failed'
            ? (depositReasonDrafts[order.id] ?? '').trim() || 'Ödeme gelmedi / teyit edilemedi'
            : undefined,
        idempotencyKey: createIdempotencyKey('admd'),
      });
      if (decision === 'mark_paid') {
        setNotice(`${res.order.orderCode} onaylandı. ${res.order.amount.toLocaleString('tr-TR')} TL oyuncuya eklendi.`);
      } else {
        setNotice(`${res.order.orderCode} "Ödeme Gelmedi" olarak işaretlendi. Oyuncuya TL eklenmedi.`);
      }
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ödeme kararı kaydedilemedi.');
    } finally {
      setDepositBusyId(null);
    }
  };

  const handleToggleUserStatus = async (target: UserPublic) => {
    setError(null);
    if (target.role === 'admin') {
      setError('Yönetici hesabı askıya alınamaz.');
      return;
    }
    const next = target.status === 'active' ? 'suspended' : 'active';
    try {
      await api.setUserStatus(target.id, next);
      setNotice(`${target.username} hesabı ${next === 'active' ? 'aktif edildi' : 'askıya alındı'}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Durum değiştirilemedi.');
    }
  };

  const handleToggleSellerRole = async (target: UserPublic) => {
    if (target.role === 'admin') return;
    const nextRole: 'user' | 'seller' = target.role === 'seller' ? 'user' : 'seller';
    setError(null);
    setNotice(null);
    try {
      await api.setUserRole(target.id, nextRole);
      setNotice(
        nextRole === 'seller'
          ? `${target.username} kullanıcısına çip satıcısı yetkisi verildi.`
          : `${target.username} kullanıcısının çip satıcısı yetkisi kaldırıldı.`
      );
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yetki güncellenemedi.');
    }
  };

  const handleIssueTempPassword = async (target: UserPublic) => {
    if (target.role === 'admin') {
      setError('Yönetici hesabı için geçici şifre oluşturulamaz.');
      return;
    }
    setError(null);
    setNotice(null);
    setResetPwBusyId(target.id);
    try {
      const res = await api.adminResetUserPassword(target.id);
      setTempPwCopied(false);
      setIssuedTempPw({
        username: res.user.username,
        phone: res.user.phone ?? undefined,
        tempPassword: res.tempPassword,
        expiresAt: res.expiresAt,
      });
      setNotice(`${res.user.username} için tek kullanımlık geçici şifre oluşturuldu.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Geçici şifre oluşturulamadı.');
    } finally {
      setResetPwBusyId(null);
    }
  };

  const handleCopyTempPassword = async () => {
    if (!issuedTempPw) return;
    try {
      await navigator.clipboard.writeText(issuedTempPw.tempPassword);
      setTempPwCopied(true);
    } catch {
      setError('Panoya kopyalanamadı, lütfen şifreyi elle seçip kopyalayın.');
    }
  };

  const closeTempPasswordModal = () => {
    setIssuedTempPw(null);
    setTempPwCopied(false);
  };

  const handleToggleGame = async (gameId: string, active: boolean) => {
    setError(null);
    try {
      const res = await api.setGameActive(gameId, active);
      setOverview((prev) => {
        if (!prev) return prev;
        const nextStatuses = { ...prev.gameStatuses, [gameId]: res.gameStatus };
        onStatusesUpdated(nextStatuses);
        return {
          ...prev,
          gameStatuses: nextStatuses,
          activeGames: Object.values(nextStatuses).filter((g) => g.active).length,
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oyun durumu güncellenemedi.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setError(null);
    try {
      const res = await api.updateSettings(settingsForm);
      onSettingsUpdated(res.settings);
      setSettingsForm(res.settings);
      setNotice('Genel sistem ayarları kaydedildi.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ayarlar kaydedilemedi.');
    }
  };

  // Unauthorized or needs first-run setup / unlock
  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-10">
        <div className="rounded-2xl bg-[#0e1224] border border-[#f5c542]/30 p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 rounded-xl bg-[#7c3aed]/25 border border-[#a855f7]/50 flex items-center justify-center text-[#f5c542]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#fff3c4]">Yönetici Paneli</h1>
              <p className="text-xs text-[#a8b0c6]">Sunucu taraflı güvenli yetkilendirme gereklidir</p>
            </div>
          </div>

          {dbStatus && (!dbStatus.connected || sessionSecretPersistent === false) && (
            <div className="mb-3 rounded-xl bg-[#f59e0b]/12 border border-[#f59e0b]/40 p-3 text-xs text-[#fde68a] space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 shrink-0" />
                Kalıcılık Uyarısı (Eksik Sunucu Ayarı)
              </p>
              {!dbStatus.connected && (
                <p className="text-[#cbd5e1] leading-relaxed">
                  {dbStatus.persistentWarning ?? 'Supabase PostgreSQL (DATABASE_URL) bağlı değil.'}
                </p>
              )}
              {sessionSecretPersistent === false && (
                <p className="text-[#cbd5e1] leading-relaxed">
                  SESSION_SECRET tanımlı değil: sunucu yeniden başladığında yönetici ve üye oturumları sıfırlanır.
                </p>
              )}
              {(dbStatus.missingEnvVars?.length ?? 0) > 0 && (
                <p className="font-mono-num text-[11px] text-[#fde68a]">
                  Eksik değişkenler: {dbStatus.missingEnvVars?.join(', ')}
                </p>
              )}
            </div>
          )}

          {error && (
            <p className="mb-3 text-xs text-[#fecaca] bg-[#ef4444]/15 border border-[#ef4444]/35 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
          {notice && (
            <p className="mb-3 text-xs text-[#bbf7d0] bg-[#16a34a]/15 border border-[#22c55e]/35 rounded-xl px-3 py-2">
              {notice}
            </p>
          )}

          {adminSetup.requiresBootstrap ? (
            <form onSubmit={handleBootstrap} className="space-y-3.5">
              <p className="text-xs text-[#cbd5e1] leading-relaxed bg-[#f5c542]/10 border border-[#f5c542]/25 rounded-xl p-3">
                İlk kurulum: Henüz yönetici şifresi tanımlanmamış. Aşağıdaki formla ilk yetkili yönetici hesabını oluşturun. Bu form ilk kayıt sonrasında otomatik olarak kilitlenir.
              </p>
              {!user && (
                <>
                  <div>
                    <label className="block text-xs text-[#cbd5e1] mb-1">Yönetici Kullanıcı Adı</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={bootUsername}
                      onChange={(e) => setBootUsername(e.target.value)}
                      placeholder="BaronAdmin"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#cbd5e1] mb-1">Yönetici E-posta</label>
                    <input
                      type="email"
                      required
                      value={bootEmail}
                      onChange={(e) => setBootEmail(e.target.value)}
                      placeholder="yonetici@baronbet.local"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                    />
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">Yeni Yönetici Şifresi (en az 8 karakter)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Güçlü bir şifre belirleyin"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={unlockBusy}
                className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-[#171003] bg-[#f5c542] hover:brightness-105 disabled:opacity-60 transition cursor-pointer"
              >
                {unlockBusy ? 'Kuruluyor...' : 'İlk Yöneticiyi Oluştur ve Kilitle'}
              </button>
            </form>
          ) : !user ? (
            <div className="space-y-3">
              <p className="text-sm text-[#cbd5e1]">
                Yönetici paneline erişmek için önce yetkili hesabınızla giriş yapın.
              </p>
              <button
                onClick={onRequireAuth}
                className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-[#171003] bg-[#f5c542] hover:brightness-105 transition"
              >
                Giriş Yap
              </button>
            </div>
          ) : (
            <form onSubmit={handleUnlock} className="space-y-3.5">
              <p className="text-xs text-[#cbd5e1]">
                Oturumunuz ({user.username}) yönetici yetkisine sahip değil. Yetkiniz varsa sunucu yönetici şifresini girerek doğrulayın.
              </p>
              <div>
                <label className="block text-xs text-[#cbd5e1] mb-1">Yönetici Şifresi</label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={unlockBusy}
                className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-white bg-[#7c3aed] hover:bg-[#8b5cf6] disabled:opacity-60 transition cursor-pointer"
              >
                {unlockBusy ? 'Doğrulanıyor...' : 'Yönetici Girişini Doğrula'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const filteredUsers = (overview?.users ?? []).filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const digitsOnly = q.replace(/\D/g, '');
    const phoneMatch = Boolean(
      u.phone &&
        (u.phone.toLowerCase().includes(q) ||
          (digitsOnly.length >= 3 && u.phone.replace(/\D/g, '').includes(digitsOnly)))
    );
    return (
      u.username.toLowerCase().includes(q) ||
      (u.email ?? '').toLowerCase().includes(q) ||
      phoneMatch
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-gold-gradient">Yönetici Paneli</h1>
          <p className="text-sm text-[#a8b0c6] mt-0.5">
            Kullanıcı hesapları, 3 satıcı yönetimi, bakiyeler, 22 slot + 9 özel oyun + 3 canlı casino · Hem eğlen hem kazan
          </p>
        </div>
        <button
          onClick={() => void loadOverview()}
          disabled={loading}
          className="min-h-[42px] px-4 rounded-xl bg-[#141930] border border-[#f5c542]/30 text-sm font-medium text-[#fff3c4] hover:border-[#f5c542] flex items-center gap-2 transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Yenile
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0c1020] border border-white/10 mb-6 overflow-x-auto no-scrollbar">
        {[
          { id: 'overview', label: 'Genel Bakış', icon: ShieldCheck },
          {
            id: 'security',
            label: `Güvenlik (${securityData?.stats.pendingAppeals ?? 0})`,
            icon: ShieldAlert,
          },
          {
            id: 'deposits',
            label: `Ödemeler (${(overview?.depositOrders ?? []).filter((o) => o.status === 'pending_payment').length})`,
            icon: CreditCard,
          },
          { id: 'users', label: 'Kullanıcılar', icon: Users },
          { id: 'sellers', label: `Satıcılar (${overview?.sellers.length ?? 0}/3)`, icon: Store },
          {
            id: 'marketplace',
            label: `Başvuru & Şikâyet (${
              (marketplaceData?.applications.filter((a) => a.status === 'pending').length ?? 0) +
              (marketplaceData?.abuseReports.filter((r) => r.status === 'pending').length ?? 0)
            })`,
            icon: Send,
          },
          { id: 'games', label: 'Oyun Yönetimi', icon: Gamepad2 },
          { id: 'settings', label: 'Sistem Ayarları', icon: Settings },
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
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/40 text-sm text-[#fecaca]">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-[#16a34a]/15 border border-[#22c55e]/35 text-sm text-[#bbf7d0] flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="text-xs underline">
            Kapat
          </button>
        </div>
      )}

      {/* Overview KPIs */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
              <p className="text-xs text-[#a8b0c6]">Toplam Kullanıcı</p>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-white mt-1">
                {overview.totalUsers.toLocaleString('tr-TR')}
              </p>
              <p className="text-xs text-[#8d96ad] mt-1">Askıda: {overview.suspendedUsers}</p>
            </div>
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
              <p className="text-xs text-[#a8b0c6]">Aktif Kullanıcı (15 dk)</p>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#4ade80] mt-1">
                {overview.activeUsers15m.toLocaleString('tr-TR')}
              </p>
              <p className="text-xs text-[#8d96ad] mt-1">Son etkinlik verisi</p>
            </div>
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
              <p className="text-xs text-[#a8b0c6]">Toplam Oyun Sayısı</p>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#c084fc] mt-1">
                {overview.activeGames} / {overview.totalGames}
              </p>
              <p className="text-xs text-[#8d96ad] mt-1">Toplam döndürme: {overview.totalSpins.toLocaleString('tr-TR')}</p>
            </div>
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
              <p className="text-xs text-[#a8b0c6]">Dolaşımdaki Bakiye · Hem eğlen hem kazan</p>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-[#f5c542] mt-1">
                {overview.totalChipsInCirculation.toLocaleString('tr-TR')} TL
              </p>
              <p className="text-xs text-[#8d96ad] mt-1">
                Dağıtılan: {overview.totalChipsAwarded.toLocaleString('tr-TR')} TL
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5">
            <h2 className="font-display text-lg font-bold text-[#fff3c4] mb-3">Son TL Hareketleri</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#8d96ad] border-b border-white/10">
                    <th className="py-2 pr-3">Üye</th>
                    <th className="py-2 px-3">Açıklama</th>
                    <th className="py-2 px-3 text-right">Tutar</th>
                    <th className="py-2 pl-3 text-right">Son Bakiye</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.recentTransactions.slice(0, 20).map((t) => (
                    <tr key={t.id} className="border-b border-white/5 last:border-0">
                      <td className="py-2.5 pr-3 font-medium text-white">{t.username}</td>
                      <td className="py-2.5 px-3 text-[#b5bdd2] text-xs">{t.description}</td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono-num font-semibold ${
                          t.amount >= 0 ? 'text-[#4ade80]' : 'text-[#fb7185]'
                        }`}
                      >
                        {t.amount > 0 ? '+' : ''}
                        {t.amount.toLocaleString('tr-TR')}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono-num text-[#f5c542]">
                        {t.balanceAfter.toLocaleString('tr-TR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3D Card Deposits Verification Tab */}
      {tab === 'deposits' && overview && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#fff3c4]">
                  3D Kart Ödeme Talepleri ve Onay Kuyruğu
                </h2>
                <p className="text-xs text-[#9aa3b8] mt-0.5">
                  Sağlayıcı webhook’u veya banka/POS dekont referansı doğrulanmadan hiçbir siparişte oyuncuya TL eklenmez.
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-lg border ${
                  overview.paymentGateway.configured
                    ? 'bg-[#16a34a]/15 border-[#22c55e]/35 text-[#86efac]'
                    : 'bg-[#f59e0b]/15 border-[#f59e0b]/35 text-[#fde68a]'
                }`}
              >
                {overview.paymentGateway.configured
                  ? `Gateway Bağlı: ${overview.paymentGateway.provider}`
                  : 'Webhook / Sağlayıcı Bağlı Değil'}
              </span>
            </div>

            {overview.depositOrders.length === 0 ? (
              <p className="text-sm text-[#a8b0c6] py-6">
                Henüz oluşturulmuş 3D kart ödeme talebi bulunmuyor.
              </p>
            ) : (
              <div className="space-y-3">
                {overview.depositOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl bg-[#0b0f1e] border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-sm font-bold text-[#f5c542]">
                          {order.amount.toLocaleString('tr-TR')} TL
                        </span>
                        <span className="font-mono-num text-xs text-white font-semibold">
                          {order.orderCode}
                        </span>
                        <span className="text-xs text-[#cbd5e1]">· {order.username}</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg ${
                            order.status === 'pending_payment'
                              ? 'bg-[#f59e0b]/20 text-[#fde68a]'
                              : order.status === 'paid'
                                ? 'bg-[#16a34a]/20 text-[#86efac]'
                                : order.status === 'failed'
                                  ? 'bg-[#ef4444]/20 text-[#fca5a5]'
                                  : 'bg-white/10 text-[#cbd5e1]'
                          }`}
                        >
                          {order.status === 'pending_payment'
                            ? 'Ödeme Bekliyor'
                            : order.status === 'paid'
                              ? 'Onaylandı (+TL)'
                              : order.status === 'failed'
                                ? 'Ödeme Gelmedi'
                                : order.status === 'cancelled'
                                  ? 'İptal Edildi'
                                  : 'Süresi Doldu'}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#727c96]">
                        {new Date(order.createdAt).toLocaleString('tr-TR')}
                      </span>
                    </div>

                    <p className="text-xs text-[#9aa3b8]">
                      {order.note}
                      {order.gatewayRef ? ` · Ref: ${order.gatewayRef}` : ''}
                      {order.verifiedBy ? ` · Doğrulayan: ${order.verifiedBy === 'webhook' ? 'Webhook' : order.verifiedByUsername ?? 'Admin'}` : ''}
                      {order.failureReason ? ` · Neden: ${order.failureReason}` : ''}
                    </p>

                    {order.status === 'pending_payment' && (
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-1">
                        <input
                          type="text"
                          value={depositRefDrafts[order.id] ?? ''}
                          onChange={(e) =>
                            setDepositRefDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder="Onay için POS / Dekont Ref No (zorunlu)"
                          className="md:col-span-5 min-h-[40px] px-3 rounded-lg bg-[#080b16] border border-white/15 focus:border-[#4ade80] outline-none text-xs text-white"
                        />
                        <input
                          type="text"
                          value={depositReasonDrafts[order.id] ?? ''}
                          onChange={(e) =>
                            setDepositReasonDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder="Red açıklaması (isteğe bağlı)"
                          className="md:col-span-3 min-h-[40px] px-3 rounded-lg bg-[#080b16] border border-white/15 focus:border-[#ef4444] outline-none text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={depositBusyId === order.id}
                          onClick={() => void handleDepositDecision(order, 'mark_paid')}
                          className="md:col-span-2 min-h-[40px] px-3 rounded-lg bg-[#16a34a]/25 border border-[#22c55e]/50 text-xs font-semibold text-[#bbf7d0] hover:bg-[#16a34a]/35 disabled:opacity-55 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Onayla
                        </button>
                        <button
                          type="button"
                          disabled={depositBusyId === order.id}
                          onClick={() => void handleDepositDecision(order, 'mark_failed')}
                          className="md:col-span-2 min-h-[40px] px-3 rounded-lg bg-[#ef4444]/20 border border-[#ef4444]/45 text-xs font-semibold text-[#fecaca] hover:bg-[#ef4444]/30 disabled:opacity-55 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Gelmedi
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Users Management */}
      {tab === 'users' && overview && (
        <div className="rounded-2xl bg-[#101529] border border-white/10 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Kullanıcı ve TL Yönetimi</h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#8d96ad] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Telefon, kullanıcı adı veya e-posta..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-3">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className="rounded-xl bg-[#0b0f1e] border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar avatarUrl={u.avatarUrl} username={u.username} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-white truncate">{u.username}</span>
                      <span className="text-xs text-[#a8b0c6]">
                        {u.role === 'admin' ? 'Yönetici' : u.role === 'seller' ? 'Satıcı' : 'Üye'}
                      </span>
                      <span className="text-xs text-[#8d96ad]">·</span>
                      <span className={`text-xs font-medium ${u.status === 'active' ? 'text-[#4ade80]' : 'text-[#fb7185]'}`}>
                        {u.status === 'active' ? 'Aktif' : 'Askıda'}
                      </span>
                      {u.hasTempPasswordActive && (
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
                          Geçici şifre aktif
                        </span>
                      )}
                      {u.mustChangePassword && (
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200">
                          Şifre değişimi zorunlu
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#94a3b8] truncate">
                      {u.phone ? (
                        <span className="font-mono-num text-[#e2e8f0]">{u.phone}</span>
                      ) : (
                        <span className="text-[#64748b]">Telefon yok</span>
                      )}
                      {u.email ? ` · ${u.email}` : ''}
                    </p>
                    <p className="text-xs font-mono-num text-[#f5c542] mt-0.5">
                      {u.role === 'seller' ? 'Çip Stoğu' : 'Bakiye'}: {(u.role === 'seller' ? (u.chipStock ?? u.chips) : u.chips).toLocaleString('tr-TR')} TL
                      {u.role === 'user' && (
                        <span className="text-[#4ade80]"> · Çekilebilir: {(u.withdrawableBalance ?? 0).toLocaleString('tr-TR')} TL</span>
                      )}
                      <span> · {u.totalSpins} döndürme</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={10000000}
                    value={chipDrafts[u.id] ?? '100'}
                    onChange={(e) => setChipDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))}
                    className="w-24 min-h-[38px] px-2.5 rounded-lg bg-[#141930] border border-white/15 text-xs font-mono-num text-white"
                    aria-label="TL tutarı"
                  />
                  <input
                    type="text"
                    value={reasonDrafts[u.id] ?? ''}
                    onChange={(e) => setReasonDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))}
                    placeholder="Not (isteğe bağlı)"
                    className="w-36 min-h-[38px] px-2.5 rounded-lg bg-[#141930] border border-white/15 text-xs text-white"
                  />
                  <button
                    onClick={() => void handleAdjustChips(u, 1)}
                    className="min-h-[38px] px-3 rounded-lg bg-[#16a34a]/20 border border-[#22c55e]/50 text-[#bbf7d0] text-xs font-semibold flex items-center gap-1 hover:bg-[#16a34a]/30 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ekle
                  </button>
                  <button
                    onClick={() => void handleAdjustChips(u, -1)}
                    className="min-h-[38px] px-3 rounded-lg bg-[#d97706]/20 border border-[#f59e0b]/50 text-[#fde68a] text-xs font-semibold flex items-center gap-1 hover:bg-[#d97706]/30 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    Düşür
                  </button>
                  {u.id !== user.id && u.role !== 'admin' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleToggleSellerRole(u)}
                        className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          u.role === 'seller'
                            ? 'bg-[#f5c542]/15 border-[#f5c542]/50 text-[#fef08a] hover:bg-[#f5c542]/25'
                            : 'bg-[#7c3aed]/20 border-[#a855f7]/45 text-[#e9d5ff] hover:bg-[#7c3aed]/30'
                        }`}
                      >
                        <Store className="w-3.5 h-3.5" />
                        {u.role === 'seller' ? 'Satıcılığı Kaldır' : 'Satıcı Yap'}
                      </button>
                      <button
                        type="button"
                        disabled={resetPwBusyId === u.id}
                        onClick={() => void handleIssueTempPassword(u)}
                        className="min-h-[38px] px-3 rounded-lg bg-[#2563eb]/20 border border-[#60a5fa]/50 text-[#bfdbfe] text-xs font-semibold flex items-center gap-1 hover:bg-[#2563eb]/30 cursor-pointer disabled:opacity-50"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        {resetPwBusyId === u.id ? 'Üretiliyor...' : 'Geçici Şifre'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleUserStatus(u)}
                        className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                          u.status === 'active'
                            ? 'bg-[#dc2626]/15 border-[#ef4444]/40 text-[#fecaca]'
                            : 'bg-[#16a34a]/15 border-[#22c55e]/40 text-[#bbf7d0]'
                        }`}
                      >
                        {u.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        {u.status === 'active' ? 'Askıya Al' : 'Aktifleştir'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3-Seller Module Management */}
      {tab === 'sellers' && overview && (
        <div className="space-y-6">
          {/* Seller Account Slots (Max 3) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((slotIdx) => {
              const seller = overview.sellers[slotIdx];
              if (!seller) {
                return (
                  <div
                    key={slotIdx}
                    className="rounded-2xl bg-[#0d1122] border border-dashed border-[#f5c542]/25 p-5 flex flex-col items-center justify-center text-center min-h-[210px]"
                  >
                    <Store className="w-8 h-8 text-[#f5c542]/45 mb-2" />
                    <p className="font-display text-sm font-bold text-[#cbd5e1]">Satıcı Slotu #{slotIdx + 1}</p>
                    <p className="text-xs text-[#7f89a3] mt-1">Boş — aşağıdaki formdan oluşturabilirsiniz</p>
                  </div>
                );
              }
              const isEditing = editingSellerId === seller.id;
              return (
                <div
                  key={seller.id}
                  className="rounded-2xl bg-[#101529] border border-[#f5c542]/25 p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#f5c542] uppercase tracking-wider">
                        {seller.sellerLabel || `Satıcı #${slotIdx + 1}`}
                      </div>
                      <h3 className="font-display text-lg font-bold text-white truncate">{seller.username}</h3>
                      <p className="text-xs text-[#94a3b8] truncate">{seller.email}</p>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-lg ${
                        seller.status === 'active'
                          ? 'bg-[#16a34a]/20 text-[#4ade80]'
                          : 'bg-[#ef4444]/20 text-[#fca5a5]'
                      }`}
                    >
                      {seller.status === 'active' ? 'Aktif' : 'Pasif'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#080b16] border border-white/10 p-3">
                    <p className="text-[11px] text-[#8d96ad]">Oyun Stoğu (Yalnızca Admin Yönetir)</p>
                    <p className="font-mono-num text-xl font-extrabold text-[#f5c542]">
                      {(seller.chipStock ?? seller.chips).toLocaleString('tr-TR')} TL
                    </p>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={editForm.sellerLabel}
                        onChange={(e) => setEditForm((p) => ({ ...p, sellerLabel: e.target.value }))}
                        placeholder="Etiket (ör. Ana Satıcı)"
                        className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#080b16] border border-white/15 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editForm.username}
                        onChange={(e) => setEditForm((p) => ({ ...p, username: e.target.value }))}
                        placeholder="Kullanıcı adı"
                        className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#080b16] border border-white/15 text-xs text-white"
                      />
                      <input
                        type="email"
                        value={editForm.email}
                        onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder="E-posta"
                        className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#080b16] border border-white/15 text-xs text-white"
                      />
                      <input
                        type="password"
                        value={editForm.password}
                        onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
                        placeholder="Yeni şifre (boş bırakılabilir)"
                        className="w-full min-h-[38px] px-2.5 rounded-lg bg-[#080b16] border border-white/15 text-xs text-white"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => void handleSaveSellerEdit(seller.id)}
                          disabled={sellerBusy}
                          className="flex-1 min-h-[38px] rounded-lg bg-[#f5c542] text-[#171003] text-xs font-semibold cursor-pointer"
                        >
                          Kaydet
                        </button>
                        <button
                          onClick={() => setEditingSellerId(null)}
                          className="min-h-[38px] px-3 rounded-lg bg-white/10 text-white text-xs cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={1}
                          value={sellerBalDrafts[seller.id] ?? '500'}
                          onChange={(e) => setSellerBalDrafts((p) => ({ ...p, [seller.id]: e.target.value }))}
                          placeholder="TL"
                          className="min-h-[36px] px-2.5 rounded-lg bg-[#080b16] border border-white/15 font-mono-num text-xs text-white"
                        />
                        <input
                          type="text"
                          value={sellerNoteDrafts[seller.id] ?? ''}
                          onChange={(e) => setSellerNoteDrafts((p) => ({ ...p, [seller.id]: e.target.value }))}
                          placeholder="Not"
                          className="min-h-[36px] px-2.5 rounded-lg bg-[#080b16] border border-white/15 text-xs text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => void handleAdjustSellerBalance(seller, 1)}
                          className="min-h-[36px] rounded-lg bg-[#16a34a]/20 border border-[#22c55e]/45 text-[#bbf7d0] text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          TL Ekle
                        </button>
                        <button
                          onClick={() => void handleAdjustSellerBalance(seller, -1)}
                          className="min-h-[36px] rounded-lg bg-[#d97706]/20 border border-[#f59e0b]/45 text-[#fde68a] text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                          TL Düşür
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          onClick={() => startEditSeller(seller)}
                          className="min-h-[36px] rounded-lg bg-white/5 border border-white/15 text-[#cbd5e1] hover:text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Düzenle
                        </button>
                        <button
                          onClick={() => void handleToggleSellerStatus(seller)}
                          className={`min-h-[36px] rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                            seller.status === 'active'
                              ? 'bg-[#dc2626]/15 border-[#ef4444]/40 text-[#fecaca]'
                              : 'bg-[#16a34a]/15 border-[#22c55e]/40 text-[#bbf7d0]'
                          }`}
                        >
                          {seller.status === 'active' ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          {seller.status === 'active' ? 'Devre Dışı' : 'Aktifleştir'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Create New Seller Form (when < 3 sellers exist) */}
          {overview.sellers.length < 3 && (
            <form
              onSubmit={handleCreateSeller}
              className="rounded-2xl bg-[#101529] border border-[#f5c542]/25 p-5 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#fff3c4]">
                Yeni Satıcı Hesabı Oluştur ({overview.sellers.length}/3)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newSellerUsername}
                  onChange={(e) => setNewSellerUsername(e.target.value)}
                  placeholder="Kullanıcı adı (ör. satici1)"
                  className="min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 text-sm text-white"
                />
                <input
                  type="email"
                  required
                  value={newSellerEmail}
                  onChange={(e) => setNewSellerEmail(e.target.value)}
                  placeholder="E-posta"
                  className="min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 text-sm text-white"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newSellerPassword}
                  onChange={(e) => setNewSellerPassword(e.target.value)}
                  placeholder="Giriş şifresi (min 6)"
                  className="min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 text-sm text-white"
                />
                <input
                  type="text"
                  value={newSellerLabel}
                  onChange={(e) => setNewSellerLabel(e.target.value)}
                  placeholder="Etiket (ör. Bölge 1)"
                  className="min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 text-sm text-white"
                />
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  value={newSellerBalance}
                  onChange={(e) => setNewSellerBalance(e.target.value)}
                  placeholder="Başlangıç TL"
                  className="min-h-[42px] px-3 rounded-xl bg-[#080b16] border border-white/15 font-mono-num text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={sellerBusy}
                className="min-h-[44px] px-6 rounded-xl bg-[#f5c542] text-[#171003] font-semibold text-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                {sellerBusy ? 'Oluşturuluyor...' : 'Satıcı Hesabı Oluştur'}
              </button>
            </form>
          )}

          {/* All 3 Sellers' Combined Transaction Log */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h2 className="font-display text-lg font-bold text-[#fff3c4]">Tüm Satıcı İşlemleri</h2>
              <select
                value={sellerTxFilter}
                onChange={(e) => setSellerTxFilter(e.target.value)}
                className="min-h-[38px] px-3 rounded-xl bg-[#080b16] border border-white/15 text-xs text-white"
              >
                <option value="all">Tüm Satıcılar</option>
                {overview.sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.username} ({s.sellerLabel || 'Satıcı'})
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              {overview.sellerTransactions.filter((t) => sellerTxFilter === 'all' || t.sellerId === sellerTxFilter).length === 0 ? (
                <p className="text-sm text-[#a8b0c6] py-4">Henüz satıcı işlemi bulunmuyor.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-[#8d96ad] border-b border-white/10">
                      <th className="py-2 pr-3">Tarih</th>
                      <th className="py-2 px-3">Satıcı</th>
                      <th className="py-2 px-3">İşlem</th>
                      <th className="py-2 px-3">Hedef / Not</th>
                      <th className="py-2 px-3 text-right">Tutar</th>
                      <th className="py-2 pl-3 text-right">Satıcı Bakiye</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.sellerTransactions
                      .filter((t) => sellerTxFilter === 'all' || t.sellerId === sellerTxFilter)
                      .map((t: SellerTransactionRecord) => {
                        const signed =
                          t.type === 'seller_transfer' || t.type === 'seller_sell_to_member'
                            ? -Math.abs(t.amount)
                            : t.amount;
                        const labelMap: Record<SellerTransactionRecord['type'], string> = {
                          seller_purchase: 'Bakiye Alımı',
                          seller_transfer: 'Üyeye TL Satışı',
                          seller_sell_to_member: 'Üyeye TL Satışı',
                          seller_buy_from_member: 'Üyeden TL Alımı',
                          withdraw_approved: 'Çekim Onayı (+Stok)',
                          admin_seller_grant: 'Yönetici Eklemesi',
                          admin_seller_deduct: 'Yönetici Düşümü',
                        };
                        return (
                          <tr key={t.id} className="border-b border-white/5 last:border-0">
                            <td className="py-2.5 pr-3 text-xs text-[#a8b0c6] whitespace-nowrap">
                              {new Date(t.createdAt).toLocaleString('tr-TR')}
                            </td>
                            <td className="py-2.5 px-3 text-xs font-semibold text-white">{t.sellerUsername}</td>
                            <td className="py-2.5 px-3 text-xs text-[#cbd5e1] whitespace-nowrap">{labelMap[t.type]}</td>
                            <td className="py-2.5 px-3 text-xs text-[#a8b0c6]">
                              {t.targetUsername && <span className="text-[#fff3c4] font-medium">{t.targetUsername} · </span>}
                              {t.note}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                                signed >= 0 ? 'text-[#4ade80]' : 'text-[#fb7185]'
                              }`}
                            >
                              {signed > 0 ? '+' : ''}
                              {signed.toLocaleString('tr-TR')} TL
                            </td>
                            <td className="py-2.5 pl-3 text-right font-mono-num text-[#f5c542] whitespace-nowrap">
                              {t.sellerBalanceAfter.toLocaleString('tr-TR')} TL
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 20 Games Toggle */}
      {tab === 'games' && overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {SLOT_GAMES.map((g) => {
            const st = overview.gameStatuses[g.id] ?? { id: g.id, active: true, totalSpins: 0 };
            return (
              <div
                key={g.id}
                className="rounded-xl bg-[#101529] border border-white/10 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#8d96ad]">
                    <span>#{g.number}</span>
                    <span className="font-mono-num">{st.totalSpins} döndürme</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-white mt-1">{g.name}</h3>
                  <p className="text-xs text-[#a8b0c6] mt-0.5 line-clamp-1">{g.tagline}</p>
                </div>
                <button
                  onClick={() => void handleToggleGame(g.id, !st.active)}
                  className={`w-full min-h-[40px] rounded-xl text-xs font-semibold border transition ${
                    st.active
                      ? 'bg-[#16a34a]/20 border-[#22c55e]/50 text-[#bbf7d0] hover:bg-[#16a34a]/30'
                      : 'bg-[#ef4444]/15 border-[#ef4444]/40 text-[#fecaca] hover:bg-[#ef4444]/25'
                  }`}
                >
                  {st.active ? 'Aktif — Pasif Yap' : 'Pasif — Aktif Yap'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* System Settings */}
      {tab === 'settings' && settingsForm && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl rounded-2xl bg-[#101529] border border-white/10 p-5 space-y-4"
        >
          <div className="flex items-center gap-2 text-[#f5c542]">
            <Coins className="w-5 h-5" />
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Genel Sistem Ayarları</h2>
          </div>

          <div>
            <label className="block text-xs text-[#cbd5e1] mb-1">Ana Sayfa Duyuru Metni</label>
            <input
              type="text"
              maxLength={240}
              value={settingsForm.siteAnnouncement}
              onChange={(e) => setSettingsForm({ ...settingsForm, siteAnnouncement: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs text-[#cbd5e1] mb-1">
              <Send className="w-3.5 h-3.5 text-[#38bdf8]" />
              Destek Admin Telegram Adresi
            </label>
            <input
              type="text"
              maxLength={120}
              value={settingsForm.supportTelegram ?? ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, supportTelegram: e.target.value })}
              placeholder="@kullaniciadi veya https://t.me/kullaniciadi"
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#38bdf8] outline-none text-sm text-white"
            />
            <p className="text-[11px] text-[#94a3b8] mt-1">
              Sitenin Destek bölümünde görünür. Yalnızca geçerli @kullaniciadi veya https://t.me/kullaniciadi formatı kabul edilir.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Yeni Üye Başlangıç Bakiyesi (TL)</label>
              <input
                type="number"
                min={0}
                max={1000000}
                value={settingsForm.welcomeChips}
                onChange={(e) => setSettingsForm({ ...settingsForm, welcomeChips: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 font-mono-num text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Günlük Ücretsiz Bonus (TL)</label>
              <input
                type="number"
                min={0}
                max={500000}
                value={settingsForm.dailyBonusChips}
                onChange={(e) => setSettingsForm({ ...settingsForm, dailyBonusChips: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 font-mono-num text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Minimum Bahis (TL)</label>
              <input
                type="number"
                min={1}
                max={10000}
                value={settingsForm.minBet}
                onChange={(e) => setSettingsForm({ ...settingsForm, minBet: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 font-mono-num text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#cbd5e1] mb-1">Maksimum Bahis (TL)</label>
              <input
                type="number"
                min={settingsForm.minBet}
                max={100000}
                value={settingsForm.maxBet}
                onChange={(e) => setSettingsForm({ ...settingsForm, maxBet: Number(e.target.value) })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-white/15 font-mono-num text-sm text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 p-3 rounded-xl bg-[#080b16] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={settingsForm.maintenanceMode}
              onChange={(e) => setSettingsForm({ ...settingsForm, maintenanceMode: e.target.checked })}
              className="w-4 h-4 accent-[#f5c542]"
            />
            <div>
              <span className="block text-sm font-medium text-white">Bakım Modu</span>
              <span className="block text-xs text-[#a8b0c6]">Aktif edildiğinde yöneticiler dışındaki üyeler döndürme yapamaz.</span>
            </div>
          </label>

          <button
            type="submit"
            className="min-h-[46px] px-6 rounded-xl font-semibold text-sm text-[#171003] bg-[#f5c542] hover:brightness-105 transition cursor-pointer"
          >
            Ayarları Kaydet
          </button>
        </form>
      )}

      {/* Güvenlik, Bonus Koruma, İtiraz & Denetim Kayıtları Sekmesi */}
      {tab === 'security' && (
        <div className="space-y-6">
          {/* Honest Infra Status Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
              <div className="flex items-center gap-2 text-xs text-[#94a3b8] mb-1">
                <Database className="w-4 h-4 text-[#38bdf8]" />
                Veritabanı Durumu
              </div>
              <p className={`text-sm font-bold ${securityData?.dbStatus.connected ? 'text-[#4ade80]' : 'text-[#fbbf24]'}`}>
                {securityData?.dbStatus.mode === 'postgres'
                  ? securityData.dbStatus.connected
                    ? 'Supabase PostgreSQL Bağlı'
                    : 'PostgreSQL Bağlantı Hatası'
                  : 'Yerel Dosya (Canlı için Supabase gerekli)'}
              </p>
              {securityData?.dbStatus.persistentWarning && (
                <p className="text-[11px] text-[#cbd5e1] mt-1">{securityData.dbStatus.persistentWarning}</p>
              )}
              {(securityData?.dbStatus.missingEnvVars?.length ?? 0) > 0 && (
                <p className="text-[11px] font-mono-num text-[#fde68a] mt-1">
                  Eksik: {securityData?.dbStatus.missingEnvVars?.join(', ')}
                </p>
              )}
            </div>
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
              <div className="flex items-center gap-2 text-xs text-[#94a3b8] mb-1">
                <Mail className="w-4 h-4 text-[#f5c542]" />
                E-posta Doğrulama Servisi
              </div>
              <p className={`text-sm font-bold ${securityData?.emailStatus.configured ? 'text-[#4ade80]' : 'text-[#fbbf24]'}`}>
                {securityData?.emailStatus.configured
                  ? `Aktif (${securityData.emailStatus.provider.toUpperCase()})`
                  : 'Yapılandırılmadı (HTTP 503 döner)'}
              </p>
              {securityData?.emailStatus.missingMessage && (
                <p className="text-[11px] text-[#cbd5e1] mt-1">{securityData.emailStatus.missingMessage}</p>
              )}
            </div>
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-4">
              <div className="flex items-center gap-2 text-xs text-[#94a3b8] mb-1">
                <ShieldCheck className="w-4 h-4 text-[#c084fc]" />
                Oturum Güvenliği
              </div>
              <p className={`text-sm font-bold ${securityData?.sessionSecretPersistent ? 'text-[#4ade80]' : 'text-[#fbbf24]'}`}>
                {securityData?.sessionSecretPersistent
                  ? 'SESSION_SECRET Sabit & Güvenli'
                  : 'Geçici Anahtar (Vercel ortam ayarı ekleyin)'}
              </p>
              <p className="text-[11px] text-[#94a3b8] mt-1">
                HttpOnly · SameSite=None · 30 Gün · Çıkışta İptal
              </p>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#0d1224] border border-white/10 p-3.5">
              <p className="text-[11px] text-[#94a3b8]">İncelemede</p>
              <p className="font-mono-num text-xl font-bold text-[#fbbf24]">{securityData?.stats.underReview ?? 0}</p>
            </div>
            <div className="rounded-xl bg-[#0d1224] border border-white/10 p-3.5">
              <p className="text-[11px] text-[#94a3b8]">Askıda / Kapalı</p>
              <p className="font-mono-num text-xl font-bold text-[#fb7185]">
                {(securityData?.stats.suspended ?? 0) + (securityData?.stats.banned ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-[#0d1224] border border-white/10 p-3.5">
              <p className="text-[11px] text-[#94a3b8]">Bekleyen İtiraz</p>
              <p className="font-mono-num text-xl font-bold text-[#38bdf8]">{securityData?.stats.pendingAppeals ?? 0}</p>
            </div>
            <div className="rounded-xl bg-[#0d1224] border border-white/10 p-3.5">
              <p className="text-[11px] text-[#94a3b8]">Hoş Geldin Bonus Kaydı</p>
              <p className="font-mono-num text-xl font-bold text-[#4ade80]">{securityData?.stats.totalBonusGrants ?? 0}</p>
            </div>
          </div>

          {/* Appeals Queue */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5">
            <h2 className="font-display text-lg font-bold text-[#fff3c4] mb-3">İtiraz Talepleri</h2>
            {!securityData || securityData.appeals.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">Henüz itiraz kaydı bulunmuyor.</p>
            ) : (
              <div className="space-y-3">
                {securityData.appeals.map((apl) => (
                  <div key={apl.id} className="rounded-xl bg-[#080b16] border border-white/10 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-white">{apl.username}</span>
                      <span className={apl.status === 'pending' ? 'text-[#fbbf24]' : apl.status === 'approved' ? 'text-[#4ade80]' : 'text-[#fb7185]'}>
                        {apl.status === 'pending' ? 'Bekliyor' : apl.status === 'approved' ? 'Onaylandı' : 'Reddedildi'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94a3b8]">Gösterilen sebep: {apl.reasonShown}</p>
                    <p className="text-xs text-[#e2e8f0]">{apl.message}</p>
                    {apl.status === 'pending' ? (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={appealNotes[apl.id] ?? ''}
                          onChange={(e) => setAppealNotes((p) => ({ ...p, [apl.id]: e.target.value }))}
                          placeholder="Yönetici notu (isteğe bağlı)"
                          className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#101529] border border-white/15 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => void handleResolveAppeal(apl.id, 'approved')}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-semibold cursor-pointer"
                        >
                          Onayla ve Aç
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResolveAppeal(apl.id, 'rejected')}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#ef4444]/80 hover:bg-[#dc2626] text-white text-xs font-semibold cursor-pointer"
                        >
                          Reddet
                        </button>
                      </div>
                    ) : (
                      apl.adminNote && <p className="text-[11px] text-[#94a3b8]">Karar notu: {apl.adminNote}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Flagged Users & Actions */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5">
            <h2 className="font-display text-lg font-bold text-[#fff3c4] mb-3">Şüpheli / Kısıtlı Üyeler</h2>
            {!securityData || securityData.flaggedUsers.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">Şu anda inceleme veya risk kaydı olan üye bulunmuyor.</p>
            ) : (
              <div className="space-y-3">
                {securityData.flaggedUsers.map((u) => (
                  <div key={u.id} className="rounded-xl bg-[#080b16] border border-white/10 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-white">{u.username} <span className="font-normal text-[#94a3b8]">({u.email})</span></span>
                      <span className="font-mono-num text-[#fbbf24]">
                        Risk: {u.riskScore ?? 0}/100 · Durum: {u.status}
                      </span>
                    </div>
                    {(u.riskReasons ?? []).length > 0 && (
                      <ul className="list-disc list-inside text-[11px] text-[#fde68a]">
                        {u.riskReasons?.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    )}
                    <input
                      type="text"
                      value={reviewReasons[u.id] ?? ''}
                      onChange={(e) => setReviewReasons((p) => ({ ...p, [u.id]: e.target.value }))}
                      placeholder="İşlem gerekçesi (kullanıcıya gösterilir)"
                      className="w-full min-h-[38px] px-3 rounded-lg bg-[#101529] border border-white/15 text-xs text-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReviewUser(u.id, 'under_review')}
                        className="min-h-[36px] px-3 rounded-lg bg-[#f59e0b]/20 border border-[#f59e0b]/50 text-[#fde68a] text-xs font-semibold cursor-pointer"
                      >
                        İncelemeye Al
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReviewUser(u.id, 'suspended')}
                        className="min-h-[36px] px-3 rounded-lg bg-[#ef4444]/20 border border-[#ef4444]/50 text-[#fecaca] text-xs font-semibold cursor-pointer"
                      >
                        Geçici Askıya Al
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReviewUser(u.id, 'active')}
                        className="min-h-[36px] px-3 rounded-lg bg-[#16a34a]/20 border border-[#22c55e]/50 text-[#bbf7d0] text-xs font-semibold cursor-pointer"
                      >
                        Hesabı Aç
                      </button>
                      {banConfirmId === u.id ? (
                        <button
                          type="button"
                          onClick={() => void handleReviewUser(u.id, 'banned', true)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#dc2626] text-white text-xs font-bold cursor-pointer"
                        >
                          Evet, Kalıcı Kapat
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setBanConfirmId(u.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-white/5 border border-white/15 text-[#fb7185] text-xs font-semibold cursor-pointer"
                        >
                          Kalıcı Kapat
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bonus Grant Ledger + Audit Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#101529] border border-white/10 p-5">
              <h2 className="font-display text-lg font-bold text-[#fff3c4] mb-3">Hoş Geldin Bonusu Geçmişi</h2>
              {!securityData || securityData.welcomeBonusGrants.length === 0 ? (
                <p className="text-xs text-[#94a3b8]">Henüz bonus kaydı yok.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {securityData.welcomeBonusGrants.map((g) => (
                    <div key={g.id} className="rounded-lg bg-[#080b16] border border-white/5 px-3 py-2 flex items-center justify-between text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{g.username || g.verifiedEmailLower}</p>
                        <p className="text-[10px] text-[#94a3b8] font-mono-num truncate">{g.txId}</p>
                      </div>
                      <span className="font-mono-num font-bold text-[#4ade80]">+{g.amount} TL</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#101529] border border-white/10 p-5">
              <h2 className="font-display text-lg font-bold text-[#fff3c4] mb-3">Yönetici Denetim Kaydı</h2>
              {!securityData || securityData.auditLogs.length === 0 ? (
                <p className="text-xs text-[#94a3b8]">Henüz denetim kaydı yok.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {securityData.auditLogs.map((log) => (
                    <div key={log.id} className="rounded-lg bg-[#080b16] border border-white/5 px-3 py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#fde68a]">{log.action}</span>
                        <span className="text-[10px] text-[#64748b]">{new Date(log.createdAt).toLocaleString('tr-TR')}</span>
                      </div>
                      <p className="text-[11px] text-[#cbd5e1] mt-0.5">
                        {log.adminName} → {log.targetName || '-'} {log.note ? `· ${log.note}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Marketplace: Seller Applications, Seller Status, Abuse Reports & Audit Logs */}
      {tab === 'marketplace' && (
        <div className="space-y-6">
          {/* Seller Applications */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Çip Satıcısı Başvuruları</h2>
            {!marketplaceData || marketplaceData.applications.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">Henüz satıcı başvurusu bulunmuyor.</p>
            ) : (
              <div className="space-y-3">
                {marketplaceData.applications.map((appRec) => (
                  <div key={appRec.id} className="rounded-xl bg-[#080b16] border border-white/10 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">
                          {appRec.displayName} <span className="text-xs text-[#94a3b8]">(@{appRec.username})</span>
                        </p>
                        <p className="text-xs text-[#cbd5e1] mt-0.5">{appRec.description}</p>
                        <p className="text-[11px] text-[#94a3b8] mt-1">İletişim: {appRec.contactInfo}</p>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          appRec.status === 'approved'
                            ? 'text-[#4ade80]'
                            : appRec.status === 'rejected'
                              ? 'text-[#fb7185]'
                              : 'text-[#fbbf24]'
                        }`}
                      >
                        {appRec.status === 'approved' ? 'Onaylandı' : appRec.status === 'rejected' ? 'Reddedildi' : 'Beklemede'}
                      </span>
                    </div>
                    {appRec.status === 'pending' && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/5">
                        <input
                          type="text"
                          value={marketNotes[appRec.id] ?? ''}
                          onChange={(e) => setMarketNotes((prev) => ({ ...prev, [appRec.id]: e.target.value }))}
                          placeholder="Opsiyonel yönetici notu..."
                          className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#101529] border border-white/10 text-xs text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleDecideSellerApp(appRec.id, 'approve')}
                          className="min-h-[36px] px-3 rounded-lg bg-[#16a34a] text-white text-xs font-semibold cursor-pointer"
                        >
                          Onayla
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecideSellerApp(appRec.id, 'reject')}
                          className="min-h-[36px] px-3 rounded-lg bg-[#dc2626] text-white text-xs font-semibold cursor-pointer"
                        >
                          Reddet
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Approved/Suspended Sellers Quick Controls */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Satıcı Askıya Alma / Aktifleştirme</h2>
            {!marketplaceData || marketplaceData.sellers.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">Kayıtlı çip satıcısı yok.</p>
            ) : (
              <div className="space-y-2.5">
                {marketplaceData.sellers.map((s) => (
                  <div key={s.id} className="rounded-xl bg-[#080b16] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {s.sellerLabel} <span className="text-xs text-[#94a3b8]">(@{s.username})</span>
                      </p>
                      <p className="text-[11px] text-[#94a3b8]">
                        Durum: {s.status === 'active' ? 'Aktif' : 'Askıda'} · Stok: {s.chipStock.toLocaleString('tr-TR')} TL
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {s.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => void handleSellerSuspendToggle(s.id, 'suspended')}
                          className="min-h-[34px] px-3 rounded-lg bg-[#ef4444]/20 border border-[#ef4444]/40 text-[#fecaca] text-xs font-semibold cursor-pointer"
                        >
                          Askıya Al
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleSellerSuspendToggle(s.id, 'active')}
                          className="min-h-[34px] px-3 rounded-lg bg-[#16a34a]/20 border border-[#22c55e]/40 text-[#bbf7d0] text-xs font-semibold cursor-pointer"
                        >
                          Aktifleştir
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Messaging Abuse Reports */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Mesajlaşma Şikâyetleri</h2>
            {!marketplaceData || marketplaceData.abuseReports.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">Henüz bildirilen şikâyet yok.</p>
            ) : (
              <div className="space-y-3">
                {marketplaceData.abuseReports.map((rep) => (
                  <div key={rep.id} className="rounded-xl bg-[#080b16] border border-white/10 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-white">
                        {rep.reporterUsername} → {rep.reportedUsername}
                      </span>
                      <span className={rep.status === 'pending' ? 'text-[#fbbf24] font-bold' : 'text-[#4ade80]'}>
                        {rep.status === 'pending' ? 'İncelemede' : rep.status === 'resolved' ? 'Çözüldü' : 'Reddedildi'}
                      </span>
                    </div>
                    <p className="text-xs text-[#cbd5e1]">{rep.reason}</p>
                    {rep.status === 'pending' && (
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/5">
                        <input
                          type="text"
                          value={marketNotes[rep.id] ?? ''}
                          onChange={(e) => setMarketNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                          placeholder="Çözüm notu..."
                          className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#101529] border border-white/10 text-xs text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleResolveAbuseReport(rep.id, 'resolved')}
                          className="min-h-[36px] px-3 rounded-lg bg-[#16a34a] text-white text-xs font-semibold cursor-pointer"
                        >
                          Çözüldü İşaretle
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResolveAbuseReport(rep.id, 'dismissed')}
                          className="min-h-[36px] px-3 rounded-lg bg-white/10 text-[#cbd5e1] text-xs font-semibold cursor-pointer"
                        >
                          Reddet
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Audit Log */}
          <div className="rounded-2xl bg-[#101529] border border-white/10 p-5 space-y-2">
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Son Yönetici İşlem Kayıtları</h2>
            {!marketplaceData || marketplaceData.auditLogs.length === 0 ? (
              <p className="text-xs text-[#94a3b8]">Henüz kayıt yok.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {marketplaceData.auditLogs.map((log) => (
                  <div key={log.id} className="rounded-lg bg-[#080b16] border border-white/5 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#fde68a]">{log.action}</span>
                      <span className="text-[10px] text-[#64748b]">{new Date(log.createdAt).toLocaleString('tr-TR')}</span>
                    </div>
                    <p className="text-[11px] text-[#cbd5e1]">
                      {log.adminName} → {log.targetName || '-'} {log.note ? `· ${log.note}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* One-time Temporary Password Modal */}
      {issuedTempPw && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4"
          onClick={closeTempPasswordModal}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#101529] border border-[#60a5fa]/50 p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#bfdbfe]">
                <KeyRound className="w-5 h-5" />
                <h3 className="font-display text-lg font-bold text-white">Tek Kullanımlık Geçici Şifre</h3>
              </div>
              <button
                type="button"
                onClick={closeTempPasswordModal}
                aria-label="Kapat"
                className="text-[#94a3b8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-[#cbd5e1] space-y-1">
              <p>
                Üye: <strong className="text-white">{issuedTempPw.username}</strong>
                {issuedTempPw.phone ? (
                  <span className="font-mono-num text-[#e2e8f0]"> · {issuedTempPw.phone}</span>
                ) : null}
              </p>
              <p className="text-[#fbbf24]">
                Bu şifre yalnızca bu ekranda bir kez gösterilir ve veritabanında düz metin olarak saklanmaz.
              </p>
            </div>

            <div className="rounded-xl bg-[#070a14] border border-[#f5c542]/50 p-3 flex items-center justify-between gap-2">
              <code className="font-mono-num text-lg sm:text-xl font-bold tracking-wider text-[#fef08a] select-all">
                {issuedTempPw.tempPassword}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyTempPassword()}
                className="min-h-[38px] px-3 rounded-lg bg-[#f5c542] text-[#1c0c02] text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 hover:bg-[#fde047]"
              >
                {tempPwCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {tempPwCopied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>

            <div className="rounded-xl bg-[#0b0f1e] border border-white/10 p-3 text-xs text-[#cbd5e1] space-y-1">
              <p>
                Son kullanma:{' '}
                <strong className="text-white">
                  {new Date(issuedTempPw.expiresAt).toLocaleString('tr-TR')}
                </strong>
              </p>
              <p>Kullanıcının mevcut oturumları kapatıldı. Bu geçici şifreyle giriş yaptığında hemen yeni şifre belirlemesi zorunlu olacaktır.</p>
            </div>

            <button
              type="button"
              onClick={closeTempPasswordModal}
              className="w-full min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white cursor-pointer"
            >
              Şifreyi Aldım, Kapat
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
