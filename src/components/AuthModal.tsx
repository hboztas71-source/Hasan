import React, { useEffect, useState } from 'react';
import {
  X,
  Gift,
  Lock,
  Mail,
  User as UserIcon,
  Smartphone,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Scale,
} from 'lucide-react';
import { PRESET_AVATARS } from '../shared/gamesCatalog.ts';
import type { EmailStatus, SmsStatus, UserPublic } from '../shared/types.ts';
import { ApiError, api, getOrCreateConsentedDeviceId, setAuthToken } from '../lib/api.ts';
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
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [newPassword, setNewPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(`preset:${PRESET_AVATARS[0].id}`);
  const [consentDeviceId, setConsentDeviceId] = useState(true);

  // Free Email 6-digit OTP verification state
  const [emailStatus, setEmailStatus] = useState<EmailStatus>({
    configured: false,
    provider: 'none',
    fromConfigured: false,
  });
  const [emailChallengeId, setEmailChallengeId] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Appeal state when a suspended / under_review / banned user attempts login
  const [restrictionAlert, setRestrictionAlert] = useState<string | null>(null);
  const [appealMessage, setAppealMessage] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);

  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getEmailStatus()
      .then((res) => {
        if (active && res && typeof res.configured === 'boolean') {
          setEmailStatus(res);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [otpCooldown]);

  const handleSendEmailCode = async (purpose: 'register' | 'password_reset') => {
    setError(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.sendEmailOtp(email.trim(), purpose);
      if (purpose === 'register') {
        setEmailChallengeId(res.challengeId);
      } else {
        setResetSent(true);
      }
      setOtpCooldown(60);
      setInfoMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Doğrulama kodu gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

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
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ identifier, password });
        setAuthToken(res.token);
        onSuccess(res.user);
        onClose();
        return;
      }

      if (mode === 'reset') {
        if (!resetSent) {
          await handleSendEmailCode('password_reset');
          return;
        }
        const res = await api.confirmPasswordReset({
          email: email.trim(),
          code: otpCode.trim(),
          newPassword,
        });
        setInfoMsg(res.message);
        setOtpCode('');
        setNewPassword('');
        setResetSent(false);
        setMode('login');
        return;
      }

      // Registration via 6-digit email OTP
      if (!emailChallengeId) {
        await handleSendEmailCode('register');
        return;
      }
      const deviceId = consentDeviceId ? getOrCreateConsentedDeviceId() : undefined;
      const res = await api.verifyEmailRegister({
        challengeId: emailChallengeId,
        code: otpCode.trim(),
        username: username.trim(),
        password,
        phone: phone.trim() || undefined,
        avatarUrl,
        referralCode: referralCode.trim() || undefined,
        consentDeviceId,
        deviceId,
      });
      if (res.underReview || !res.token) {
        setRestrictionAlert(
          res.restrictionReason ||
            'Hesabınız geçici güvenlik incelemesine alındı. İsterseniz itiraz gönderebilirsiniz.'
        );
        setIdentifier(username.trim() || email.trim());
        setEmailChallengeId(null);
        setOtpCode('');
        setMode('login');
        return;
      }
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
      <div className="w-full sm:max-w-md max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#0e1224] border border-[#f5c542]/35 p-4 sm:p-5 shadow-2xl">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <BaronCrownLogo className="w-8 h-8" />
            <div>
              <h2 className="font-display text-xl font-bold text-gold-gradient">ROYALORA VİP</h2>
              <p className="text-xs text-[#a8b0c6]">
                {mode === 'register'
                  ? `E-posta doğrulamalı üyelik ve ${welcomeChips.toLocaleString('tr-TR')} TL hoş geldin bonusu`
                  : mode === 'reset'
                    ? '6 haneli e-posta kodu ile güvenli şifre sıfırlama'
                    : 'Hesabına giriş yap ve oyuna kaldığın yerden devam et'}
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
            Şifre Sıfırla
          </button>
        </div>

        {/* Honest unconfigured email banner */}
        {(mode === 'register' || mode === 'reset') && !emailStatus.configured && (
          <div className="mb-3 rounded-xl bg-[#f59e0b]/12 border border-[#f59e0b]/40 px-3 py-2.5 text-[11px] leading-relaxed text-[#fde68a] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
            <span>
              <strong>E-posta doğrulama servisi henüz ayarlanmadı.</strong> Gerçek kod gönderimi için Vercel ortam ayarlarına ücretsiz <strong>Resend</strong> veya <strong>Brevo</strong> API anahtarı (<code className="text-white">EMAIL_PROVIDER</code>, API anahtarı ve <code className="text-white">EMAIL_FROM</code>) eklenmelidir. Servis aktif olmadan sahte doğrulama kodu gösterilmez.
            </span>
          </div>
        )}

        {mode === 'register' && (
          <div className="mb-2.5 px-3 py-2 rounded-xl bg-[#f5c542]/10 border border-[#f5c542]/30 flex items-center gap-2 text-[11px] text-[#fde68a]">
            <Gift className="w-4 h-4 shrink-0 text-[#f5c542]" />
            <span>
              E-postan doğrulandığında tek seferlik <strong>{welcomeChips.toLocaleString('tr-TR')} TL</strong> hoş geldin bonusu otomatik tanımlanır. Ücretli SMS zorunluluğu yoktur.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2.5">
          {mode === 'login' && (
            <>
              <div>
                <label htmlFor="auth-identifier" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Kullanıcı Adı, E-posta veya Telefon
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="ornek@eposta.com"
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
            </>
          )}

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  E-posta Adresi (6 Haneli Doğrulama Kodu)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailChallengeId) setEmailChallengeId(null);
                      }}
                      placeholder="ornek@eposta.com"
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || otpCooldown > 0}
                    onClick={() => void handleSendEmailCode('register')}
                    className="min-h-[44px] px-3 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-55 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {otpCooldown > 0 ? `${otpCooldown}s` : emailChallengeId ? 'Tekrar Gönder' : 'Kod Gönder'}
                  </button>
                </div>
              </div>

              {emailChallengeId && (
                <div>
                  <label htmlFor="auth-email-otp" className="block text-xs font-medium text-[#bae6fd] mb-1">
                    6 Haneli E-posta Doğrulama Kodu
                  </label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-[#38bdf8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email-otp"
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-[#38bdf8]/50 focus:border-[#38bdf8] outline-none text-base font-mono-num tracking-[0.25em] text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Kullanıcı Adı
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
                <label htmlFor="auth-phone" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Telefon Numarası (İsteğe Bağlı)
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0555 123 45 67"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-reg-password" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Şifre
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
                <label htmlFor="auth-referral" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Davet Kodu (İsteğe Bağlı)
                </label>
                <div className="relative">
                  <Gift className="w-4 h-4 text-[#f5c542] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-referral"
                    type="text"
                    maxLength={16}
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="Örn. RYL1A2B3C"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm font-mono-num uppercase text-white"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#cbd5e1] mb-1.5">Profil Avatarı Seç</span>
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

              <label className="flex items-start gap-2 rounded-xl bg-[#080b16] border border-white/10 p-2.5 text-[11px] text-[#94a3b8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentDeviceId}
                  onChange={(e) => setConsentDeviceId(e.target.checked)}
                  className="mt-0.5 accent-[#f5c542]"
                />
                <span>
                  Çoklu hesap bonus suistimalini önlemek için bu tarayıcıya rastgele bir birinci taraf güvenlik anahtarı kaydedilmesine izin veriyorum (gizli parmak izi toplanmaz).
                </span>
              </label>
            </>
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label htmlFor="reset-email" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                  Kayıtlı E-posta Adresin
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="ornek@eposta.com"
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#38bdf8] outline-none text-sm text-white"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy || otpCooldown > 0}
                    onClick={() => void handleSendEmailCode('password_reset')}
                    className="min-h-[44px] px-3 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-55 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {otpCooldown > 0 ? `${otpCooldown}s` : 'Kod Gönder'}
                  </button>
                </div>
              </div>
              {resetSent && (
                <>
                  <div>
                    <label htmlFor="reset-otp" className="block text-xs font-medium text-[#bae6fd] mb-1">
                      6 Haneli Sıfırlama Kodu
                    </label>
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#080b16] border border-[#38bdf8]/50 outline-none text-base font-mono-num tracking-[0.25em] text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-xs font-medium text-[#cbd5e1] mb-1">
                      Yeni Şifre (eski oturumlar kapatılır)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="reset-new-pw"
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="En az 6 karakter"
                        className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 outline-none text-sm text-white"
                      />
                    </div>
                  </div>
                </>
              )}
            </>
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
                  ? resetSent
                    ? 'Şifreyi Güncelle'
                    : 'Sıfırlama Kodu Gönder'
                  : emailChallengeId
                    ? 'Kodu Doğrula ve Üye Ol'
                    : 'E-posta Doğrulama Kodu Gönder'}
          </button>
        </form>
      </div>
    </div>
  );
}
