import React, { useState } from 'react';
import {
  X,
  Gift,
  Lock,
  User as UserIcon,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
  Scale,
  Info,
} from 'lucide-react';
import { PRESET_AVATARS } from '../shared/gamesCatalog.ts';
import type { SmsStatus, UserPublic } from '../shared/types.ts';
import { ApiError, api, setAuthToken } from '../lib/api.ts';
import { BaronCrownLogo, SlotGlyph } from './SlotGlyphs.tsx';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  welcomeChips: number;
  smsStatus?: SmsStatus;
  initialReferralCode?: string;
  onClose: () => void;
  onSuccess: (user: UserPublic) => void;
}

export function AuthModal({
  initialMode,
  welcomeChips,
  initialReferralCode = '',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(`preset:${PRESET_AVATARS[0].id}`);

  // Appeal state when a suspended / under_review / banned user attempts login
  const [restrictionAlert, setRestrictionAlert] = useState<string | null>(null);
  const [appealMessage, setAppealMessage] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);

  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmitAppeal = async () => {
    setError(null);
    setInfoMsg(null);
    if (appealMessage.trim().length < 10) {
      setError('İtiraz açıklaması en az 10 karakter olmalıdır.');
      return;
    }
    setAppealBusy(true);
    try {
      const res = await api.submitPublicAppeal({
        identifier,
        password,
        message: appealMessage.trim(),
      });
      setInfoMsg(res.message);
      setAppealMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İtiraz gönderilemedi.');
    } finally {
      setAppealBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setRestrictionAlert(null);

    if (mode === 'reset') {
      setMode('login');
      return;
    }

    if (mode === 'register') {
      if (!phone.trim()) {
        setError('Telefon numarası gereklidir.');
        return;
      }
      if (username.trim().length < 3) {
        setError('Kullanıcı adı en az 3 karakter olmalıdır.');
        return;
      }
      if (password.length < 6) {
        setError('Şifre en az 6 karakter olmalıdır.');
        return;
      }
      if (password !== passwordConfirm) {
        setError('Şifre ve şifre tekrarı eşleşmiyor.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ identifier: identifier.trim(), password });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
        return;
      }

      const res = await api.registerPhone({
        phone: phone.trim(),
        username: username.trim(),
        password,
        passwordConfirm,
        avatarUrl,
        referralCode: initialReferralCode.trim() || undefined,
      });
      setAuthToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403 && mode === 'login') {
        setRestrictionAlert(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'İşlem başarısız oldu.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ROYALORA VİP Hesap Girişi ve Kayıt"
    >
      <div className="w-full sm:max-w-md max-h-[94dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#0e1224] border border-[#f5c542]/35 p-4 sm:p-5 shadow-2xl">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <BaronCrownLogo className="w-8 h-8" />
            <div>
              <h2 className="font-display text-xl font-bold text-gold-gradient">ROYALORA VİP</h2>
              <p className="text-xs text-[#a8b0c6]">
                {mode === 'register'
                  ? `Hızlı telefon kaydı — SMS ve e-posta gerekmez`
                  : mode === 'reset'
                    ? 'Tek kullanımlık geçici şifre ile güvenli şifre sıfırlama'
                    : 'Telefon numaran veya kullanıcı adınla giriş yap'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#cbd5e1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#080a14] border border-white/10 mb-3">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfoMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              mode === 'login' ? 'bg-[#7c3aed] text-white' : 'text-[#a8b0c6] hover:text-white'
            }`}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setInfoMsg(null);
              setRestrictionAlert(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              mode === 'register' ? 'bg-[#f5c542] text-[#171003]' : 'text-[#a8b0c6] hover:text-white'
            }`}
          >
            Kayıt Ol
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('reset');
              setError(null);
              setInfoMsg(null);
              setRestrictionAlert(null);
            }}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              mode === 'reset' ? 'bg-[#0284c7] text-white' : 'text-[#a8b0c6] hover:text-white'
            }`}
          >
            Şifremi Unuttum
          </button>
        </div>

        {mode === 'register' && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-[#f5c542]/10 border border-[#f5c542]/30 flex items-center gap-2 text-[11px] text-[#fde68a]">
            <Gift className="w-4 h-4 shrink-0 text-[#f5c542]" />
            <span>
              Kayıt olduğunda <strong>{welcomeChips.toLocaleString('tr-TR')} TL</strong> hoş geldin bonusu anında hesabına tanımlanır. SMS kodu veya e-posta gerekmez.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2.5">
          {mode === 'login' && (
            <>
              <div>
                <label htmlFor="auth-identifier" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Telefon Numarası veya Kullanıcı Adı
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="05XX XXX XX XX veya Kullanıcı Adı"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Şifre
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[#94a3b8] flex items-center gap-1.5 pt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                <span>Hatalı denemelerde hesabınız güvenlik için geçici olarak kilitlenir.</span>
              </p>
            </>
          )}

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-phone" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  1. Telefon Numarası
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0555 123 45 67"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  2. Kullanıcı Adı
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-username"
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="KralOyuncu"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-reg-password" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  3. Şifre
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-reg-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="En az 6 karakter"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-reg-password-confirm" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  4. Şifre Tekrarı
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-reg-password-confirm"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Şifrenizi tekrar yazın"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>

              <div className="pt-1">
                <span className="block text-xs font-medium text-[#cbd5e1] mb-1.5">Profil Fotoğrafı / Avatar</span>
                <div className="grid grid-cols-6 gap-2">
                  {PRESET_AVATARS.map((av) => {
                    const key = `preset:${av.id}`;
                    const active = avatarUrl === key;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setAvatarUrl(key)}
                        title={av.label}
                        aria-label={`Avatar: ${av.label}`}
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
            </>
          )}

          {mode === 'reset' && (
            <div className="rounded-xl bg-[#0b1730] border border-[#38bdf8]/35 p-4 space-y-2.5 text-xs text-[#e2e8f0]">
              <div className="flex items-start gap-2.5">
                <Info className="w-5 h-5 text-[#38bdf8] shrink-0 mt-0.5" />
                <div className="space-y-1.5 leading-relaxed">
                  <p className="font-bold text-white text-sm">Şifrenizi mi unuttunuz?</p>
                  <p>
                    SMS ve e-posta kodu kullanılmadığı için, şifrenizi sıfırlamak üzere <strong>yönetici (Admin)</strong> ile iletişime geçebilirsiniz.
                  </p>
                  <p className="text-[#bae6fd]">
                    Yönetici size <strong>tek kullanımlık ve süreli bir geçici şifre</strong> tanımlar. Bu geçici şifreyle giriş yaptığınızda sistem sizden hemen yeni bir kalıcı şifre belirlemenizi ister.
                  </p>
                  <p className="text-[11px] text-[#94a3b8]">
                    Güvenlik gereği mevcut şifreler kimse (yönetici dahil) tarafından görüntülenemez.
                  </p>
                </div>
              </div>
            </div>
          )}

          {restrictionAlert && (
            <div className="rounded-xl bg-[#f59e0b]/12 border border-[#f59e0b]/45 p-3 space-y-2.5 text-xs text-[#fde68a]">
              <div className="flex items-start gap-2">
                <Scale className="w-4 h-4 shrink-0 mt-0.5 text-[#fbbf24]" />
                <div>
                  <p className="font-bold text-white">Hesap Kısıtlama / İnceleme Bilgisi</p>
                  <p className="mt-0.5 leading-relaxed">{restrictionAlert}</p>
                </div>
              </div>
              <textarea
                rows={2}
                value={appealMessage}
                onChange={(e) => setAppealMessage(e.target.value)}
                placeholder="İtiraz açıklamanızı yazın (en az 10 karakter)..."
                className="w-full rounded-lg bg-[#080b16] border border-white/15 p-2 text-xs text-white outline-none"
              />
              <button
                type="button"
                disabled={appealBusy || !identifier || !password}
                onClick={() => void handleSubmitAppeal()}
                className="w-full min-h-[38px] rounded-lg bg-[#f59e0b] hover:bg-[#d97706] disabled:opacity-50 text-[#171003] font-bold text-xs cursor-pointer"
              >
                {appealBusy ? 'Gönderiliyor...' : 'İtiraz Talebi Gönder'}
              </button>
            </div>
          )}

          {infoMsg && (
            <p className="text-xs text-[#bbf7d0] bg-[#16a34a]/15 border border-[#22c55e]/35 rounded-xl px-3 py-2 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4ade80]" />
              <span>{infoMsg}</span>
            </p>
          )}

          {error && (
            <p className="text-xs text-[#fecaca] bg-[#ef4444]/15 border border-[#ef4444]/35 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl font-semibold text-sm text-[#171003] bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d4af37] hover:brightness-105 disabled:opacity-60 transition cursor-pointer"
          >
            {busy
              ? 'Lütfen bekleyin...'
              : mode === 'login'
                ? 'Giriş Yap'
                : mode === 'reset'
                  ? 'Giriş Ekranına Dön'
                  : 'Kayıt Ol ve Başla'}
          </button>
        </form>
      </div>
    </div>
  );
}
