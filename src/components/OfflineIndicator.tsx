import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-[95] flex items-center gap-2 rounded-xl bg-amber-600/95 border border-amber-300/60 px-3 py-1.5 text-xs font-bold text-white shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Çevrimdışı mod — Bağlantı bekleniyor</span>
    </div>
  );
};
