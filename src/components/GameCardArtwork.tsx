import React, { useState } from 'react';
import type { SlotGameConfig } from '../shared/types.ts';
import { SlotGlyph } from './SlotGlyphs.tsx';

export function GameCardArtwork({
  game,
  compact = false,
}: {
  game: SlotGameConfig;
  compact?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const heroSym = game.symbols[0];
  const secondarySym = game.symbols[1];
  const tertiarySym = game.symbols[2];
  const gridLabel = `${game.grid.cols}×${game.grid.rows}`;

  if (game.coverImage && !imgFailed) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#0a0c18]">
        <img
          src={game.coverImage}
          alt={game.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to top, rgba(7,8,15,0.94) 0%, rgba(7,8,15,0.28) 48%, rgba(7,8,15,0.12) 100%)',
          }}
        />
        {!compact && (
          <div className="absolute top-2.5 right-2.5 z-10 text-[10px] font-mono-num font-bold text-[#fff3c4] bg-black/65 px-2 py-0.5 rounded-md border border-[#f5c542]/40">
            {gridLabel}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative w-full h-full overflow-hidden flex items-center justify-center"
      style={{
        background: `radial-gradient(circle at 50% 35%, ${game.theme.primary}4d 0%, ${game.theme.bgFrom} 50%, ${game.theme.bgTo} 100%)`,
      }}
    >
      {/* Distinct pattern per mechanic type */}
      {game.mechanic === 'cluster-cascade' ? (
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(to right, ${game.theme.primary} 1px, transparent 1px), linear-gradient(to bottom, ${game.theme.primary} 1px, transparent 1px)`,
            backgroundSize: '20px 20px',
          }}
        />
      ) : game.mechanic === 'classic-3x3' ? (
        <div
          className="absolute inset-3 rounded-xl border-2 border-dashed opacity-25 pointer-events-none"
          style={{ borderColor: game.theme.accent }}
        />
      ) : (
        <div
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage: `repeating-conic-gradient(from 0deg at 50% 42%, ${game.theme.primary}2c 0deg 10deg, transparent 10deg 26deg)`,
          }}
        />
      )}

      {/* Grid dimension micro-label */}
      {!compact && (
        <div
          className="absolute top-2.5 right-2.5 z-10 text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-md border"
          style={{
            color: game.theme.accent,
            borderColor: `${game.theme.primary}66`,
            backgroundColor: 'rgba(7,8,15,0.65)',
          }}
        >
          {gridLabel}
        </div>
      )}

      {/* Side accent glyphs */}
      {!compact && secondarySym && (
        <div className="absolute left-4 top-4 opacity-75 -rotate-12 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
          <SlotGlyph glyph={secondarySym.glyph} color={secondarySym.color} accent={secondarySym.accent} className="w-8 h-8" />
        </div>
      )}
      {!compact && tertiarySym && (
        <div className="absolute right-4 bottom-12 opacity-75 rotate-12 transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110">
          <SlotGlyph glyph={tertiarySym.glyph} color={tertiarySym.color} accent={tertiarySym.accent} className="w-8 h-8" />
        </div>
      )}

      {/* Center 3D medallion */}
      <div
        className="relative z-10 rounded-2xl p-3 flex items-center justify-center shadow-2xl transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-1"
        style={{
          background: `linear-gradient(145deg, ${game.theme.reelBg}ee, #07080fcc)`,
          border: `1.5px solid ${game.theme.primary}99`,
          boxShadow: `0 14px 32px rgba(0,0,0,0.65), 0 0 28px ${game.theme.glow}`,
        }}
      >
        <SlotGlyph
          glyph={heroSym?.glyph ?? 'crown'}
          color={heroSym?.color ?? game.theme.primary}
          accent={heroSym?.accent ?? game.theme.accent}
          className={compact ? 'w-9 h-9' : 'w-14 h-14'}
        />
      </div>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(7,8,15,0.94) 0%, rgba(7,8,15,0.18) 52%, transparent 100%)',
        }}
      />
    </div>
  );
}
