import React from 'react';
import { Award, Crown, Eye, LogOut, RotateCcw, Trophy, X } from 'lucide-react';
import {
  OKEY_ENTRY_BETS,
  type OkeyMode,
  type OkeyRoundPublicState,
  type OkeyStandingEntry,
} from '../shared/types';
import { buildFallbackStandings } from '../lib/okeyClientHelpers';

interface OkeyResultModalProps {
  round: OkeyRoundPublicState;
  playerName: string;
  mode: OkeyMode;
  entryBet: number;
  busy: boolean;
  onModeChange: (mode: OkeyMode) => void;
  onBetChange: (bet: number) => void;
  onNewRound: () => void;
  onLeaveTable: () => void;
  onMinimize: () => void;
}

function finishReasonLabel(reason?: OkeyRoundPublicState['finishReason']): string {
  switch (reason) {
    case 'okey_finish':
      return 'Okey ile Bitirdi (×2 Ceza)';
    case 'deck_empty':
      return 'Deste Bitti · En Düşük Ceza Kazandı';
    case 'abandoned':
      return 'Masadan Erken Ayrılma';
    default:
      return 'Elini Bitirerek Kazandı';
  }
}

export const OkeyResultModal: React.FC<OkeyResultModalProps> = ({
  round,
  playerName,
  mode,
  entryBet,
  busy,
  onModeChange,
  onBetChange,
  onNewRound,
  onLeaveTable,
  onMinimize,
}) => {
  const standings: OkeyStandingEntry[] = buildFallbackStandings(round, playerName);
  const winner = standings.find((s) => s.isWinner) ?? standings[0];
  const winnerDisplayName = round.winnerName || winner?.name || 'Oyuncu';
  const isWon = round.status === 'won';
  const isAbandoned = round.status === 'abandoned';

  return (
    <div
      data-testid="okey-result-modal"
      className="fixed inset-0 z-[80] bg-black/68 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      onClick={onMinimize}
      role="dialog"
      aria-modal="true"
      aria-label="101 Okey El Sonucu"
    >
      <div
        className={`relative w-full max-w-lg max-h-[94dvh] flex flex-col overflow-hidden rounded-2xl border-2 p-3 sm:p-5 [@media(max-height:500px)]:p-2.5 shadow-2xl gap-2 sm:gap-3 [@media(max-height:500px)]:gap-1.5 ${
          isWon
            ? 'bg-gradient-to-b from-[#2f0915] via-[#21050e] to-[#170309] border-[#facc15]/85 shadow-[0_0_40px_rgba(250,204,21,0.28)]'
            : isAbandoned
            ? 'bg-[#260711] border-amber-400/75'
            : 'bg-gradient-to-b from-[#2c0814] via-[#1f050e] to-[#150309] border-rose-400/65 shadow-[0_0_36px_rgba(244,63,94,0.22)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top minimize button */}
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Masayı Gör"
          title="Sonuç penceresini küçült ve masayı gör"
          className="absolute top-2.5 right-2.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#fef08a] cursor-pointer z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Big Headline (pinned) */}
        <div className="shrink-0 text-center pt-0.5 space-y-1 [@media(max-height:500px)]:space-y-0.5">
          <div className="flex items-center justify-center gap-2">
            {isWon ? (
              <div className="w-9 h-9 sm:w-11 sm:h-11 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-gradient-to-br from-[#fde047] to-[#b45309] flex items-center justify-center shadow-lg shrink-0">
                <Crown className="w-5 h-5 sm:w-6 sm:h-6 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 text-[#1c0c02]" />
              </div>
            ) : (
              <div className="w-9 h-9 sm:w-11 sm:h-11 [@media(max-height:500px)]:w-7 [@media(max-height:500px)]:h-7 rounded-full bg-[#4a1021] border border-rose-400/60 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5 sm:w-6 sm:h-6 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 text-rose-300" />
              </div>
            )}
            <h2
              className={`font-display text-2xl sm:text-4xl [@media(max-height:500px)]:text-xl font-black tracking-wider uppercase leading-none ${
                isWon
                  ? 'text-[#fde047] drop-shadow-[0_2px_10px_rgba(250,204,21,0.45)]'
                  : isAbandoned
                  ? 'text-amber-300'
                  : 'text-rose-300 drop-shadow-[0_2px_10px_rgba(244,63,94,0.35)]'
              }`}
            >
              {isWon ? 'KAZANDINIZ' : isAbandoned ? 'MASADAN AYRILDINIZ' : 'KAYBETTİNİZ'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] sm:text-xs">
            <span className="px-2 py-0.5 rounded bg-black/45 border border-[#d49a47]/45 text-[#fef08a] font-bold">
              Kazanan: {winnerDisplayName}
            </span>
            <span className="px-2 py-0.5 rounded bg-black/35 border border-white/15 text-[#efd5dc]">
              {finishReasonLabel(round.finishReason)}
            </span>
          </div>

          {isWon && (round.payout ?? 0) > 0 && (
            <div className="font-mono-num text-sm sm:text-lg font-black text-emerald-300 tabular-nums">
              +{(round.payout ?? 0).toLocaleString('tr-TR')} TL Oyun Kredisi
            </div>
          )}
          {isAbandoned && (
            <div className="text-[10px] sm:text-[11px] text-amber-200">
              Giriş ücreti ({round.entryBet.toLocaleString('tr-TR')} TL) ceza olarak yandı, kalan bakiyeniz korundu.
            </div>
          )}
        </div>

        {/* Standings & Penalty Table (scrollable body so footer never gets pushed off-screen) */}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[#d49a47]/35 bg-black/40">
          <div className="sticky top-0 z-[1] grid grid-cols-[26px_1fr_auto_auto] gap-2 px-2.5 py-1 bg-[#3c0c1b] border-b border-[#d49a47]/30 text-[10px] font-bold text-[#f5d08a] uppercase tracking-wide">
            <span>#</span>
            <span>Oyuncu</span>
            <span className="text-right">Kalan</span>
            <span className="text-right">Ceza</span>
          </div>
          <div className="divide-y divide-white/10">
            {standings.map((row) => {
              const isMe = row.seatId === 'player';
              return (
                <div
                  key={row.seatId}
                  className={`grid grid-cols-[26px_1fr_auto_auto] items-center gap-2 px-2.5 py-1.5 [@media(max-height:500px)]:py-1 text-xs ${
                    row.isWinner
                      ? 'bg-[#facc15]/12'
                      : isMe
                      ? 'bg-emerald-500/8'
                      : ''
                  }`}
                >
                  <span
                    className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md flex items-center justify-center font-mono-num font-black text-[10px] sm:text-[11px] ${
                      row.rank === 1
                        ? 'bg-[#facc15] text-[#1c0c02]'
                        : 'bg-white/10 text-[#f5e3e8]'
                    }`}
                  >
                    {row.rank}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 min-w-0 leading-tight">
                      <span
                        className={`font-bold truncate ${
                          isMe ? 'text-[#fef08a]' : 'text-white'
                        }`}
                      >
                        {row.name}
                        {isMe ? ' (Sen)' : ''}
                      </span>
                      {row.isWinner && (
                        <Trophy className="w-3 h-3 text-[#facc15] shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] text-[#e5c7cf]/85 truncate leading-tight">
                      {row.openedType === 'none'
                        ? 'El açmadı'
                        : row.openedType === 'cift'
                        ? `Çift açtı (${row.openedPoints} p)`
                        : `Seri açtı (${row.openedPoints} p)`}
                      {row.note ? ` · ${row.note}` : ''}
                    </div>
                  </div>
                  <div className="text-right font-mono-num text-[11px] text-[#efd5dc] tabular-nums whitespace-nowrap">
                    {row.remainingTiles} taş
                  </div>
                  <div className="text-right shrink-0 leading-tight">
                    <div
                      className={`font-mono-num text-xs sm:text-sm font-black tabular-nums ${
                        row.totalPenalty <= 0
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {row.totalPenalty} p
                    </div>
                    {row.prize > 0 && (
                      <div className="font-mono-num text-[9px] font-bold text-[#fde047] tabular-nums">
                        +{row.prize.toLocaleString('tr-TR')} TL
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pinned Controls Footer */}
        <div
          data-testid="okey-result-actions"
          className="shrink-0 space-y-1.5 [@media(max-height:500px)]:space-y-1 pt-0.5"
        >
          {/* New Round Mode & Entry Bet Quick Controls */}
          <div className="flex flex-wrap items-center justify-center gap-1">
            <div className="inline-flex rounded-lg bg-black/50 p-0.5 border border-white/10">
              <button
                type="button"
                onClick={() => onModeChange('katlamasiz')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  mode === 'katlamasiz'
                    ? 'bg-[#7c1d34] text-[#fef08a]'
                    : 'text-[#e3c7ce]'
                }`}
              >
                Katlamasız
              </button>
              <button
                type="button"
                onClick={() => onModeChange('katlamali')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  mode === 'katlamali'
                    ? 'bg-[#7c1d34] text-[#fef08a]'
                    : 'text-[#e3c7ce]'
                }`}
              >
                Katlamalı
              </button>
            </div>

            <div className="flex items-center flex-wrap justify-center gap-1">
              {OKEY_ENTRY_BETS.map((bet) => (
                <button
                  key={bet}
                  type="button"
                  onClick={() => onBetChange(bet)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold border cursor-pointer tabular-nums ${
                    entryBet === bet
                      ? 'bg-[#f5c542] text-[#1c0c02] border-[#fef08a]'
                      : 'bg-black/45 text-[#f5d08a] border-[#d49a47]/35 hover:border-[#f5c542]'
                  }`}
                >
                  {bet}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={onNewRound}
              className="col-span-2 sm:col-span-1 min-h-[38px] [@media(max-height:500px)]:min-h-[34px] px-3 rounded-xl bg-gradient-to-b from-[#fde047] to-[#d97706] hover:brightness-105 text-[#1c0c02] font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-lg cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {busy ? 'Açılıyor...' : 'Yeni El Başlat'}
            </button>
            <button
              type="button"
              onClick={onLeaveTable}
              className="min-h-[38px] [@media(max-height:500px)]:min-h-[34px] px-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Masadan Çık
            </button>
            <button
              type="button"
              onClick={onMinimize}
              className="min-h-[38px] [@media(max-height:500px)]:min-h-[34px] px-2.5 rounded-xl bg-[#3c0c1b]/90 hover:bg-[#521125] border border-[#d49a47]/45 text-[#f5d08a] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              Masayı Gör
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
