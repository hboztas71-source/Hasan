import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckSquare,
  Crown,
  Database,
  Eye,
  Maximize2,
  MessageCircle,
  Minimize2,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Smile,
  Smartphone,
  Star,
  Timer,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import burgundyFeltImg from '../assets/images/burgundy_okey_felt_1798410797041.jpg';
import avatarGamze from '../assets/images/okey_avatar_gamze_1798406640149.jpg';
import avatarEmre from '../assets/images/okey_avatar_emre_1798406642151.jpg';
import avatarDerya from '../assets/images/okey_avatar_derya_1798406640781.jpg';
import { api } from '../lib/api';
import { audioEngine } from '../lib/audioEngine';
import {
  computeReadyOpenSummary,
  sortRackByPairs,
  sortRackBySeri,
} from '../lib/okeyClientHelpers';
import { OkeyResultModal } from './OkeyResultModal';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './SlotGlyphs';
import {
  OKEY_ENTRY_BETS,
  OKEY_TURBO_TABLES,
  type GameFairnessInfo,
  type OkeyBotTurnSummary,
  type OkeyColor,
  type OkeyMode,
  type OkeyRoundPublicState,
  type OkeyTile,
  type OkeyTurboStar,
  type UserPublic,
} from '../shared/types';

interface Okey101GameViewProps {
  user: UserPublic | null;
  onBack: () => void;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
  sfxMuted?: boolean;
  onToggleSfx?: () => void;
  dbWarning?: string | null;
}

const QUICK_EMOJIS = ['😊', '👏', '🔥', '👑', '🍀', '🎯', '😂', '💪'];

const AVATAR_MAP: Record<string, string> = {
  gamze: avatarGamze,
  emre: avatarEmre,
  derya: avatarDerya,
};

function getOpponentAvatar(key?: string): string {
  return (key && AVATAR_MAP[key]) || avatarGamze;
}

const PREVIEW_HAND: OkeyTile[] = [
  { id: 'pv-1', color: 'red', value: 9 },
  { id: 'pv-2', color: 'red', value: 10 },
  { id: 'pv-3', color: 'red', value: 11 },
  { id: 'pv-4', color: 'red', value: 12 },
  { id: 'pv-5', color: 'yellow', value: 10 },
  { id: 'pv-6', color: 'yellow', value: 11 },
  { id: 'pv-7', color: 'yellow', value: 12 },
  { id: 'pv-8', color: 'yellow', value: 13 },
  { id: 'pv-9', color: 'blue', value: 6 },
  { id: 'pv-10', color: 'red', value: 6 },
  { id: 'pv-11', color: 'yellow', value: 6 },
  { id: 'pv-12', color: 'blue', value: 2 },
  { id: 'pv-13', color: 'black', value: 3 },
  { id: 'pv-14', color: 'joker', value: 0, isJoker: true, isFakeJoker: true },
  { id: 'pv-15', color: 'black', value: 8 },
  { id: 'pv-16', color: 'yellow', value: 8 },
  { id: 'pv-17', color: 'yellow', value: 8 },
  { id: 'pv-18', color: 'black', value: 11 },
  { id: 'pv-19', color: 'black', value: 12 },
  { id: 'pv-20', color: 'blue', value: 12 },
  { id: 'pv-21', color: 'blue', value: 13 },
  { id: 'pv-22', color: 'red', value: 4 },
];

const PREVIEW_INDICATOR: OkeyTile = { id: 'pv-ind', color: 'black', value: 4 };
const PREVIEW_DISCARD: OkeyTile = { id: 'pv-dis', color: 'red', value: 1 };
const PREVIEW_TOP_DISCARD: OkeyTile = { id: 'pv-td', color: 'black', value: 1 };
const PREVIEW_RIGHT_DISCARD: OkeyTile = { id: 'pv-rd', color: 'blue', value: 1 };
const PREVIEW_PLAYER_DISCARD: OkeyTile = { id: 'pv-pd', color: 'black', value: 1 };

function tileColorClass(color: OkeyColor): string {
  switch (color) {
    case 'red':
      return 'text-[#b91c1c]';
    case 'blue':
      return 'text-[#1d4ed8]';
    case 'black':
      return 'text-[#18181b]';
    case 'yellow':
      return 'text-[#ca8a04]';
    case 'joker':
      return 'text-[#92400e]';
  }
}

function tileDotBg(color: OkeyColor): string {
  switch (color) {
    case 'red':
      return 'bg-[#dc2626]';
    case 'blue':
      return 'bg-[#2563eb]';
    case 'black':
      return 'bg-[#18181b]';
    case 'yellow':
      return 'bg-[#eab308]';
    case 'joker':
      return 'bg-[#d97706]';
  }
}

function colorNameTr(color: OkeyColor): string {
  switch (color) {
    case 'red':
      return 'Kırmızı';
    case 'blue':
      return 'Mavi';
    case 'black':
      return 'Siyah';
    case 'yellow':
      return 'Sarı';
    case 'joker':
      return 'Sahte Okey';
  }
}

function formatShortChips(amount: number): string {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (amount >= 10_000) return `${(amount / 1_000).toFixed(amount >= 100_000 ? 1 : 2).replace(/\.0$/, '')}K`;
  return amount.toLocaleString('tr-TR');
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function makeClientIdemKey(): string {
  return `okey_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

interface IvoryTileProps {
  tile: OkeyTile;
  selected?: boolean;
  multiSelected?: boolean;
  size?: 'xs' | 'sm' | 'rack' | 'slot';
  asDiv?: boolean;
  draggable?: boolean;
  glow?: 'none' | 'green' | 'gold';
  onClick?: (e: React.MouseEvent) => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  onPointerUp?: (e: React.PointerEvent) => void;
}

const IvoryTile: React.FC<IvoryTileProps> = ({
  tile,
  selected,
  multiSelected,
  size = 'rack',
  asDiv,
  draggable,
  glow = 'none',
  onClick,
  onDragStart,
  onDragOver,
  onDrop,
  onPointerDown,
  onPointerUp,
}) => {
  const isFake = Boolean(tile.isFakeJoker);
  const isJoker = Boolean(tile.isJoker);

  const dims =
    size === 'xs'
      ? 'w-[22px] h-[30px] sm:w-[26px] sm:h-[36px] text-[13px] sm:text-[16px] rounded-[4px]'
      : size === 'sm'
      ? 'w-[28px] h-[38px] sm:w-[34px] sm:h-[46px] text-[16px] sm:text-[21px] rounded-[5px]'
      : size === 'slot'
      ? 'w-[29px] h-[38px] sm:w-[32px] sm:h-[42px] [@media(max-height:480px)]:w-[28px] [@media(max-height:480px)]:h-[36px] lg:w-[40px] lg:h-[48px] text-[15px] sm:text-[18px] [@media(max-height:480px)]:text-[14px] lg:text-[22px] rounded-[6px]'
      : 'w-[30px] min-[390px]:w-[32px] min-[430px]:w-[35px] h-[44px] min-[390px]:h-[48px] min-[430px]:h-[52px] sm:w-[40px] sm:h-[52px] [@media(max-height:480px)]:w-[44px] [@media(max-height:480px)]:h-[48px] md:w-[48px] md:h-[64px] lg:w-[54px] lg:h-[74px] text-[17px] min-[390px]:text-[19px] min-[430px]:text-[21px] sm:text-[22px] [@media(max-height:480px)]:text-[23px] md:text-[28px] lg:text-[34px] rounded-[5px] sm:rounded-[7px]';

  const ringClass =
    selected || multiSelected
      ? '-translate-y-1.5 sm:-translate-y-2 ring-2 ring-[#facc15] shadow-[0_8px_18px_rgba(250,204,21,0.5),inset_0_2px_1px_rgba(255,255,255,0.95)] z-20'
      : glow === 'green'
      ? 'ring-2 ring-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.7),0_3px_0_#b69d78,inset_0_1px_1px_rgba(255,255,255,0.95)]'
      : glow === 'gold'
      ? 'ring-2 ring-[#facc15] shadow-[0_0_16px_rgba(250,204,21,0.65),0_3px_0_#b69d78,inset_0_1px_1px_rgba(255,255,255,0.95)]'
      : 'hover:-translate-y-0.5 shadow-[0_3px_0_#b69d78,0_5px_10px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.95)]';

  const cls = `relative select-none flex flex-col items-center justify-center transition-transform duration-150 shrink-0 touch-none ${
    asDiv ? '' : 'cursor-pointer'
  } ${dims} ${ringClass}`;

  const style: React.CSSProperties = {
    background: 'linear-gradient(180deg, #fffef9 0%, #f5ead4 74%, #e5d2b0 100%)',
    border: '1px solid #cdb594',
  };

  const inner = (
    <>
      {isJoker && !isFake && (
        <span className="absolute top-0 right-0 sm:-top-1 sm:-right-1 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-gradient-to-br from-[#fde047] to-[#d97706] text-[#1c0c02] flex items-center justify-center text-[7px] sm:text-[8px] font-black shadow">
          ★
        </span>
      )}
      {isFake ? (
        <div className="flex flex-col items-center justify-center leading-none">
          <Crown
            className={`${
              size === 'xs'
                ? 'w-3 h-3'
                : size === 'sm' || size === 'slot'
                ? 'w-4 h-4 sm:w-5 sm:h-5'
                : 'w-4 h-4 sm:w-6 sm:h-6 lg:w-7 lg:h-7'
            } text-[#b45309] fill-[#facc15]`}
          />
          <span
            className={`${
              size === 'xs' ? 'text-[5px]' : 'text-[6px] min-[390px]:text-[7px] sm:text-[8px]'
            } font-black tracking-tight whitespace-nowrap text-[#7c2d12] mt-0.5 leading-none`}
          >
            OKEY
          </span>
        </div>
      ) : (
        <>
          <span
            className={`font-black leading-none tracking-tight tabular-nums ${tileColorClass(
              tile.color
            )}`}
            style={{ textShadow: '0 1px 0 rgba(255,255,255,0.85)' }}
          >
            {tile.value}
          </span>
          <span
            className={`${
              size === 'xs'
                ? 'w-1 h-1 mt-0.5'
                : 'w-1.5 h-1.5 sm:w-2 sm:h-2 mt-0.5 sm:mt-1'
            } rounded-full ${tileDotBg(tile.color)} shadow-inner`}
          />
        </>
      )}
    </>
  );

  if (asDiv) {
    return (
      <div
        aria-label={isFake ? 'Sahte Okey' : `${colorNameTr(tile.color)} ${tile.value}`}
        className={cls}
        style={style}
      >
        {inner}
      </div>
    );
  }

  return (
    <button
      type="button"
      draggable={draggable}
      onClick={onClick}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      aria-label={isFake ? 'Sahte Okey' : `${colorNameTr(tile.color)} ${tile.value}`}
      className={cls}
      style={style}
    >
      {inner}
    </button>
  );
};

interface WoodMedallionProps {
  kind: 'seri' | 'cift';
  direction: 'down' | 'up';
  disabled?: boolean;
  onClick: () => void;
  title: string;
}

const WoodMedallion: React.FC<WoodMedallionProps> = ({
  kind,
  direction,
  disabled,
  onClick,
  title,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    title={title}
    aria-label={title}
    className={`relative w-[36px] h-[36px] sm:w-[40px] sm:h-[40px] [@media(max-height:480px)]:w-[38px] [@media(max-height:480px)]:h-[38px] lg:w-[50px] lg:h-[50px] rounded-full flex flex-col items-center justify-center transition-transform duration-150 shrink-0 cursor-pointer border-2 border-[#d49a47] shadow-[0_3px_0_#381a06,0_5px_12px_rgba(0,0,0,0.55),inset_0_2px_2px_rgba(255,222,162,0.45)] ${
      disabled
        ? 'opacity-50 cursor-not-allowed'
        : 'hover:scale-105 active:scale-95 active:translate-y-0.5'
    }`}
    style={{
      background:
        'radial-gradient(circle at 35% 28%, #b66c27 0%, #834413 55%, #512508 100%)',
    }}
  >
    {direction === 'up' && (
      <ArrowUp className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#fef08a] -mb-0.5 drop-shadow" />
    )}
    <div className="flex items-center gap-[2px]">
      {(kind === 'seri' ? ['1', '2', '3'] : ['1', '1']).map((num, idx) => (
        <span
          key={idx}
          className={`px-[2px] sm:px-[3px] py-[1px] rounded-[2px] bg-[#fffaf0] text-[8px] sm:text-[10px] font-black leading-none shadow-sm ${
            kind === 'seri'
              ? idx === 0
                ? 'text-[#1d4ed8]'
                : idx === 1
                ? 'text-[#b91c1c]'
                : 'text-[#18181b]'
              : 'text-[#1d4ed8]'
          }`}
        >
          {num}
        </span>
      ))}
    </div>
    {direction === 'down' && (
      <ArrowDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#fef08a] -mt-0.5 drop-shadow" />
    )}
  </button>
);

export const Okey101GameView: React.FC<Okey101GameViewProps> = ({
  user,
  onBack,
  onUserUpdated,
  onRequireAuth,
  sfxMuted = false,
  onToggleSfx,
  dbWarning = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [round, setRound] = useState<OkeyRoundPublicState | null>(null);
  const [localHand, setLocalHand] = useState<OkeyTile[]>(PREVIEW_HAND);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [multiSelectIds, setMultiSelectIds] = useState<string[]>([]);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [entryBet, setEntryBet] = useState<number>(50);
  const [mode, setMode] = useState<OkeyMode>('katlamasiz');
  const [turboStars, setTurboStars] = useState<OkeyTurboStar | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [timer, setTimer] = useState(45);
  const [chatText, setChatText] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [scoreOpen, setScoreOpen] = useState(false);
  const [turboOpen, setTurboOpen] = useState(false);
  const [fairnessOpen, setFairnessOpen] = useState(false);
  const [fairnessData, setFairnessData] = useState<GameFairnessInfo | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [dbInfoOpen, setDbInfoOpen] = useState(false);
  const [resultMinimized, setResultMinimized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [botSummaryBanner, setBotSummaryBanner] = useState<OkeyBotTurnSummary | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const pointerDragRef = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const [playerBubble, setPlayerBubble] = useState<string | null>(null);
  const [profileOpp, setProfileOpp] = useState<
    OkeyRoundPublicState['opponents'][number] | null
  >(null);

  const bubbleTimerRef = useRef<number | null>(null);
  const botBannerTimerRef = useRef<number | null>(null);

  // Track viewport orientation & fullscreen status
  useEffect(() => {
    const checkLayout = () => {
      setIsPortrait(window.innerHeight > window.innerWidth && window.innerWidth < 768);
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    checkLayout();
    window.addEventListener('resize', checkLayout);
    window.addEventListener('orientationchange', checkLayout);
    document.addEventListener('fullscreenchange', checkLayout);
    return () => {
      window.removeEventListener('resize', checkLayout);
      window.removeEventListener('orientationchange', checkLayout);
      document.removeEventListener('fullscreenchange', checkLayout);
    };
  }, []);

  const toggleFullscreen = async (lockLandscape = false) => {
    try {
      if (!document.fullscreenElement) {
        const el = containerRef.current ?? document.documentElement;
        await el.requestFullscreen();
        if (lockLandscape && 'orientation' in screen && typeof (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock === 'function') {
          try {
            await (screen.orientation as ScreenOrientation & { lock: (o: string) => Promise<void> }).lock('landscape');
          } catch {
            // iOS Safari / desktop browsers ignore orientation.lock gracefully
          }
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      notify('Tam ekran bu tarayıcıda desteklenmiyor. Telefonu yatay çevirebilirsiniz.');
    }
  };

  const playClick = () => {
    if (!sfxMuted) {
      try {
        audioEngine.playClick();
      } catch {
        // ignore audio errors
      }
    }
  };

  const playWin = () => {
    if (!sfxMuted) {
      try {
        audioEngine.playWin('big');
      } catch {
        // ignore
      }
    }
  };

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  };

  // Auto-reconnect active saved round if user refreshed or disconnected
  useEffect(() => {
    if (!user) return;
    let active = true;
    void api
      .okeyActive()
      .then((res) => {
        if (!active || !res.round) return;
        setRound(res.round);
        setLocalHand(res.round.hand);
        setMode(res.round.mode);
        setTurboStars(res.round.turboStars);
        setEntryBet(res.round.entryBet);
        notify('Devam eden 101 Okey masanıza geri dönüldü!');
      })
      .catch(() => {
        // silent if offline
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Keep local rack custom ordering intact while syncing draws/discards
  useEffect(() => {
    if (!round) {
      setLocalHand(PREVIEW_HAND);
      return;
    }
    setLocalHand((prev) => {
      const serverIds = new Set(round.hand.map((t) => t.id));
      const kept = prev.filter((t) => serverIds.has(t.id));
      const keptIds = new Set(kept.map((t) => t.id));
      const added = round.hand.filter((t) => !keptIds.has(t.id));
      const merged = [...kept, ...added];
      return merged.length > 0 ? merged : round.hand;
    });
  }, [round?.roundId, round?.hand]);

  // Automatically open Result Modal whenever a round transitions to a finished state
  useEffect(() => {
    if (round && round.status !== 'active') {
      setResultMinimized(false);
    }
  }, [round?.roundId, round?.status]);

  // Player max thinking countdown (informational only — NEVER blocks actions!)
  useEffect(() => {
    if (!round || round.status !== 'active') return;
    setTimer(45);
    const interval = window.setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [round?.turnCount, round?.phase, round?.status, round?.roundId]);

  // Brief non-blocking summary of what bots just played (auto-hides in 3.2s; player can act immediately!)
  useEffect(() => {
    if (!botSummaryBanner) return;
    if (botBannerTimerRef.current) window.clearTimeout(botBannerTimerRef.current);
    botBannerTimerRef.current = window.setTimeout(() => {
      setBotSummaryBanner(null);
    }, 3200);
    return () => {
      if (botBannerTimerRef.current) window.clearTimeout(botBannerTimerRef.current);
    };
  }, [botSummaryBanner]);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (botBannerTimerRef.current) window.clearTimeout(botBannerTimerRef.current);
    };
  }, []);

  const rowSplit = useMemo(() => {
    const mid = Math.ceil(localHand.length / 2);
    return {
      top: localHand.slice(0, mid),
      bottom: localHand.slice(mid),
    };
  }, [localHand]);

  const currentPrizePreview = useMemo(() => {
    if (!turboStars) return { pot: entryBet * 4, first: entryBet * 4, second: 0 };
    const tier = OKEY_TURBO_TABLES.find((t) => t.stars === turboStars) ?? OKEY_TURBO_TABLES[0];
    const pot = entryBet * tier.potMultiplier;
    const second = Math.round((pot * tier.secondPlacePct) / 100);
    return { pot, first: pot - second, second };
  }, [entryBet, turboStars]);

  const startRound = async (bet = entryBet, selectedMode = mode, selectedStars = turboStars) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.okeyStart({
        bet,
        mode: selectedMode,
        turboStars: selectedStars,
        idempotencyKey: makeClientIdemKey(),
      });
      setRound(res.round);
      setLocalHand(res.round.hand);
      setSelectedId(res.round.hand[res.round.hand.length - 1]?.id ?? null);
      setMultiSelectIds([]);
      setMultiSelectMode(false);
      setResultMinimized(false);
      setBotSummaryBanner(null);
      setTurboOpen(false);
      onUserUpdated(res.user);
      playClick();
      notify(
        res.reused
          ? 'Mevcut aktif masanıza geri bağlanıldı!'
          : `Masa açıldı! Ödül havuzu: ${res.round.pot.toLocaleString('tr-TR')} TL`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Masa başlatılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleDraw = async (source: 'deck' | 'discard') => {
    if (!round || round.status !== 'active' || busy) return;
    if (round.phase !== 'draw') {
      notify('Önce elinden bir taş seçip Yere At.');
      return;
    }
    setBusy(true);
    setError(null);
    setBotSummaryBanner(null);
    try {
      const res = await api.okeyDraw(round.roundId, source);
      setRound(res.round);
      onUserUpdated(res.user);
      if (res.drawnTile) setSelectedId(res.drawnTile.id);
      playClick();
      if (res.round.status === 'won') playWin();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Taş çekilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenMelds = async (kind: 'seri' | 'cift') => {
    if (!round || round.status !== 'active' || busy) return;
    if (round.phase !== 'discard') {
      notify('El açmadan önce desteden veya yandan taş çekmelisin.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const tileIds = multiSelectIds.length >= 2 ? multiSelectIds : undefined;
      const res = await api.okeyOpen(round.roundId, kind, tileIds);
      setRound(res.round);
      setMultiSelectIds([]);
      setMultiSelectMode(false);
      setSelectedId(null);
      onUserUpdated(res.user);
      playWin();
      notify(
        res.round.status === 'won'
          ? 'Tebrikler! Elini bitirdiniz!'
          : kind === 'seri'
          ? 'Seri açıldı!'
          : 'Çift açıldı!'
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Açılış başarısız.');
    } finally {
      setBusy(false);
    }
  };

  const handleLayoff = async (targetMeldId?: string) => {
    if (!round || round.status !== 'active' || busy) return;
    if (!selectedId) {
      notify('İşlemek için ıstakadan bir taş seç.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.okeyLayoff(round.roundId, selectedId, targetMeldId);
      setRound(res.round);
      setSelectedId(null);
      onUserUpdated(res.user);
      playWin();
      notify('Taş seriye başarıyla işlendi!');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Taş işlenemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleDiscard = async () => {
    if (!round || round.status !== 'active' || busy) return;
    if (round.phase !== 'discard') {
      notify('Önce desteden veya yandan taş çekmelisin.');
      return;
    }
    const targetId = selectedId ?? localHand[localHand.length - 1]?.id;
    if (!targetId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.okeyDiscard(round.roundId, targetId);
      setRound(res.round);
      setSelectedId(null);
      setMultiSelectIds([]);
      onUserUpdated(res.user);
      playClick();
      if (
        res.round.lastBotTurns &&
        res.round.lastBotTurns.length > 0 &&
        res.round.status === 'active'
      ) {
        const last = res.round.lastBotTurns[res.round.lastBotTurns.length - 1];
        setBotSummaryBanner(last);
      }
      if (res.round.status === 'won') {
        playWin();
        notify(`KAZANDINIZ! +${res.round.payout?.toLocaleString('tr-TR') ?? ''} TL`);
      } else if (res.round.status === 'lost') {
        notify(`${res.round.winnerName ?? 'Rakip'} elini bitirdi.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Taş atılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleAbandonRound = async () => {
    if (!round) {
      onBack();
      return;
    }
    setBusy(true);
    try {
      const res = await api.okeyAbandon(round.roundId);
      setRound(res.round);
      onUserUpdated(res.user);
      setExitConfirmOpen(false);
      notify(
        `Oyun terk edildi. Ceza: ${res.penaltyApplied} TL giriş ücreti yandı, kalan bakiyen korundu.`
      );
      onBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Çıkış yapılamadı.');
    } finally {
      setBusy(false);
    }
  };

  const handleBackClick = () => {
    if (round && round.status === 'active') {
      setExitConfirmOpen(true);
    } else {
      onBack();
    }
  };

  const openFairnessModal = async () => {
    setFairnessOpen(true);
    if (!fairnessData) {
      try {
        const info = await api.getGamesFairness();
        setFairnessData(info);
      } catch {
        // silent
      }
    }
  };

  const handleSendChat = async (textOverride?: string) => {
    const raw = (textOverride ?? chatText).trim();
    if (!raw) return;
    setChatText('');
    setEmojiOpen(false);
    setPlayerBubble(raw);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => setPlayerBubble(null), 4000);
    if (!round) return;
    try {
      const res = await api.okeyChat(round.roundId, raw);
      setRound(res.round);
    } catch {
      // silent for chat
    }
  };

  const swapTilesById = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setLocalHand((prev) => {
      const fromIdx = prev.findIndex((t) => t.id === fromId);
      const toIdx = prev.findIndex((t) => t.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const tmp = next[fromIdx];
      next[fromIdx] = next[toIdx];
      next[toIdx] = tmp;
      return next;
    });
    playClick();
  };

  const handleTileClick = (tile: OkeyTile, e?: React.MouseEvent) => {
    playClick();
    if (e?.shiftKey || multiSelectMode) {
      setMultiSelectIds((prev) =>
        prev.includes(tile.id) ? prev.filter((id) => id !== tile.id) : [...prev, tile.id]
      );
      return;
    }
    setMultiSelectIds([]);
    setSelectedId((cur) => (cur === tile.id ? null : tile.id));
  };

  const activeOkeyRef = round?.okeyRef ?? { color: 'black' as const, value: 5 };

  const sortHandSeri = () => {
    setLocalHand((prev) => sortRackBySeri(prev, activeOkeyRef));
    playClick();
    notify('Taşlar seri ve set sırasına dizildi.');
  };

  const sortHandPairs = () => {
    setLocalHand((prev) => sortRackByPairs(prev, activeOkeyRef));
    playClick();
    notify('Taşlar çiftler yan yana gelecek şekilde dizildi.');
  };

  const topOpp = round?.opponents.find((o) => o.id === 'top');
  const leftOpp = round?.opponents.find((o) => o.id === 'left');
  const rightOpp = round?.opponents.find((o) => o.id === 'right');

  const topName = topOpp?.name ?? 'Gamze';
  const leftName = leftOpp?.name ?? 'Emre';
  const rightName = rightOpp?.name ?? 'Derya';

  const topChips = topOpp?.chips ?? 6750;
  const leftChips = leftOpp?.chips ?? 5500;
  const rightChips = rightOpp?.chips ?? 5600;

  // Player actions are NEVER locked by bot summary banner or expired countdown!
  const isPlayerTurnToDraw = Boolean(round && round.status === 'active' && round.phase === 'draw');
  const isPlayerTurnToDiscard = Boolean(round && round.status === 'active' && round.phase === 'discard');

  const indicatorTile = round?.gosterge ?? PREVIEW_INDICATOR;
  const pickupDiscardTile = round ? round.topDiscard : PREVIEW_DISCARD;
  const topCornerDiscard = round ? round.lastDiscards?.top ?? null : PREVIEW_TOP_DISCARD;
  const rightCornerDiscard = round ? round.lastDiscards?.right ?? null : PREVIEW_RIGHT_DISCARD;
  const playerCornerDiscard = round ? round.lastDiscards?.player ?? null : PREVIEW_PLAYER_DISCARD;
  const deckRemaining = round?.deckCount ?? 17;
  const minOpenPts = round?.minOpenPoints ?? 101;
  const minOpenPairs = round?.minOpenPairs ?? 5;
  const potDisplay = round?.pot ?? currentPrizePreview.pot;

  const readyOpen = useMemo(
    () => computeReadyOpenSummary(localHand, activeOkeyRef, minOpenPts, minOpenPairs),
    [localHand, activeOkeyRef.color, activeOkeyRef.value, minOpenPts, minOpenPairs]
  );

  const allTableMelds = useMemo(() => {
    if (!round) return [];
    const list: Array<{
      id: string;
      ownerName: string;
      kind: 'seri' | 'cift';
      points: number;
      tiles: OkeyTile[];
    }> = [];
    for (const m of round.playerMelds) {
      list.push({
        id: m.id,
        ownerName: user?.username ?? 'Sen',
        kind: m.kind,
        points: m.points,
        tiles: m.tiles,
      });
    }
    for (const opp of round.opponents) {
      for (const m of opp.melds) {
        list.push({
          id: m.id,
          ownerName: opp.name,
          kind: m.kind,
          points: m.points,
          tiles: m.tiles,
        });
      }
    }
    return list;
  }, [round, user?.username]);

  const activeTurnSeatLabel =
    round?.status === 'won'
      ? `KAZANDINIZ · +${(round.payout ?? 0).toLocaleString('tr-TR')} TL`
      : round?.status === 'lost'
      ? `KAYBETTİNİZ · Kazanan: ${round.winnerName ?? 'Rakip'}`
      : round?.status === 'abandoned'
      ? `Masa terk edildi (${round.entryBet} TL ceza)`
      : round?.status === 'active'
      ? timer === 0
        ? round.phase === 'draw'
          ? 'Süre doldu · Taş çekebilirsiniz'
          : 'Süre doldu · Hamlenizi yapabilirsiniz'
        : round.phase === 'draw'
        ? `Sıra Sende: Taş Çek · ${formatTimer(timer)}`
        : `Sıra Sende: Aç / İşle / Yere At · ${formatTimer(timer)}`
      : `${mode === 'katlamali' ? 'Katlamalı' : 'Katlamasız'} · 101 Okey`;

  const renderTileButton = (tile: OkeyTile) => (
    <IvoryTile
      key={tile.id}
      tile={tile}
      size="rack"
      draggable
      selected={selectedId === tile.id}
      multiSelected={multiSelectIds.includes(tile.id)}
      onClick={(e) => {
        if (pointerDragRef.current?.moved) {
          pointerDragRef.current = null;
          return;
        }
        handleTileClick(tile, e);
      }}
      onDragStart={() => setDraggingId(tile.id)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (draggingId) swapTilesById(draggingId, tile.id);
        setDraggingId(null);
      }}
      onPointerDown={(e) => {
        pointerDragRef.current = { id: tile.id, x: e.clientX, y: e.clientY, moved: false };
      }}
      onPointerUp={(e) => {
        const start = pointerDragRef.current;
        if (!start) return;
        const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
        if (start.id !== tile.id && dist > 10) {
          start.moved = true;
          swapTilesById(start.id, tile.id);
        }
        pointerDragRef.current = null;
      }}
    />
  );

  const renderOpponentCard = (
    opp: OkeyRoundPublicState['opponents'][number] | undefined,
    fallbackName: string,
    fallbackKey: 'gamze' | 'emre' | 'derya',
    fallbackChips: number,
    compactHorizontal = false
  ) => {
    const name = opp?.name ?? fallbackName;
    const chips = opp?.chips ?? fallbackChips;
    const count = opp?.tileCount ?? 21;
    const avatar = getOpponentAvatar(opp?.avatarKey ?? fallbackKey);
    const isHighlighted = Boolean(botSummaryBanner && opp && botSummaryBanner.seatId === opp.id);

    return (
      <button
        type="button"
        onClick={() => {
          if (opp) setProfileOpp(opp);
        }}
        className={`group flex items-center gap-1.5 sm:gap-2 rounded-lg bg-[#1d050c]/92 border transition text-left shrink-0 cursor-pointer ${
          isHighlighted
            ? 'border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.6)]'
            : 'border-[#d49a47]/55 hover:border-[#fde047]'
        } ${compactHorizontal ? 'px-1.5 py-1' : 'p-1 sm:p-1.5'}`}
      >
        <div className="relative shrink-0">
          <img
            src={avatar}
            alt={name}
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:480px)]:w-8 [@media(max-height:480px)]:h-8 lg:w-11 lg:h-11 rounded-[6px] object-cover border border-[#f5c542]/75"
          />
        </div>
        <div className="min-w-0 leading-tight">
          <div className="text-[10px] sm:text-[11px] font-bold text-white whitespace-nowrap max-w-[74px] sm:max-w-[84px] lg:max-w-[96px] truncate">
            {name}
          </div>
          <div className="font-mono-num text-[9px] sm:text-[10px] font-bold text-[#fde047] tabular-nums">
            {formatShortChips(chips)}
          </div>
          <div className="text-[8px] sm:text-[9px] text-[#e5c7cf] tabular-nums whitespace-nowrap">
            {count} taş{opp && opp.openedPoints > 0 ? ` · ${opp.openedPoints}` : ''}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div
      ref={containerRef}
      data-testid="okey-root"
      className="fixed inset-0 z-50 h-dvh w-full max-w-full overflow-hidden flex flex-col justify-between text-white select-none bg-[#1c040b]"
    >
      {/* Rich Burgundy / Dark Crimson Velvet Felt Backdrop */}
      <img
        src={burgundyFeltImg}
        alt="ROYALORA VİP Bordo 101 Okey Masası"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 60% at 50% 42%, rgba(118,22,46,0.22) 0%, rgba(44,6,17,0.48) 65%, rgba(16,2,6,0.78) 100%)',
        }}
      />

      {/* ==================== TOP EDGE HUD BAR ==================== */}
      <header className="relative z-20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 lg:px-3 pt-1 [@media(max-height:480px)]:pt-0.5 sm:pt-1.5 shrink-0">
        {/* Top Row (Mobile Portrait) / Left Group (Landscape & Desktop) */}
        <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 min-w-0">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={openFairnessModal}
              title="Oyuncu Bilgisi, Bakiye & Adil Oyun"
              className="h-7 sm:h-8 lg:h-9 pl-1 pr-1.5 sm:pr-2 rounded-lg bg-[#1d050c]/90 border border-[#d49a47]/65 flex items-center gap-1 shadow cursor-pointer shrink-0 max-w-[175px] sm:max-w-[116px] lg:max-w-[180px]"
            >
              {user ? (
                <div className="shrink-0 scale-75 origin-center -mx-1">
                  <UserAvatar avatarUrl={user.avatarUrl} username={user.username} size="sm" />
                </div>
              ) : (
                <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#fde047] to-[#b45309] text-[#1c0c02] font-black text-[9px] flex items-center justify-center shrink-0">
                  ₺
                </span>
              )}
              <div className="flex items-center gap-1 min-w-0">
                {user && (
                  <span className="sm:hidden lg:inline text-[10px] font-bold text-white truncate max-w-[74px] lg:max-w-[82px]">
                    {user.username}
                  </span>
                )}
                <span className="font-mono-num text-[10px] sm:text-[11px] font-extrabold text-[#fef08a] tabular-nums shrink-0">
                  {user ? `${formatShortChips(user.chips)} TL` : '156.8K'}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={handleBackClick}
              title="Lobiye Dön"
              aria-label="Lobiye Dön"
              className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/50 hover:border-[#fde047] flex items-center justify-center text-[#fef08a] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            {/* Desktop/Landscape utility icons inline */}
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              {onToggleSfx && (
                <button
                  type="button"
                  onClick={onToggleSfx}
                  title={sfxMuted ? 'Sesi Aç' : 'Sesi Kapat'}
                  aria-label={sfxMuted ? 'Sesi Aç' : 'Sesi Kapat'}
                  className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/50 hover:border-[#fde047] flex items-center justify-center text-[#f5d08a] cursor-pointer shrink-0"
                >
                  {sfxMuted ? (
                    <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => void toggleFullscreen(true)}
                title={isFullscreen ? 'Tam Ekrandan Çık' : 'Yatay Tam Ekran'}
                aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Yatay Tam Ekran'}
                className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/50 hover:border-[#fde047] flex items-center justify-center text-[#f5d08a] cursor-pointer shrink-0"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>

              <PWAInstallButton
                compact
                className="hidden lg:inline-flex items-center gap-1 h-8 px-2 rounded-full bg-[#3d0c1a]/90 border border-[#d49a47]/55 hover:border-[#fde047] text-[10px] font-bold text-[#fef08a] cursor-pointer shrink-0"
              />

              {dbWarning && (
                <button
                  type="button"
                  onClick={() => setDbInfoOpen(true)}
                  title="Veritabanı Bilgisi"
                  aria-label="Veritabanı Bilgisi"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-900/75 border border-amber-400/60 flex items-center justify-center text-amber-300 cursor-pointer shrink-0"
                >
                  <Database className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile Portrait Right Pot Pill (keeps Row 1 spacious & balanced) */}
          <button
            type="button"
            onClick={() => setScoreOpen((v) => !v)}
            title="Ödül Havuzu & Skor"
            className="sm:hidden h-7 px-2 rounded-lg bg-[#1d050c]/90 border border-[#d49a47]/65 flex items-center gap-1 shadow cursor-pointer shrink-0"
          >
            <span className="font-mono-num text-[11px] font-black text-[#fef08a] tabular-nums">
              {potDisplay.toLocaleString('tr-TR')}
            </span>
            <Trophy className="w-3.5 h-3.5 text-[#f5c542]" />
          </button>
        </div>

        {/* Mobile Portrait Utility Icon Row (Zero collision at 360px!) */}
        <div className="flex sm:hidden items-center justify-between gap-1 px-0.5">
          <div className="flex items-center gap-1.5">
            {onToggleSfx && (
              <button
                type="button"
                onClick={onToggleSfx}
                title={sfxMuted ? 'Sesi Aç' : 'Sesi Kapat'}
                aria-label={sfxMuted ? 'Sesi Aç' : 'Sesi Kapat'}
                className="w-7 h-7 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/50 flex items-center justify-center text-[#f5d08a] cursor-pointer shrink-0"
              >
                {sfxMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen(true)}
              title={isFullscreen ? 'Tam Ekrandan Çık' : 'Yatay Tam Ekran'}
              aria-label={isFullscreen ? 'Tam Ekrandan Çık' : 'Yatay Tam Ekran'}
              className="w-7 h-7 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/50 flex items-center justify-center text-[#f5d08a] cursor-pointer shrink-0"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
            {dbWarning && (
              <button
                type="button"
                onClick={() => setDbInfoOpen(true)}
                title="Veritabanı Bilgisi"
                aria-label="Veritabanı Bilgisi"
                className="w-7 h-7 rounded-full bg-amber-900/75 border border-amber-400/60 flex items-center justify-center text-amber-300 cursor-pointer shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTurboOpen(true)}
              title="Turbo Yıldızlı Masalar"
              aria-label="Turbo Masalar"
              className="h-7 px-2 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/55 flex items-center gap-1 text-[#fde047] text-[10px] font-bold cursor-pointer shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{turboStars ? `${turboStars}★` : 'Turbo'}</span>
            </button>
            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              title="Masa Sohbeti"
              aria-label="Masa Sohbeti"
              className="w-7 h-7 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/50 flex items-center justify-center text-[#f5d08a] cursor-pointer shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void openFairnessModal()}
              title="Adil Oyun & Şeffaf RNG"
              aria-label="Adil Oyun & Olasılıklar"
              className="w-7 h-7 rounded-full bg-[#1d050c]/90 border border-emerald-400/55 flex items-center justify-center text-emerald-300 cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center: Top Opponent Card (Desktop & Landscape — compact to never collide!) */}
        <div className="hidden sm:flex items-center gap-1 md:gap-1.5 lg:gap-3 min-w-0 shrink">
          <div className="px-1.5 py-0.5 rounded bg-[#18040a]/90 border border-[#d49a47]/65 text-center shadow shrink-0">
            <div className="font-mono-num text-[11px] lg:text-sm font-black text-white leading-tight tabular-nums">
              {minOpenPts}
            </div>
            <div className="text-[7px] uppercase tracking-wider text-[#f5d08a] leading-none">
              Açma
            </div>
          </div>

          {renderOpponentCard(topOpp, topName, 'gamze', topChips, true)}

          <div className="px-1.5 py-0.5 rounded bg-[#18040a]/90 border border-[#d49a47]/65 text-center shadow shrink-0">
            <div className="font-mono-num text-[11px] lg:text-sm font-black text-[#fde047] leading-tight tabular-nums">
              {round?.playerOpenedPoints ?? 0}
            </div>
            <div className="text-[7px] uppercase tracking-wider text-[#f5d08a] leading-none">
              Puan
            </div>
          </div>
        </div>

        {/* Right (Landscape & Desktop): Turbo + Chat + Fairness + Pot */}
        <div className="hidden sm:flex items-center gap-1 lg:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setTurboOpen(true)}
            title="Turbo Yıldızlı Masalar"
            aria-label="Turbo Masalar"
            className="h-8 lg:h-9 w-8 lg:w-auto lg:px-2.5 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/55 hover:border-[#fde047] flex items-center justify-center gap-1 text-[#fde047] text-[11px] font-bold cursor-pointer shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{turboStars ? `${turboStars}★` : 'Turbo'}</span>
          </button>

          <button
            type="button"
            onClick={() => setChatOpen((v) => !v)}
            title="Masa Sohbeti"
            aria-label="Masa Sohbeti"
            className="w-8 h-8 lg:w-9 lg:h-9 rounded-full bg-[#1d050c]/90 border border-[#d49a47]/50 hover:border-[#fde047] flex items-center justify-center text-[#f5d08a] cursor-pointer shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => void openFairnessModal()}
            title="Adil Oyun & Şeffaf RNG"
            aria-label="Adil Oyun & Olasılıklar"
            className="w-8 h-8 lg:w-9 lg:h-9 rounded-full bg-[#1d050c]/90 border border-emerald-400/55 hover:border-emerald-300 flex items-center justify-center text-emerald-300 cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            type="button"
            onClick={() => setScoreOpen((v) => !v)}
            title="Ödül Havuzu & Skor"
            className="h-8 lg:h-9 px-2 lg:px-3 rounded-lg bg-[#1d050c]/90 border border-[#d49a47]/65 flex items-center gap-1 shadow cursor-pointer shrink-0"
          >
            <span className="font-mono-num text-[11px] sm:text-xs font-black text-[#fef08a] tabular-nums">
              {potDisplay.toLocaleString('tr-TR')}
            </span>
            <Trophy className="w-3.5 h-3.5 text-[#f5c542]" />
          </button>
        </div>
      </header>

      {/* Portrait Mobile Opponents Row + Landscape Hint */}
      {isPortrait && (
        <div className="relative z-20 px-2 pt-1.5 flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            {renderOpponentCard(leftOpp, leftName, 'emre', leftChips, true)}
            {renderOpponentCard(topOpp, topName, 'gamze', topChips, true)}
            {renderOpponentCard(rightOpp, rightName, 'derya', rightChips, true)}
          </div>
          <button
            type="button"
            onClick={() => void toggleFullscreen(true)}
            className="w-full py-1 rounded-lg bg-[#420c1c]/90 border border-[#d49a47]/50 text-[10px] font-bold text-[#fef08a] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5 rotate-90 text-[#f5c542]" />
            En iyi deneyim için telefonu yatay çevirin veya Tam Ekran yapın
          </button>
        </div>
      )}

      {/* ==================== MIDDLE PLAY ARENA (SIDE BOTS + GRID MAT) ==================== */}
      <main className="relative z-10 flex-1 min-h-0 flex items-stretch justify-between gap-1 sm:gap-2 [@media(max-height:480px)]:gap-1 px-1 sm:px-2.5 lg:px-3 py-0.5 sm:py-1 [@media(max-height:480px)]:py-0.5">
        {/* LEFT COLUMN: Top discard + Left BOT + Pickup discard (Yandan Al) */}
        <div className="hidden sm:flex flex-col items-center justify-center gap-1 [@media(min-height:520px)]:justify-between w-[108px] md:w-[120px] lg:w-[144px] shrink-0 py-0.5 overflow-hidden">
          {/* Top-left slot (real Top BOT discard) */}
          <div className="hidden [@media(min-height:481px)]:flex flex-col items-center opacity-90">
            {topCornerDiscard ? (
              <IvoryTile tile={topCornerDiscard} size="slot" asDiv />
            ) : (
              <div className="w-[28px] h-[36px] lg:w-[40px] lg:h-[48px] rounded-[6px] border border-dashed border-[#d49a47]/35 bg-black/20" />
            )}
          </div>

          {/* Left BOT */}
          {renderOpponentCard(leftOpp, leftName, 'emre', leftChips, true)}

          {/* Bottom-left slot: Yandan Al (Iskarta) */}
          <button
            type="button"
            disabled={!pickupDiscardTile && Boolean(round)}
            onClick={() => void handleDraw('discard')}
            title="Yandan Al (Iskarta)"
            aria-label="Yandan Al"
            className="flex flex-col items-center gap-1 cursor-pointer group shrink-0 disabled:opacity-50"
          >
            {pickupDiscardTile ? (
              <IvoryTile
                tile={pickupDiscardTile}
                size="slot"
                asDiv
                glow={isPlayerTurnToDraw ? 'green' : 'none'}
              />
            ) : (
              <div className="w-[28px] h-[36px] lg:w-[44px] lg:h-[60px] rounded-[6px] border border-dashed border-[#d49a47]/35 bg-black/25 flex items-center justify-center text-[8px] text-[#f5d08a]/60">
                Boş
              </div>
            )}
            <span className="text-[8px] font-bold text-[#f5d08a]/90 tracking-wide leading-none">
              {isPlayerTurnToDraw && pickupDiscardTile ? 'Yandan Al' : 'Iskarta'}
            </span>
          </button>
        </div>

        {/* CENTER WIDE BURGUNDY GRID OPENING MAT */}
        <section
          aria-label="101 Okey Açma ve İşleme Alanı"
          className="relative flex-1 min-w-0 min-h-0 rounded-lg border border-[#e6d5b8]/45 overflow-hidden flex flex-col"
          style={{
            backgroundColor: 'rgba(30, 5, 13, 0.72)',
            backgroundImage:
              'linear-gradient(to right, rgba(245,197,66,0.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(245,197,66,0.11) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        >
          {/* Vertical Grid Section Dividers (Subtle Royal Guide Lines) */}
          <div className="pointer-events-none absolute inset-y-0 left-[44%] w-px bg-[#f5e7ce]/30" />
          <div className="pointer-events-none absolute inset-y-0 left-[82%] w-px bg-[#f5e7ce]/25" />

          {/* Status & Turn Timer Strip at top of grid */}
          <div className="relative z-10 flex items-center justify-between gap-2 px-2 py-1 bg-gradient-to-b from-black/50 to-transparent shrink-0">
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-bold text-[#fef08a] min-w-0 truncate">
              <Timer className="w-3.5 h-3.5 text-[#f5c542] shrink-0" />
              <span className="truncate">{activeTurnSeatLabel}</span>
            </div>

            <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] text-[#f5d08a]/90 shrink-0 tabular-nums">
              {round && round.status === 'active' && round.playerOpenedType === 'none' && (
                <span
                  className={`px-1.5 py-0.5 rounded font-bold border ${
                    readyOpen.canOpenSeri || readyOpen.canOpenCift
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-black/40 border-[#d49a47]/35 text-[#f5d08a]'
                  }`}
                >
                  {readyOpen.seriPoints}/{minOpenPts} · {readyOpen.pairCount}/{minOpenPairs}Ç
                </span>
              )}
              <Crown className="w-3 h-3 text-[#f5c542] hidden sm:inline" />
              <span className="hidden md:inline">ROYALORA VİP · Açma: {minOpenPts}</span>
            </div>
          </div>

          {/* Non-blocking compact bot turn summary pill */}
          {botSummaryBanner && round?.status === 'active' && (
            <div className="relative z-10 mx-2 mb-0.5 px-2.5 py-0.5 rounded bg-emerald-950/75 border border-emerald-400/45 flex items-center justify-between gap-2 text-[10px] text-emerald-100 shrink-0">
              <span className="truncate">
                <strong>{botSummaryBanner.name}:</strong> {botSummaryBanner.actionText}
              </span>
              <button
                type="button"
                onClick={() => setBotSummaryBanner(null)}
                aria-label="Kapat"
                className="text-emerald-200 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Opened Melds Area (Seri & Çift) — clickable for Taş İşle */}
          <div
            data-testid="okey-mat-melds"
            className="relative z-10 flex-1 min-h-0 overflow-y-auto px-2 py-1 flex flex-wrap content-start gap-1.5 sm:gap-2"
          >
            {allTableMelds.length > 0 ? (
              allTableMelds.map((meld) => (
                <button
                  key={meld.id}
                  type="button"
                  onClick={() => {
                    if (selectedId && round?.status === 'active') {
                      void handleLayoff(meld.id);
                    }
                  }}
                  title={
                    selectedId
                      ? 'Seçili taşı bu seriye işle'
                      : `${meld.ownerName} (${meld.kind.toUpperCase()})`
                  }
                  className={`flex items-center gap-[2px] p-1 rounded-md border transition cursor-pointer ${
                    selectedId
                      ? 'bg-[#6b1a2f]/65 border-[#facc15]/80 hover:bg-[#8a233d]/80'
                      : 'bg-black/35 border-[#d49a47]/40'
                  }`}
                >
                  {meld.tiles.map((t) => (
                    <IvoryTile key={t.id} tile={t} size="xs" asDiv />
                  ))}
                  <span className="ml-1 text-[8px] font-bold text-[#fde047] tabular-nums">
                    {meld.points > 0 ? meld.points : 'ÇİFT'}
                  </span>
                </button>
              ))
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center px-3">
                <div className="font-display text-lg sm:text-2xl lg:text-3xl font-bold tracking-[0.2em] text-[#f5e1c0]/18 pointer-events-none">
                  101 OKEY
                </div>
                {round && round.status === 'active' && (
                  <p className="text-[10px] sm:text-xs text-[#f3dce2]/75 mt-1">
                    Açılan seriler ve çiftler burada sıralanır.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Toast / Error Inline Notice */}
          {(error || toast) && (
            <div className="relative z-20 mx-2 mb-1 px-2.5 py-1 rounded-md text-[10px] sm:text-xs font-bold text-center border bg-black/80 border-[#f5c542]/60 text-[#fef08a] truncate">
              {error ? <span className="text-rose-300">{error}</span> : toast}
            </div>
          )}

          {/* Slim non-overlapping bar when a finished round's Result Modal is minimized */}
          {round && round.status !== 'active' && resultMinimized && (
            <div
              data-testid="okey-minimized-bar"
              className="relative z-20 px-2 py-1 bg-[#18030a]/95 border-t border-[#d49a47]/65 flex items-center justify-between gap-2 shrink-0"
            >
              <button
                type="button"
                onClick={() => setResultMinimized(false)}
                className="flex items-center gap-1 text-[10px] sm:text-xs font-black text-[#fde047] cursor-pointer truncate"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {round.status === 'won' ? 'KAZANDINIZ' : 'KAYBETTİNİZ'} · Sonucu Göster
                </span>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void startRound()}
                  className="px-2.5 py-1 rounded-md bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#1c0c02] font-black text-[10px] sm:text-xs cursor-pointer"
                >
                  Yeni El Başlat
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="px-2 py-1 rounded-md bg-white/10 border border-white/20 text-white font-bold text-[10px] sm:text-xs cursor-pointer"
                >
                  Çık
                </button>
              </div>
            </div>
          )}

          {/* Compact Pre-Round Setup Bar (ONLY before first game is started!) */}
          {!round && (
            <div className="relative z-20 m-1 sm:m-2 [@media(max-height:480px)]:m-1 p-1.5 [@media(max-height:480px)]:p-1.5 sm:p-2 rounded-xl bg-[#19040b]/95 border border-[#d49a47]/65 flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-1.5 shadow-xl shrink-0">
              <div className="inline-flex rounded-lg bg-black/50 p-0.5 border border-white/10 shrink-0">
                <button
                  type="button"
                  onClick={() => setMode('katlamasiz')}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                    mode === 'katlamasiz'
                      ? 'bg-[#7c1d34] text-[#fef08a]'
                      : 'text-[#e3c7ce]'
                  }`}
                >
                  Katlamasız
                </button>
                <button
                  type="button"
                  onClick={() => setMode('katlamali')}
                  className={`min-h-[30px] px-2.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                    mode === 'katlamali'
                      ? 'bg-[#7c1d34] text-[#fef08a]'
                      : 'text-[#e3c7ce]'
                  }`}
                >
                  Katlamalı
                </button>
              </div>

              <div className="grid grid-cols-6 sm:flex items-center gap-1.5 sm:gap-1 w-full sm:w-auto max-w-[320px] sm:max-w-none shrink-0">
                {OKEY_ENTRY_BETS.map((bet) => (
                  <button
                    key={bet}
                    type="button"
                    onClick={() => setEntryBet(bet)}
                    className={`min-h-[34px] sm:min-h-[30px] min-w-[36px] px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[10px] font-mono-num font-bold border cursor-pointer tabular-nums ${
                      entryBet === bet
                        ? 'bg-[#f5c542] text-[#1c0c02] border-[#fef08a]'
                        : 'bg-black/45 text-[#f5d08a] border-[#d49a47]/40 hover:border-[#f5c542]'
                    }`}
                  >
                    {bet}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void startRound()}
                className="w-full sm:w-auto min-h-[38px] sm:min-h-[32px] px-4 py-1.5 sm:py-1 rounded-lg bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#1c0c02] font-black text-xs shadow cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {user ? (busy ? 'Açılıyor...' : 'Oyna') : 'Giriş Yap & Oyna'}
              </button>
            </div>
          )}

          {/* Player Floating Speech Bubble */}
          {playerBubble && (
            <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-white text-[#1a0a10] text-xs font-bold shadow-lg">
              {playerBubble}
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Real Top-right discard + Right BOT + Bottom-right player discard */}
        <div className="hidden sm:flex flex-col items-center justify-center gap-1 [@media(min-height:520px)]:justify-between w-[108px] md:w-[120px] lg:w-[144px] shrink-0 py-0.5 overflow-hidden">
          <div className="hidden [@media(min-height:481px)]:flex flex-col items-center opacity-90">
            {rightCornerDiscard ? (
              <IvoryTile tile={rightCornerDiscard} size="slot" asDiv />
            ) : (
              <div className="w-[28px] h-[36px] lg:w-[40px] lg:h-[48px] rounded-[6px] border border-dashed border-[#d49a47]/35 bg-black/20" />
            )}
          </div>

          {renderOpponentCard(rightOpp, rightName, 'derya', rightChips, true)}

          <button
            type="button"
            disabled={!isPlayerTurnToDiscard || busy}
            onClick={() => void handleDiscard()}
            title="Seçili Taşı Yere At"
            aria-label="Yere At"
            className="flex flex-col items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
          >
            {playerCornerDiscard ? (
              <IvoryTile
                tile={playerCornerDiscard}
                size="slot"
                asDiv
                glow={isPlayerTurnToDiscard ? 'gold' : 'none'}
              />
            ) : (
              <div
                className={`w-[28px] h-[36px] lg:w-[44px] lg:h-[60px] rounded-[6px] border border-dashed flex items-center justify-center text-[8px] font-bold ${
                  isPlayerTurnToDiscard
                    ? 'border-[#facc15] bg-[#facc15]/10 text-[#fef08a]'
                    : 'border-[#d49a47]/35 bg-black/25 text-[#f5d08a]/60'
                }`}
              >
                At
              </div>
            )}
            <span className="text-[8px] font-bold text-[#f5d08a]/90 tracking-wide leading-none">
              {isPlayerTurnToDiscard ? 'Yere At' : 'Atılan'}
            </span>
          </button>
        </div>
      </main>

      {/* ==================== ACTION MEDALLION STRIP ABOVE WOODEN RACK ==================== */}
      <div className="relative z-20 flex flex-wrap justify-center sm:flex-nowrap sm:justify-between items-center gap-x-2 gap-y-1 sm:gap-2 px-1.5 sm:px-3 pb-1 shrink-0">
        {/* DİZ + AÇ Carved Wooden Medallions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5">
            <span className="px-1.5 py-1 rounded-r-md bg-gradient-to-r from-[#2c0812] to-[#5e1529] border border-[#d49a47]/55 text-[9px] sm:text-[10px] font-black tracking-wider text-[#fef08a]">
              DİZ
            </span>
            <WoodMedallion
              kind="seri"
              direction="down"
              onClick={sortHandSeri}
              title="Seri Diz"
            />
            <WoodMedallion
              kind="cift"
              direction="down"
              onClick={sortHandPairs}
              title="Çift Diz"
            />
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <span className="px-1.5 py-1 rounded-r-md bg-gradient-to-r from-[#2c0812] to-[#5e1529] border border-[#d49a47]/55 text-[9px] sm:text-[10px] font-black tracking-wider text-[#fef08a]">
              AÇ
            </span>
            <WoodMedallion
              kind="seri"
              direction="up"
              disabled={!round || round.status !== 'active' || busy}
              onClick={() => void handleOpenMelds('seri')}
              title="Seri Aç"
            />
            <WoodMedallion
              kind="cift"
              direction="up"
              disabled={!round || round.status !== 'active' || busy || round.phase !== 'discard'}
              onClick={() => void handleOpenMelds('cift')}
              title="Çift Aç"
            />
            <button
              type="button"
              disabled={!round || round.status !== 'active'}
              onClick={() => {
                setMultiSelectMode((v) => {
                  const next = !v;
                  if (!next) setMultiSelectIds([]);
                  return next;
                });
              }}
              title="Çoklu Taş Seç (Seri veya Çift açmak için birden fazla taş seç)"
              aria-label="Çoklu Taş Seç"
              className={`h-[32px] sm:h-[38px] px-1.5 rounded-md border flex items-center gap-1 text-[9px] font-bold cursor-pointer disabled:opacity-45 shrink-0 ${
                multiSelectMode
                  ? 'bg-[#facc15] text-[#1c0c02] border-[#fef08a]'
                  : 'bg-[#2c0812]/90 text-[#f5d08a] border-[#d49a47]/45 hover:border-[#facc15]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">
                {multiSelectIds.length > 0 ? `${multiSelectIds.length}` : 'Seç'}
              </span>
            </button>
          </div>
        </div>

        {/* Center Active Player Badge */}
        <div className="hidden md:flex items-center gap-2 px-2 py-1 rounded-lg bg-[#1d050c]/95 border-2 border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.45)] shrink-0">
          {user ? (
            <div className="shrink-0">
              <UserAvatar avatarUrl={user.avatarUrl} username={user.username} size="sm" />
            </div>
          ) : (
            <div className="w-8 h-8 rounded-[6px] bg-gradient-to-br from-[#fde047] to-[#b45309] flex items-center justify-center text-[#1c0c02] shrink-0">
              <Crown className="w-4 h-4" />
            </div>
          )}
          <div className="leading-tight min-w-0">
            <div className="text-[11px] lg:text-xs font-extrabold text-white max-w-[96px] truncate">
              {user?.username ?? 'Misafir'}
            </div>
            <div className="font-mono-num text-[10px] font-bold text-[#fde047] tabular-nums whitespace-nowrap">
              {user ? `${user.chips.toLocaleString('tr-TR')} TL` : '156.800 TL'}
            </div>
          </div>
        </div>

        {/* İŞLE + Gösterge + Okey Bilgisi + Deste (Taş Çek) + Yere At */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <span className="px-1.5 py-1 rounded-r-md bg-gradient-to-r from-[#2c0812] to-[#5e1529] border border-[#d49a47]/55 text-[9px] sm:text-[10px] font-black tracking-wider text-[#fef08a]">
              İŞLE
            </span>
            <button
              type="button"
              disabled={!round || round.status !== 'active' || !selectedId || busy || round.phase !== 'discard'}
              onClick={() => void handleLayoff()}
              title="Taş İşle"
              aria-label="Taş İşle"
              className="w-[34px] h-[36px] sm:w-[40px] sm:h-[44px] rounded-[6px] bg-[#3b0c19]/85 border-2 border-[#d49a47]/65 hover:border-[#facc15] disabled:opacity-45 flex items-center justify-center text-[#fef08a] cursor-pointer shadow-inner"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Gösterge + Clear Okey Badge */}
          <div
            className="flex flex-col items-center gap-[2px] shrink-0"
            title={`Gösterge: ${colorNameTr(indicatorTile.color)} ${indicatorTile.value} · Okey: ${colorNameTr(activeOkeyRef.color)} ${activeOkeyRef.value}`}
          >
            <IvoryTile tile={indicatorTile} size="slot" asDiv />
            <span className="px-1 py-[1px] rounded bg-[#1b050b]/95 border border-[#d49a47]/65 text-[7px] font-black text-[#fde047] leading-none tabular-nums whitespace-nowrap shadow">
              Okey:{activeOkeyRef.value}
            </span>
          </div>

          {/* Taş Çek (Draw Deck Stack) */}
          <button
            type="button"
            disabled={!round || round.status !== 'active' || busy}
            onClick={() => void handleDraw('deck')}
            title="Desteden Taş Çek"
            aria-label="Taş Çek"
            className={`relative w-[34px] h-[42px] sm:w-[40px] sm:h-[48px] rounded-[6px] flex flex-col items-center justify-center font-black cursor-pointer transition hover:-translate-y-0.5 disabled:opacity-55 ${
              isPlayerTurnToDraw
                ? 'ring-2 ring-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.75)]'
                : 'shadow-[0_3px_0_#b69d78,0_5px_10px_rgba(0,0,0,0.45)]'
            }`}
            style={{
              background: 'linear-gradient(180deg, #fffef9 0%, #f5ead4 75%, #e5d2b0 100%)',
              border: '1px solid #cdb594',
            }}
          >
            <span className="font-mono-num text-sm sm:text-base text-[#1c1917] tabular-nums leading-none">
              {deckRemaining}
            </span>
            <span className="text-[7px] font-bold text-[#7c2d12] mt-0.5">ÇEK</span>
          </button>

          {/* Compact Yere At & Mobile Yandan Al buttons */}
          <button
            type="button"
            disabled={!round || round.status !== 'active' || busy || !pickupDiscardTile || round.phase !== 'draw'}
            onClick={() => void handleDraw('discard')}
            className="sm:hidden h-[36px] px-2 rounded-md bg-emerald-700/85 border border-emerald-400/70 disabled:opacity-45 text-[9px] font-black text-white cursor-pointer"
          >
            Yandan Al
          </button>
          <button
            type="button"
            disabled={!round || round.status !== 'active' || busy || round.phase !== 'discard'}
            onClick={() => void handleDiscard()}
            title="Seçili Taşı Yere At"
            className="h-[36px] sm:h-[40px] px-2 sm:px-2.5 rounded-md bg-[#4a0e1d]/95 border border-[#f5c542]/65 hover:bg-[#661428] disabled:opacity-45 text-[9px] sm:text-[10px] font-black text-[#fef08a] flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="sm:hidden">At</span>
            <span className="hidden sm:inline">Yere At</span>
          </button>
        </div>
      </div>

      {/* ==================== WIDE 2-ROW VARNISHED WALNUT WOODEN ISTAKA ==================== */}
      <footer
        aria-label="Oyuncu Istakası"
        data-testid="okey-rack"
        className="relative z-20 w-full shrink-0 border-t-[3px] border-[#d49a47]/80 shadow-[0_-8px_28px_rgba(0,0,0,0.65)]"
        style={{
          background:
            'linear-gradient(180deg, #9d5b20 0%, #834715 18%, #6c380f 48%, #9b5a1e 51%, #773d11 82%, #4a2307 100%)',
        }}
      >
        {/* Left & Right Riveted Dark Metal Brackets */}
        <div className="pointer-events-none hidden sm:flex absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-[#1a1310] via-[#2b2019] to-transparent flex-col justify-evenly items-center border-r border-black/40">
          <span className="w-2 h-2 rounded-full bg-[#e5d2b0] shadow-inner" />
          <span className="w-2 h-2 rounded-full bg-[#e5d2b0] shadow-inner" />
        </div>
        <div className="pointer-events-none hidden sm:flex absolute inset-y-0 right-0 w-3.5 bg-gradient-to-l from-[#1a1310] via-[#2b2019] to-transparent flex-col justify-evenly items-center border-l border-black/40">
          <span className="w-2 h-2 rounded-full bg-[#e5d2b0] shadow-inner" />
          <span className="w-2 h-2 rounded-full bg-[#e5d2b0] shadow-inner" />
        </div>

        {/* 2 Horizontal Tile Ledges */}
        <div className="px-1 min-[390px]:px-1.5 sm:px-6 py-1 [@media(max-height:480px)]:py-0.5 [@media(min-height:481px)]:sm:py-2 flex flex-col gap-1 [@media(max-height:480px)]:gap-0.5 [@media(min-height:481px)]:sm:gap-2 overflow-x-auto no-scrollbar">
          {/* Upper Row */}
          <div className="flex items-end justify-center gap-[1.5px] min-[390px]:gap-[2px] min-[430px]:gap-[3px] [@media(max-height:480px)]:gap-[4px] sm:gap-[5px] min-h-[46px] min-[390px]:min-h-[50px] [@media(max-height:480px)]:min-h-[50px] sm:min-h-[54px] md:min-h-[66px] lg:min-h-[76px] pb-0.5 border-b-[3px] border-[#3b1c06]/70 shadow-[0_2px_0_rgba(255,214,153,0.18)]">
            {rowSplit.top.map((tile) => renderTileButton(tile))}
          </div>

          {/* Lower Row */}
          <div className="flex items-end justify-center gap-[1.5px] min-[390px]:gap-[2px] min-[430px]:gap-[3px] [@media(max-height:480px)]:gap-[4px] sm:gap-[5px] min-h-[46px] min-[390px]:min-h-[50px] [@media(max-height:480px)]:min-h-[50px] sm:min-h-[54px] md:min-h-[66px] lg:min-h-[76px] pb-0.5 [@media(min-height:481px)]:pb-1">
            {rowSplit.bottom.map((tile) => renderTileButton(tile))}
          </div>
        </div>
      </footer>

      {/* ==================== RESULT SUMMARY MODAL (SEPARATE, SCROLLABLE, MINIMIZABLE) ==================== */}
      {round && round.status !== 'active' && !resultMinimized && (
        <OkeyResultModal
          round={round}
          playerName={user?.username ?? 'Sen'}
          mode={mode}
          entryBet={entryBet}
          busy={busy}
          onModeChange={setMode}
          onBetChange={setEntryBet}
          onNewRound={() => void startRound()}
          onLeaveTable={onBack}
          onMinimize={() => setResultMinimized(true)}
        />
      )}

      {/* ==================== MODALS (BURGUNDY & GOLD THEME) ==================== */}

      {/* Turbo Yıldızlı Masalar (1★–6★) */}
      {turboOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-3"
          onClick={() => setTurboOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#260711] border border-[#d49a47]/65 p-4 sm:p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#fef08a] flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#facc15]" /> Turbo Yıldızlı Masalar (1★–6★)
              </h3>
              <button type="button" onClick={() => setTurboOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5 text-[#f5d08a]" />
              </button>
            </div>
            <p className="text-xs text-[#efd5dc]">
              Seçili giriş: <strong className="text-[#fef08a]">{entryBet} TL (sanal oyun kredisi)</strong>. Yıldız arttıkça ödül havuzu büyür ve 2. oyuncuya da ödül dağıtılır.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {OKEY_TURBO_TABLES.map((t) => {
                const pot = entryBet * t.potMultiplier;
                const selected = turboStars === t.stars;
                return (
                  <button
                    key={t.stars}
                    type="button"
                    onClick={() => setTurboStars(t.stars)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-[#68162b] border-[#fde047] shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                        : 'bg-[#17040a]/80 border-[#d49a47]/35 hover:border-[#f5c542]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-0.5">
                        {Array.from({ length: t.stars }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-[#facc15] text-[#facc15]" />
                        ))}
                      </span>
                      <span className="text-[10px] font-bold text-[#f5d08a] flex items-center gap-0.5">
                        <Users className="w-3 h-3" /> {t.players}/4
                      </span>
                    </div>
                    <div className="font-bold text-xs sm:text-sm text-white">{t.label}</div>
                    <div className="font-mono-num text-sm font-black text-[#fde047] tabular-nums">
                      Havuz: {pot.toLocaleString('tr-TR')} TL
                    </div>
                    <div className="text-[10px] text-[#efd5dc]/85">
                      %{t.firstPlacePct} 1.lik {t.secondPlacePct > 0 ? `· %${t.secondPlacePct} 2.lik` : ''}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setTurboStars(null);
                  setTurboOpen(false);
                }}
                className="text-xs underline text-[#f5d08a] cursor-pointer"
              >
                Normal Masa (4× Havuz)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTurboOpen(false);
                  if (user) void startRound();
                  else onRequireAuth();
                }}
                className="px-4 py-2 rounded-xl bg-gradient-to-b from-[#fde047] to-[#d97706] text-[#1c0c02] font-black text-xs cursor-pointer"
              >
                Seçili Masaya Otur
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Round Exit Warning Modal */}
      {exitConfirmOpen && round && (
        <div className="fixed inset-0 z-[75] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#260711] border-2 border-amber-400/75 p-5 space-y-3 text-center">
            <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="font-display text-xl font-bold text-white">Oyun Devam Ediyor!</h3>
            <p className="text-xs text-[#efd5dc] leading-relaxed">
              Masadan tamamen ayrılırsanız giriş ücreti olan{' '}
              <strong className="text-amber-300">{round.entryBet} TL</strong> (sanal oyun kredisi) erken ayrılma cezası olarak yanar. Kalan bakiyeniz silinmez.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="w-full min-h-[40px] rounded-xl bg-[#f5c542] text-[#1c0c02] font-black text-sm cursor-pointer"
              >
                Masada Kal
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  onBack();
                }}
                className="w-full min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-[#fef08a] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Bağlantıyı Sakla &amp; Lobiye Dön
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAbandonRound()}
                className="w-full min-h-[38px] rounded-xl bg-rose-700/35 hover:bg-rose-700/55 border border-rose-400/55 text-xs font-bold text-rose-200 cursor-pointer"
              >
                Oyunu Terk Et ({round.entryBet} TL Ceza)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adil Oyun & Şeffaf RNG Modal */}
      {fairnessOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setFairnessOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#260711] border border-emerald-400/55 p-5 space-y-3 text-xs max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" /> Adil Oyun &amp; Şeffaf RNG
              </h3>
              <button type="button" onClick={() => setFairnessOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[#f1dde2] leading-relaxed">
              {fairnessData?.statement ??
                'Tüm oyun sonuçları sunucu tarafında güvenli kriptografik CSPRNG ile üretilir. Yönetici paneli dahil hiçbir hesap sonuçlara müdahale edemez.'}
            </p>
            <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-400/40 text-[#fef3c7] space-y-1">
              <div className="font-bold text-[#fde047]">101 Okey Otomatik Rakipler Hakkında Şeffaf Bilgilendirme</div>
              <p className="text-[#f5e7c1] leading-relaxed">
                Bu masadaki diğer 3 koltuk, gerçek 101 Okey kurallarıyla çalışan otomatik (yapay zekâ / bot) rakiplerdir. Her oyunda gerçek üye hesaplarıyla çakışmayan doğal Türkçe isimler atanır; farklı oyun tarzlarıyla (seri odaklı, çift odaklı, savunma odaklı) sizi bekletmeden hızlı (1–4 sn) düşünerek oynarlar. Tüm hamleler ve taş dağıtımı sunucu tarafında doğrulanır.
              </p>
            </div>
            {round && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 font-mono-num text-[11px] text-emerald-200 break-all">
                Bu el deste özeti (SHA-256 seedHash): <strong>{round.seedHash}</strong>
              </div>
            )}
            <div className="space-y-2">
              {fairnessData?.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3 rounded-xl bg-black/35 border border-[#d49a47]/25 space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-white gap-2">
                    <span>{cat.title}</span>
                    <span className="text-[#fde047] shrink-0">{cat.rtpRange}</span>
                  </div>
                  <p className="text-[#efd5dc]/85">{cat.oddsSummary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bot Profile Modal */}
      {profileOpp && (
        <div
          className="fixed inset-0 z-[70] bg-black/65 flex items-center justify-center p-4"
          onClick={() => setProfileOpp(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-[#260711] border border-[#d49a47]/60 p-5 text-center space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={getOpponentAvatar(profileOpp.avatarKey)}
              alt={profileOpp.name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-xl object-cover border-2 border-[#facc15] mx-auto"
            />
            <div className="font-display text-lg font-bold text-white">
              {profileOpp.name}
            </div>
            <div className="text-xs text-[#fde047] font-mono-num font-bold tabular-nums">
              Bakiye: {profileOpp.chips.toLocaleString('tr-TR')} TL
            </div>
            <div className="text-xs text-[#efd5dc]">
              Durum:{' '}
              {profileOpp.openedType === 'none'
                ? 'Henüz açmadı'
                : `${profileOpp.openedType.toUpperCase()} açtı (${profileOpp.openedPoints} puan)`}
            </div>
            {profileOpp.playStyle && (
              <div className="text-[11px] text-[#f5d08a]">
                Oyun tarzı:{' '}
                {profileOpp.playStyle === 'seri_master'
                  ? 'Seri odaklı'
                  : profileOpp.playStyle === 'pair_hunter'
                  ? 'Çift odaklı'
                  : 'Taktik savunma'}
              </div>
            )}
            {profileOpp.lastAction && (
              <div className="text-[11px] text-cyan-200 bg-cyan-950/50 border border-cyan-400/35 rounded-lg px-3 py-1.5">
                Son hamle: {profileOpp.lastAction}
              </div>
            )}
            <p className="text-[10px] text-[#e5c7cf]/80">
              Otomatik masa rakibi · Hızlı (1–4 sn) düşünme ve bekleme yapmadan gerçek 101 Okey kurallarına göre oynar. Ayrıntılar Adil Oyun bilgisindedir.
            </p>
          </div>
        </div>
      )}

      {/* DB Storage Status Info Modal (honest local-dev notice) */}
      {dbInfoOpen && dbWarning && (
        <div
          className="fixed inset-0 z-[70] bg-black/65 flex items-center justify-center p-4"
          onClick={() => setDbInfoOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#260711] border border-amber-400/65 p-5 space-y-2 text-xs text-amber-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between font-bold text-amber-300">
              <span className="flex items-center gap-1.5">
                <Database className="w-4 h-4" /> Veritabanı Durumu
              </span>
              <button type="button" onClick={() => setDbInfoOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p>{dbWarning}</p>
          </div>
        </div>
      )}

      {/* Chat Drawer & Composer */}
      {chatOpen && (
        <div className="fixed top-12 right-2 sm:right-4 z-[65] w-[290px] max-w-[92vw] max-h-[65dvh] rounded-2xl bg-[#240610]/96 border border-[#d49a47]/65 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between text-xs font-bold text-[#fef08a]">
            <span>Masa Sohbeti</span>
            <button type="button" onClick={() => setChatOpen(false)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 space-y-2 overflow-y-auto text-xs flex-1 min-h-[120px]">
            {(
              round?.chat ?? [
                {
                  id: 'c1',
                  senderId: 'top',
                  senderName: 'Gamze',
                  isBot: true,
                  text: 'Hoş geldin! Bordo masada güzel bir 101 eli olsun.',
                  createdAt: '',
                },
                {
                  id: 'c2',
                  senderId: 'left',
                  senderName: 'Emre',
                  isBot: true,
                  text: 'Herkese bol şans!',
                  createdAt: '',
                },
              ]
            ).map((msg) => (
              <div key={msg.id} className="leading-snug">
                <span className="font-bold text-[#fde047]">
                  {msg.senderName}:{' '}
                </span>
                <span className="text-[#f5e3e8]">{msg.text}</span>
              </div>
            ))}
          </div>
          {emojiOpen && (
            <div className="px-2 py-1.5 bg-black/40 border-t border-white/10 flex items-center justify-between">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void handleSendChat(em)}
                  className="text-lg hover:scale-125 transition cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
          <div className="p-2 border-t border-white/10 flex items-center gap-1.5 bg-black/30">
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              title="Emoji"
              className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-[#fde047] cursor-pointer shrink-0"
            >
              <Smile className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSendChat();
              }}
              placeholder="Mesaj yaz..."
              className="flex-1 min-w-0 h-8 px-2 rounded-lg bg-[#160309] border border-[#d49a47]/35 text-xs text-white focus:outline-none focus:border-[#fde047]"
            />
            <button
              type="button"
              onClick={() => void handleSendChat()}
              title="Gönder"
              className="w-8 h-8 rounded-lg bg-[#f5c542] text-[#1c0c02] flex items-center justify-center cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Scoreboard Popup */}
      {scoreOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/65 flex items-center justify-center p-4"
          onClick={() => setScoreOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#260711] border border-[#d49a47]/65 p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#fef08a] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#facc15]" /> Masa Durumu
              </h3>
              <button type="button" onClick={() => setScoreOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/35 border border-emerald-400/40">
                <span className="font-bold text-[#fde047]">{user?.username ?? 'Sen'}</span>
                <span className="tabular-nums">
                  {localHand.length} taş · {round?.playerOpenedPoints ?? 0} puan
                </span>
              </div>
              {([topOpp, leftOpp, rightOpp].filter(Boolean) as NonNullable<typeof topOpp>[]).map(
                (opp) => (
                  <div
                    key={opp.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-black/35"
                  >
                    <span className="font-bold text-white">
                      {opp.name}
                    </span>
                    <span className="tabular-nums">
                      {opp.tileCount} taş · {opp.openedPoints} puan
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
