import React, { useState } from 'react';
import { KeyRound, ShieldAlert, LogOut } from 'lucide-react';
import type { UserPublic } from '../shared/types.ts';
import { api, setAuthToken } from '../lib/api.ts';

interface ForcePasswordChangeModalProps {
  user: UserPublic;
  onSuccess: (user: UserPublic) => void;
  onLogout: () => void;
}

export function ForcePasswordChangeModal({
  user,
  onSuccess,
  onLogout,
}: ForcePasswordChangeModalProps) {
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError('Yeni şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setError('Yeni şifre ve tekrarı eşleşmiyor.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.changePassword({
        newPassword,
        newPasswordConfirm,
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şifre güncellenemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Yeni Şifre Belirleme Zorunluluğu"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0f1428] border-2 border-[#f5c542]/55 p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#f59e0b]/20 border border-[#f59e0b]/50 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-[#fbbf24]" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#fff3c4]">Yeni Şifre Belirle</h2>
            <p className="text-xs text-[#cbd5e1] mt-1 leading-relaxed">
              <strong>{user.username}</strong> hesabına tek kullanımlık geçici şifre ile giriş yaptınız.
              Güvenliğiniz için devam etmeden önce kendi kalıcı şifrenizi belirlemelisiniz.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="force-new-pw" className="block text-xs font-medium text-[#cbd5e1] mb-1">
              Yeni Şifre
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="force-new-pw"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="En az 6 karakter"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="force-new-pw-confirm" className="block text-xs font-medium text-[#cbd5e1] mb-1">
              Yeni Şifre Tekrarı
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="force-new-pw-confirm"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                placeholder="Yeni şifrenizi tekrar yazın"
                className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#080b16] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#fecaca] bg-[#ef4444]/15 border border-[#ef4444]/35 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl font-bold text-sm text-[#171003] bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d4af37] hover:brightness-105 disabled:opacity-60 transition cursor-pointer"
          >
            {busy ? 'Kaydediliyor...' : 'Yeni Şifreyi Kaydet ve Devam Et'}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[40px] rounded-xl text-xs font-medium text-[#94a3b8] hover:text-white bg-white/5 hover:bg-white/10 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Çıkış Yap
          </button>
        </form>
      </div>
    </div>
  );
}
