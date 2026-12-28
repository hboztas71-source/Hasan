import React, { useEffect, useRef, useState } from 'react';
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
  AlertCircle,
} from 'lucide-react';
import { PRESET_AVATARS } from '../shared/gamesCatalog.ts';
import type { GoogleAuthStatus, SmsStatus, UserPublic } from '../shared/types.ts';
import { ApiError, api, setAuthToken } from '../lib/api.ts';
import { SlotGlyph } from './SlotGlyphs.tsx';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'pill' | 'rectangular' | 'circle';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              width?: number;
              locale?: string;
            }
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

interface AuthModalProps {
  initialMode: 'login' | 'register';
  welcomeChips: number;
  smsStatus?: SmsStatus;
  googleAuth?: GoogleAuthStatus;
  initialReferralCode?: string;
  required?: boolean;
  onClose: () => void;
  onSuccess: (user: UserPublic) => void;
}

function ChipArenaLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col items-center select-none">
      <svg
        viewBox="0 0 220 112"
        className={compact ? 'w-40 h-20' : 'w-52 h-26'}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ca-gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="48%" stopColor="#f5c542" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id="ca-navy" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#172554" />
            <stop offset="100%" stopColor="#090e1f" />
          </linearGradient>
          <filter id="ca-shadow" x="-15%" y="-15%" width="130%" height="135%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000000" floodOpacity="0.55" />
          </filter>
        </defs>

        {/* Subtle golden crown crest */}
        <path
          d="M84 31 L91 16 L104 25 L110 10 L116 25 L129 16 L136 31 Z"
          fill="url(#ca-gold)"
          stroke="#fff7cc"
          strokeWidth="1"
          filter="url(#ca-shadow)"
        />
        <rect x="82" y="31" width="56" height="4" rx="2" fill="url(#ca-gold)" />

        {/* Triple angled ivory/gold chip-cards inspired by clean mobile arena identity */}
        <g filter="url(#ca-shadow)">
          {/* Left chip card */}
          <g transform="translate(52 43) rotate(-9)">
            <rect width="40" height="52" rx="8" fill="#fffdf6" stroke="url(#ca-gold)" strokeWidth="2.5" />
            <circle cx="20" cy="26" r="12" fill="none" stroke="#dc2626" strokeWidth="2.2" strokeDasharray="5 3" />
            <text x="20" y="32" textAnchor="middle" fill="#dc2626" fontSize="18" fontWeight="900" fontFamily="Plus Jakarta Sans, sans-serif">C</text>
          </g>
          {/* Right chip card */}
          <g transform="translate(128 37) rotate(9)">
            <rect width="40" height="52" rx="8" fill="#fffdf6" stroke="url(#ca-gold)" strokeWidth="2.5" />
            <circle cx="20" cy="26" r="12" fill="none" stroke="#d97706" strokeWidth="2.2" strokeDasharray="5 3" />
            <text x="20" y="32" textAnchor="middle" fill="#d97706" fontSize="18" fontWeight="900" fontFamily="Plus Jakarta Sans, sans-serif">A</text>
          </g>
          {/* Center hero chip card */}
          <g transform="translate(88 38)">
            <rect width="44" height="58" rx="9" fill="url(#ca-navy)" stroke="url(#ca-gold)" strokeWidth="3" />
            <circle cx="22" cy="29" r="14" fill="#f5c542" fillOpacity="0.16" stroke="url(#ca-gold)" strokeWidth="2.2" />
            <path
              d="M22 18 L25.2 24.8 L32.6 25.8 L27.3 30.8 L28.6 38 L22 34.4 L15.4 38 L16.7 30.8 L11.4 25.8 L18.8 24.8 Z"
              fill="url(#ca-gold)"
            />
          </g>
        </g>

        {/* Gold arc base */}
        <path
          d="M36 99 Q110 86 184 99"
          fill="none"
          stroke="url(#ca-gold)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>

      <div className="text-center -mt-1">
        <h2
          className={`font-display font-black tracking-wider bg-gradient-to-b from-[#fff7cc] via-[#f5c542] to-[#c98b18] bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(245,197,66,0.3)] ${
            compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          ChipArena
        </h2>
        <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#e2e8f0] mt-0.5">
          Eğlencenin Adresi <span className="text-[#fde047] font-bold">ChipArena!</span>
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthModal({
  initialMode,
  welcomeChips,
  googleAuth,
  initialReferralCode = '',
  required = false,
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

  const [googleBusy, setGoogleBusy] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);
  const googleBtnHostRef = useRef<HTMLDivElement | null>(null);

  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const googleConfigured = Boolean(googleAuth?.configured && googleAuth?.clientId);

  const handleGoogleCredential = async (credential?: string) => {
    if (!credential) {
      setError('Google oturum verisi alınamadı.');
      return;
    }
    setError(null);
    setInfoMsg(null);
    setRestrictionAlert(null);
    setGoogleBusy(true);
    try {
      const res = await api.loginWithGoogle({
        credential,
        referralCode: initialReferralCode.trim() || undefined,
      });
      setAuthToken(res.token);
      onSuccess(res.user);
      if (!required) onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setRestrictionAlert(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Google ile giriş başarısız oldu.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  useEffect(() => {
    if (!googleConfigured || !googleAuth?.clientId || mode !== 'login') return;
    let cancelled = false;
    const clientId = googleAuth.clientId;

    const initGsi = () => {
      if (cancelled || !window.google?.accounts?.id) return;
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => {
            void handleGoogleCredential(resp?.credential);
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        if (googleBtnHostRef.current) {
          googleBtnHostRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleBtnHostRef.current, {
            theme: 'outline',
            size: 'large',
            shape: 'pill',
            text: 'continue_with',
            width: 320,
            locale: 'tr',
          });
        }
        setGsiReady(true);
      } catch {
        setGsiReady(false);
      }
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return () => {
        cancelled = true;
      };
    }

    const scriptId = 'google-gsi-client-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', initGsi);
    return () => {
      cancelled = true;
      script?.removeEventListener('load', initGsi);
    };
  }, [googleConfigured, googleAuth?.clientId, mode]);

  const handleGoogleButtonClick = () => {
    setError(null);
    setInfoMsg(null);
    if (!googleConfigured) {
      setInfoMsg(
        'Google ile giriş bu ortamda henüz yapılandırılmamış (GOOGLE_CLIENT_ID tanımlı değil). Şu an kullanıcı adı/telefon ve şifrenizle güvenle giriş yapabilirsiniz.'
      );
      return;
    }
    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.prompt();
      } catch {
        setError('Google giriş penceresi açılamadı. Lütfen tekrar deneyin.');
      }
    } else {
      setInfoMsg('Google giriş servisi yükleniyor, lütfen birkaç saniye sonra tekrar deneyin.');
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

    if (mode === 'reset') {
      setMode('login');
      return;
    }

    if (mode === 'register') {
      if (username.trim().length < 3) {
        setError('Kullanıcı adı en az 3 karakter olmalıdır.');
        return;
      }
      if (!phone.trim()) {
        setError('Telefon numarası gereklidir.');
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
        if (!required) onClose();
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
      if (!required) onClose();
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

  const bonusDisplay = Math.max(0, Math.round(welcomeChips || 50));

  return (
    <div
      data-testid="auth-modal"
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 ${
        required
          ? 'bg-[#030612]'
          : 'bg-[#02040a]/88 backdrop-blur-md'
      }`}
      style={
        required
          ? {
              background:
                'radial-gradient(circle at 50% 18%, rgba(245,197,66,0.14) 0%, rgba(10,20,48,0.96) 42%, #02040a 100%)',
            }
          : undefined
      }
      role="dialog"
      aria-modal="true"
      aria-label="ChipArena Giriş ve Kayıt"
    >
      <div
        className="relative w-full sm:max-w-[420px] max-h-[95dvh] overflow-y-auto rounded-3xl border border-[#f5c542]/40 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(245,197,66,0.16) 0%, rgba(11,22,52,0.96) 38%, rgba(4,7,18,0.99) 100%)',
        }}
      >
        {/* Close Button (hidden when sign-in is mandatory) */}
        {!required && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="absolute top-3.5 right-3.5 min-h-[36px] min-w-[36px] rounded-full bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#cbd5e1] cursor-pointer z-10"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Big ChipArena Logo & Slogan */}
        <div className="pt-1 pb-3">
          <ChipArenaLogo compact={mode === 'register'} />
        </div>

        {/* Clean 2-Tab Switcher (Login / Register) */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#040712]/90 border border-[#f5c542]/20 mb-3.5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfoMsg(null);
              setRestrictionAlert(null);
            }}
            className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              mode === 'login'
                ? 'bg-gradient-to-r from-[#fde047] to-[#f5c542] text-[#090e1f] shadow'
                : 'text-[#cbd5e1] hover:text-white'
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
            className={`min-h-[40px] rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              mode === 'register'
                ? 'bg-gradient-to-r from-[#fde047] to-[#f5c542] text-[#090e1f] shadow'
                : 'text-[#cbd5e1] hover:text-white'
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        {mode === 'register' && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-[#f5c542]/12 border border-[#f5c542]/35 flex items-center gap-2 text-[11px] text-[#fef08a]">
            <Gift className="w-4 h-4 shrink-0 text-[#f5c542]" />
            <span>
              Yeni üyelere bir defaya mahsus <strong>{bonusDisplay} çip</strong> hediye! SMS kodu gerekmez.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2.5">
          {mode === 'login' && (
            <>
              <div>
                <label htmlFor="auth-identifier" className="block text-[11px] font-semibold text-[#cbd5e1] mb-1">
                  Kullanıcı Adı veya Telefon Numarası
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#f5c542]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Kullanıcı adı veya 05XX XXX XX XX"
                    className="w-full min-h-[46px] pl-10 pr-3 rounded-2xl bg-[#050918]/90 border border-[#f5c542]/25 focus:border-[#f5c542] outline-none text-sm text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className="text-[11px] font-semibold text-[#cbd5e1]">
                    Şifre
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setInfoMsg(null);
                    }}
                    className="text-[11px] text-[#fde047] hover:underline cursor-pointer"
                  >
                    Şifremi Unuttum
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#f5c542]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full min-h-[46px] pl-10 pr-3 rounded-2xl bg-[#050918]/90 border border-[#f5c542]/25 focus:border-[#f5c542] outline-none text-sm text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-username" className="block text-[11px] font-semibold text-[#cbd5e1] mb-1">
                  1. Kullanıcı Adı <span className="text-[#f5c542]">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#f5c542]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl bg-[#050918]/90 border border-[#f5c542]/25 focus:border-[#f5c542] outline-none text-sm text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-phone" className="block text-[11px] font-semibold text-[#cbd5e1] mb-1">
                  2. Telefon Numarası <span className="text-[#f5c542]">*</span>
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 text-[#f5c542]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0555 123 45 67"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl bg-[#050918]/90 border border-[#f5c542]/25 focus:border-[#f5c542] outline-none text-sm text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-reg-password" className="block text-[11px] font-semibold text-[#cbd5e1] mb-1">
                  3. Şifre <span className="text-[#f5c542]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#f5c542]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-reg-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="En az 6 karakter"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl bg-[#050918]/90 border border-[#f5c542]/25 focus:border-[#f5c542] outline-none text-sm text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="auth-reg-password-confirm" className="block text-[11px] font-semibold text-[#cbd5e1] mb-1">
                  4. Şifre Tekrarı <span className="text-[#f5c542]">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#f5c542]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-reg-password-confirm"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Şifrenizi tekrar yazın"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl bg-[#050918]/90 border border-[#f5c542]/25 focus:border-[#f5c542] outline-none text-sm text-white placeholder:text-[#64748b]"
                  />
                </div>
              </div>

              <div className="pt-0.5">
                <span className="block text-[11px] font-semibold text-[#cbd5e1] mb-1.5">Avatar Seç</span>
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
            <div className="rounded-2xl bg-[#0b1730] border border-[#f5c542]/30 p-4 space-y-2 text-xs text-[#e2e8f0]">
              <div className="flex items-start gap-2.5">
                <Info className="w-5 h-5 text-[#f5c542] shrink-0 mt-0.5" />
                <div className="space-y-1.5 leading-relaxed">
                  <p className="font-bold text-white text-sm">Şifre Sıfırlama</p>
                  <p>
                    SMS kodu kullanılmadığı için şifrenizi sıfırlamak üzere <strong>yönetici (Admin)</strong> ile iletişime geçin.
                  </p>
                  <p className="text-[#fde68a]">
                    Yönetici tek kullanımlık geçici şifre tanımlar; giriş yaptıktan sonra yeni kalıcı şifrenizi belirleyebilirsiniz.
                  </p>
                </div>
              </div>
            </div>
          )}

          {restrictionAlert && (
            <div className="rounded-2xl bg-[#f59e0b]/12 border border-[#f59e0b]/45 p-3 space-y-2 text-xs text-[#fde68a]">
              <div className="flex items-start gap-2">
                <Scale className="w-4 h-4 shrink-0 mt-0.5 text-[#fbbf24]" />
                <div>
                  <p className="font-bold text-white">Hesap Kısıtlama Bilgisi</p>
                  <p className="mt-0.5 leading-relaxed">{restrictionAlert}</p>
                </div>
              </div>
              {mode === 'login' && (
                <>
                  <textarea
                    rows={2}
                    value={appealMessage}
                    onChange={(e) => setAppealMessage(e.target.value)}
                    placeholder="İtiraz açıklamanızı yazın (en az 10 karakter)..."
                    className="w-full rounded-xl bg-[#050918] border border-white/15 p-2 text-xs text-white outline-none"
                  />
                  <button
                    type="button"
                    disabled={appealBusy || !identifier || !password}
                    onClick={() => void handleSubmitAppeal()}
                    className="w-full min-h-[38px] rounded-xl bg-[#f59e0b] hover:bg-[#d97706] disabled:opacity-50 text-[#171003] font-bold text-xs cursor-pointer"
                  >
                    {appealBusy ? 'Gönderiliyor...' : 'İtiraz Talebi Gönder'}
                  </button>
                </>
              )}
            </div>
          )}

          {infoMsg && (
            <p className="text-xs text-[#fef3c7] bg-[#f5c542]/12 border border-[#f5c542]/35 rounded-2xl px-3 py-2 flex items-start gap-2">
              {infoMsg.includes('henüz yapılandırılmamış') ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#fbbf24]" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4ade80]" />
              )}
              <span>{infoMsg}</span>
            </p>
          )}

          {error && (
            <p className="text-xs text-[#fecaca] bg-[#ef4444]/15 border border-[#ef4444]/35 rounded-2xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Primary Gold Pill Button */}
          <button
            type="submit"
            disabled={busy || googleBusy}
            className="w-full min-h-[48px] rounded-full font-black text-sm text-[#0d0a02] bg-gradient-to-b from-[#fef08a] via-[#f5c542] to-[#d97706] hover:brightness-105 disabled:opacity-60 shadow-[0_8px_24px_rgba(245,197,66,0.28)] transition cursor-pointer mt-1"
          >
            {busy
              ? 'Lütfen bekleyin...'
              : mode === 'login'
                ? 'Giriş Yap'
                : mode === 'reset'
                  ? 'Giriş Ekranına Dön'
                  : 'Kayıt Ol ve 50 Çip Al'}
          </button>
        </form>

        {/* Google Sign-In Section */}
        {mode === 'login' && (
          <div className="mt-3.5 space-y-2.5">
            <div className="flex items-center gap-3 text-[11px] text-[#94a3b8]">
              <span className="h-px flex-1 bg-white/12" />
              <span>veya</span>
              <span className="h-px flex-1 bg-white/12" />
            </div>

            {googleConfigured && gsiReady && (
              <div
                ref={googleBtnHostRef}
                className="flex justify-center min-h-[44px]"
                aria-label="Google ile giriş"
              />
            )}

            {(!googleConfigured || !gsiReady) && (
              <button
                type="button"
                disabled={googleBusy}
                onClick={handleGoogleButtonClick}
                className="w-full min-h-[48px] rounded-full bg-white hover:bg-[#f8fafc] active:scale-[0.99] text-[#0f172a] font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg transition cursor-pointer disabled:opacity-60"
              >
                <GoogleIcon />
                <span>{googleBusy ? 'Google doğrulanıyor...' : 'Google ile giriş'}</span>
              </button>
            )}
          </div>
        )}

        <p className="mt-3.5 text-[10px] text-center text-[#94a3b8] flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#f5c542] shrink-0" />
          <span>ROYALORA VİP güvenli oturum · Hatalı denemeler koruma altındadır</span>
        </p>
      </div>
    </div>
  );
}
