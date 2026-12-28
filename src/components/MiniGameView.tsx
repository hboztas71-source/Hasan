import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Equal,
  Flame,
  Gift,
  Heart,
  Play,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
  Bomb,
  Cherry,
  Citrus,
  Grape,
  Star,
  Crown,
  Gem,
  Clover,
  Rocket,
} from 'lucide-react';
import type {
  CardMatchResult,
  FruitPopRoundState,
  FruitPopTile,
  HorseRaceResult,
  LuckyWheelResult,
  MemoryRoundState,
  MemorySymbolId,
  PlayingCard,
  SpecialGameDef,
  UserPublic,
} from '../shared/types.ts';
import { api } from '../lib/api.ts';
import { audioEngine } from '../lib/audioEngine.ts';
import { resolveSpecialCover } from './miniGameAssets.ts';

interface MiniGameViewProps {
  game: SpecialGameDef;
  user: UserPublic | null;
  onBack: () => void;
  onRequireAuth: () => void;
  onUserChange: (u: UserPublic) => void;
}

const BET_PRESETS = [5, 10, 25, 50, 100, 250];

const HORSES = [
  { id: 'thunder', number: 1, name: 'Fırtına', odds: 2.0, color: '#f59e0b' },
  { id: 'emerald', number: 2, name: 'Zümrüt', odds: 2.8, color: '#10b981' },
  { id: 'comet', number: 3, name: 'Kuyruklu', odds: 3.8, color: '#38bdf8' },
  { id: 'ruby', number: 4, name: 'Yakut', odds: 5.2, color: '#ef4444' },
  { id: 'shadow', number: 5, name: 'Gölge', odds: 7.5, color: '#a855f7' },
  { id: 'crown', number: 6, name: 'Kral Taç', odds: 11.0, color: '#eab308' },
];

const WHEEL_SEGMENTS = [
  { index: 0, label: '0x', multiplier: 0, color: '#334155' },
  { index: 1, label: '0.5x', multiplier: 0.5, color: '#0284c7' },
  { index: 2, label: '1x', multiplier: 1, color: '#10b981' },
  { index: 3, label: '0x', multiplier: 0, color: '#475569' },
  { index: 4, label: '1.5x', multiplier: 1.5, color: '#0d9488' },
  { index: 5, label: '2x', multiplier: 2, color: '#22c55e' },
  { index: 6, label: '0.5x', multiplier: 0.5, color: '#0369a1' },
  { index: 7, label: '3x', multiplier: 3, color: '#a855f7' },
  { index: 8, label: '0x', multiplier: 0, color: '#334155' },
  { index: 9, label: '5x', multiplier: 5, color: '#ec4899' },
  { index: 10, label: '10x', multiplier: 10, color: '#f97316' },
  { index: 11, label: '25x', multiplier: 25, color: '#f5c542' },
];

function formatMoney(v: number): string {
  return `${Math.round(v).toLocaleString('tr-TR')} TL`;
}

function getSuitInfo(suit: PlayingCard['suit']): { symbol: string; isRed: boolean } {
  if (suit === 'hearts') return { symbol: '♥', isRed: true };
  if (suit === 'diamonds') return { symbol: '♦', isRed: true };
  if (suit === 'clubs') return { symbol: '♣', isRed: false };
  return { symbol: '♠', isRed: false };
}

function getLocalCardOdds(baseValue: number) {
  const calc = (count: number) => {
    if (count <= 0) return 0;
    return Number(Math.max(1.12, Math.min(11.5, (13 / count) * 0.92)).toFixed(2));
  };
  return {
    high: calc(Math.max(0, 13 - baseValue)),
    low: calc(Math.max(0, baseValue - 1)),
    same: 10.5,
  };
}

function FruitIcon({ tile }: { tile: FruitPopTile }) {
  if (tile === 'bomb') return <Bomb className="w-8 h-8 text-rose-400" />;
  if (tile === 'cherry') return <Cherry className="w-8 h-8 text-rose-400" />;
  if (tile === 'lemon') return <Citrus className="w-8 h-8 text-amber-300" />;
  if (tile === 'grape') return <Grape className="w-8 h-8 text-violet-300" />;
  return <Star className="w-8 h-8 text-yellow-300 fill-yellow-300/30" />;
}

function MemoryIcon({ id }: { id: MemorySymbolId }) {
  switch (id) {
    case 'star':
      return <Star className="w-7 h-7 text-amber-300" />;
    case 'crown':
      return <Crown className="w-7 h-7 text-yellow-300" />;
    case 'gem':
      return <Gem className="w-7 h-7 text-cyan-300" />;
    case 'clover':
      return <Clover className="w-7 h-7 text-emerald-400" />;
    case 'cherry':
      return <Cherry className="w-7 h-7 text-rose-400" />;
    default:
      return <Zap className="w-7 h-7 text-violet-300" />;
  }
}

export function MiniGameView({
  game,
  user,
  onBack,
  onRequireAuth,
  onUserChange,
}: MiniGameViewProps) {
  const [bet, setBet] = useState(10);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cover = resolveSpecialCover(game.id, game.coverImage);

  const ensureAuth = () => {
    if (!user) {
      onRequireAuth();
      return false;
    }
    return true;
  };

  return (
    <div className="min-h-screen bg-[#070914] text-[#f8f5ef] pb-14">
      <header className="sticky top-0 z-30 bg-[#0b0e1e]/95 backdrop-blur border-b border-white/10">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Ana Sayfa
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={cover}
              alt={game.name}
              className="w-8 h-8 rounded-lg object-cover border border-[#f5c542]/40 shrink-0"
            />
            <span className="font-display font-bold text-sm sm:text-base text-gold-gradient truncate">
              {game.name}
            </span>
          </div>
          <div className="min-h-[36px] px-3 rounded-full bg-[#15182e] border border-[#f5c542]/40 flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full bg-[#f5c542]" />
            <span className="font-mono-num text-xs font-bold text-[#fde68a]">
              {user ? formatMoney(user.chips) : 'Giriş Yap'}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-2.5 sm:px-6 pt-2 sm:pt-4 pb-20 sm:pb-8 space-y-2.5 sm:space-y-4">
        {/* Shared Hero Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#131731] via-[#1c163d] to-[#11152c] border border-white/10 p-2 sm:p-4 flex items-center gap-2.5 sm:gap-3.5">
          <img
            src={cover}
            alt={game.name}
            className="w-11 h-11 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl object-cover border border-[#f5c542]/45 shadow-lg shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-sm sm:text-xl font-bold text-white leading-tight truncate">{game.name}</h1>
            <p className="text-[11px] sm:text-sm text-[#cbd5e1] mt-0.5 truncate">{game.tagline}</p>
            <p className="hidden sm:flex text-[11px] text-[#94a3b8] mt-1 items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Sanal oyun bakiyesi ile çalışır · Gerçek para riski içermez
            </p>
          </div>
        </div>

        {/* Shared Bet Selector */}
        <div className="rounded-2xl bg-[#0e1226] border border-white/10 px-2.5 py-2 sm:p-3 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <span className="text-[11px] sm:text-xs font-semibold text-[#cbd5e1]">Oyun Tutarı (TL)</span>
          <div className="flex flex-wrap gap-1 sm:gap-1.5">
            {BET_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={busy}
                onClick={() => setBet(preset)}
                className={`min-h-[32px] sm:min-h-[36px] px-2.5 sm:px-3 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold font-mono-num transition cursor-pointer ${
                  bet === preset
                    ? 'bg-gradient-to-r from-[#fde68a] to-[#d97706] text-[#171003]'
                    : 'bg-white/5 hover:bg-white/10 text-[#e2e8f0] border border-white/10'
                }`}
              >
                {preset} TL
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-200 font-semibold flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#f5c542] shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Specific Mini Game Panels */}
        {game.kind === 'horse-race' && (
          <HorseRacePanel
            bet={bet}
            busy={busy}
            setBusy={setBusy}
            setStatusMsg={setStatusMsg}
            setErrorMsg={setErrorMsg}
            ensureAuth={ensureAuth}
            onUserChange={onUserChange}
          />
        )}
        {game.kind === 'card-match' && (
          <CardMatchPanel
            bet={bet}
            busy={busy}
            setBusy={setBusy}
            setStatusMsg={setStatusMsg}
            setErrorMsg={setErrorMsg}
            ensureAuth={ensureAuth}
            onUserChange={onUserChange}
          />
        )}
        {game.kind === 'rocket' && (
          <RocketPanel
            bet={bet}
            busy={busy}
            setBusy={setBusy}
            setStatusMsg={setStatusMsg}
            setErrorMsg={setErrorMsg}
            ensureAuth={ensureAuth}
            onUserChange={onUserChange}
          />
        )}
        {game.kind === 'fruit-pop' && (
          <FruitPopPanel
            bet={bet}
            busy={busy}
            setBusy={setBusy}
            setStatusMsg={setStatusMsg}
            setErrorMsg={setErrorMsg}
            ensureAuth={ensureAuth}
            onUserChange={onUserChange}
          />
        )}
        {game.kind === 'memory' && (
          <MemoryPanel
            bet={bet}
            busy={busy}
            setBusy={setBusy}
            setStatusMsg={setStatusMsg}
            setErrorMsg={setErrorMsg}
            ensureAuth={ensureAuth}
            onUserChange={onUserChange}
          />
        )}
        {game.kind === 'lucky-wheel' && (
          <LuckyWheelPanel
            bet={bet}
            busy={busy}
            setBusy={setBusy}
            setStatusMsg={setStatusMsg}
            setErrorMsg={setErrorMsg}
            ensureAuth={ensureAuth}
            onUserChange={onUserChange}
          />
        )}
      </main>
    </div>
  );
}

interface SubPanelProps {
  bet: number;
  busy: boolean;
  setBusy: (b: boolean) => void;
  setStatusMsg: (m: string | null) => void;
  setErrorMsg: (m: string | null) => void;
  ensureAuth: () => boolean;
  onUserChange: (u: UserPublic) => void;
}

// 1. At Yarışı
function HorseRacePanel({
  bet,
  busy,
  setBusy,
  setStatusMsg,
  setErrorMsg,
  ensureAuth,
  onUserChange,
}: SubPanelProps) {
  const [selectedHorseId, setSelectedHorseId] = useState(HORSES[0].id);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [result, setResult] = useState<HorseRaceResult | null>(null);
  const [racing, setRacing] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleStart = async () => {
    if (!ensureAuth() || busy) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setResult(null);
    setProgress({});
    setBusy(true);
    setRacing(true);
    try {
      const res = await api.miniHorseRaceRun(bet, selectedHorseId);
      const frames = res.result.frames;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];

      frames.forEach((frame, idx) => {
        const t = window.setTimeout(() => {
          setProgress(frame);
          if (idx % 2 === 0) audioEngine.playWheelTick();
          if (idx === frames.length - 1) {
            setRacing(false);
            setBusy(false);
            setResult(res.result);
            onUserChange(res.user);
            if (res.result.won) {
              audioEngine.playWin('big');
              setStatusMsg(
                `Tebrikler! ${res.result.winnerHorseName} kazandı (+${formatMoney(res.result.payout)})`
              );
            } else {
              audioEngine.playLoss();
              setStatusMsg(
                `Yarış bitti! Kazanan: ${res.result.winnerHorseName}. Bir sonraki yarışta bol şans.`
              );
            }
          }
        }, (idx + 1) * 260);
        timersRef.current.push(t);
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Yarış başlatılamadı.');
      setBusy(false);
      setRacing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-b from-[#0b2a1e] to-[#081b14] border border-emerald-500/30 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
          <span>Başlangıç</span>
          <span>Bitiş Çizgisi</span>
        </div>
        {HORSES.map((horse) => {
          const pct = Math.min(96, progress[horse.id] ?? 0);
          const isWinner = result?.winnerHorseId === horse.id;
          const isPicked = selectedHorseId === horse.id;
          return (
            <div
              key={horse.id}
              onClick={() => !busy && setSelectedHorseId(horse.id)}
              className={`relative rounded-xl border px-2.5 py-2 transition cursor-pointer overflow-hidden ${
                isPicked
                  ? 'border-[#f5c542] bg-white/10'
                  : 'border-white/10 bg-black/25 hover:bg-white/5'
              }`}
            >
              <div
                className="absolute inset-y-0 left-0 opacity-20 transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: horse.color }}
              />
              <div className="relative flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center text-[#0b0e18]"
                    style={{ backgroundColor: horse.color }}
                  >
                    {horse.number}
                  </span>
                  <span className="font-bold text-white">{horse.name}</span>
                  {isWinner && (
                    <span className="px-1.5 py-0.5 rounded bg-[#f5c542] text-[#171003] text-[10px] font-black">
                      1.
                    </span>
                  )}
                </div>
                <span className="font-mono-num font-bold text-[#fde68a]">{horse.odds.toFixed(1)}×</span>
              </div>
              <div className="relative h-2 mt-1.5 rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${Math.max(4, pct)}%`, backgroundColor: horse.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => void handleStart()}
        className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d97706] text-[#171003] font-black text-sm flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-60 cursor-pointer"
      >
        <Play className="w-4 h-4 fill-current" />
        {racing ? 'Yarış Sürüyor...' : `Yarışı Başlat (${formatMoney(bet)})`}
      </button>
    </div>
  );
}

// 2. Kart Eşleştirme (Hi-Lo)
function CardMatchPanel({
  bet,
  busy,
  setBusy,
  setStatusMsg,
  setErrorMsg,
  ensureAuth,
  onUserChange,
}: SubPanelProps) {
  const [baseCard, setBaseCard] = useState<PlayingCard>({ rank: '7', suit: 'hearts', value: 7 });
  const [drawnCard, setDrawnCard] = useState<PlayingCard | null>(null);
  const [streak, setStreak] = useState(0);
  const odds = useMemo(() => getLocalCardOdds(baseCard.value), [baseCard.value]);

  const handleGuess = async (guess: 'high' | 'low' | 'same') => {
    if (!ensureAuth() || busy) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await api.miniCardMatchPlay(bet, guess, baseCard.value);
      const r: CardMatchResult = res.result;
      setDrawnCard(r.drawnCard);
      onUserChange(res.user);
      if (r.won) {
        setStreak((s) => s + 1);
        audioEngine.playWin('win');
        setStatusMsg(`Doğru tahmin! ${r.multiplier}× kazanç (+${formatMoney(r.payout)})`);
      } else {
        setStreak(0);
        audioEngine.playLoss();
        setStatusMsg(`Yeni kart: ${r.drawnCard.rank}. Bu elde olmadı, tekrar dene!`);
      }
      window.setTimeout(() => {
        setBaseCard(r.drawnCard);
      }, 650);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Hamle gerçekleştirilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const renderCard = (card: PlayingCard, label: string, highlight = false) => {
    const suit = getSuitInfo(card.suit);
    return (
      <div className="flex flex-col items-center gap-2">
        <span className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider">{label}</span>
        <div
          className={`w-28 sm:w-32 h-40 sm:h-44 rounded-2xl bg-[#f8fafc] border-2 flex flex-col items-center justify-between p-3 shadow-xl transition-transform ${
            highlight ? 'border-[#f5c542] scale-105' : 'border-white/40'
          }`}
        >
          <span className={`self-start font-display font-black text-xl ${suit.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
            {card.rank}
          </span>
          <span className={`text-5xl ${suit.isRed ? 'text-rose-600' : 'text-slate-900'}`}>{suit.symbol}</span>
          <span className={`self-end font-display font-black text-xl rotate-180 ${suit.isRed ? 'text-rose-600' : 'text-slate-900'}`}>
            {card.rank}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-2xl bg-[#0e1226] border border-white/10 p-4 sm:p-6 space-y-5">
      <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
        <span>Açık karta göre sıradaki kartı tahmin et</span>
        <span className="font-bold text-[#fde68a] flex items-center gap-1">
          <Flame className="w-3.5 h-3.5 text-orange-400" /> Seri: {streak}
        </span>
      </div>

      <div className="flex items-center justify-center gap-6 sm:gap-10 py-2">
        {renderCard(baseCard, 'Mevcut Kart')}
        {drawnCard ? (
          renderCard(drawnCard, 'Son Çekilen', true)
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider">Yeni Kart</span>
            <div className="w-28 sm:w-32 h-40 sm:h-44 rounded-2xl bg-gradient-to-br from-[#312e81] to-[#1e1b4b] border-2 border-[#f5c542]/40 flex items-center justify-center shadow-xl">
              <Sparkles className="w-9 h-9 text-[#fde68a]/80" />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          disabled={busy || odds.high === 0}
          onClick={() => void handleGuess('high')}
          className="min-h-[60px] rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
          <span className="text-xs">Yüksek</span>
          <span className="text-[11px] font-mono-num text-emerald-100">{odds.high > 0 ? `${odds.high}×` : '—'}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGuess('same')}
          className="min-h-[60px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#171003] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
        >
          <Equal className="w-4 h-4" />
          <span className="text-xs">Aynı</span>
          <span className="text-[11px] font-mono-num">{odds.same}×</span>
        </button>
        <button
          type="button"
          disabled={busy || odds.low === 0}
          onClick={() => void handleGuess('low')}
          className="min-h-[60px] rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
        >
          <ArrowDown className="w-4 h-4" />
          <span className="text-xs">Düşük</span>
          <span className="text-[11px] font-mono-num text-sky-100">{odds.low > 0 ? `${odds.low}×` : '—'}</span>
        </button>
      </div>
    </div>
  );
}

// 3. Roket Macerası
function RocketPanel({
  bet,
  busy,
  setBusy,
  setStatusMsg,
  setErrorMsg,
  ensureAuth,
  onUserChange,
}: SubPanelProps) {
  const [phase, setPhase] = useState<'idle' | 'flying' | 'cashed_out' | 'crashed'>('idle');
  const [mult, setMult] = useState(1.0);
  const [roundId, setRoundId] = useState<string | null>(null);
  const crashAtRef = useRef(1.0);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const activeRef = useRef(false);

  const stopFlight = useCallback(() => {
    activeRef.current = false;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => stopFlight, [stopFlight]);

  const handleLaunch = async () => {
    if (!ensureAuth() || busy) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    setPhase('flying');
    setMult(1.0);
    try {
      const res = await api.miniRocketStart(bet);
      onUserChange(res.user);
      setRoundId(res.round.id);
      crashAtRef.current = res.crashAt;
      startTimeRef.current = performance.now();
      activeRef.current = true;

      const tick = (now: number) => {
        if (!activeRef.current) return;
        const elapsedSec = (now - startTimeRef.current) / 1000;
        const current = Number((1 + Math.pow(elapsedSec, 1.55) * 0.42).toFixed(2));
        if (current >= crashAtRef.current) {
          stopFlight();
          setMult(crashAtRef.current);
          setPhase('crashed');
          setBusy(false);
          audioEngine.playLoss();
          setStatusMsg(`Roket ${crashAtRef.current.toFixed(2)}× noktasında patladı.`);
          void api.miniRocketCashout(res.round.id, crashAtRef.current + 0.5).catch(() => undefined);
          return;
        }
        setMult(current);
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Roket başlatılamadı.');
      setPhase('idle');
      setBusy(false);
    }
  };

  const handleCashout = async () => {
    if (!roundId || !activeRef.current) return;
    const lockedMult = mult;
    stopFlight();
    try {
      const res = await api.miniRocketCashout(roundId, lockedMult);
      onUserChange(res.user);
      setBusy(false);
      if (res.round.status === 'cashed_out') {
        setPhase('cashed_out');
        audioEngine.playWin('big');
        setStatusMsg(
          `Harika zamanlama! ${lockedMult.toFixed(2)}× çıkış (+${formatMoney(res.round.payout)})`
        );
      } else {
        setPhase('crashed');
        audioEngine.playLoss();
        setStatusMsg(`Geç kaldın! Roket ${res.round.crashPoint?.toFixed(2) ?? lockedMult}× noktasında patladı.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Çıkış yapılamadı.');
      setBusy(false);
    }
  };

  const climbPct = Math.min(88, Math.max(6, (mult - 1) * 18));

  return (
    <div className="space-y-4">
      <div className="relative h-64 sm:h-72 rounded-2xl bg-gradient-to-b from-[#090d28] via-[#13123a] to-[#1e1038] border border-violet-500/35 overflow-hidden flex items-center justify-center">
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.6) 1px, transparent 1px), radial-gradient(circle at 80% 35%, rgba(255,255,255,0.5) 1px, transparent 1px), radial-gradient(circle at 45% 75%, rgba(255,255,255,0.4) 1px, transparent 1px)',
            backgroundSize: '90px 90px',
          }}
        />
        <div
          className="relative z-10 text-center transition-transform duration-150"
        >
          <p
            className={`font-display text-5xl sm:text-6xl font-black font-mono-num drop-shadow ${
              phase === 'crashed'
                ? 'text-rose-400'
                : phase === 'cashed_out'
                  ? 'text-emerald-400'
                  : 'text-[#fde68a]'
            }`}
          >
            {mult.toFixed(2)}×
          </p>
          <p className="text-xs text-[#cbd5e1] mt-1 font-semibold">
            {phase === 'flying'
              ? `Olası Kazanç: ${formatMoney(bet * mult)}`
              : phase === 'crashed'
                ? 'Patladı!'
                : phase === 'cashed_out'
                  ? 'Kazanç Toplandı!'
                  : 'Fırlatmaya Hazır'}
          </p>
        </div>

        <div
          className="absolute transition-all duration-150 ease-linear"
          style={{ left: `${climbPct}%`, bottom: `${Math.min(78, 10 + climbPct * 0.8)}%` }}
        >
          <Rocket
            className={`w-10 h-10 -rotate-45 drop-shadow-[0_0_14px_rgba(245,197,66,0.7)] ${
              phase === 'crashed' ? 'text-rose-500 scale-125' : 'text-[#fde68a]'
            }`}
          />
        </div>
      </div>

      {phase === 'flying' ? (
        <button
          type="button"
          onClick={() => void handleCashout()}
          className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-emerald-400 to-emerald-600 text-[#041d11] font-black text-base cursor-pointer shadow-lg"
        >
          Durdur & Al ({formatMoney(bet * mult)})
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleLaunch()}
          className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d97706] text-[#171003] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Rocket className="w-4 h-4" />
          Roketi Fırlat ({formatMoney(bet)})
        </button>
      )}
    </div>
  );
}

// 4. Meyve Patlatma (3×3 Interactive Grid)
function FruitPopPanel({
  bet,
  busy,
  setBusy,
  setStatusMsg,
  setErrorMsg,
  ensureAuth,
  onUserChange,
}: SubPanelProps) {
  const [round, setRound] = useState<FruitPopRoundState | null>(null);

  const handleStart = async () => {
    if (!ensureAuth() || busy) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await api.miniFruitPopStart(bet);
      setRound(res.round);
      onUserChange(res.user);
      audioEngine.playWheelTick();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Tur başlatılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handlePick = async (idx: number) => {
    if (!round || round.status !== 'active' || round.revealed[idx] !== undefined || busy) return;
    setBusy(true);
    try {
      const res = await api.miniFruitPopPick(round.roundId, idx);
      setRound(res.round);
      onUserChange(res.user);
      if (res.round.status === 'busted') {
        audioEngine.playLoss();
        setStatusMsg('Bomba çıktı! Yeni tur başlatarak tekrar dene.');
      } else if (res.round.status === 'cashed_out') {
        audioEngine.playWin('mega');
        setStatusMsg(`Tüm meyveler açıldı! (+${formatMoney(res.round.payout)})`);
      } else {
        audioEngine.playChestOpen();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kare açılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleCashout = async () => {
    if (!round || round.status !== 'active' || round.safeHits === 0 || busy) return;
    setBusy(true);
    try {
      const res = await api.miniFruitPopCashout(round.roundId);
      setRound(res.round);
      onUserChange(res.user);
      audioEngine.playWin('big');
      setStatusMsg(`Ödül toplandı! ${res.round.currentMultiplier}× (+${formatMoney(res.round.payout)})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ödül alınamadı.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5 sm:space-y-4">
      <div className="rounded-2xl bg-[#0e1226] border border-white/10 p-2.5 sm:p-4 space-y-2.5 sm:space-y-4">
        <div className="flex items-center justify-between text-[11px] sm:text-xs gap-2">
          <span className="text-[#cbd5e1] truncate">
            2 bomba gizli · Her doğru meyve çarpanı artırır
          </span>
          <span className="font-mono-num font-bold text-[#fde68a] shrink-0">
            {round ? `${round.currentMultiplier.toFixed(2)}×` : '1.00×'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-2.5 max-w-[236px] sm:max-w-xs mx-auto">
          {Array.from({ length: 9 }).map((_, idx) => {
            const tile = round?.revealed[idx];
            const isBomb = tile === 'bomb';
            return (
              <button
                key={idx}
                type="button"
                disabled={!round || round.status !== 'active' || tile !== undefined || busy}
                onClick={() => void handlePick(idx)}
                className={`aspect-square rounded-xl sm:rounded-2xl border-2 flex items-center justify-center transition-transform cursor-pointer ${
                  tile
                    ? isBomb
                      ? 'bg-rose-500/20 border-rose-500/60 scale-95'
                      : 'bg-emerald-500/15 border-emerald-400/60'
                    : 'bg-gradient-to-br from-[#1f2647] to-[#12162c] border-white/15 hover:border-[#f5c542]/60 active:scale-95'
                }`}
              >
                {tile ? <FruitIcon tile={tile} /> : <Gift className="w-6 h-6 sm:w-7 sm:h-7 text-[#fde68a]/65" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1 sm:gap-1.5 justify-center">
          {(round?.multipliers ?? [1.22, 1.56, 2.08, 2.9, 4.3, 6.8, 12.0]).map((m, i) => (
            <span
              key={m}
              className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-[10px] font-mono-num font-bold ${
                round && round.safeHits === i + 1
                  ? 'bg-[#f5c542] text-[#171003]'
                  : 'bg-white/5 text-[#94a3b8]'
              }`}
            >
              {m}×
            </span>
          ))}
        </div>
      </div>

      {round && round.status === 'active' ? (
        <button
          type="button"
          disabled={round.safeHits === 0 || busy}
          onClick={() => void handleCashout()}
          className="w-full min-h-[46px] sm:min-h-[50px] rounded-2xl bg-gradient-to-r from-emerald-400 to-emerald-600 disabled:opacity-45 text-[#041d11] font-black text-sm cursor-pointer"
        >
          Ödülü Topla ({formatMoney(round.potentialPayout)})
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleStart()}
          className="w-full min-h-[46px] sm:min-h-[50px] rounded-2xl bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d97706] text-[#171003] font-black text-sm cursor-pointer"
        >
          Meyve Turu Başlat ({formatMoney(bet)})
        </button>
      )}
    </div>
  );
}

// 5. Hafıza Oyunu (6 Pairs / 12 Cards)
function MemoryPanel({
  bet,
  busy,
  setBusy,
  setStatusMsg,
  setErrorMsg,
  ensureAuth,
  onUserChange,
}: SubPanelProps) {
  const [round, setRound] = useState<MemoryRoundState | null>(null);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const lockedRef = useRef(false);

  const handleStart = async () => {
    if (!ensureAuth() || busy) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    lockedRef.current = false;
    try {
      const res = await api.miniMemoryStart(bet);
      setRound(res.round);
      onUserChange(res.user);
      audioEngine.playWheelTick();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Oyun başlatılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const finishRound = async (rId: string, finalMoves: number, won: boolean) => {
    try {
      const res = await api.miniMemoryComplete(rId, finalMoves, won);
      setRound(res.round);
      onUserChange(res.user);
      if (won && res.round.payout > 0) {
        audioEngine.playWin('big');
        setStatusMsg(
          `Tüm eşler bulundu! ${finalMoves} hamle · ${res.round.multiplier}× (+${formatMoney(res.round.payout)})`
        );
      } else {
        audioEngine.playLoss();
        setStatusMsg(`Hamle hakkı doldu (${finalMoves} hamle). Tekrar dene!`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sonuç kaydedilemedi.');
    }
  };

  const handleFlip = (idx: number) => {
    if (!round || round.status !== 'active' || lockedRef.current) return;
    if (flipped.includes(idx) || matched.includes(idx)) return;
    audioEngine.playWheelTick();
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [a, b] = nextFlipped;
      if (round.board[a] === round.board[b]) {
        const nextMatched = [...matched, a, b];
        setMatched(nextMatched);
        setFlipped([]);
        audioEngine.playChestOpen();
        if (nextMatched.length === round.board.length) {
          void finishRound(round.roundId, nextMoves, true);
        } else if (nextMoves >= round.maxMoves) {
          void finishRound(round.roundId, nextMoves, false);
        }
      } else {
        lockedRef.current = true;
        window.setTimeout(() => {
          setFlipped([]);
          lockedRef.current = false;
          if (nextMoves >= round.maxMoves) {
            void finishRound(round.roundId, nextMoves, false);
          }
        }, 620);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#0e1226] border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
          <span>6 çift sembolü en az hamleyle eşleştir</span>
          <span className="font-mono-num font-bold text-[#fde68a]">
            Hamle: {moves} / {round?.maxMoves ?? 14}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 max-w-sm mx-auto">
          {(round?.board ?? Array.from({ length: 12 }).map(() => 'star' as MemorySymbolId)).map(
            (symbol, idx) => {
              const isOpen = flipped.includes(idx) || matched.includes(idx);
              const isDone = matched.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!round || round.status !== 'active' || isOpen}
                  onClick={() => handleFlip(idx)}
                  className={`aspect-square rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer ${
                    isDone
                      ? 'bg-emerald-500/20 border-emerald-400/70'
                      : isOpen
                        ? 'bg-indigo-500/25 border-[#f5c542]'
                        : 'bg-gradient-to-br from-[#232952] to-[#131732] border-white/15 hover:border-[#f5c542]/50'
                  }`}
                >
                  {isOpen ? (
                    <MemoryIcon id={symbol} />
                  ) : (
                    <Heart className="w-5 h-5 text-white/25" />
                  )}
                </button>
              );
            }
          )}
        </div>
        <p className="text-[11px] text-center text-[#94a3b8]">
          ≤8 hamle: 3.2× · ≤10 hamle: 2.2× · ≤12 hamle: 1.5× · ≤14 hamle: 1.15×
        </p>
      </div>

      {(!round || round.status !== 'active') && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleStart()}
          className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d97706] text-[#171003] font-black text-sm cursor-pointer"
        >
          Hafıza Oyununu Başlat ({formatMoney(bet)})
        </button>
      )}
    </div>
  );
}

// 6. Şans Çarkı (12-slice CSS Conic Wheel)
function LuckyWheelPanel({
  bet,
  busy,
  setBusy,
  setStatusMsg,
  setErrorMsg,
  ensureAuth,
  onUserChange,
}: SubPanelProps) {
  const [rotation, setRotation] = useState(0);
  const [lastResult, setLastResult] = useState<LuckyWheelResult | null>(null);

  const conicGradient = useMemo(() => {
    const slice = 360 / WHEEL_SEGMENTS.length;
    const stops = WHEEL_SEGMENTS.map(
      (s, i) => `${s.color} ${(i * slice).toFixed(2)}deg ${((i + 1) * slice).toFixed(2)}deg`
    );
    return `conic-gradient(${stops.join(', ')})`;
  }, []);

  const handleSpin = async () => {
    if (!ensureAuth() || busy) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await api.miniLuckyWheelSpin(bet);
      const sliceDeg = 360 / WHEEL_SEGMENTS.length;
      const targetCenter = res.result.segmentIndex * sliceDeg + sliceDeg / 2;
      const normalized = 360 - targetCenter;
      setRotation((prev) => prev + 360 * 5 + (normalized - (prev % 360) + 360) % 360);
      audioEngine.playWheelTick();
      window.setTimeout(() => {
        setLastResult(res.result);
        onUserChange(res.user);
        setBusy(false);
        if (res.result.payout > 0) {
          audioEngine.playWin(res.result.multiplier >= 5 ? 'mega' : 'big');
          setStatusMsg(
            `Çark ${res.result.label} üzerinde durdu! (+${formatMoney(res.result.payout)})`
          );
        } else {
          audioEngine.playLoss();
          setStatusMsg(`Çark ${res.result.label} üzerinde durdu. Tekrar çevir!`);
        }
      }, 3400);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Çark çevrilemedi.');
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-[#0e1226] border border-white/10 p-5 flex flex-col items-center gap-4">
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
          {/* Pointer */}
          <div className="absolute -top-2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#fde68a] drop-shadow" />
          {/* Wheel */}
          <div
            className="w-full h-full rounded-full border-4 border-[#f5c542] shadow-[0_0_32px_rgba(245,197,66,0.28)] relative overflow-hidden"
            style={{
              background: conicGradient,
              transform: `rotate(${rotation}deg)`,
              transition: busy ? 'transform 3.3s cubic-bezier(0.16, 0.88, 0.22, 1)' : 'none',
            }}
          >
            {WHEEL_SEGMENTS.map((seg, i) => {
              const angle = i * (360 / WHEEL_SEGMENTS.length) + 15;
              return (
                <div
                  key={seg.index}
                  className="absolute inset-0 flex items-start justify-center pt-4 pointer-events-none"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <span className="text-[11px] font-black font-mono-num text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {seg.label}
                  </span>
                </div>
              );
            })}
          </div>
          {/* Hub */}
          <div className="absolute z-10 w-16 h-16 rounded-full bg-[#131731] border-4 border-[#f5c542] flex items-center justify-center shadow-xl">
            <span className="font-display font-black text-xs text-[#fde68a]">
              {lastResult ? lastResult.label : 'ÇEVİR'}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => void handleSpin()}
        className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#fde68a] via-[#f5c542] to-[#d97706] text-[#171003] font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
      >
        <RotateCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
        {busy ? 'Çark Dönüyor...' : `Şans Çarkını Çevir (${formatMoney(bet)})`}
      </button>
    </div>
  );
}
