import React, { useEffect, useRef, useState } from 'react';
import { Crown, Sparkles, Trophy, LockOpen, Package, RotateCw } from 'lucide-react';
import type {
  JackpotTierDef,
  PickBonusResult,
  SlotGameConfig,
  WheelBonusResult,
} from '../shared/types.ts';
import { audioEngine } from '../lib/audioEngine.ts';

interface BonusWheelModalProps {
  game: SlotGameConfig;
  bonus: WheelBonusResult;
  onComplete: () => void;
}

const WHEEL_COLORS = [
  '#7c3aed',
  '#b45309',
  '#0f766e',
  '#be123c',
  '#1d4ed8',
  '#a16207',
  '#6d28d9',
  '#0369a1',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function BonusWheelModal({ game, bonus, onComplete }: BonusWheelModalProps) {
  const [phase, setPhase] = useState<'ready' | 'spinning' | 'done'>('ready');
  const [rotation, setRotation] = useState(0);
  const tickTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  const count = Math.max(1, bonus.segments.length);
  const segAngle = 360 / count;

  useEffect(() => {
    return () => {
      if (tickTimerRef.current !== null) window.clearInterval(tickTimerRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (phase !== 'ready') return;
    setPhase('spinning');
    // Aim winning slice center directly beneath top pointer (0 deg)
    const sliceCenter = bonus.winningIndex * segAngle + segAngle / 2;
    const targetRotation = 360 * 6 + (360 - sliceCenter);
    setRotation(targetRotation);

    let ticks = 0;
    tickTimerRef.current = window.setInterval(() => {
      ticks += 1;
      audioEngine.playWheelTick();
      if (ticks > 18 && tickTimerRef.current !== null) {
        window.clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
    }, 160);

    finishTimerRef.current = window.setTimeout(() => {
      if (tickTimerRef.current !== null) {
        window.clearInterval(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      audioEngine.playBonus();
      setPhase('done');
    }, 3900);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className="w-full max-w-md rounded-3xl p-5 sm:p-6 border shadow-2xl text-center relative overflow-hidden"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${game.theme.primary}2c 0%, #0b0e1d 60%, #06070d 100%)`,
          borderColor: `${game.theme.primary}66`,
        }}
      >
        <div className="flex items-center justify-center gap-2 text-xs font-bold tracking-[0.2em] uppercase mb-1" style={{ color: game.theme.accent }}>
          <Sparkles className="w-4 h-4" />
          <span>{game.bonusTitle}</span>
        </div>
        <h2 className="font-display text-2xl font-extrabold text-[#fff3c4] mb-4">
          {game.name} Bonus Çarkı
        </h2>

        {/* Wheel Frame */}
        <div className="relative mx-auto w-[260px] h-[260px] sm:w-[290px] sm:h-[290px] flex items-center justify-center mb-5">
          {/* Top Pointer */}
          <div
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[22px] border-l-transparent border-r-transparent drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
            style={{ borderTopColor: '#f5c542' }}
          />

          <div
            className="w-full h-full rounded-full p-2 shadow-[0_0_40px_rgba(245,197,66,0.28)]"
            style={{
              background: `linear-gradient(135deg, ${game.theme.accent}, ${game.theme.primary}, #784f07)`,
            }}
          >
            <div
              className="w-full h-full rounded-full overflow-hidden"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition:
                  phase === 'spinning' ? 'transform 3.8s cubic-bezier(0.14, 0.85, 0.16, 1)' : 'none',
              }}
            >
              <svg viewBox="0 0 240 240" className="w-full h-full">
                {bonus.segments.map((mult, idx) => {
                  const startAngle = idx * segAngle;
                  const endAngle = startAngle + segAngle;
                  const midAngle = startAngle + segAngle / 2;
                  const labelPos = polarToCartesian(120, 120, 76, midAngle);
                  const fill = WHEEL_COLORS[idx % WHEEL_COLORS.length];
                  const isWin = phase === 'done' && idx === bonus.winningIndex;
                  return (
                    <g key={idx}>
                      <path
                        d={describeSlice(120, 120, 118, startAngle, endAngle)}
                        fill={isWin ? '#f5c542' : fill}
                        stroke="#090c16"
                        strokeWidth="2.5"
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={isWin ? '#1a1102' : '#fff8e1'}
                        fontSize="16"
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                        transform={`rotate(${midAngle}, ${labelPos.x}, ${labelPos.y})`}
                      >
                        {mult}×
                      </text>
                    </g>
                  );
                })}
                <circle cx="120" cy="120" r="24" fill="#0d1122" stroke="#f5c542" strokeWidth="4" />
                <circle cx="120" cy="120" r="8" fill="#f5c542" />
              </svg>
            </div>
          </div>
        </div>

        {phase === 'done' ? (
          <div className="space-y-3">
            <div>
              <p className="text-xs text-[#a8b0c6] uppercase tracking-wider">Çark Çarpanı: {bonus.multiplier}×</p>
              <p className="font-mono-num text-3xl font-extrabold text-[#4ade80] mt-0.5">
                +{bonus.payout.toLocaleString('tr-TR')} TL
              </p>
            </div>
            <button
              onClick={onComplete}
              className="spin-btn-3d w-full min-h-[50px] rounded-2xl font-display font-bold text-base text-[#1a1102] cursor-pointer"
              style={{ background: 'linear-gradient(180deg, #fff3b8 0%, #f5c542 50%, #c7931b 100%)' }}
            >
              Ödülü Al ve Devam Et
            </button>
          </div>
        ) : (
          <button
            onClick={handleSpin}
            disabled={phase === 'spinning'}
            className="spin-btn-3d w-full min-h-[52px] rounded-2xl font-display font-extrabold text-lg text-[#1a1102] flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer"
            style={{ background: 'linear-gradient(180deg, #fff3b8 0%, #f5c542 50%, #c7931b 100%)' }}
          >
            <RotateCw className={`w-5 h-5 ${phase === 'spinning' ? 'animate-spin' : ''}`} />
            {phase === 'spinning' ? 'Çark Dönüyor...' : 'ÇARKI ÇEVİR'}
          </button>
        )}
      </div>
    </div>
  );
}

interface TreasurePickModalProps {
  game: SlotGameConfig;
  bonus: PickBonusResult;
  onComplete: () => void;
}

export function TreasurePickModal({ game, bonus, onComplete }: TreasurePickModalProps) {
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);

  // Align the server-winning multiplier to the chest the user physically taps for fair illusion
  const displayValues = React.useMemo(() => {
    const arr = [...bonus.chests];
    if (pickedIndex === null) return arr;
    const targetVal = arr[bonus.winningIndex];
    const otherVals = arr.filter((_, i) => i !== bonus.winningIndex);
    const out: number[] = [];
    let o = 0;
    for (let i = 0; i < arr.length; i += 1) {
      if (i === pickedIndex) out.push(targetVal);
      else out.push(otherVals[o++] ?? 0);
    }
    return out;
  }, [bonus.chests, bonus.winningIndex, pickedIndex]);

  const handlePick = (idx: number) => {
    if (pickedIndex !== null) return;
    audioEngine.playChestOpen();
    setPickedIndex(idx);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className="w-full max-w-lg rounded-3xl p-5 sm:p-6 border shadow-2xl text-center"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${game.theme.primary}2c 0%, #071925 62%, #040d14 100%)`,
          borderColor: `${game.theme.primary}66`,
        }}
      >
        <div className="flex items-center justify-center gap-2 text-xs font-bold tracking-[0.2em] uppercase mb-1" style={{ color: game.theme.accent }}>
          <Sparkles className="w-4 h-4" />
          <span>{game.bonusTitle}</span>
        </div>
        <h2 className="font-display text-2xl font-extrabold text-[#fff3c4] mb-1">
          Bir Hazine Sandığı Seç!
        </h2>
        <p className="text-xs sm:text-sm text-[#cbd5e1] mb-6">
          Korsan adasının 3 gizli sandığından birine dokun ve çarpan ödülünü açığa çıkar.
        </p>

        <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-6">
          {[0, 1, 2].map((idx) => {
            const revealed = pickedIndex !== null;
            const isPicked = pickedIndex === idx;
            const mult = displayValues[idx] ?? bonus.multiplier;
            return (
              <button
                key={idx}
                onClick={() => handlePick(idx)}
                disabled={revealed}
                className={`min-h-[132px] rounded-2xl border-2 p-3 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                  isPicked
                    ? 'scale-105 bg-[#f5c542]/20 border-[#f5c542] shadow-[0_0_24px_rgba(245,197,66,0.4)]'
                    : revealed
                      ? 'bg-[#0b1f2c]/70 border-white/10 opacity-65'
                      : 'bg-[#0f293b]/90 border-[#38bdf8]/40 hover:border-[#f5c542] hover:-translate-y-1'
                }`}
              >
                {revealed ? (
                  <>
                    <LockOpen
                      className={`w-8 h-8 ${isPicked ? 'text-[#f5c542]' : 'text-[#94a3b8]'}`}
                    />
                    <span
                      className={`font-mono-num text-xl font-extrabold ${
                        isPicked ? 'text-[#fde047]' : 'text-[#cbd5e1]'
                      }`}
                    >
                      {mult}×
                    </span>
                    <span className="text-[11px] font-semibold text-[#e2e8f0]">
                      {isPicked ? 'Senin Ödülün' : 'Diğer Sandık'}
                    </span>
                  </>
                ) : (
                  <>
                    <Package className="w-10 h-10 text-[#f5c542]" />
                    <span className="font-display text-xs font-bold text-[#fff3c4]">
                      Sandık #{idx + 1}
                    </span>
                    <span className="text-[10px] text-[#7dd3fc]">Açmak için dokun</span>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {pickedIndex !== null && (
          <div className="space-y-3">
            <p className="font-mono-num text-2xl font-extrabold text-[#4ade80]">
              +{bonus.payout.toLocaleString('tr-TR')} TL ({bonus.multiplier}×)
            </p>
            <button
              onClick={onComplete}
              className="spin-btn-3d w-full min-h-[48px] rounded-2xl font-display font-bold text-base text-[#1a1102] cursor-pointer"
              style={{ background: 'linear-gradient(180deg, #fff3b8 0%, #f5c542 50%, #c7931b 100%)' }}
            >
              Hazineyi Topla
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface JackpotBannerProps {
  game: SlotGameConfig;
  tier: JackpotTierDef;
  amount: number;
  onClose: () => void;
}

export function JackpotBanner({ game, tier, amount, onClose }: JackpotBannerProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className="w-full max-w-md rounded-3xl p-6 border-2 text-center shadow-2xl animate-reel-settle"
        style={{
          background: `radial-gradient(circle at 50% 10%, ${tier.color}40 0%, #0d1020 60%, #06070d 100%)`,
          borderColor: tier.color,
          boxShadow: `0 0 60px ${tier.color}55`,
        }}
      >
        <div className="mx-auto w-16 h-16 rounded-2xl flex items-center justify-center mb-3" style={{ backgroundColor: `${tier.color}28` }}>
          {tier.id === 'grand' ? (
            <Crown className="w-9 h-9" style={{ color: tier.color }} />
          ) : (
            <Trophy className="w-9 h-9" style={{ color: tier.color }} />
          )}
        </div>
        <div className="text-xs font-bold tracking-[0.26em] uppercase" style={{ color: tier.color }}>
          {game.name} · {tier.label} JACKPOT
        </div>
        <h2 className="font-display text-3xl font-extrabold text-[#fff3c4] mt-1">
          TEBRİKLER!
        </h2>
        <p className="font-mono-num text-3xl sm:text-4xl font-extrabold text-[#4ade80] my-4">
          +{amount.toLocaleString('tr-TR')} TL
        </p>
        <button
          onClick={onClose}
          className="spin-btn-3d w-full min-h-[50px] rounded-2xl font-display font-bold text-base text-[#1a1102] cursor-pointer"
          style={{ background: 'linear-gradient(180deg, #fff3b8 0%, #f5c542 50%, #c7931b 100%)' }}
        >
          Muhteşem! Devam Et
        </button>
      </div>
    </div>
  );
}
