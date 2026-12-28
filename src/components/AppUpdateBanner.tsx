import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { hasNewWebBuild, type AppVersionInfo } from '../lib/appVersion.ts';

declare global {
  interface Window {
    __ROYALORA_SW_UPDATE__?: () => void;
  }
}

/**
 * Non-intrusive update banner for Web & Android WebView.
 * Detects both Service Worker updates (via custom event from main.tsx) and
 * live server build ID changes via GET /api/app-version when returning to
 * foreground, without ever forcing a disruptive mid-game reload.
 */
export const AppUpdateBanner: React.FC = () => {
  const initialBuildRef = useRef<string | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const checkServerVersion = async () => {
      try {
        const res = await fetch('/api/app-version', {
          cache: 'no-store',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as AppVersionInfo;
        if (cancelled || !data?.buildId) return;
        if (!initialBuildRef.current) {
          initialBuildRef.current = data.buildId;
          return;
        }
        if (hasNewWebBuild(initialBuildRef.current, data)) {
          setUpdateAvailable(true);
          setDismissed(false);
        }
      } catch {
        // Offline or unreachable — stay silent
      }
    };

    void checkServerVersion();

    const onSwUpdate = () => {
      if (cancelled) return;
      setSwReady(true);
      setUpdateAvailable(true);
      setDismissed(false);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkServerVersion();
      }
    };

    window.addEventListener('royalora:sw-update-ready', onSwUpdate);
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkServerVersion();
      }
    }, 5 * 60 * 1000);

    return () => {
      cancelled = true;
      window.removeEventListener('royalora:sw-update-ready', onSwUpdate);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, []);

  if (!updateAvailable || dismissed) return null;

  const handleReload = () => {
    if (swReady && typeof window.__ROYALORA_SW_UPDATE__ === 'function') {
      window.__ROYALORA_SW_UPDATE__();
      return;
    }
    window.location.reload();
  };

  return (
    <div
      role="status"
      className="fixed top-16 left-3 right-3 sm:left-auto sm:right-4 sm:w-[340px] z-50 rounded-xl bg-[#1a0a14]/95 border border-[#f5c542]/60 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs text-[#fef3c7]"
    >
      <div className="flex items-center gap-2 min-w-0">
        <RefreshCw className="w-4 h-4 text-[#f5c542] shrink-0" />
        <span className="font-semibold leading-snug">
          Yeni sürüm hazır. Güncellemek için dokunun.
        </span>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={handleReload}
          className="px-2.5 py-1.5 rounded-lg bg-[#f5c542] text-[#171003] font-bold text-[11px] cursor-pointer"
        >
          Yenile
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Bildirimi kapat"
          className="p-1 rounded-lg text-[#cbd5e1] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
