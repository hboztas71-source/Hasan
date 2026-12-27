import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Uygulamayı Tam Ekran Yükle"
        className={
          className ||
          `inline-flex items-center gap-1.5 rounded-lg border border-[#f5c542]/50 bg-[#3a0d19]/90 hover:bg-[#521224] text-[#fef08a] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
            compact ? 'h-8 px-2 text-[11px]' : 'h-9 px-3 text-xs'
          }`
        }
      >
        <Download className="w-3.5 h-3.5 text-[#f5c542]" />
        {compact ? <span>Yükle</span> : <span>Uygulamayı Yükle</span>}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Ana Ekrana Ekle"
          className={
            className ||
            `inline-flex items-center gap-1.5 rounded-lg border border-[#f5c542]/45 bg-[#3a0d19]/90 hover:bg-[#521224] text-[#fef08a] font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
              compact ? 'h-8 px-2 text-[11px]' : 'h-9 px-3 text-xs'
            }`
          }
        >
          <Download className="w-3.5 h-3.5 text-[#f5c542]" />
          {compact ? <span>Yükle</span> : <span>Ana Ekrana Ekle</span>}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#260812] border border-[#f5c542]/45 p-5 shadow-2xl text-white">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display text-base font-bold text-[#fef08a]">
                  iPhone / iPad Tam Ekran Kurulum
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#f1dde2] space-y-2">
                <span className="flex items-center gap-1.5">
                  1. Safari alt çubuğundaki <Share className="w-3.5 h-3.5 text-[#f5c542]" />{' '}
                  <strong>Paylaş</strong> düğmesine dokunun.
                </span>
                <span className="block">
                  2. Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine basın.
                </span>
                <span className="block">
                  3. ROYALORA VİP ana ekrandan tam ekran yatay uygulama gibi açılır.
                </span>
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2 rounded-xl bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#1c0c02] font-black text-xs cursor-pointer"
              >
                Anladım
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
