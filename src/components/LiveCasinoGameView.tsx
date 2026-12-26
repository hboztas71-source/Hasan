import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Crown,
  Dices,
  Layers,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BaccaratBetType,
  BaccaratRoundResult,
  BlackjackRoundState,
  PlayingCard,
  RouletteBetType,
  RouletteRoundResult,
  SpecialGameDef,
  UserPublic,
} from '../shared/types.ts';
import { api } from '../lib/api.ts';
import { audioEngine } from '../lib/audioEngine.ts';

interface LiveCasinoGameViewProps {
  game: SpecialGameDef;
  user: UserPublic | null;
  onBack: () => void;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
  sfxMuted: boolean;
  onToggleSfx: () => void;
}

const BET_PRESETS = [10, 25, 50, 100, 250, 500];

const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

function pocketFill(num: number): string {
  if (num === 0) return '#059669';
  return RED_NUMS.has(num) ? '#b91c1c' : '#111827';
}

function suitGlyph(suit: PlayingCard['suit']): string {
  switch (suit) {
    case 'hearts':
      return '♥';
    case 'diamonds':
      return '♦';
    case 'clubs':
      return '♣';
    default:
      return '♠';
  }
}

function isRedSuit(suit: PlayingCard['suit']): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

function CardTile({
  card,
  hidden = false,
  dealDelayMs = 0,
  flipReveal = false,
}: {
  card?: PlayingCard;
  hidden?: boolean;
  dealDelayMs?: number;
  flipReveal?: boolean;
}) {
  const animClass = flipReveal ? 'animate-card-flip' : dealDelayMs >= 0 ? 'animate-card-deal' : '';
  const style = flipReveal
    ? { animationDelay: `${Math.max(0, dealDelayMs)}ms` }
    : dealDelayMs >= 0
      ? { animationDelay: `${dealDelayMs}ms` }
      : undefined;

  if (hidden || !card) {
    return (
      <div
        className={`w-[62px] h-[90px] sm:w-[76px] sm:h-[110px] rounded-xl border-2 border-[#f5c542]/65 bg-gradient-to-br from-[#1f163b] via-[#12162b] to-[#2a152e] shadow-xl flex items-center justify-center shrink-0 ${animClass}`}
        style={style}
      >
        <Crown className="w-6 h-6 text-[#f5c542]/70" />
      </div>
    );
  }
  const red = isRedSuit(card.suit);
  return (
    <div
      className={`w-[62px] h-[90px] sm:w-[76px] sm:h-[110px] rounded-xl bg-gradient-to-br from-[#fffdf7] to-[#ece6d8] border border-[#d6cbb2] shadow-xl p-1.5 sm:p-2 flex flex-col justify-between select-none shrink-0 relative overflow-hidden ${animClass}`}
      style={style}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/30 to-transparent opacity-60" />
      <div className={`text-left leading-none font-bold text-xs sm:text-sm relative ${red ? 'text-[#dc2626]' : 'text-[#0f172a]'}`}>
        <div>{card.rank}</div>
        <div>{suitGlyph(card.suit)}</div>
      </div>
      <div className={`text-center text-2xl sm:text-3xl leading-none relative ${red ? 'text-[#dc2626]' : 'text-[#0f172a]'}`}>
        {suitGlyph(card.suit)}
      </div>
      <div className={`text-right leading-none font-bold text-xs sm:text-sm rotate-180 relative ${red ? 'text-[#dc2626]' : 'text-[#0f172a]'}`}>
        <div>{card.rank}</div>
      </div>
    </div>
  );
}

const WIN_BURST_COINS = Array.from({ length: 18 }, (_, idx) => {
  const angle = (idx / 18) * Math.PI * 2;
  const dist = 75 + (idx % 4) * 36;
  return {
    id: idx,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist - 28)}px`,
    rot: `${(idx % 2 === 0 ? 1 : -1) * (160 + idx * 18)}deg`,
    delay: `${(idx % 5) * 0.04}s`,
    dur: `${1.05 + (idx % 3) * 0.2}s`,
  };
});

const ROULETTE_BET_OPTIONS: Array<{ id: RouletteBetType; label: string; mult: string; tone: string }> = [
  { id: 'red', label: 'Kırmızı', mult: '2×', tone: 'bg-[#b91c1c] hover:bg-[#dc2626] border-[#fca5a5]/50 text-white' },
  { id: 'black', label: 'Siyah', mult: '2×', tone: 'bg-[#111827] hover:bg-[#1f2937] border-white/25 text-white' },
  { id: 'green', label: '0 Yeşil', mult: '36×', tone: 'bg-[#047857] hover:bg-[#059669] border-[#6ee7b7]/60 text-white' },
  { id: 'odd', label: 'Tek', mult: '2×', tone: 'bg-[#17203d] hover:bg-[#1e2a50] border-[#f5c542]/35 text-[#fde68a]' },
  { id: 'even', label: 'Çift', mult: '2×', tone: 'bg-[#17203d] hover:bg-[#1e2a50] border-[#f5c542]/35 text-[#fde68a]' },
  { id: 'low', label: '1 – 18', mult: '2×', tone: 'bg-[#17203d] hover:bg-[#1e2a50] border-white/20 text-white' },
  { id: 'high', label: '19 – 36', mult: '2×', tone: 'bg-[#17203d] hover:bg-[#1e2a50] border-white/20 text-white' },
];

export function LiveCasinoGameView({
  game,
  user,
  onBack,
  onUserUpdated,
  onRequireAuth,
  sfxMuted,
  onToggleSfx,
}: LiveCasinoGameViewProps) {
  const [bet, setBet] = useState<number>(25);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('Hem eğlen hem kazan — masan hazır!');

  // Roulette state
  const [rouletteBetType, setRouletteBetType] = useState<RouletteBetType>('red');
  const [rouletteAngle, setRouletteAngle] = useState<number>(() => -(360 / WHEEL_ORDER.length / 2));
  const [ballAngle, setBallAngle] = useState<number>(0);
  const [ballDropped, setBallDropped] = useState<boolean>(true);
  const [rouletteSpinning, setRouletteSpinning] = useState(false);
  const [rouletteResult, setRouletteResult] = useState<RouletteRoundResult | null>(null);
  const [rouletteHistory, setRouletteHistory] = useState<Array<{ pocket: number; color: 'red' | 'black' | 'green' }>>([]);

  // Blackjack state
  const [bjRound, setBjRound] = useState<BlackjackRoundState | null>(null);
  const [bjDealKey, setBjDealKey] = useState(0);

  // Baccarat state
  const [baccaratBetType, setBaccaratBetType] = useState<BaccaratBetType>('player');
  const [baccaratResult, setBaccaratResult] = useState<BaccaratRoundResult | null>(null);
  const [baccaratHistory, setBaccaratHistory] = useState<Array<'player' | 'banker' | 'tie'>>([]);
  const [baccaratDealKey, setBaccaratDealKey] = useState(0);

  // Celebration overlay state
  const [winBurstKey, setWinBurstKey] = useState(0);
  const [showWinGlow, setShowWinGlow] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const triggerWinFx = () => {
    setWinBurstKey((k) => k + 1);
    setShowWinGlow(true);
    const tid = window.setTimeout(() => setShowWinGlow(false), 1950);
    timersRef.current.push(tid);
  };

  const wheelSlices = useMemo(() => {
    const segAngle = 360 / WHEEL_ORDER.length;
    const r = 132;
    return WHEEL_ORDER.map((num, idx) => {
      const a0 = ((idx * segAngle - 90) * Math.PI) / 180;
      const a1 = (((idx + 1) * segAngle - 90) * Math.PI) / 180;
      const x0 = 150 + r * Math.cos(a0);
      const y0 = 150 + r * Math.sin(a0);
      const x1 = 150 + r * Math.cos(a1);
      const y1 = 150 + r * Math.sin(a1);
      const mid = ((idx + 0.5) * segAngle - 90) * (Math.PI / 180);
      const tx = 150 + 111 * Math.cos(mid);
      const ty = 150 + 111 * Math.sin(mid);
      const rot = (idx + 0.5) * segAngle;
      return {
        num,
        fill: pocketFill(num),
        path: `M 150 150 L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`,
        tx,
        ty,
        rot,
      };
    });
  }, []);

  const ensureAuth = () => {
    if (!user) {
      onRequireAuth();
      return false;
    }
    return true;
  };

  const handleRouletteSpin = async () => {
    if (!ensureAuth() || busy) return;
    setError(null);
    setBusy(true);
    setRouletteSpinning(true);
    setBallDropped(false);
    setShowWinGlow(false);
    audioEngine.playClick();
    try {
      const res = await api.casinoRouletteBet(bet, rouletteBetType);
      const segAngle = 360 / WHEEL_ORDER.length;
      const targetCenter = (res.result.wheelIndex + 0.5) * segAngle;
      const currentMod = ((rouletteAngle % 360) + 360) % 360;
      const desiredMod = (360 - targetCenter) % 360;
      const delta = ((desiredMod - currentMod) + 360) % 360;
      setRouletteAngle((prev) => prev + 2160 + delta);
      // Counter-rotate the ivory ball swiftly along the track so it drops straight onto top pointer pocket
      setBallAngle((prev) => prev - 1800 - (((prev % 360) + 360) % 360));

      const dropTid = window.setTimeout(() => {
        setBallDropped(true);
      }, 2250);
      timersRef.current.push(dropTid);

      const endTid = window.setTimeout(() => {
        setRouletteResult(res.result);
        setRouletteHistory((prev) => [{ pocket: res.result.pocket, color: res.result.color }, ...prev].slice(0, 10));
        onUserUpdated(res.user);
        setRouletteSpinning(false);
        setBusy(false);
        if (res.result.won) {
          audioEngine.playWin();
          triggerWinFx();
          setStatusMessage(`Kazandın! Top ${res.result.pocket} sayısında durdu · +${res.result.payout.toLocaleString('tr-TR')} TL`);
        } else {
          setStatusMessage(`Top ${res.result.pocket} sayısında durdu. Yeni turda şansını dene!`);
        }
      }, 3150);
      timersRef.current.push(endTid);
    } catch (err) {
      setRouletteSpinning(false);
      setBallDropped(true);
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Rulet turu başlatılamadı.');
    }
  };

  const handleBjStart = async () => {
    if (!ensureAuth() || busy) return;
    setError(null);
    setBusy(true);
    audioEngine.playClick();
    try {
      const res = await api.casinoBlackjackStart(bet);
      setBjDealKey((k) => k + 1);
      setBjRound(res.round);
      onUserUpdated(res.user);
      if (res.round.status === 'blackjack') {
        audioEngine.playWin();
        triggerWinFx();
        setStatusMessage(`BLACKJACK! +${res.round.payout.toLocaleString('tr-TR')} TL kazandın!`);
      } else if (res.round.status === 'push') {
        setStatusMessage('Berabere! Bahsin iade edildi.');
      } else if (res.round.status === 'dealer_win') {
        setStatusMessage('Krupiye kazandı. Yeni el dağıtabilirsin.');
      } else {
        setStatusMessage('Sıra sende: Kart Çek, Kal veya İkiye Katla.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'El başlatılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleBjAction = async (action: 'hit' | 'stand' | 'double') => {
    if (!bjRound || bjRound.status !== 'active' || busy) return;
    setError(null);
    setBusy(true);
    audioEngine.playClick();
    try {
      const res = await api.casinoBlackjackAction(bjRound.roundId, action);
      setBjRound(res.round);
      onUserUpdated(res.user);
      if (res.round.status === 'player_win' || res.round.status === 'blackjack') {
        audioEngine.playWin();
        triggerWinFx();
        setStatusMessage(`Tebrikler! +${res.round.payout.toLocaleString('tr-TR')} TL kazandın!`);
      } else if (res.round.status === 'push') {
        setStatusMessage('Berabere! Bahsin iade edildi.');
      } else if (res.round.status === 'dealer_win') {
        setStatusMessage(res.round.playerScore > 21 ? '21’i geçtin (Bust)! Yeni el dene.' : 'Krupiye kazandı. Yeni el dene.');
      } else {
        setStatusMessage(`Elin: ${res.round.playerScore}. Hamleni seç!`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hamle işlenemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleBaccaratDeal = async () => {
    if (!ensureAuth() || busy) return;
    setError(null);
    setBusy(true);
    audioEngine.playClick();
    try {
      const res = await api.casinoBaccaratBet(bet, baccaratBetType);
      setBaccaratDealKey((k) => k + 1);
      setBaccaratResult(res.result);
      setBaccaratHistory((prev) => [res.result.winner, ...prev].slice(0, 12));
      onUserUpdated(res.user);
      if (res.result.won) {
        audioEngine.playWin();
        triggerWinFx();
        setStatusMessage(`Tebrikler! +${res.result.payout.toLocaleString('tr-TR')} TL kazandın!`);
      } else if (res.result.push) {
        setStatusMessage('Berabere! Bahsin hesabına iade edildi.');
      } else {
        const wLabel = res.result.winner === 'player' ? 'Oyuncu' : res.result.winner === 'banker' ? 'Banka' : 'Berabere';
        setStatusMessage(`Sonuç: ${wLabel}. Tekrar dene!`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bakara eli oynanamadı.');
    } finally {
      setBusy(false);
    }
  };

  const betControls = (disabled = false) => (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      {BET_PRESETS.map((val) => {
        const active = bet === val;
        return (
          <button
            key={val}
            type="button"
            disabled={disabled}
            onClick={() => setBet(val)}
            className={`min-h-[38px] px-3 rounded-xl font-mono-num text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
              active
                ? 'bg-[#f5c542] text-[#171003] border-[#fde68a]'
                : 'bg-[#0e1428] text-[#e2e8f0] border-white/15 hover:border-[#f5c542]/60'
            }`}
          >
            {val} TL
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-12">
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3 rounded-xl bg-[#0e1428] border border-white/15 hover:border-[#f5c542]/60 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="sm:hidden">Lobi</span>
          <span className="hidden sm:inline">Lobiye Dön</span>
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-lg sm:text-2xl font-extrabold text-gold-gradient truncate flex items-center justify-center gap-2">
            {game.kind === 'roulette' ? (
              <Dices className="w-5 h-5 text-[#f5c542]" />
            ) : game.kind === 'blackjack' ? (
              <Layers className="w-5 h-5 text-[#34d399]" />
            ) : (
              <Crown className="w-5 h-5 text-[#fb7185]" />
            )}
            {game.name}
          </h1>
          <p className="text-xs text-[#fde68a]/90">Canlı Casino · Hem eğlen hem kazan</p>
        </div>

        <button
          type="button"
          onClick={onToggleSfx}
          aria-label={sfxMuted ? 'Sesi aç' : 'Sesi kapat'}
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0e1428] border border-white/15 flex items-center justify-center text-[#fde68a] cursor-pointer"
        >
          {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Felt Table */}
      <div
        className={`rounded-3xl border-2 border-[#f5c542]/35 p-4 sm:p-7 shadow-2xl overflow-hidden relative ${
          showWinGlow ? 'animate-table-win-glow' : ''
        }`}
        style={{
          background:
            game.kind === 'baccarat'
              ? 'radial-gradient(circle at 50% 20%, #4c1124 0%, #240a16 58%, #100712 100%)'
              : 'radial-gradient(circle at 50% 20%, #0e4a35 0%, #08291e 58%, #071316 100%)',
        }}
      >
        {showWinGlow && (
          <div key={winBurstKey} className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden">
            {WIN_BURST_COINS.map((c) => (
              <span
                key={c.id}
                className="absolute w-3.5 h-3.5 rounded-full border border-[#fff3b0] animate-coin-burst"
                style={{
                  background: 'radial-gradient(circle at 30% 30%, #fef9c3, #f59e0b 68%, #b45309)',
                  boxShadow: '0 0 10px rgba(245, 197, 66, 0.8)',
                  ['--tx' as string]: c.tx,
                  ['--ty' as string]: c.ty,
                  ['--rot' as string]: c.rot,
                  ['--delay' as string]: c.delay,
                  ['--dur' as string]: c.dur,
                }}
              />
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#fef3c7]">
            <ShieldCheck className="w-4 h-4 text-[#34d399]" />
            <span data-testid="casino-status">{statusMessage}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-black/45 border border-[#f5c542]/45 text-xs sm:text-sm font-mono-num font-bold text-[#f5c542] flex items-center gap-1.5">
            <Coins className="w-4 h-4" />
            {user ? `${user.chips.toLocaleString('tr-TR')} TL` : 'Giriş Yap'}
          </div>
        </div>
        <p className="text-[11px] text-[#94a3b8] text-center -mt-3 mb-4">
          Otomatik RNG masa oyunu — harici canlı video krupiye yayını bağlı değildir.
        </p>

        {error && (
          <div className="mb-4 rounded-xl bg-[#3b1119]/90 border border-[#f43f5e]/50 px-3.5 py-2.5 text-xs sm:text-sm text-[#fecdd3]">
            {error}
          </div>
        )}

        {/* ---------------- ROULETTE TABLE ---------------- */}
        {game.kind === 'roulette' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-6 flex flex-col items-center">
                <div className="relative w-[264px] h-[264px] sm:w-[316px] sm:h-[316px]">
                  <div
                    className={`absolute -top-2.5 left-1/2 z-30 w-0 h-0 border-l-[11px] border-r-[11px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#f5c542] drop-shadow-lg ${
                      rouletteSpinning ? 'animate-flapper-tick' : '-translate-x-1/2'
                    }`}
                  />
                  {/* Wooden Bowl Shadow Rim */}
                  <div className="absolute inset-0 rounded-full shadow-[0_18px_48px_rgba(0,0,0,0.85),inset_0_0_24px_rgba(0,0,0,0.75)] pointer-events-none z-10" />
                  <svg
                    viewBox="0 0 300 300"
                    className="w-full h-full drop-shadow-2xl"
                    style={{
                      transform: `rotate(${rouletteAngle}deg)`,
                      transition: rouletteSpinning
                        ? 'transform 3.1s cubic-bezier(0.10, 0.88, 0.14, 1)'
                        : 'none',
                    }}
                  >
                    <circle cx="150" cy="150" r="144" fill="#3a2311" stroke="#f5c542" strokeWidth="5" />
                    <circle cx="150" cy="150" r="136" fill="none" stroke="rgba(255,243,196,0.28)" strokeWidth="2" />
                    {wheelSlices.map((s) => (
                      <g key={s.num}>
                        <path
                          d={s.path}
                          fill={s.fill}
                          stroke={
                            rouletteResult && !rouletteSpinning && rouletteResult.pocket === s.num
                              ? '#fef08a'
                              : '#f5c542'
                          }
                          strokeWidth={
                            rouletteResult && !rouletteSpinning && rouletteResult.pocket === s.num ? '2.4' : '0.9'
                          }
                        />
                        <text
                          x={s.tx}
                          y={s.ty}
                          fill="#ffffff"
                          fontSize="8.5"
                          fontWeight="700"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${s.rot} ${s.tx} ${s.ty})`}
                        >
                          {s.num}
                        </text>
                      </g>
                    ))}
                    <circle cx="150" cy="150" r="46" fill="#23140b" stroke="#f5c542" strokeWidth="3" />
                    <line x1="150" y1="108" x2="150" y2="192" stroke="#f5c542" strokeWidth="3" />
                    <line x1="108" y1="150" x2="192" y2="150" stroke="#f5c542" strokeWidth="3" />
                    <circle cx="150" cy="150" r="12" fill="#f5c542" />
                    <circle cx="150" cy="150" r="5" fill="#fffbeb" />
                  </svg>

                  {/* Counter-rotating Ivory Roulette Ball */}
                  <div
                    className="pointer-events-none absolute inset-0 z-20"
                    style={{
                      transform: `rotate(${ballAngle}deg)`,
                      transition: rouletteSpinning
                        ? 'transform 2.95s cubic-bezier(0.08, 0.85, 0.18, 1)'
                        : 'none',
                    }}
                  >
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-gradient-to-br from-white via-[#f8fafc] to-[#cbd5e1] border border-white transition-[top] duration-700 ease-out ${
                        !rouletteSpinning && rouletteResult ? 'animate-ball-glow' : 'shadow-[0_0_10px_rgba(255,255,255,0.9)]'
                      }`}
                      style={{
                        top: ballDropped ? '16%' : '4%',
                      }}
                    />
                  </div>

                  {rouletteResult && !rouletteSpinning && (
                    <div
                      key={`${rouletteResult.pocket}-${rouletteHistory.length}`}
                      className="absolute inset-0 m-auto w-16 h-16 rounded-full flex items-center justify-center font-mono-num text-xl font-extrabold text-white border-2 border-[#f5c542] shadow-xl pointer-events-none z-20 animate-win-banner-pop"
                      style={{ backgroundColor: pocketFill(rouletteResult.pocket) }}
                    >
                      {rouletteResult.pocket}
                    </div>
                  )}
                </div>

                {rouletteHistory.length > 0 && (
                  <div className="mt-3 flex items-center gap-1.5 flex-wrap justify-center">
                    {rouletteHistory.map((h, i) => (
                      <span
                        key={`${h.pocket}-${i}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono-num font-bold text-white border border-white/25"
                        style={{ backgroundColor: pocketFill(h.pocket) }}
                      >
                        {h.pocket}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 space-y-4">
                <p className="text-xs sm:text-sm font-semibold text-[#fde68a] text-center lg:text-left">
                  Bahis Türünü Seç
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ROULETTE_BET_OPTIONS.map((opt) => {
                    const active = rouletteBetType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={busy}
                        onClick={() => setRouletteBetType(opt.id)}
                        className={`min-h-[50px] px-3.5 rounded-xl border-2 font-bold text-xs sm:text-sm flex items-center justify-between transition cursor-pointer ${opt.tone} ${
                          opt.id === 'green' ? 'col-span-2' : ''
                        } ${
                          active ? 'ring-2 ring-[#f5c542] scale-[1.01]' : 'opacity-88 hover:opacity-100'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="font-mono-num text-[11px] text-[#fde68a]">{opt.mult}</span>
                      </button>
                    );
                  })}
                </div>

                {betControls(busy)}

                <button
                  type="button"
                  disabled={busy}
                  data-testid="roulette-spin-btn"
                  onClick={() => void handleRouletteSpin()}
                  className="w-full min-h-[52px] rounded-2xl bg-gradient-to-b from-[#fff3b8] via-[#f5c542] to-[#c7931b] text-[#171003] font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  <RotateCw className={`w-4 h-4 ${rouletteSpinning ? 'animate-spin' : ''}`} />
                  {user
                    ? rouletteSpinning
                      ? 'Çark Dönüyor...'
                      : `Çarkı Döndür (${bet} TL)`
                    : 'Oynamak İçin Giriş Yap'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- BLACKJACK 21 TABLE ---------------- */}
        {game.kind === 'blackjack' && (
          <div className="space-y-6">
            <div className="space-y-4">
              {/* Dealer Hand */}
              <div className="rounded-2xl bg-black/25 border border-white/10 p-3.5 sm:p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#cbd5e1]">
                    Krupiye
                  </span>
                  <span
                    key={`ds-${bjRound?.dealerScore ?? 'x'}`}
                    className="px-2.5 py-0.5 rounded-lg bg-black/50 border border-white/15 font-mono-num text-xs font-bold text-[#fde68a] animate-count-pop"
                  >
                    {bjRound ? `${bjRound.dealerScore}${bjRound.dealerHiddenCount > 0 ? '+' : ''}` : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap min-h-[96px] sm:min-h-[112px]">
                  {bjRound ? (
                    <>
                      {bjRound.dealerCards.map((card, i) => (
                        <CardTile
                          key={`d-${bjDealKey}-${i}-${card.rank}-${card.suit}`}
                          card={card}
                          dealDelayMs={i > 0 && bjRound.dealerHiddenCount === 0 ? 0 : i * 110}
                          flipReveal={i === 1 && bjRound.dealerHiddenCount === 0}
                        />
                      ))}
                      {Array.from({ length: bjRound.dealerHiddenCount }).map((_, idx) => (
                        <CardTile key={`dh-${bjDealKey}-${idx}`} hidden dealDelayMs={160 + idx * 90} />
                      ))}
                    </>
                  ) : (
                    <>
                      <CardTile hidden dealDelayMs={-1} />
                      <CardTile hidden dealDelayMs={-1} />
                    </>
                  )}
                </div>
              </div>

              {/* Player Hand */}
              <div
                className={`rounded-2xl bg-black/25 border p-3.5 sm:p-4 relative overflow-hidden ${
                  bjRound && (bjRound.status === 'player_win' || bjRound.status === 'blackjack')
                    ? 'border-[#34d399]/70 animate-win-shimmer'
                    : 'border-[#f5c542]/25'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#fde68a]">
                    Senin Elin {bjRound ? `(${bjRound.bet} TL)` : ''}
                  </span>
                  <span
                    key={`ps-${bjRound?.playerScore ?? 'x'}`}
                    className="px-2.5 py-0.5 rounded-lg bg-[#f5c542]/20 border border-[#f5c542]/50 font-mono-num text-xs font-bold text-[#fde68a] animate-count-pop"
                  >
                    {bjRound ? bjRound.playerScore : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap min-h-[96px] sm:min-h-[112px]">
                  {bjRound ? (
                    bjRound.playerCards.map((card, i) => (
                      <CardTile
                        key={`p-${bjDealKey}-${i}-${card.rank}-${card.suit}`}
                        card={card}
                        dealDelayMs={i < 2 ? i * 120 + 60 : 0}
                      />
                    ))
                  ) : (
                    <p className="text-xs sm:text-sm text-[#cbd5e1]/80">
                      Bahsini seçip <strong>Kart Dağıt</strong> butonuna dokun.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {bjRound && bjRound.status === 'active' ? (
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  data-testid="bj-hit-btn"
                  onClick={() => void handleBjAction('hit')}
                  className="min-h-[50px] rounded-xl bg-[#10b981] hover:bg-[#059669] text-[#052e16] font-extrabold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                >
                  Kart Çek
                </button>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="bj-stand-btn"
                  onClick={() => void handleBjAction('stand')}
                  className="min-h-[50px] rounded-xl bg-[#f5c542] hover:bg-[#fbbf24] text-[#171003] font-extrabold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
                >
                  Kal
                </button>
                <button
                  type="button"
                  disabled={busy || !bjRound.canDouble}
                  data-testid="bj-double-btn"
                  onClick={() => void handleBjAction('double')}
                  className="min-h-[50px] rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white font-extrabold text-xs sm:text-sm cursor-pointer disabled:opacity-40"
                >
                  2× Katla
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {betControls(busy)}
                <button
                  type="button"
                  disabled={busy}
                  data-testid="bj-deal-btn"
                  onClick={() => void handleBjStart()}
                  className="w-full min-h-[52px] rounded-2xl bg-gradient-to-b from-[#fff3b8] via-[#f5c542] to-[#c7931b] text-[#171003] font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {user ? `Kart Dağıt (${bet} TL)` : 'Oynamak İçin Giriş Yap'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ---------------- BACCARAT TABLE ---------------- */}
        {game.kind === 'baccarat' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                className={`rounded-2xl bg-black/30 border p-3.5 sm:p-4 relative overflow-hidden ${
                  baccaratResult?.winner === 'player'
                    ? 'border-[#38bdf8] ring-2 ring-[#38bdf8]/45 animate-win-shimmer'
                    : 'border-[#38bdf8]/35'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#7dd3fc]">
                    Oyuncu (Player)
                  </span>
                  <span
                    key={`bp-s-${baccaratDealKey}`}
                    className="px-2.5 py-0.5 rounded-lg bg-[#0c4a6e]/70 font-mono-num text-sm font-extrabold text-white animate-count-pop"
                  >
                    {baccaratResult ? baccaratResult.playerScore : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap min-h-[96px] sm:min-h-[112px]">
                  {baccaratResult ? (
                    baccaratResult.playerCards.map((card, i) => (
                      <CardTile
                        key={`bp-${baccaratDealKey}-${i}-${card.rank}-${card.suit}`}
                        card={card}
                        dealDelayMs={i * 150}
                      />
                    ))
                  ) : (
                    <>
                      <CardTile hidden dealDelayMs={-1} />
                      <CardTile hidden dealDelayMs={-1} />
                    </>
                  )}
                </div>
              </div>

              <div
                className={`rounded-2xl bg-black/30 border p-3.5 sm:p-4 relative overflow-hidden ${
                  baccaratResult?.winner === 'banker'
                    ? 'border-[#fb7185] ring-2 ring-[#fb7185]/45 animate-win-shimmer'
                    : 'border-[#fb7185]/35'
                }`}
              >
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#fda4af]">
                    Banka (Banker)
                  </span>
                  <span
                    key={`bb-s-${baccaratDealKey}`}
                    className="px-2.5 py-0.5 rounded-lg bg-[#881337]/70 font-mono-num text-sm font-extrabold text-white animate-count-pop"
                  >
                    {baccaratResult ? baccaratResult.bankerScore : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap min-h-[96px] sm:min-h-[112px]">
                  {baccaratResult ? (
                    baccaratResult.bankerCards.map((card, i) => (
                      <CardTile
                        key={`bb-${baccaratDealKey}-${i}-${card.rank}-${card.suit}`}
                        card={card}
                        dealDelayMs={i * 150 + 80}
                      />
                    ))
                  ) : (
                    <>
                      <CardTile hidden dealDelayMs={-1} />
                      <CardTile hidden dealDelayMs={-1} />
                    </>
                  )}
                </div>
              </div>
            </div>

            {baccaratHistory.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                {baccaratHistory.map((w, idx) => (
                  <span
                    key={`${w}-${idx}`}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white border border-white/25 ${
                      w === 'player' ? 'bg-[#0284c7]' : w === 'banker' ? 'bg-[#e11d48]' : 'bg-[#059669]'
                    }`}
                  >
                    {w === 'player' ? 'O' : w === 'banker' ? 'B' : 'T'}
                  </span>
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'player', label: 'Oyuncu', mult: '2×', cls: 'bg-[#0369a1] border-[#7dd3fc]/50' },
                  { id: 'tie', label: 'Berabere', mult: '9×', cls: 'bg-[#047857] border-[#6ee7b7]/50' },
                  { id: 'banker', label: 'Banka', mult: '1.95×', cls: 'bg-[#be123c] border-[#fda4af]/50' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={busy}
                  onClick={() => setBaccaratBetType(opt.id)}
                  className={`min-h-[54px] rounded-xl border-2 text-white font-bold text-xs sm:text-sm flex flex-col items-center justify-center cursor-pointer transition ${opt.cls} ${
                    baccaratBetType === opt.id ? 'ring-2 ring-[#f5c542] scale-[1.02]' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono-num text-[11px] text-[#fde68a]">{opt.mult}</span>
                </button>
              ))}
            </div>

            {betControls(busy)}

            <button
              type="button"
              disabled={busy}
              data-testid="baccarat-deal-btn"
              onClick={() => void handleBaccaratDeal()}
              className="w-full min-h-[52px] rounded-2xl bg-gradient-to-b from-[#fff3b8] via-[#f5c542] to-[#c7931b] text-[#171003] font-display font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              {user ? `Eli Dağıt (${bet} TL)` : 'Oynamak İçin Giriş Yap'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
