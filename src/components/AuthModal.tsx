import React, { useState } from 'react';
import { X, Gift, Lock, Mail, User as UserIcon } from 'lucide-react';
import { PRESET_AVATARS } from '../shared/gamesCatalog.ts';
import type { UserPublic } from '../shared/types.ts';
import { api, setAuthToken } from '../lib/api.ts';
import { BaronCrownLogo, SlotGlyph } from './SlotGlyphs.tsx';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  welcomeChips: number;
  onClose: () => void;
  onSuccess: (user: UserPublic) => void;
}

export function AuthModal({ initialMode, welcomeChips, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(`preset:${PRESET_AVATARS[0].id}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await api.register({ username, email, password, avatarUrl });
        setAuthToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await api.login({ identifier, password });
        setAuthToken(res.token);
        onSuccess(res.user);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem başarısız oldu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0e1224] border border-[#f5c542]/35 p-6 shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <BaronCrownLogo className="w-8 h-8" />
            <div>
              <h2 className="font-display text-xl font-bold text-gold-gradient">BARONBET</h2>
              <p className="text-xs text-[#a8b0c6]">
                {mode === 'register'
                  ? `Üye ol, otomatik ${welcomeChips.toLocaleString('tr-TR')} TL sanal bakiye kazan`
                  : 'Hesabına giriş yap ve oyuna devam et'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#cbd5e1]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#080a14] border border-white/10 mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-semibold transition ${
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
            }}
            className={`min-h-[40px] rounded-lg text-sm font-semibold transition ${
              mode === 'register' ? 'bg-[#f5c542] text-[#171003]' : 'text-[#a8b0c6] hover:text-white'
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        {mode === 'register' && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#f5c542]/10 border border-[#f5c542]/30 flex items-center gap-2.5 text-xs text-[#fde68a]">
            <Gift className="w-4 h-4 shrink-0 text-[#f5c542]" />
            <span>
              Yeni üyelere anında <strong>{welcomeChips.toLocaleString('tr-TR')} TL</strong> sanal oyun bakiyesi hediye. Gerçek para içermez.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'login' ? (
            <div>
              <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">
                Kullanıcı Adı veya E-posta
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="ornek@eposta.com"
                  className="w-full min-h-[46px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">Kullanıcı Adı</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="KralOyuncu"
                    className="w-full min-h-[46px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">E-posta</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@eposta.com"
                    className="w-full min-h-[46px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#cbd5e1] mb-1.5">Şifre</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full min-h-[46px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#cbd5e1] mb-2">Profil Avatarı Seç</label>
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
                      className={`aspect-square rounded-full bg-gradient-to-br ${av.bg} flex items-center justify-center transition border-2 ${
                        active ? 'border-[#f5c542] scale-105' : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <SlotGlyph glyph={av.glyph} color="#fff4c4" accent="#f5c542" className="w-3/5 h-3/5" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#fecaca] bg-[#ef4444]/15 border border-[#ef4444]/35 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-xl font-semibold text-sm text-[#171003] bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d4af37] hover:brightness-105 disabled:opacity-60 transition cursor-pointer"
          >
            {busy ? 'Lütfen bekleyin...' : mode === 'register' ? 'Üye Ol ve Başla' : 'Giriş Yap'}
          </button>
        </form>
      </div>
    </div>
  );
}
