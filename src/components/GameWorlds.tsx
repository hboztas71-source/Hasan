import React from 'react';
import type { CabinetStyle, SlotGameConfig } from '../shared/types.ts';

export function GameWorldBackdrop({ game }: { game: SlotGameConfig }) {
  const style: CabinetStyle = game.cabinetStyle;

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {/* Base world gradient */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 90% 60% at 50% 0%, ${game.theme.primary}30 0%, ${game.theme.bgFrom} 42%, ${game.theme.bgVia} 74%, ${game.theme.bgTo} 100%)`,
        }}
      />

      {/* Signature attached photo backdrops for the 4 hero games */}
      {game.coverImage && (
        <img
          src={game.coverImage}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover opacity-[0.16] blur-[2px]"
        />
      )}

      {/* World-specific SVG architectural scenes */}
      {style === 'egypt-temple' && (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full opacity-30">
          <polygon points="150,700 420,260 690,700" fill="#d97706" opacity="0.28" />
          <polygon points="560,700 840,210 1120,700" fill="#b45309" opacity="0.34" />
          <circle cx="600" cy="180" r="110" fill="#fde047" opacity="0.16" />
          <rect x="40" y="0" width="54" height="700" fill="#78350f" opacity="0.32" />
          <rect x="1106" y="0" width="54" height="700" fill="#78350f" opacity="0.32" />
        </svg>
      )}

      {style === 'fruit-pop' && (
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 22%, #fde04744 0, transparent 14%), radial-gradient(circle at 82% 18%, #a3e63544 0, transparent 16%), radial-gradient(circle at 12% 78%, #fb718544 0, transparent 18%), radial-gradient(circle at 88% 72%, #c084fc44 0, transparent 18%)',
          }}
        />
      )}

      {style === 'oriental-pagoda' && (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full opacity-30">
          <path d="M0 110 Q600 10 1200 110 L1200 140 Q600 50 0 140 Z" fill="#dc2626" opacity="0.35" />
          <rect x="35" y="0" width="18" height="700" fill="#22c55e" opacity="0.22" />
          <rect x="65" y="0" width="14" height="700" fill="#16a34a" opacity="0.16" />
          <rect x="1130" y="0" width="18" height="700" fill="#22c55e" opacity="0.22" />
          <circle cx="140" cy="180" r="34" fill="#ef4444" opacity="0.4" />
          <circle cx="1060" cy="180" r="34" fill="#ef4444" opacity="0.4" />
        </svg>
      )}

      {style === 'aztec-stone' && (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full opacity-28">
          <polygon points="300,700 380,560 440,560 480,440 540,440 580,320 620,320 660,440 720,440 760,560 820,560 900,700" fill="#059669" opacity="0.3" />
          <circle cx="600" cy="150" r="90" stroke="#f5c542" strokeWidth="10" strokeDasharray="18 14" fill="none" opacity="0.2" />
        </svg>
      )}

      {style === 'western-timber' && (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full opacity-30">
          <circle cx="600" cy="400" r="220" fill="#f97316" opacity="0.18" />
          <path d="M0 540 L180 460 L320 510 L470 430 L640 520 L820 420 L990 490 L1200 440 L1200 700 L0 700 Z" fill="#451a03" opacity="0.55" />
        </svg>
      )}

      {style === 'cyber-neon' && (
        <div
          className="absolute inset-x-0 bottom-0 h-[48%] opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(34,211,238,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(232,121,249,0.28) 1px, transparent 1px)',
            backgroundSize: '46px 36px',
            transform: 'perspective(500px) rotateX(62deg)',
            transformOrigin: 'bottom center',
          }}
        />
      )}

      {style === 'inferno-box' && (
        <div
          className="absolute inset-x-0 bottom-0 h-[55%] opacity-40"
          style={{
            background:
              'radial-gradient(ellipse 65% 80% at 25% 100%, rgba(249,115,22,0.55), transparent 65%), radial-gradient(ellipse 65% 80% at 75% 100%, rgba(239,68,68,0.55), transparent 65%)',
          }}
        />
      )}

      {style === 'arcane-circle' && (
        <svg viewBox="0 0 800 800" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[760px] h-[760px] opacity-18 animate-[spin_60s_linear_infinite]">
          <circle cx="400" cy="400" r="340" stroke="#c084fc" strokeWidth="3" fill="none" strokeDasharray="16 12" />
          <circle cx="400" cy="400" r="270" stroke="#38bdf8" strokeWidth="2" fill="none" />
          <polygon points="400,90 670,560 130,560" stroke="#c084fc" strokeWidth="2" fill="none" />
          <polygon points="400,710 130,240 670,240" stroke="#38bdf8" strokeWidth="2" fill="none" />
        </svg>
      )}

      {style === 'pirate-ship' && (
        <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full opacity-30">
          <path d="M0 560 Q150 510 300 560 T600 560 T900 560 T1200 560 L1200 700 L0 700 Z" fill="#0284c7" opacity="0.4" />
          <path d="M0 610 Q200 570 400 610 T800 610 T1200 610 L1200 700 L0 700 Z" fill="#0c4a6e" opacity="0.55" />
        </svg>
      )}

      {style === 'space-cockpit' && (
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'radial-gradient(2px 2px at 14% 22%, #fff, transparent), radial-gradient(2px 2px at 78% 15%, #bae6fd, transparent), radial-gradient(1.5px 1.5px at 32% 68%, #e9d5ff, transparent), radial-gradient(2px 2px at 88% 72%, #fff, transparent), radial-gradient(1.5px 1.5px at 58% 36%, #38bdf8, transparent), radial-gradient(2px 2px at 45% 84%, #fde68a, transparent)',
          }}
        />
      )}

      {style === 'steel-vault' && (
        <svg viewBox="0 0 800 800" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[780px] h-[780px] opacity-15">
          <circle cx="400" cy="400" r="350" stroke="#94a3b8" strokeWidth="26" strokeDasharray="18 28" fill="none" />
          <circle cx="400" cy="400" r="290" stroke="#f5c542" strokeWidth="3" fill="none" />
        </svg>
      )}

      {style === 'baron-throne' && (
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              'repeating-conic-gradient(from 0deg at 50% 20%, rgba(245,197,66,0.16) 0deg 6deg, transparent 6deg 22deg)',
          }}
        />
      )}
    </div>
  );
}

export function CabinetOrnamentHeader({ game }: { game: SlotGameConfig }) {
  const badges: Record<CabinetStyle, string> = {
    'vegas-chrome': 'LAS VEGAS KLASİK',
    'egypt-temple': 'ANTİK MISIR TAPINAĞI',
    'crystal-vault': 'KRİSTAL JACKPOT',
    'fruit-pop': '7×7 KÜME ŞÖLENİ',
    'oriental-pagoda': 'DOĞU TAPINAĞI',
    'relic-library': 'GİZEMLİ KİTAP',
    'luxury-deco': 'VIP BONUS ÇARKI',
    'dragon-forge': 'EJDERHA ATEŞİ',
    'aztec-stone': 'AZTEK ÇIĞ SİSTEMİ',
    'western-timber': '4096 YOL BATI',
    'royal-palace': 'KRALİYET SARAYI',
    'cyber-neon': 'NEON VEGAS 2099',
    'inferno-box': '3×3 ATEŞ MAKİNESİ',
    'arcane-circle': '7×7 BÜYÜ TAHTASI',
    'pirate-ship': 'HAZİNE SANDIĞI',
    'safari-gold': 'SAFARI CASCADE',
    'retro-diner': '3×3 NOSTALJİK',
    'space-cockpit': 'GALAKSİ KOKPİTİ',
    'steel-vault': 'MÜCEVHER KASASI',
    'baron-throne': 'ROYALORA VİP İMZA',
  };

  return (
    <div className="flex items-center justify-center gap-2 text-[11px] font-bold tracking-[0.2em]" style={{ color: game.theme.accent }}>
      <span className="h-px w-6 sm:w-12 opacity-60" style={{ backgroundColor: game.theme.primary }} />
      <span>{badges[game.cabinetStyle]}</span>
      <span className="h-px w-6 sm:w-12 opacity-60" style={{ backgroundColor: game.theme.primary }} />
    </div>
  );
}
