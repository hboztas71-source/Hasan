import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Music,
  Maximize2,
  Minimize2,
  Heart,
  Info,
  X,
  Play,
  Square,
  Gift,
  History,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Flame,
  Trophy,
} from 'lucide-react';
import {
  BET_OPTIONS,
  PAYLINES_3X3,
  PAYLINES_5X3,
  PAYLINES_5X4,
  SLOT_GAMES,
} from '../shared/gamesCatalog.ts';
import type {
  SpinRecord,
  SlotGameConfig,
  SystemSettings,
  UserPublic,
} from '../shared/types.ts';
import { ApiError, api } from '../lib/api.ts';
import { audioEngine } from '../lib/audioEngine.ts';
import { SlotGlyph } from './SlotGlyphs.tsx';
import { CabinetOrnamentHeader, GameWorldBackdrop } from './GameWorlds.tsx';
import { BonusWheelModal, JackpotBanner, TreasurePickModal } from './BonusOverlays.tsx';

interface SlotMachineViewProps {
  game: SlotGameConfig;
  user: UserPublic | null;
  settings: SystemSettings;
  isGameActive: boolean;
  onBack: () => void;
  onSelectGame: (gameId: string) => void;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
  onToggleFavorite: (gameId: string) => void;
  onClaimDailyBonus: () => Promise<void>;
  sfxMuted: boolean;
  musicMuted: boolean;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
}

const LINE_COLORS = [
  '#f5c542',
  '#e879f9',
  '#38bdf8',
  '#34d399',
  '#fb7185',
  '#fb923c',
  '#a78bfa',
  '#facc15',
  '#2dd4bf',
  '#f43f5e',
];

function buildInitialGrid(game: SlotGameConfig): string[][] {
  const syms = game.symbols;
  return Array.from({ length: game.grid.cols }, (_, r) =>
    Array.from({ length: game.grid.rows }, (_, row) => syms[(r * 2 + row) % syms.length].id)
  );
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 > 175;
}

function getPaylinesForGame(game: SlotGameConfig): number[][] {
  if (game.mechanic === 'classic-3x3') return PAYLINES_3X3;
  if (game.mechanic === 'paylines') {
    return game.grid.rows === 4 ? PAYLINES_5X4 : PAYLINES_5X3;
  }
  return [];
}

function getSpinClass(style: SlotGameConfig['spinAnimation']): string {
  switch (style) {
    case 'energy-flip':
      return 'animate-spin-flip flex flex-col';
    case 'warp-zoom':
      return 'animate-spin-warp flex flex-col';
    case 'flame-slam':
      return 'animate-spin-flame flex flex-col';
    default:
      return 'animate-reel-spin flex flex-col';
  }
}

export function SlotMachineView({
  game,
  user,
  settings,
  isGameActive,
  onBack,
  onSelectGame,
  onUserUpdated,
  onRequireAuth,
  onToggleFavorite,
  onClaimDailyBonus,
  sfxMuted,
  musicMuted,
  onToggleSfx,
  onToggleMusic,
}: SlotMachineViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cols = game.grid.cols;
  const rows = game.grid.rows;
  const symbolMap = useMemo(() => new Map(game.symbols.map((s) => [s.id, s])), [game]);
  const lightReel = useMemo(() => isLightHex(game.theme.reelBg), [game.theme.reelBg]);
  const activePaylines = useMemo(() => getPaylinesForGame(game), [game]);

  const allowedBets = useMemo(
    () => BET_OPTIONS.filter((b) => b >= settings.minBet && b <= settings.maxBet),
    [settings.minBet, settings.maxBet]
  );

  const [bet, setBet] = useState<number>(() => {
    return allowedBets.includes(10) ? 10 : allowedBets[0] ?? settings.minBet;
  });
  const [grid, setGrid] = useState<string[][]>(() => buildInitialGrid(game));
  const [spinningReels, setSpinningReels] = useState<boolean[]>(() => Array(cols).fill(false));
  const [settledReels, setSettledReels] = useState<boolean[]>(() => Array(cols).fill(false));
  const [isSpinning, setIsSpinning] = useState(false);
  const [lastSpin, setLastSpin] = useState<SpinRecord | null>(null);
  const [lossShake, setLossShake] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [insufficientAlert, setInsufficientAlert] = useState(false);
  const [showPaytable, setShowPaytable] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<SpinRecord[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const [autoRemaining, setAutoRemaining] = useState(0);
  const [autoChoice, setAutoChoice] = useState(10);
  const [showParticles, setShowParticles] = useState(false);
  const [bonusBusy, setBonusBusy] = useState(false);
  const [reelFlashes, setReelFlashes] = useState<boolean[]>(() => Array(cols).fill(false));
  const [anticipation, setAnticipation] = useState(false);
  const [displayWin, setDisplayWin] = useState(0);

  // Differentiated mechanic states
  const [cascadeWinning, setCascadeWinning] = useState<Set<string>>(new Set());
  const [cascadeDropping, setCascadeDropping] = useState(false);
  const [activeMultiplier, setActiveMultiplier] = useState<number>(1);
  const [activeCellMults, setActiveCellMults] = useState<Map<string, number>>(new Map());
  const [activeCascadeWave, setActiveCascadeWave] = useState<number>(0);
  const [activeExpandedReels, setActiveExpandedReels] = useState<Set<number>>(new Set());
  const [activeWildOverlays, setActiveWildOverlays] = useState<Set<string>>(new Set());
  const [pendingBonusSpin, setPendingBonusSpin] = useState<SpinRecord | null>(null);
  const [pendingJackpotSpin, setPendingJackpotSpin] = useState<SpinRecord | null>(null);

  const timersRef = useRef<number[]>([]);
  const autoStopRef = useRef(false);
  const mountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  // Reset cabinet state cleanly when switching games
  useEffect(() => {
    mountedRef.current = true;
    clearTimers();
    autoStopRef.current = true;
    setAutoRemaining(0);
    setIsSpinning(false);
    setSpinningReels(Array(game.grid.cols).fill(false));
    setSettledReels(Array(game.grid.cols).fill(false));
    setGrid(buildInitialGrid(game));
    setLastSpin(null);
    setErrorMsg(null);
    setInsufficientAlert(false);
    setShowParticles(false);
    setReelFlashes(Array(game.grid.cols).fill(false));
    setAnticipation(false);
    setDisplayWin(0);
    setCascadeWinning(new Set());
    setCascadeDropping(false);
    setActiveMultiplier(1);
    setActiveCellMults(new Map());
    setActiveCascadeWave(0);
    setActiveExpandedReels(new Set());
    setActiveWildOverlays(new Set());
    setPendingBonusSpin(null);
    setPendingJackpotSpin(null);
    audioEngine.startMusic(game.audio);

    return () => {
      mountedRef.current = false;
      clearTimers();
      audioEngine.stopMusic();
    };
  }, [game, clearTimers]);

  useEffect(() => {
    if (allowedBets.length > 0 && !allowedBets.includes(bet)) {
      setBet(allowedBets[0]);
    }
  }, [allowedBets, bet]);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }
    let cancelled = false;
    api
      .getSpins(game.id)
      .then((res) => {
        if (!cancelled) setHistory(res.spins.slice(0, 15));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user, game.id]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    audioEngine.playClick();
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        setPseudoFullscreen(false);
      }
      return;
    }
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    if (containerRef.current?.requestFullscreen) {
      try {
        await containerRef.current.requestFullscreen();
        return;
      } catch {
        // Fallback inside sandboxed iframe
      }
    }
    setPseudoFullscreen(true);
  };

  const freeSpinsAvailable = user?.freeSpinsByGame?.[game.id] ?? 0;

  const winningCoords = useMemo(() => {
    if (cascadeWinning.size > 0) return cascadeWinning;
    const set = new Set<string>();
    if (!lastSpin || lastSpin.totalWin <= 0) return set;
    for (const line of lastSpin.winningLines) {
      for (const pos of line.positions) {
        set.add(`${pos.reel}:${pos.row}`);
      }
    }
    if (lastSpin.scatterWin) {
      for (const pos of lastSpin.scatterWin.positions) {
        set.add(`${pos.reel}:${pos.row}`);
      }
    }
    return set;
  }, [lastSpin, cascadeWinning]);

  const finishSpinPresentation = useCallback(
    (spin: SpinRecord, updatedUser: UserPublic) => {
      if (!mountedRef.current) return;
      setCascadeWinning(new Set());
      setCascadeDropping(false);
      setGrid(spin.grid);
      setIsSpinning(false);
      setLastSpin(spin);
      onUserUpdated(updatedUser);
      setHistory((prev) => [spin, ...prev].slice(0, 15));

      if (spin.expandedReels && spin.expandedReels.length > 0) {
        setActiveExpandedReels(new Set(spin.expandedReels));
        audioEngine.playExpandWild(game.audio);
      }
      if (spin.wildOverlayPositions && spin.wildOverlayPositions.length > 0) {
        setActiveWildOverlays(new Set(spin.wildOverlayPositions.map((p) => `${p.reel}:${p.row}`)));
      }
      if (spin.multiplierApplied && spin.multiplierApplied > 1) {
        setActiveMultiplier(spin.multiplierApplied);
      }

      if (spin.freeSpinsAwarded && spin.freeSpinsAwarded > 0) {
        audioEngine.playFreeSpinsAward(game.audio);
      }

      // Pause auto-spin for interactive bonus modals or jackpot celebrations
      if (spin.bonusResult) {
        autoStopRef.current = true;
        setAutoRemaining(0);
        setPendingBonusSpin(spin);
      } else if (spin.jackpotHit) {
        autoStopRef.current = true;
        setAutoRemaining(0);
        setPendingJackpotSpin(spin);
        audioEngine.playJackpot(game.audio);
      }

      if (spin.totalWin > 0) {
        const tier = spin.winTier === 'loss' ? 'win' : spin.winTier;
        if (!spin.jackpotHit) {
          audioEngine.playWin(tier, game.audio);
        }
        setShowParticles(true);
        const pt = window.setTimeout(() => {
          if (mountedRef.current) setShowParticles(false);
        }, 2600);
        timersRef.current.push(pt);
        // Smooth rolling win counter
        const target = spin.totalWin;
        const duration = tier === 'jackpot' || tier === 'mega' ? 1150 : tier === 'big' ? 820 : 520;
        const startAt = performance.now();
        setDisplayWin(0);
        const stepCount = (now: number) => {
          if (!mountedRef.current) return;
          const p = Math.min(1, (now - startAt) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          setDisplayWin(Math.round(target * eased));
          if (p < 1) {
            requestAnimationFrame(stepCount);
          }
        };
        requestAnimationFrame(stepCount);
      } else {
        setDisplayWin(0);
        audioEngine.playLoss();
        setLossShake(true);
        const st = window.setTimeout(() => {
          if (mountedRef.current) setLossShake(false);
        }, 380);
        timersRef.current.push(st);
      }
    },
    [game.audio, onUserUpdated]
  );

  const playCascadeSequence = useCallback(
    (spin: SpinRecord, updatedUser: UserPublic) => {
      const steps = spin.cascadeSteps ?? [];
      if (steps.length === 0) {
        finishSpinPresentation(spin, updatedUser);
        return;
      }

      let elapsed = 80;
      steps.forEach((step, idx) => {
        const t1 = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setGrid(step.grid);
          setActiveCascadeWave(idx + 1);
          setActiveMultiplier(step.multiplier);
          const multMap = new Map<string, number>();
          if (step.cellMultipliers) {
            for (const cm of step.cellMultipliers) {
              multMap.set(`${cm.reel}:${cm.row}`, cm.value);
            }
          }
          setActiveCellMults(multMap);
          const winSet = new Set(step.winningPositions.map((p) => `${p.reel}:${p.row}`));
          setCascadeWinning(winSet);
          setCascadeDropping(idx > 0);
          if (step.winningPositions.length > 0) {
            audioEngine.playCascadePop(idx, game.audio);
          }
        }, elapsed);
        timersRef.current.push(t1);
        elapsed += idx === steps.length - 1 ? 460 : 540;
      });

      const endTid = window.setTimeout(() => {
        finishSpinPresentation(spin, updatedUser);
      }, elapsed);
      timersRef.current.push(endTid);
    },
    [finishSpinPresentation, game.audio]
  );

  const executeSpin = useCallback(async () => {
    if (isSpinning || pendingBonusSpin || pendingJackpotSpin) return;
    if (!user) {
      onRequireAuth();
      setAutoRemaining(0);
      autoStopRef.current = true;
      return;
    }
    if (!isGameActive) {
      setErrorMsg('Bu oyun şu anda geçici olarak pasif durumdadır.');
      setAutoRemaining(0);
      autoStopRef.current = true;
      return;
    }
    if (settings.maintenanceMode && user.role !== 'admin') {
      setErrorMsg('Sistem şu anda bakım modundadır.');
      setAutoRemaining(0);
      autoStopRef.current = true;
      return;
    }
    if (freeSpinsAvailable <= 0 && user.chips < bet) {
      setInsufficientAlert(true);
      setErrorMsg('Yetersiz bakiye! Bahsi düşürün veya günlük bonusunuzu alın.');
      setAutoRemaining(0);
      autoStopRef.current = true;
      return;
    }

    setErrorMsg(null);
    setInsufficientAlert(false);
    setLastSpin(null);
    setShowParticles(false);
    setLossShake(false);
    setDisplayWin(0);
    setReelFlashes(Array(cols).fill(false));
    setAnticipation(true);
    const antTid = window.setTimeout(() => {
      if (mountedRef.current) setAnticipation(false);
    }, 460);
    timersRef.current.push(antTid);
    setCascadeWinning(new Set());
    setCascadeDropping(false);
    setActiveMultiplier(1);
    setActiveCellMults(new Map());
    setActiveCascadeWave(0);
    setActiveExpandedReels(new Set());
    setActiveWildOverlays(new Set());
    setIsSpinning(true);
    setSettledReels(Array(cols).fill(false));
    setSpinningReels(Array(cols).fill(true));
    audioEngine.playSpinStart(game.audio);

    try {
      const response = await api.spin(game.id, bet);
      if (!mountedRef.current) return;

      const isCascade =
        (game.mechanic === 'cluster-cascade' || game.mechanic === 'ways-cascade') &&
        (response.spin.cascadeSteps?.length ?? 0) > 0;
      const initialStopGrid = isCascade
        ? response.spin.cascadeSteps![0].grid
        : response.spin.grid;

      // Distinct reel stop pacing per grid geometry
      const baseDelay = cols === 3 ? 420 : cols === 7 ? 240 : 420;
      const stepDelay = cols === 3 ? 260 : cols === 7 ? 95 : cols === 6 ? 190 : 230;
      const stopDelays = Array.from({ length: cols }, (_, idx) => baseDelay + idx * stepDelay);

      stopDelays.forEach((delay, reelIdx) => {
        const tid = window.setTimeout(() => {
          if (!mountedRef.current) return;
          setGrid((prev) => {
            const next = prev.map((col) => [...col]);
            if (initialStopGrid[reelIdx]) {
              next[reelIdx] = initialStopGrid[reelIdx];
            }
            return next;
          });
          setSpinningReels((prev) => {
            const next = [...prev];
            next[reelIdx] = false;
            return next;
          });
          setSettledReels((prev) => {
            const next = [...prev];
            next[reelIdx] = true;
            return next;
          });
          setReelFlashes((prev) => {
            const next = [...prev];
            next[reelIdx] = true;
            return next;
          });
          const flashTid = window.setTimeout(() => {
            if (!mountedRef.current) return;
            setReelFlashes((prev) => {
              const next = [...prev];
              next[reelIdx] = false;
              return next;
            });
          }, 340);
          timersRef.current.push(flashTid);
          audioEngine.playReelStop(reelIdx, game.audio);

          if (reelIdx === cols - 1) {
            if (isCascade && (response.spin.cascadeSteps?.length ?? 0) > 0) {
              playCascadeSequence(response.spin, response.user);
            } else {
              finishSpinPresentation(response.spin, response.user);
            }
          }
        }, delay);
        timersRef.current.push(tid);
      });
    } catch (err) {
      if (!mountedRef.current) return;
      setIsSpinning(false);
      setSpinningReels(Array(cols).fill(false));
      setAutoRemaining(0);
      autoStopRef.current = true;
      if (err instanceof ApiError && err.code === 'INSUFFICIENT_CHIPS') {
        setInsufficientAlert(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Döndürme sırasında bir hata oluştu.');
    }
  }, [
    bet,
    cols,
    finishSpinPresentation,
    freeSpinsAvailable,
    game,
    isGameActive,
    isSpinning,
    onRequireAuth,
    pendingBonusSpin,
    pendingJackpotSpin,
    playCascadeSequence,
    settings.maintenanceMode,
    user,
  ]);

  useEffect(() => {
    if (autoRemaining <= 0 || isSpinning || autoStopRef.current || pendingBonusSpin || pendingJackpotSpin) {
      return;
    }
    const delay = lastSpin && lastSpin.totalWin > 0 ? 1450 : 720;
    const tid = window.setTimeout(() => {
      if (autoStopRef.current || !mountedRef.current) return;
      setAutoRemaining((c) => Math.max(0, c - 1));
      void executeSpin();
    }, delay);
    return () => window.clearTimeout(tid);
  }, [autoRemaining, executeSpin, isSpinning, lastSpin, pendingBonusSpin, pendingJackpotSpin]);

  const startAutoSpin = () => {
    audioEngine.playClick();
    if (!user) {
      onRequireAuth();
      return;
    }
    autoStopRef.current = false;
    setAutoRemaining(autoChoice - 1);
    void executeSpin();
  };

  const stopAutoSpin = () => {
    audioEngine.playClick();
    autoStopRef.current = true;
    setAutoRemaining(0);
  };

  const stepBet = (dir: -1 | 1) => {
    audioEngine.playClick();
    const idx = allowedBets.indexOf(bet);
    if (idx === -1) {
      setBet(allowedBets[0] ?? settings.minBet);
      return;
    }
    const nextIdx = Math.max(0, Math.min(allowedBets.length - 1, idx + dir));
    setBet(allowedBets[nextIdx]);
  };

  const handleDailyBonusClick = async () => {
    setBonusBusy(true);
    try {
      await onClaimDailyBonus();
      setInsufficientAlert(false);
      setErrorMsg(null);
    } finally {
      setBonusBusy(false);
    }
  };

  const isFavorite = user?.favorites.includes(game.id) ?? false;
  const spinStrip = useMemo(() => [...game.symbols, ...game.symbols], [game.symbols]);

  const particles = useMemo(
    () =>
      Array.from({ length: 32 }, (_, idx) => {
        const angle = (idx / 32) * Math.PI * 2 + (idx % 3) * 0.08;
        const dist = 95 + (idx % 5) * 48;
        const isCoin = idx % 3 === 0;
        return {
          id: idx,
          isCoin,
          tx: `${Math.round(Math.cos(angle) * dist)}px`,
          ty: `${Math.round(Math.sin(angle) * dist + (isCoin ? -40 : 42))}px`,
          rot: `${(idx % 2 === 0 ? 1 : -1) * (200 + idx * 16)}deg`,
          delay: `${(idx % 7) * 0.04}s`,
          dur: `${1.2 + (idx % 4) * 0.22}s`,
          color: isCoin
            ? '#fde047'
            : game.winEffect === 'flames'
              ? idx % 2 === 0
                ? '#f97316'
                : '#fde047'
              : game.winEffect === 'gems' || game.winEffect === 'aurora'
                ? idx % 2 === 0
                  ? '#e879f9'
                  : '#38bdf8'
                : game.winEffect === 'lightning' || game.winEffect === 'lasers'
                  ? idx % 2 === 0
                    ? '#38bdf8'
                    : '#facc15'
                  : game.winEffect === 'bubbles'
                    ? idx % 2 === 0
                      ? '#38bdf8'
                      : '#7dd3fc'
                    : idx % 2 === 0
                      ? game.theme.primary
                      : '#fff3c4',
        };
      }),
    [game.theme.primary, game.winEffect]
  );

  // Per-geometry responsive cell dimensions (mobile Android friendly!)
  const cellHeightPx = cols === 7 ? { sm: 60, xs: 44 } : rows === 4 ? { sm: 82, xs: 60 } : cols === 3 ? { sm: 120, xs: 92 } : { sm: 104, xs: 76 };
  const [isSmUp, setIsSmUp] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 640 : true));
  useEffect(() => {
    const onResize = () => setIsSmUp(window.innerWidth >= 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const cellHeight = isSmUp ? cellHeightPx.sm : cellHeightPx.xs;
  const reelTotalHeight = cellHeight * rows;

  const glyphSizeClass =
    cols === 7
      ? 'w-7 h-7 sm:w-9 sm:h-9'
      : cols === 6
        ? 'w-8 h-8 sm:w-11 sm:h-11'
        : rows === 4
          ? 'w-9 h-9 sm:w-12 sm:h-12'
          : cols === 3
            ? 'w-14 h-14 sm:w-20 sm:h-20'
            : 'w-10 h-10 sm:w-14 sm:h-14';

  const stageMaxWidth =
    cols === 3 ? 'max-w-2xl' : cols === 7 ? 'max-w-4xl' : cols === 6 ? 'max-w-5xl' : 'max-w-5xl';

  const cabinetRadius =
    game.cabinetStyle === 'retro-diner' || game.cabinetStyle === 'inferno-box'
      ? 'rounded-[30px]'
      : game.cabinetStyle === 'cyber-neon' || game.cabinetStyle === 'space-cockpit'
        ? 'rounded-[18px]'
        : 'rounded-[24px]';

  const fsClass = pseudoFullscreen
    ? 'fixed inset-0 z-50 overflow-y-auto'
    : 'relative w-full min-h-[calc(100vh-4rem)]';

  return (
    <div ref={containerRef} className={`${fsClass} transition-colors duration-300`}>
      <GameWorldBackdrop game={game} />

      <div className="relative z-10 max-w-6xl mx-auto px-2.5 sm:px-6 pt-4 pb-24 md:pb-10">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBack}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#111528]/90 border border-[#f5c542]/25 text-[#f5f3ef] hover:border-[#f5c542]/60 flex items-center gap-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Lobiye Dön</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#b5bdd2] flex-wrap">
                <span>Oyun #{game.number}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold" style={{ color: game.theme.accent }}>
                  {game.mechanicLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>Volatilite: {game.volatility}</span>
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-bold truncate" style={{ color: game.theme.accent }}>
                {game.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => {
                audioEngine.playClick();
                if (!user) return onRequireAuth();
                onToggleFavorite(game.id);
              }}
              aria-label={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
              className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                isFavorite
                  ? 'bg-[#e11d48]/20 border-[#fb7185]/60 text-[#fb7185]'
                  : 'bg-[#111528]/90 border-white/15 text-[#c7cee0] hover:border-[#f5c542]/50'
              }`}
            >
              <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button
              onClick={() => {
                audioEngine.playClick();
                setShowPaytable(true);
              }}
              aria-label="Ödeme tablosu"
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[#111528]/90 border border-white/15 text-[#c7cee0] hover:border-[#f5c542]/50 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Info className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                audioEngine.playClick();
                setShowHistory((v) => !v);
              }}
              aria-label="Kazanç geçmişi"
              className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                showHistory
                  ? 'bg-[#7c3aed]/30 border-[#a855f7] text-white'
                  : 'bg-[#111528]/90 border-white/15 text-[#c7cee0] hover:border-[#f5c542]/50'
              }`}
            >
              <History className="w-4 h-4" />
            </button>
            <button
              onClick={onToggleSfx}
              aria-label={sfxMuted ? 'Efekt sesini aç' : 'Efekt sesini kapat'}
              className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                sfxMuted
                  ? 'bg-[#ef4444]/15 border-[#ef4444]/50 text-[#fca5a5]'
                  : 'bg-[#111528]/90 border-white/15 text-[#c7cee0] hover:border-[#f5c542]/50'
              }`}
            >
              {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onToggleMusic}
              aria-label={musicMuted ? 'Oyun müziğini aç' : 'Oyun müziğini kapat'}
              className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                musicMuted
                  ? 'bg-[#111528]/90 border-white/15 text-[#8d96ad]'
                  : 'bg-[#7c3aed]/30 border-[#a855f7] text-[#e9d5ff]'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              onClick={toggleFullscreen}
              aria-label="Tam ekran"
              className="min-h-[42px] min-w-[42px] rounded-xl bg-[#111528]/90 border border-white/15 text-[#c7cee0] hover:border-[#f5c542]/50 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isFullscreen || pseudoFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Inactive or Maintenance Notice */}
        {(!isGameActive || (settings.maintenanceMode && user?.role !== 'admin')) && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/40 text-[#fecaca] text-sm font-medium">
            {!isGameActive
              ? 'Bu oyun şu anda yönetici tarafından pasif duruma alınmıştır.'
              : 'Sistem şu anda bakım modundadır.'}
          </div>
        )}

        {/* 3D Slot Cabinet Stage */}
        <div className={`slot-stage-3d mx-auto ${stageMaxWidth}`}>
          <div
            className={`slot-cabinet-3d relative ${cabinetRadius} p-2.5 sm:p-4 ${lossShake ? 'animate-cabinet-shake' : ''}`}
            style={{ background: game.theme.cabinetFrame }}
          >
            {/* World Ornament Banner + Bonus Rule */}
            <div className="mb-2.5 text-center space-y-1">
              <CabinetOrnamentHeader game={game} />
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] sm:text-xs text-[#e2e8f0]/90">
                <span className="inline-flex items-center gap-1 font-semibold" style={{ color: game.theme.accent }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  {game.bonusTitle}
                </span>
                {activeMultiplier > 1 && (
                  <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#fde047]">
                    <Flame className="w-3.5 h-3.5 text-[#f97316]" />
                    {activeMultiplier}× ÇARPAN
                  </span>
                )}
                {activeCascadeWave > 1 && (
                  <span className="font-mono-num font-semibold text-[#38bdf8]">
                    Dalga #{activeCascadeWave}
                  </span>
                )}
              </div>
            </div>

            {/* Live 4-Tier Jackpot Strip (for jackpot-enabled games) */}
            {game.hasJackpot && game.jackpotTiers && (
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2 mb-2.5">
                {game.jackpotTiers.map((tier) => (
                  <div
                    key={tier.id}
                    className="rounded-xl px-1.5 py-1.5 sm:py-2 text-center border bg-[#070914]/90"
                    style={{
                      borderColor: `${tier.color}66`,
                      boxShadow: `inset 0 0 14px ${tier.color}1e`,
                    }}
                  >
                    <div
                      className="text-[9px] sm:text-[10px] font-bold tracking-wider flex items-center justify-center gap-1"
                      style={{ color: tier.color }}
                    >
                      <Trophy className="w-2.5 h-2.5 hidden sm:inline" />
                      {tier.label}
                    </div>
                    <div className="font-mono-num text-[11px] sm:text-sm font-extrabold text-white mt-0.5 truncate">
                      {(bet * tier.multiplier).toLocaleString('tr-TR')}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Cabinet Top Status Marquee */}
            <div
              className="relative rounded-2xl px-3 sm:px-4 py-2 mb-2.5 flex flex-wrap items-center justify-between gap-2 overflow-hidden"
              style={{
                background: lightReel
                  ? 'linear-gradient(180deg, #1f1720 0%, #0d0a0f 100%)'
                  : `linear-gradient(180deg, ${game.theme.reelBg} 0%, #07080f 100%)`,
                border: `1px solid ${game.theme.reelBorder}`,
              }}
            >
              <div className="hidden sm:flex items-center gap-1.5">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className="w-2 h-2 rounded-full animate-bulb"
                    style={{
                      backgroundColor: idx % 2 === 0 ? game.theme.primary : game.theme.accent,
                      animationDelay: `${idx * 0.16}s`,
                      boxShadow: `0 0 8px ${game.theme.primary}`,
                    }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium mx-auto sm:mx-0">
                {freeSpinsAvailable > 0 ? (
                  <span className="font-display font-bold text-[#fde047] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#fde047]" />
                    {freeSpinsAvailable} Ücretsiz Dönüş!
                  </span>
                ) : (
                  <span className="font-display text-xs sm:text-sm font-bold tracking-wider truncate" style={{ color: game.theme.accent }}>
                    {game.tagline}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm font-mono-num">
                <span className="text-[#cbd5e1]">
                  Bakiye:{' '}
                  <strong className="text-[#f5c542]">
                    {user ? `${user.chips.toLocaleString('tr-TR')} TL` : '—'}
                  </strong>
                </span>
                <span className="text-[#cbd5e1]">
                  Kazanç:{' '}
                  <strong className={lastSpin && lastSpin.totalWin > 0 ? 'text-[#4ade80]' : 'text-[#e2e8f0]'}>
                    {lastSpin ? `${lastSpin.totalWin.toLocaleString('tr-TR')} TL` : '0 TL'}
                  </strong>
                </span>
              </div>
            </div>

            {/* Dynamic Reel Matrix Frame */}
            <div
              className={`relative rounded-2xl p-1.5 sm:p-2.5 overflow-hidden ${
                anticipation ? 'animate-spin-anticipation' : ''
              } ${!isSpinning && lastSpin && lastSpin.totalWin > 0 ? 'animate-table-win-glow' : ''}`}
              style={{
                background: game.theme.reelBg,
                border: `2px solid ${game.theme.reelBorder}`,
                boxShadow: lightReel
                  ? `inset 0 0 28px rgba(15,23,42,0.18), 0 0 24px ${game.theme.primary}26`
                  : `inset 0 0 40px rgba(0,0,0,0.85), 0 0 28px ${game.theme.primary}24`,
              }}
            >
              {/* Particle & Coin Win Explosion */}
              {showParticles && (
                <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden">
                  {particles.map((p) => (
                    <span
                      key={p.id}
                      className={
                        p.isCoin
                          ? 'absolute w-4 h-4 rounded-full border border-[#fff3b0] animate-coin-burst'
                          : 'absolute w-2.5 h-3.5 rounded-sm animate-particle'
                      }
                      style={{
                        background: p.isCoin
                          ? 'radial-gradient(circle at 30% 30%, #fef9c3, #f59e0b 65%, #b45309)'
                          : p.color,
                        boxShadow: `0 0 12px ${p.color}`,
                        ['--tx' as string]: p.tx,
                        ['--ty' as string]: p.ty,
                        ['--rot' as string]: p.rot,
                        ['--delay' as string]: p.delay,
                        ['--dur' as string]: p.dur,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Payline Winning SVG Beams (only for line-based mechanics) */}
              {!isSpinning && activePaylines.length > 0 && lastSpin && lastSpin.winningLines.length > 0 && (
                <svg
                  viewBox={`0 0 ${cols * 100} ${rows * 100}`}
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-1.5 sm:inset-2.5 z-20 w-[calc(100%-0.75rem)] sm:w-[calc(100%-1.25rem)] h-[calc(100%-0.75rem)] sm:h-[calc(100%-1.25rem)]"
                >
                  {lastSpin.winningLines.map((line, i) => {
                    const pattern = activePaylines[line.lineIndex];
                    if (!pattern) return null;
                    const pts = pattern.map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`).join(' ');
                    const stroke = LINE_COLORS[line.lineIndex % LINE_COLORS.length];
                    return (
                      <polyline
                        key={`${line.lineIndex}-${i}`}
                        points={pts}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={cols === 3 ? '7' : '5'}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="animate-payline-draw"
                        style={{ filter: `drop-shadow(0 0 6px ${stroke})`, animationDelay: `${i * 0.08}s` }}
                      />
                    );
                  })}
                </svg>
              )}

              {/* Dynamic Cols × Rows Grid */}
              <div
                className={`grid ${cols === 7 ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}
                style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: cols }, (_, reelIdx) => {
                  const spinning = spinningReels[reelIdx];
                  const settled = settledReels[reelIdx];
                  const isExpanded = activeExpandedReels.has(reelIdx);
                  return (
                    <div
                      key={reelIdx}
                      className={`relative rounded-xl border overflow-hidden ${
                        lightReel ? 'border-slate-300/80' : 'reel-cylinder border-white/10'
                      }`}
                      style={{
                        background: lightReel
                          ? `linear-gradient(180deg, #e7dfd1 0%, ${game.theme.cellBg} 28%, ${game.theme.cellBg} 72%, #e7dfd1 100%)`
                          : `linear-gradient(180deg, #06070c 0%, ${game.theme.reelBg} 30%, ${game.theme.reelBg} 70%, #06070c 100%)`,
                      }}
                    >
                      {/* Crisp Vertical Impact Flash on Mechanical Reel Stop */}
                      {reelFlashes[reelIdx] && (
                        <div
                          className="pointer-events-none absolute inset-0 z-20 animate-reel-flash-stop"
                          style={{
                            background: `linear-gradient(180deg, transparent 0%, ${game.theme.accent}70 50%, transparent 100%)`,
                          }}
                        />
                      )}

                      {/* Expanding Wild Vertical Beam Overlay */}
                      {!spinning && isExpanded && (
                        <div
                          className="pointer-events-none absolute inset-0 z-10 animate-wild-expand rounded-xl border-2"
                          style={{
                            borderColor: game.theme.primary,
                            background: `linear-gradient(180deg, ${game.theme.primary}40 0%, ${game.theme.primary}18 50%, ${game.theme.primary}40 100%)`,
                            boxShadow: `inset 0 0 24px ${game.theme.primary}66`,
                          }}
                        />
                      )}

                      {spinning ? (
                        <div className="overflow-hidden relative" style={{ height: `${reelTotalHeight}px` }}>
                          <div className={getSpinClass(game.spinAnimation)}>
                            {spinStrip.map((sym, sIdx) => (
                              <div
                                key={`${sym.id}-${sIdx}`}
                                className="flex items-center justify-center shrink-0"
                                style={{ height: `${cellHeight}px` }}
                              >
                                <SlotGlyph
                                  glyph={sym.glyph}
                                  color={sym.color}
                                  accent={sym.accent}
                                  className={`${glyphSizeClass} opacity-90`}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`flex flex-col ${settled ? 'animate-reel-settle' : ''}`}
                          style={{ height: `${reelTotalHeight}px` }}
                        >
                          {Array.from({ length: rows }, (_, rowIdx) => {
                            const symId = grid[reelIdx]?.[rowIdx];
                            const sym = (symId && symbolMap.get(symId)) || game.symbols[0];
                            const coord = `${reelIdx}:${rowIdx}`;
                            const isWinner = winningCoords.has(coord);
                            const isOverlayWild = activeWildOverlays.has(coord);
                            const cellMult = activeCellMults.get(coord);
                            const hasAnyWin = winningCoords.size > 0;
                            const isPopping = cascadeWinning.has(coord);

                            const labelColor = lightReel
                              ? sym.role === 'wild'
                                ? 'text-[#b45309]'
                                : sym.role === 'scatter'
                                  ? 'text-[#6d28d9]'
                                  : 'text-[#1e293b]'
                              : sym.role === 'wild'
                                ? 'text-[#f5c542]'
                                : sym.role === 'scatter'
                                  ? 'text-[#c084fc]'
                                  : sym.role === 'bonus'
                                    ? 'text-[#38bdf8]'
                                    : 'text-[#cbd5e1]';

                            return (
                              <div
                                key={rowIdx}
                                className={`flex flex-col items-center justify-center p-0.5 sm:p-1 relative overflow-hidden transition-opacity duration-200 ${
                                  hasAnyWin && !isWinner ? 'opacity-40' : 'opacity-100'
                                } ${
                                  isPopping
                                    ? 'animate-cell-pop z-20'
                                    : isWinner
                                      ? 'animate-win-cell animate-win-shimmer z-10'
                                      : cascadeDropping
                                        ? 'animate-cell-drop'
                                        : ''
                                }`}
                                style={{
                                  height: `${cellHeight}px`,
                                  ...(isWinner
                                    ? {
                                        background: `radial-gradient(circle, ${game.theme.primary}44 0%, transparent 74%)`,
                                        boxShadow: `inset 0 0 0 2px ${game.theme.primary}`,
                                        borderRadius: '10px',
                                      }
                                    : {}),
                                }}
                              >
                                {cellMult && cellMult > 1 && (
                                  <span className="absolute top-0.5 right-0.5 z-20 px-1 rounded bg-[#f5c542] text-[#1a1102] text-[9px] font-mono-num font-extrabold leading-tight shadow">
                                    {cellMult}×
                                  </span>
                                )}
                                {isOverlayWild && (
                                  <span className="absolute top-0.5 left-0.5 z-20 px-1 rounded bg-[#ef4444] text-white text-[8px] font-bold leading-tight shadow">
                                    W
                                  </span>
                                )}
                                <SlotGlyph
                                  glyph={sym.glyph}
                                  color={sym.color}
                                  accent={sym.accent}
                                  className={`${glyphSizeClass} ${lightReel ? 'drop-shadow-[0_2px_4px_rgba(15,23,42,0.22)]' : 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]'}`}
                                />
                                {cols < 7 && (
                                  <span
                                    className={`text-[9px] sm:text-[10px] font-semibold mt-0.5 truncate max-w-full px-0.5 ${labelColor}`}
                                  >
                                    {sym.role === 'wild'
                                      ? 'WILD'
                                      : sym.role === 'scatter'
                                        ? 'SCATTER'
                                        : sym.role === 'bonus'
                                          ? 'BONUS'
                                          : sym.label}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Result Feedback Bar inside cabinet */}
              <div className={`mt-2.5 min-h-[42px] flex items-center justify-center text-center px-3 rounded-xl ${lightReel ? 'bg-[#1a131c]/90' : ''}`}>
                {isSpinning ? (
                  <p className="text-xs sm:text-sm font-medium text-[#d4d8e5] tracking-wide">
                    {activeCascadeWave > 0
                      ? `Dalga #${activeCascadeWave} patlıyor · Çarpan ${activeMultiplier}×`
                      : game.mechanic === 'cluster-cascade'
                        ? 'Semboller düşüyor... Küme eşleşmesi aranıyor!'
                        : 'Makaralar dönüyor... Bol şans!'}
                  </p>
                ) : errorMsg ? (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm text-[#fecaca]">
                    <span>{errorMsg}</span>
                    {insufficientAlert && user && (
                      <button
                        onClick={handleDailyBonusClick}
                        disabled={bonusBusy}
                        className="px-3 py-1 rounded-lg bg-[#f5c542] text-[#1a1305] font-semibold text-xs flex items-center gap-1 hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        Günlük Hediye Al
                      </button>
                    )}
                  </div>
                ) : lastSpin ? (
                  lastSpin.totalWin > 0 ? (
                    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 animate-win-banner-pop">
                      <span
                        className="font-display text-base sm:text-lg font-extrabold tracking-wide"
                        style={{
                          color:
                            lastSpin.winTier === 'jackpot'
                              ? '#fde047'
                              : lastSpin.winTier === 'mega'
                                ? '#e879f9'
                                : '#4ade80',
                        }}
                      >
                        {lastSpin.jackpotHit
                          ? `${lastSpin.jackpotHit.label} JACKPOT!`
                          : lastSpin.winTier === 'mega'
                            ? 'MEGA KAZANÇ!'
                            : lastSpin.winTier === 'big'
                              ? 'BÜYÜK KAZANÇ!'
                              : 'TEBRİKLER, KAZANDIN!'}
                      </span>
                      <span className="font-mono-num text-base sm:text-lg font-bold text-[#f5c542] animate-count-pop">
                        +{(displayWin || lastSpin.totalWin).toLocaleString('tr-TR')} TL
                      </span>
                      {lastSpin.withdrawableAdded && lastSpin.withdrawableAdded > 0 ? (
                        <span className="font-mono-num text-xs font-semibold text-[#4ade80]">
                          (+{lastSpin.withdrawableAdded.toLocaleString('tr-TR')} TL çekilebilir)
                        </span>
                      ) : null}
                      <span className="text-xs text-[#cbd5e1]">
                        {lastSpin.bonusLabel
                          ? lastSpin.bonusLabel
                          : lastSpin.winningLines.length > 0
                            ? `${lastSpin.winningLines.length} eşleşme`
                            : ''}
                        {lastSpin.freeSpinsAwarded && lastSpin.freeSpinsAwarded > 0
                          ? ` · +${lastSpin.freeSpinsAwarded} Ücretsiz Dönüş`
                          : ''}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm text-[#a8b0c6] font-mono-num">
                      Bu elde eşleşme olmadı ({lastSpin.isFreeSpin ? 'Ücretsiz Dönüş' : `${lastSpin.netDelta.toLocaleString('tr-TR')} TL`}). Tekrar dene!
                    </p>
                  )
                ) : !user ? (
                  <button
                    onClick={onRequireAuth}
                    className="text-xs sm:text-sm font-medium text-[#f5c542] hover:underline cursor-pointer"
                  >
                    Oynamak için giriş yap veya üye olup otomatik {settings.welcomeChips.toLocaleString('tr-TR')} TL hoş geldin bonusu kazan — Hem eğlen hem kazan
                  </button>
                ) : (
                  <p className="text-xs sm:text-sm text-[#cbd5e1]">
                    {game.bonusDescription}
                  </p>
                )}
              </div>
            </div>

            {/* Bottom Control Deck (Thumb-Friendly for Android & Mobile) */}
            <div className="mt-3 rounded-2xl bg-[#090c16]/95 border border-white/10 p-3 sm:p-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                {/* Bet Controls */}
                <div className="lg:col-span-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#a8b0c6] font-medium">Bahis Miktarı (TL)</span>
                    <button
                      onClick={() => {
                        audioEngine.playClick();
                        const maxAllowed = allowedBets[allowedBets.length - 1] ?? settings.maxBet;
                        setBet(
                          user
                            ? Math.max(
                                settings.minBet,
                                allowedBets.filter((b) => b <= user.chips).pop() ?? allowedBets[0]
                              )
                            : maxAllowed
                        );
                      }}
                      disabled={isSpinning}
                      className="text-xs font-semibold text-[#f5c542] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      MAX BAHİS
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => stepBet(-1)}
                      disabled={isSpinning || bet <= (allowedBets[0] ?? settings.minBet)}
                      aria-label="Bahsi azalt"
                      className="min-h-[46px] min-w-[46px] rounded-xl bg-[#151b32] border border-white/15 hover:border-[#f5c542]/50 flex items-center justify-center text-white disabled:opacity-40 transition cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="flex-1 min-h-[46px] rounded-xl bg-[#0d101f] border border-[#f5c542]/30 flex items-center justify-center font-mono-num text-lg font-bold text-[#f5c542]">
                      {bet.toLocaleString('tr-TR')} TL
                    </div>
                    <button
                      onClick={() => stepBet(1)}
                      disabled={isSpinning || bet >= (allowedBets[allowedBets.length - 1] ?? settings.maxBet)}
                      aria-label="Bahsi artır"
                      className="min-h-[46px] min-w-[46px] rounded-xl bg-[#151b32] border border-white/15 hover:border-[#f5c542]/50 flex items-center justify-center text-white disabled:opacity-40 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {allowedBets.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => {
                          audioEngine.playClick();
                          setBet(opt);
                        }}
                        disabled={isSpinning}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-mono-num font-semibold whitespace-nowrap shrink-0 transition border cursor-pointer ${
                          bet === opt
                            ? 'bg-[#f5c542] text-[#140e02] border-[#fde68a]'
                            : 'bg-[#121629] text-[#c7cee0] border-white/10 hover:border-[#f5c542]/40'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Big 3D SPIN / FREE SPIN Button */}
                <div className="lg:col-span-3 flex items-center justify-center">
                  <button
                    onClick={() => {
                      audioEngine.playClick();
                      void executeSpin();
                    }}
                    disabled={
                      isSpinning ||
                      Boolean(pendingBonusSpin) ||
                      Boolean(pendingJackpotSpin) ||
                      !isGameActive ||
                      (settings.maintenanceMode && user?.role !== 'admin')
                    }
                    className="spin-btn-3d w-full min-h-[64px] rounded-2xl font-display text-base sm:text-lg font-extrabold tracking-wider text-[#1a1102] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                    style={{
                      background:
                        freeSpinsAvailable > 0
                          ? 'linear-gradient(180deg, #e9d5ff 0%, #a855f7 52%, #6d28d9 100%)'
                          : 'linear-gradient(180deg, #fff3b8 0%, #f5c542 45%, #c7931b 100%)',
                      color: freeSpinsAvailable > 0 ? '#ffffff' : '#1a1102',
                    }}
                  >
                    <RotateCcw className={`w-5 h-5 ${isSpinning ? 'animate-spin' : ''}`} />
                    {isSpinning
                      ? 'DÖNÜYOR'
                      : freeSpinsAvailable > 0
                        ? `ÜCRETSİZ (${freeSpinsAvailable})`
                        : 'DÖNDÜR'}
                  </button>
                </div>

                {/* Auto-Spin Controls */}
                <div className="lg:col-span-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#a8b0c6] font-medium">Otomatik Döndürme</span>
                    {autoRemaining > 0 && (
                      <span className="text-xs font-mono-num text-[#c084fc] font-semibold">
                        Kalan: {autoRemaining}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 bg-[#121629] p-1 rounded-xl border border-white/10">
                      {[5, 10, 25, 50].map((cnt) => (
                        <button
                          key={cnt}
                          onClick={() => {
                            audioEngine.playClick();
                            setAutoChoice(cnt);
                          }}
                          disabled={autoRemaining > 0}
                          className={`min-h-[36px] px-2.5 rounded-lg text-xs font-mono-num font-semibold transition cursor-pointer ${
                            autoChoice === cnt
                              ? 'bg-[#7c3aed] text-white'
                              : 'text-[#b5bdd2] hover:text-white'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                    {autoRemaining > 0 ? (
                      <button
                        onClick={stopAutoSpin}
                        className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#dc2626] hover:bg-[#ef4444] text-white text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer"
                      >
                        <Square className="w-4 h-4 fill-current" />
                        Durdur
                      </button>
                    ) : (
                      <button
                        onClick={startAutoSpin}
                        disabled={isSpinning || !isGameActive || freeSpinsAvailable > 0}
                        className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#7c3aed] hover:bg-[#8b5cf6] text-white text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 transition cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Oto Başlat
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Optional In-Game Spin History Panel */}
        {showHistory && (
          <div className="mt-4 rounded-2xl bg-[#0c1020]/95 border border-[#f5c542]/20 p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-base font-bold text-[#fff3c4]">
                {game.name} — Kazanç Geçmişi
              </h2>
              <button
                onClick={() => setShowHistory(false)}
                className="text-xs text-[#a8b0c6] hover:text-white cursor-pointer"
              >
                Kapat
              </button>
            </div>
            {!user ? (
              <p className="text-sm text-[#a8b0c6]">Oyun geçmişinizi görmek için giriş yapın.</p>
            ) : history.length === 0 ? (
              <p className="text-sm text-[#a8b0c6]">Bu oyunda henüz döndürme kaydınız bulunmuyor.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-[#8d96ad] border-b border-white/10">
                      <th className="py-2 pr-3">Zaman</th>
                      <th className="py-2 px-3">Bahis</th>
                      <th className="py-2 px-3">Kazanç</th>
                      <th className="py-2 px-3">Bonus</th>
                      <th className="py-2 pl-3 text-right">Fark</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono-num">
                    {history.map((h) => (
                      <tr key={h.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2 pr-3 text-xs text-[#a8b0c6]">
                          {new Date(h.createdAt).toLocaleTimeString('tr-TR', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="py-2 px-3 text-[#e2e8f0]">
                          {h.isFreeSpin ? 'Ücretsiz' : h.bet.toLocaleString('tr-TR')}
                        </td>
                        <td className="py-2 px-3 text-[#f5c542]">{h.totalWin.toLocaleString('tr-TR')}</td>
                        <td className="py-2 px-3 text-xs font-sans text-[#cbd5e1] truncate max-w-[160px]">
                          {h.bonusLabel ?? '—'}
                        </td>
                        <td
                          className={`py-2 pl-3 text-right font-semibold ${
                            h.netDelta > 0 ? 'text-[#4ade80]' : h.netDelta < 0 ? 'text-[#fb7185]' : 'text-[#94a3b8]'
                          }`}
                        >
                          {h.netDelta > 0 ? '+' : ''}
                          {h.netDelta.toLocaleString('tr-TR')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Quick Game Switcher Row */}
        <div className="mt-5">
          <p className="text-xs font-medium text-[#a8b0c6] mb-2">Diğer Slot Oyunlarına Hızlı Geçiş</p>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {SLOT_GAMES.map((g) => (
              <button
                key={g.id}
                onClick={() => {
                  audioEngine.playClick();
                  onSelectGame(g.id);
                }}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition cursor-pointer ${
                  g.id === game.id
                    ? 'bg-[#f5c542]/20 border-[#f5c542] text-[#fff3c4]'
                    : 'bg-[#0f1326]/90 border-white/10 text-[#b5bdd2] hover:border-[#f5c542]/45 hover:text-white'
                }`}
              >
                {g.number}. {g.name} ({g.grid.cols}×{g.grid.rows})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Bonus Wheel Overlay */}
      {pendingBonusSpin?.bonusResult?.type === 'wheel' && (
        <BonusWheelModal
          game={game}
          bonus={pendingBonusSpin.bonusResult}
          onComplete={() => {
            const jp = pendingBonusSpin.jackpotHit ? pendingBonusSpin : null;
            setPendingBonusSpin(null);
            if (jp) {
              setPendingJackpotSpin(jp);
              audioEngine.playJackpot(game.audio);
            }
          }}
        />
      )}

      {/* Interactive Pirate Treasure Chest Pick Overlay */}
      {pendingBonusSpin?.bonusResult?.type === 'pick' && (
        <TreasurePickModal
          game={game}
          bonus={pendingBonusSpin.bonusResult}
          onComplete={() => {
            const jp = pendingBonusSpin.jackpotHit ? pendingBonusSpin : null;
            setPendingBonusSpin(null);
            if (jp) {
              setPendingJackpotSpin(jp);
              audioEngine.playJackpot(game.audio);
            }
          }}
        />
      )}

      {/* Jackpot Tier Celebration Banner */}
      {!pendingBonusSpin && pendingJackpotSpin?.jackpotHit && (
        <JackpotBanner
          game={game}
          tier={pendingJackpotSpin.jackpotHit}
          amount={pendingJackpotSpin.jackpotHit.multiplier * pendingJackpotSpin.bet}
          onClose={() => setPendingJackpotSpin(null)}
        />
      )}

      {/* Paytable & Rules Modal */}
      {showPaytable && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#0e1224] border border-[#f5c542]/35 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#fff3c4]">
                  {game.name} — Ödeme Tablosu
                </h2>
                <p className="text-xs text-[#a8b0c6] mt-0.5">
                  {game.mechanicLabel} ·{' '}
                  {game.mechanic === 'cluster-cascade'
                    ? 'Aynı sembolden yatay/dikey bitişik 5 veya daha fazla sembol küme kazancı verir ve yeni semboller yukarıdan düşer.'
                    : game.mechanic === 'ways-cascade'
                      ? 'Soldan sağa ardışık sütunlarda eşleşen semboller kazanç verir ve patlayarak yeni sembollerle dolar.'
                      : game.mechanic === 'classic-3x3'
                        ? 'Klasik 3×3 makaralarda 5 ödeme çizgisinden aynı 3 sembol eşleştiğinde kazanç oluşur.'
                        : `${game.paylinesCount} ödeme çizgisi soldan sağa değerlendirilir · Çarpanlar çizgi bahsi üzerindendir.`}
                </p>
              </div>
              <button
                onClick={() => setShowPaytable(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4 rounded-xl bg-[#161c36] border border-[#f5c542]/25 p-3">
              <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: game.theme.accent }}>
                <Sparkles className="w-3.5 h-3.5" />
                {game.bonusTitle}
              </div>
              <p className="text-xs text-[#cbd5e1] mt-1">{game.bonusDescription}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {game.symbols.map((sym) => (
                <div
                  key={sym.id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-[#141a32] border border-white/10"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#0b0e1a] flex items-center justify-center shrink-0 border border-white/10">
                    <SlotGlyph glyph={sym.glyph} color={sym.color} accent={sym.accent} className="w-9 h-9" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white truncate">{sym.label}</span>
                      {sym.role === 'wild' && (
                        <span className="text-[10px] font-bold text-[#f5c542]">WILD</span>
                      )}
                      {sym.role === 'scatter' && (
                        <span className="text-[10px] font-bold text-[#c084fc]">SCATTER</span>
                      )}
                      {sym.role === 'bonus' && (
                        <span className="text-[10px] font-bold text-[#38bdf8]">BONUS</span>
                      )}
                    </div>
                    <div className="text-xs font-mono-num text-[#cbd5e1] mt-1">
                      {game.mechanic === 'classic-3x3'
                        ? `3× ${sym.payouts[3]}`
                        : game.mechanic === 'cluster-cascade'
                          ? `5+ küme: ${sym.payouts[3]} · 8+: ${sym.payouts[4]} · 12+: ${sym.payouts[5]}`
                          : `3× ${sym.payouts[3]} · 4× ${sym.payouts[4]} · 5× ${sym.payouts[5]}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 text-xs text-[#a8b0c6] leading-relaxed">
              WILD sembolü SCATTER/BONUS dışındaki tüm sembollerin yerine geçer. Hem eğlen hem kazan!
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
