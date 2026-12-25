import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Coins, Layers, Sparkles, Tag, Volume2, VolumeX } from 'lucide-react';
import type { ScratchBundleResult, ScratchCardResult, SpecialGameDef, UserPublic } from '../shared/types.ts';
import { api } from '../lib/api.ts';
import { audioEngine } from '../lib/audioEngine.ts';
import { SlotGlyph } from './SlotGlyphs.tsx';

interface ScratchGameViewProps {
  game: SpecialGameDef;
  user: UserPublic | null;
  onBack: () => void;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
  sfxMuted: boolean;
  onToggleSfx: () => void;
}

const CARD_PRICES = [5, 10, 25, 50, 100];
const QTY_PRESETS = [1, 5, 10, 20, 30];

function calcBundlePricing(unitPrice: number, rawQty: number) {
  const safeUnit = Math.max(1, Math.round(unitPrice));
  const quantity = Math.min(100, Math.max(1, Math.floor(Number.isFinite(rawQty) ? rawQty : 1)));
  const grossTotal = safeUnit * quantity;
  const discountRate = quantity >= 10 ? 0.1 : 0;
  const discountAmount = Math.round(grossTotal * discountRate);
  const totalCost = Math.max(1, grossTotal - discountAmount);
  return { unitPrice: safeUnit, quantity, grossTotal, discountRate, discountAmount, totalCost };
}

export function ScratchGameView({
  game,
  user,
  onBack,
  onUserUpdated,
  onRequireAuth,
  sfxMuted,
  onToggleSfx,
}: ScratchGameViewProps) {
  const foilCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchingRef = useRef(false);
  const [bet, setBet] = useState(10);
  const [quantity, setQuantity] = useState(1);
  const [bundle, setBundle] = useState<ScratchBundleResult | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [revealedMap, setRevealedMap] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>(
    'Tekli veya 10+ (%10 indirimli) toplu kart al ve folyoyu kazı!'
  );

  const pricing = useMemo(() => calcBundlePricing(bet, quantity), [bet, quantity]);
  const cards: ScratchCardResult[] = bundle?.cards ?? [];
  const activeCard = cards[activeIndex] ?? null;
  const activeRevealed = Boolean(revealedMap[activeIndex]);
  const allRevealed = cards.length > 0 && cards.every((_, i) => revealedMap[i]);

  const drawFoil = () => {
    const canvas = foilCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (game.id === 'scratch-emerald') {
      grad.addColorStop(0, '#6ee7b7');
      grad.addColorStop(0.5, '#cbd5e1');
      grad.addColorStop(1, '#10b981');
    } else if (game.id === 'scratch-diamond') {
      grad.addColorStop(0, '#7dd3fc');
      grad.addColorStop(0.5, '#e879f9');
      grad.addColorStop(1, '#38bdf8');
    } else {
      grad.addColorStop(0, '#fde68a');
      grad.addColorStop(0.5, '#f5c542');
      grad.addColorStop(1, '#b45309');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BURAYI KAZI', w / 2, h / 2 - 4);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(
      cards.length > 1 ? `Kart ${activeIndex + 1} / ${cards.length}` : '3 aynı sembolü eşleştir!',
      w / 2,
      h / 2 + 20
    );
  };

  useEffect(() => {
    if (activeCard && !activeRevealed) {
      drawFoil();
    }
  }, [activeCard, activeRevealed, activeIndex, cards.length]);

  const handleBuy = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (busy) return;
    setBusy(true);
    setMessage(pricing.quantity > 1 ? `${pricing.quantity} adet kart hazırlanıyor...` : 'Yeni kart hazırlanıyor...');
    audioEngine.playClick();
    try {
      const res = await api.scratchPlay(game.id, bet, pricing.quantity);
      onUserUpdated(res.user);
      const nextBundle: ScratchBundleResult = res.bundle ?? {
        gameId: game.id,
        pricing,
        cards: [res.result],
        totalWin: res.result.payout,
        winningCount: res.result.won ? 1 : 0,
        netDelta: res.result.payout - pricing.totalCost,
      };
      setBundle(nextBundle);
      setActiveIndex(0);
      setRevealedMap({});
      setMessage(
        nextBundle.cards.length > 1
          ? `${nextBundle.cards.length} kart hazır! Tek tek kazı ya da "Hepsini Kazı" butonuna dokun.`
          : 'Kart hazır! Folyoyu kazı veya "Hepsini Kazı" butonuna dokun.'
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Kart alınamadı.');
    } finally {
      setBusy(false);
    }
  };

  const revealSingle = (idx: number) => {
    const target = cards[idx];
    if (!target || revealedMap[idx]) return;
    setRevealedMap((prev) => ({ ...prev, [idx]: true }));
    if (target.won) {
      audioEngine.playBonus();
      setMessage(
        `🎉 Kart ${idx + 1}: 3× ${target.matchedSymbol} eşleşti → +${target.payout.toLocaleString('tr-TR')} TL!`
      );
    } else {
      setMessage(`Kart ${idx + 1}: Bu kartta eşleşme çıkmadı.`);
    }
  };

  const revealAll = () => {
    if (!bundle || allRevealed) return;
    const next: Record<number, boolean> = {};
    for (let i = 0; i < bundle.cards.length; i += 1) next[i] = true;
    setRevealedMap(next);
    if (bundle.totalWin > 0) {
      audioEngine.playBonus();
      setMessage(
        `🎉 ${bundle.winningCount}/${bundle.cards.length} kazanan kart! Toplam kazanç: +${bundle.totalWin.toLocaleString('tr-TR')} TL (Net: ${bundle.netDelta >= 0 ? '+' : ''}${bundle.netDelta.toLocaleString('tr-TR')} TL)`
      );
    } else {
      setMessage(`${bundle.cards.length} kartın tamamı açıldı. Bu destede eşleşme çıkmadı.`);
    }
  };

  const scratchAt = (clientX: number, clientY: number) => {
    if (!activeCard || activeRevealed) return;
    const canvas = foilCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.fill();

    if (Math.random() < 0.16) {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 16 * 4;
      const total = data.length / step;
      for (let i = 3; i < data.length; i += step) {
        if (data[i] === 0) cleared += 1;
      }
      if (cleared / total > 0.46) {
        revealSingle(activeIndex);
      }
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-12">
      <div className="flex items-center justify-between gap-2 sm:gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-3 sm:px-3.5 rounded-xl bg-[#0e1428] border border-white/15 hover:border-[#f5c542]/60 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          Lobiye Dön
        </button>

        <div className="text-center min-w-0 px-1">
          <h1 className="font-display text-base sm:text-2xl font-extrabold text-gold-gradient leading-tight py-0.5 truncate">
            {game.name}
          </h1>
          <p className="text-[11px] sm:text-xs text-[#94a3b8] leading-snug">
            Kazı Kazan · 10+ Kartta %10 İndirim
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSfx}
          aria-label={sfxMuted ? 'Sesi aç' : 'Sesi kapat'}
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0e1428] border border-white/15 flex items-center justify-center text-[#fde68a] shrink-0 cursor-pointer"
        >
          {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      <div className="rounded-3xl bg-[#0d1327] border border-[#f5c542]/30 p-4 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-4">
          <p className="text-xs sm:text-sm text-[#e2e8f0]">{message}</p>
          <div className="px-3 py-1.5 rounded-xl bg-[#080b16] border border-[#f5c542]/40 text-xs font-mono-num font-bold text-[#f5c542] flex items-center gap-1.5 shrink-0">
            <Coins className="w-4 h-4" />
            {user ? `${user.chips.toLocaleString('tr-TR')} TL` : 'Giriş Yap'}
          </div>
        </div>

        {/* Card Scratch Surface */}
        <div className="relative rounded-2xl overflow-hidden border-2 border-[#f5c542]/45 bg-[#121936] aspect-[4/3] max-w-md mx-auto select-none">
          {activeCard ? (
            <div className="grid grid-cols-3 gap-2 p-3 w-full h-full">
              {activeCard.cells.map((cell, i) => (
                <div
                  key={i}
                  className={`rounded-xl border flex flex-col items-center justify-center p-2 transition ${
                    activeRevealed && cell.matched
                      ? 'bg-[#f5c542]/20 border-[#f5c542] scale-[1.03]'
                      : 'bg-[#0b1024] border-white/10'
                  }`}
                >
                  <SlotGlyph
                    glyph={cell.symbol}
                    color={cell.matched && activeRevealed ? '#f5c542' : '#cbd5e1'}
                    accent="#fde68a"
                    className="w-8 h-8 sm:w-10 sm:h-10 mb-1"
                  />
                  <span className="text-[10px] sm:text-xs font-bold text-white truncate max-w-full">
                    {cell.label}
                  </span>
                  <span className="text-[10px] font-mono-num text-[#f5c542]">x{cell.multiplier}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="relative w-full h-full flex flex-col items-center justify-center text-center p-6">
              <img
                src={game.coverImage}
                alt={game.name}
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
              <div className="relative z-10">
                <Sparkles className="w-10 h-10 text-[#f5c542] mx-auto mb-2" />
                <p className="font-display text-xl font-bold text-white">{game.name}</p>
                <p className="text-xs text-[#fde68a] mt-1">{game.tagline}</p>
              </div>
            </div>
          )}

          {activeCard && !activeRevealed && (
            <canvas
              ref={foilCanvasRef}
              width={400}
              height={300}
              onPointerDown={(e) => {
                scratchingRef.current = true;
                scratchAt(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (scratchingRef.current) scratchAt(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                scratchingRef.current = false;
              }}
              onPointerLeave={() => {
                scratchingRef.current = false;
              }}
              className="absolute inset-0 w-full h-full cursor-pointer touch-none"
            />
          )}
        </div>

        {/* Bundle Summary & Mini Grid when buying multiple cards */}
        {bundle && bundle.cards.length > 1 && (
          <div className="mt-4 rounded-2xl bg-[#080b16] border border-white/10 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs">
              <span className="text-[#cbd5e1] flex items-center gap-1.5 font-semibold">
                <Layers className="w-3.5 h-3.5 text-[#f5c542]" />
                Kart Destesi ({bundle.cards.length} Adet)
              </span>
              {allRevealed ? (
                <span
                  className={`font-mono-num font-bold ${
                    bundle.netDelta >= 0 ? 'text-[#4ade80]' : 'text-[#fb7185]'
                  }`}
                >
                  {bundle.winningCount} kazanan · +{bundle.totalWin.toLocaleString('tr-TR')} TL
                </span>
              ) : (
                <span className="text-[#94a3b8]">
                  Açılan: {Object.keys(revealedMap).length}/{bundle.cards.length}
                </span>
              )}
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 max-h-36 overflow-y-auto pr-1">
              {bundle.cards.map((c, idx) => {
                const isOpen = Boolean(revealedMap[idx]);
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`min-h-[38px] rounded-lg border text-[10px] font-mono-num font-bold flex flex-col items-center justify-center transition cursor-pointer ${
                      isSelected ? 'ring-2 ring-[#f5c542] ' : ''
                    }${
                      !isOpen
                        ? 'bg-[#1e293b] border-white/15 text-[#fde68a]'
                        : c.won
                          ? 'bg-[#16a34a]/25 border-[#4ade80]/60 text-[#bbf7d0]'
                          : 'bg-[#0f172a] border-white/10 text-[#64748b]'
                    }`}
                  >
                    <span>#{idx + 1}</span>
                    <span>{isOpen ? (c.won ? `+${c.payout}` : '—') : 'Kazı'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Card Unit Price Selector */}
        <div className="mt-5">
          <p className="text-center text-[11px] font-medium text-[#94a3b8] mb-2">Kart Fiyatı</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {CARD_PRICES.map((v) => (
              <button
                key={v}
                type="button"
                disabled={busy}
                onClick={() => setBet(v)}
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-mono-num font-bold cursor-pointer ${
                  bet === v
                    ? 'bg-[#f5c542] text-[#171003] border-[#fde68a]'
                    : 'bg-[#080b16] text-[#cbd5e1] border-white/10 hover:border-white/30'
                }`}
              >
                {v} TL
              </button>
            ))}
          </div>
        </div>

        {/* Bulk Quantity Selector (10+ gets 10% discount) */}
        <div className="mt-4">
          <p className="text-center text-[11px] font-medium text-[#94a3b8] mb-2">
            Kart Adedi <span className="text-[#4ade80] font-semibold">(10+ adet %10 indirimli)</span>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {QTY_PRESETS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => setQuantity(q)}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-mono-num font-bold cursor-pointer ${
                  quantity === q
                    ? 'bg-[#7c3aed] text-white border-[#c4b5fd]'
                    : 'bg-[#080b16] text-[#cbd5e1] border-white/10 hover:border-white/30'
                }`}
              >
                {q} {q >= 10 ? '(-%10)' : 'Adet'}
              </button>
            ))}
            <div className="flex items-center gap-1.5 bg-[#080b16] border border-white/15 rounded-xl px-2.5 min-h-[38px]">
              <span className="text-[10px] text-[#94a3b8]">Özel:</span>
              <input
                type="number"
                aria-label="Özel kart adedi"
                min={1}
                max={100}
                value={quantity}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setQuantity(Number.isFinite(n) ? Math.min(100, Math.max(1, Math.floor(n))) : 1);
                }}
                className="w-12 bg-transparent text-xs font-mono-num font-bold text-white text-center outline-none"
              />
            </div>
          </div>
        </div>

        {/* Live Discount Readout */}
        <div className="mt-4 max-w-md mx-auto rounded-2xl bg-[#080b16] border border-[#f5c542]/25 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#cbd5e1]">
            <Tag className="w-4 h-4 text-[#4ade80] shrink-0" />
            <span>
              <strong className="font-mono-num text-white">{pricing.quantity}</strong> ×{' '}
              <strong className="font-mono-num text-white">{pricing.unitPrice} TL</strong>
              {pricing.discountAmount > 0 && (
                <span className="ml-1.5 text-[#4ade80] font-semibold">
                  (%10 indirim: -{pricing.discountAmount.toLocaleString('tr-TR')} TL)
                </span>
              )}
            </span>
          </div>
          <div className="text-right font-mono-num shrink-0">
            {pricing.discountAmount > 0 && (
              <span className="text-[11px] text-[#64748b] line-through mr-1.5">
                {pricing.grossTotal.toLocaleString('tr-TR')} TL
              </span>
            )}
            <span className="text-sm font-extrabold text-[#f5c542]">
              {pricing.totalCost.toLocaleString('tr-TR')} TL
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBuy()}
            className="flex-1 min-h-[48px] rounded-2xl bg-gradient-to-r from-[#fde68a] to-[#f5c542] text-[#171003] font-display font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {busy
              ? 'Hazırlanıyor...'
              : `${pricing.quantity} Kart Al (${pricing.totalCost.toLocaleString('tr-TR')} TL)`}
          </button>
          {bundle && !allRevealed && (
            <button
              type="button"
              onClick={revealAll}
              className="min-h-[48px] px-5 rounded-2xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white font-semibold text-sm cursor-pointer whitespace-nowrap"
            >
              Hepsini Kazı
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
