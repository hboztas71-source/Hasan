import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Coins, Flame, Play, RotateCw, ShieldAlert, Target, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { ArrowShotResult, ChickenRoundState, SpecialGameDef, TwistSpinResult, UserPublic } from '../shared/types.ts';
import { api } from '../lib/api.ts';
import { audioEngine } from '../lib/audioEngine.ts';

interface ArcadeGameViewProps {
  game: SpecialGameDef;
  user: UserPublic | null;
  onBack: () => void;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
  sfxMuted: boolean;
  onToggleSfx: () => void;
}

const BET_OPTIONS = [1, 5, 10, 25, 50, 100];

const TWIST_COLORS = ['#334155', '#0ea5e9', '#10b981', '#22c55e', '#334155', '#a855f7', '#ec4899', '#f5c542'];
const TWIST_LABELS = ['0x', '0.5x', '1.2x', '2x', '0x', '5x', '10x', '25x'];

const ARCADE_COINS = Array.from({ length: 16 }, (_, idx) => {
  const angle = (idx / 16) * Math.PI * 2;
  const dist = 68 + (idx % 4) * 34;
  return {
    id: idx,
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist - 24)}px`,
    rot: `${(idx % 2 === 0 ? 1 : -1) * (150 + idx * 18)}deg`,
    delay: `${(idx % 5) * 0.04}s`,
    dur: `${0.95 + (idx % 3) * 0.2}s`,
  };
});

export function ArcadeGameView({
  game,
  user,
  onBack,
  onUserUpdated,
  onRequireAuth,
  sfxMuted,
  onToggleSfx,
}: ArcadeGameViewProps) {
  const [bet, setBet] = useState(10);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Chicken Road state
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [chickenRound, setChickenRound] = useState<ChickenRoundState | null>(null);
  const [hopAnimStep, setHopAnimStep] = useState<number>(0);
  const [crashShake, setCrashShake] = useState(false);

  // Forest Arrow state
  const [lastArrow, setLastArrow] = useState<ArrowShotResult | null>(null);
  const [arrowFlying, setArrowFlying] = useState(false);
  const [targetHitKey, setTargetHitKey] = useState(0);

  // Twist state
  const [wheelAngle, setWheelAngle] = useState(0);
  const [twistSpinning, setTwistSpinning] = useState(false);
  const [lastTwist, setLastTwist] = useState<TwistSpinResult | null>(null);

  // Shared win glow / coin burst
  const [winBurstKey, setWinBurstKey] = useState(0);
  const [showWinBurst, setShowWinBurst] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const triggerWinBurst = () => {
    setWinBurstKey((k) => k + 1);
    setShowWinBurst(true);
    const tid = window.setTimeout(() => setShowWinBurst(false), 1850);
    timersRef.current.push(tid);
  };

  const ensureAuth = () => {
    if (!user) {
      onRequireAuth();
      return false;
    }
    return true;
  };

  // ---------- Chicken Road Actions ----------
  const handleChickenStart = async () => {
    if (!ensureAuth() || busy) return;
    setBusy(true);
    setMessage(null);
    audioEngine.playClick();
    try {
      const res = await api.chickenStart(bet, difficulty);
      onUserUpdated(res.user);
      setChickenRound(res.round);
      setMessage('Tavuğu güvenli taşlara zıplat! İstediğin an Bozdur.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Oyun başlatılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleChickenStep = async () => {
    if (!chickenRound || chickenRound.status !== 'active' || busy) return;
    setBusy(true);
    try {
      const res = await api.chickenStep(chickenRound.roundId);
      onUserUpdated(res.user);
      setChickenRound(res.round);
      if (!res.safe) {
        setCrashShake(true);
        const tid = window.setTimeout(() => setCrashShake(false), 420);
        timersRef.current.push(tid);
        setMessage('🔥 Alev tuzağı! Bu tur kaybedildi.');
      } else if (res.round.status === 'cashed_out') {
        setHopAnimStep(res.round.step);
        audioEngine.playBonus();
        triggerWinBurst();
        setMessage(`🏆 Tüm yolu geçtin! +${res.round.payout.toLocaleString('tr-TR')} TL kazandın!`);
      } else {
        setHopAnimStep(res.round.step);
        audioEngine.playWin();
        setMessage(`Güvenli adım! Şu anki çarpan: ${res.round.currentMultiplier}×`);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Adım atılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleChickenCashout = async () => {
    if (!chickenRound || chickenRound.status !== 'active' || chickenRound.step < 1 || busy) return;
    setBusy(true);
    try {
      const res = await api.chickenCashout(chickenRound.roundId);
      onUserUpdated(res.user);
      setChickenRound(res.round);
      audioEngine.playBonus();
      triggerWinBurst();
      setMessage(`💰 Kazanç alındı: +${res.round.payout.toLocaleString('tr-TR')} TL!`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Bozdurma başarısız oldu.');
    } finally {
      setBusy(false);
    }
  };

  // ---------- Forest Arrow Action ----------
  const handleArrowShoot = async () => {
    if (!ensureAuth() || busy) return;
    setBusy(true);
    setArrowFlying(true);
    setMessage(null);
    audioEngine.playClick();
    try {
      const res = await api.arrowShoot(bet);
      const tid = window.setTimeout(() => {
        onUserUpdated(res.user);
        setLastArrow(res.result);
        setArrowFlying(false);
        setTargetHitKey((k) => k + 1);
        setBusy(false);
        if (res.result.payout > 0) {
          audioEngine.playWin();
          triggerWinBurst();
          setMessage(`🎯 ${res.result.label} isabet! +${res.result.payout.toLocaleString('tr-TR')} TL`);
        } else {
          setMessage('Ok hedef dışına düştü. Tekrar atış yap!');
        }
      }, 420);
      timersRef.current.push(tid);
    } catch (err) {
      setArrowFlying(false);
      setBusy(false);
      setMessage(err instanceof Error ? err.message : 'Atış başarısız.');
    }
  };

  // ---------- Twist Wheel Action ----------
  const handleTwistSpin = async () => {
    if (!ensureAuth() || busy) return;
    setBusy(true);
    setTwistSpinning(true);
    setMessage(null);
    audioEngine.playClick();
    try {
      const res = await api.twistSpin(bet);
      const segSize = 360 / 8;
      const targetAngle = 360 - (res.result.segmentIndex * segSize + segSize / 2);
      setWheelAngle((prev) => prev + 360 * 7 + ((targetAngle - (prev % 360) + 360) % 360));
      const tid = window.setTimeout(() => {
        onUserUpdated(res.user);
        setLastTwist(res.result);
        setTwistSpinning(false);
        setBusy(false);
        if (res.result.payout > 0) {
          if (res.result.multiplier >= 5) audioEngine.playBonus();
          else audioEngine.playWin();
          triggerWinBurst();
          setMessage(`⚡ Twist ${res.result.label}! +${res.result.payout.toLocaleString('tr-TR')} TL`);
        } else {
          setMessage('Bu dönüşte 0x geldi. Bir daha çevir!');
        }
      }, 3300);
      timersRef.current.push(tid);
    } catch (err) {
      setTwistSpinning(false);
      setBusy(false);
      setMessage(err instanceof Error ? err.message : 'Dönüş başarısız.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-12">
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#0e1428] border border-white/15 hover:border-[#f5c542]/60 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Lobiye Dön
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-lg sm:text-2xl font-extrabold text-gold-gradient truncate">
            {game.name}
          </h1>
          <p className="text-xs text-[#94a3b8]">Arcade · Hem eğlen hem kazan</p>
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

      {/* Main Stage */}
      <div
        className={`rounded-3xl bg-[#0d1327] border border-white/12 p-4 sm:p-7 shadow-2xl overflow-hidden relative ${
          crashShake ? 'animate-cabinet-shake' : ''
        } ${showWinBurst ? 'animate-table-win-glow' : ''}`}
      >
        {showWinBurst && (
          <div key={winBurstKey} className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden">
            {ARCADE_COINS.map((c) => (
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
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div className="text-xs sm:text-sm text-[#e2e8f0] font-medium">
            {message || game.tagline}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#080b16] border border-[#f5c542]/40 text-xs sm:text-sm font-mono-num font-bold text-[#f5c542] flex items-center gap-1.5">
            <Coins className="w-4 h-4" />
            {user ? `${user.chips.toLocaleString('tr-TR')} TL` : 'Giriş Yap'}
          </div>
        </div>

        {game.kind === 'chicken' && (
          <div>
            {/* Difficulty Selector */}
            <div className="flex items-center gap-2 mb-5">
              {(
                [
                  { id: 'easy', label: 'Kolay' },
                  { id: 'medium', label: 'Orta' },
                  { id: 'hard', label: 'Zor' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  disabled={chickenRound?.status === 'active'}
                  onClick={() => setDifficulty(d.id)}
                  className={`min-h-[38px] px-4 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
                    difficulty === d.id
                      ? 'bg-[#f43f5e] text-white border-[#fda4af]'
                      : 'bg-[#080b16] text-[#cbd5e1] border-white/10'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            {/* Stepping Stones Road */}
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 mb-6">
              {(chickenRound?.multipliers ?? [1.45, 2.1, 3.05, 4.45, 6.6, 9.8, 15, 23, 35, 55]).map((mult, idx) => {
                const stepNum = idx + 1;
                const passed = chickenRound && chickenRound.step >= stepNum;
                const crashedHere = chickenRound && chickenRound.status === 'crashed' && chickenRound.step + 1 === stepNum;
                const isNext = chickenRound && chickenRound.status === 'active' && chickenRound.step + 1 === stepNum;

                const isLatestChicken = passed && chickenRound.step === stepNum && hopAnimStep === stepNum;

                return (
                  <div
                    key={stepNum}
                    className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center p-1 transition relative overflow-hidden ${
                      crashedHere
                        ? 'bg-[#7f1d1d] border-[#ef4444] animate-flame-trap'
                        : passed
                          ? 'bg-[#065f46] border-[#34d399]'
                          : isNext
                            ? 'bg-[#3b1c5a] border-[#f5c542] shadow-[0_0_18px_rgba(245,197,66,0.35)] animate-bulb'
                            : 'bg-[#141a33] border-white/10'
                    }`}
                  >
                    <span
                      key={isLatestChicken ? `hop-${stepNum}-${hopAnimStep}` : undefined}
                      className={`text-lg sm:text-xl leading-none mb-1 ${
                        isLatestChicken ? 'animate-chicken-hop' : ''
                      }`}
                    >
                      {crashedHere ? '🔥' : passed ? '🐔' : isNext ? '⭐' : '🪨'}
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-mono-num font-bold text-white">
                      {mult}×
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              {!chickenRound || chickenRound.status !== 'active' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleChickenStart()}
                  className="flex-1 min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-[#fde68a] to-[#f5c542] text-[#171003] font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Başlat ({bet} TL)
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleChickenStep()}
                    className="flex-1 min-h-[52px] px-6 rounded-2xl bg-[#f43f5e] hover:bg-[#e11d48] text-white font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Flame className="w-4 h-4" />
                    İleri Zıpla (Adım {chickenRound.step + 1})
                  </button>
                  <button
                    type="button"
                    disabled={busy || chickenRound.step < 1}
                    onClick={() => void handleChickenCashout()}
                    className="flex-1 min-h-[52px] px-6 rounded-2xl bg-[#10b981] hover:bg-[#059669] text-[#022c22] font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Trophy className="w-4 h-4" />
                    Bozdur ({chickenRound.potentialPayout} TL)
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {game.kind === 'arrow' && (
          <div className="flex flex-col items-center">
            <div
              key={targetHitKey}
              className={`relative w-64 h-64 sm:w-72 sm:h-72 rounded-full flex items-center justify-center mb-6 shadow-2xl border-4 border-[#14532d] ${
                targetHitKey > 0 && !arrowFlying ? 'animate-target-impact' : ''
              }`}
              style={{
                background: 'radial-gradient(circle, #fde047 0%, #fde047 11%, #ef4444 12%, #ef4444 26%, #3b82f6 27%, #3b82f6 44%, #f8fafc 45%, #f8fafc 64%, #334155 65%, #334155 100%)',
              }}
            >
              <div className="text-center font-mono-num font-black text-[#171003] text-xs">x50</div>
              <span className="absolute top-5 text-[10px] font-bold text-white">x0</span>
              <span className="absolute top-12 text-[10px] font-bold text-[#0f172a]">x0.5</span>
              <span className="absolute top-[74px] text-[10px] font-bold text-white">x1.5</span>
              <span className="absolute top-[98px] text-[10px] font-bold text-white">x3</span>

              {/* Expanding impact ripple on hit */}
              {targetHitKey > 0 && !arrowFlying && (
                <div className="pointer-events-none absolute w-14 h-14 rounded-full border-4 border-[#fde047] animate-ripple-expand" />
              )}

              {/* Parabolic arrow flight & stuck arrow graphic */}
              {(arrowFlying || lastArrow) && (
                <div
                  key={`arr-${targetHitKey}-${arrowFlying ? 'fly' : 'hit'}`}
                  className="pointer-events-none absolute z-20 animate-arrow-flight"
                  style={{
                    top:
                      arrowFlying || !lastArrow
                        ? '42%'
                        : lastArrow.multiplier >= 10
                          ? '44%'
                          : lastArrow.multiplier >= 3
                            ? '34%'
                            : lastArrow.multiplier >= 1
                              ? '24%'
                              : '14%',
                    left: arrowFlying ? '46%' : '50%',
                  }}
                >
                  <svg width="78" height="18" viewBox="0 0 78 18" className="drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]">
                    <line x1="6" y1="9" x2="66" y2="9" stroke="#f8fafc" strokeWidth="3.5" strokeLinecap="round" />
                    <polygon points="74,9 60,3 60,15" fill="#fde047" />
                    <polygon points="10,9 2,2 18,4" fill="#ef4444" />
                    <polygon points="10,9 2,16 18,14" fill="#ef4444" />
                  </svg>
                </div>
              )}

              {lastArrow && !arrowFlying && (
                <div className="absolute -bottom-3 px-4 py-1.5 rounded-xl bg-[#0e1428] border border-[#f5c542] text-xs font-bold text-[#fde68a] shadow-xl animate-win-banner-pop z-30">
                  Son Atış: {lastArrow.label} ({lastArrow.payout} TL)
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleArrowShoot()}
              className="w-full sm:w-72 min-h-[52px] rounded-2xl bg-gradient-to-r from-[#a3e635] to-[#16a34a] text-[#052e16] font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg hover:brightness-105"
            >
              <Target className="w-5 h-5" />
              {busy ? 'Ok uçuyor...' : `Ok Fırlat (${bet} TL)`}
            </button>
          </div>
        )}

        {game.kind === 'twist' && (
          <div className="flex flex-col items-center">
            <div className="relative w-64 h-64 sm:w-72 sm:h-72 mb-6">
              {/* Outer LED marquee ring */}
              <div className="pointer-events-none absolute -inset-2 rounded-full border-2 border-[#e879f9]/35">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    className="absolute w-2 h-2 rounded-full bg-[#fde047] animate-bulb"
                    style={{
                      left: `${50 + Math.cos((i / 12) * Math.PI * 2) * 49}%`,
                      top: `${50 + Math.sin((i / 12) * Math.PI * 2) * 49}%`,
                      transform: 'translate(-50%, -50%)',
                      animationDelay: `${i * (twistSpinning ? 0.04 : 0.14)}s`,
                      animationDuration: twistSpinning ? '0.35s' : '1.2s',
                    }}
                  />
                ))}
              </div>
              {/* Top Mechanical Flapper Pointer */}
              <div
                className={`w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-[#fde047] absolute -top-2 left-1/2 z-20 drop-shadow-lg ${
                  twistSpinning ? 'animate-flapper-tick' : '-translate-x-1/2'
                }`}
              />
              <div
                className="w-full h-full rounded-full border-4 border-[#e879f9]/75 shadow-[0_0_46px_rgba(232,121,249,0.42)] relative overflow-hidden"
                style={{
                  transform: `rotate(${wheelAngle}deg)`,
                  transition: twistSpinning
                    ? 'transform 3.25s cubic-bezier(0.10, 0.90, 0.16, 1)'
                    : 'none',
                  background: `conic-gradient(${TWIST_COLORS.map((c, i) => `${c} ${i * 45}deg ${(i + 1) * 45}deg`).join(', ')})`,
                }}
              >
                {TWIST_LABELS.map((lbl, idx) => {
                  const deg = idx * 45 + 22.5;
                  return (
                    <span
                      key={`${lbl}-${idx}`}
                      className="absolute left-1/2 top-1/2 text-xs font-mono-num font-black text-white drop-shadow"
                      style={{
                        transform: `translate(-50%, -50%) rotate(${deg}deg) translateY(-88px)`,
                      }}
                    >
                      {lbl}
                    </span>
                  );
                })}
                {/* Brass segment pegs */}
                {TWIST_LABELS.map((_, idx) => (
                  <span
                    key={`peg-${idx}`}
                    className="absolute left-1/2 top-1/2 w-2 h-2 rounded-full bg-[#fef3c7] shadow"
                    style={{
                      transform: `translate(-50%, -50%) rotate(${idx * 45}deg) translateY(-124px)`,
                    }}
                  />
                ))}
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  key={lastTwist && !twistSpinning ? `tw-${winBurstKey}-${lastTwist.label}` : 'idle'}
                  className={`w-20 h-20 rounded-full bg-gradient-to-br from-[#fb923c] via-[#ef4444] to-[#9333ea] border-4 border-[#0d1327] flex items-center justify-center text-white font-mono-num font-black text-sm shadow-xl ${
                    lastTwist && !twistSpinning ? 'animate-win-banner-pop' : ''
                  }`}
                >
                  {lastTwist ? lastTwist.label : 'TWIST'}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleTwistSpin()}
              className="w-full sm:w-72 min-h-[52px] rounded-2xl bg-gradient-to-r from-[#e879f9] via-[#a855f7] to-[#38bdf8] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg hover:brightness-105"
            >
              <RotateCw className={`w-5 h-5 ${busy ? 'animate-spin' : ''}`} />
              {busy ? 'Çark Dönüyor...' : `Çevir (${bet} TL)`}
            </button>
          </div>
        )}

        {/* Bet Selector Footer */}
        <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-[#94a3b8]">Bahis:</span>
            {BET_OPTIONS.map((v) => (
              <button
                key={v}
                type="button"
                disabled={busy || chickenRound?.status === 'active'}
                onClick={() => setBet(v)}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-mono-num font-bold cursor-pointer disabled:opacity-50 ${
                  bet === v
                    ? 'bg-[#f5c542] text-[#171003] border-[#fde68a]'
                    : 'bg-[#080b16] text-[#cbd5e1] border-white/10'
                }`}
              >
                {v} TL
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#94a3b8] flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-[#f5c542]" />
            Sonuçlar sunucu tarafında güvenli olarak üretilir.
          </p>
        </div>
      </div>
    </div>
  );
}
