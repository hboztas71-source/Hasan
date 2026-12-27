import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  BarChart3,
  Bot,
  Crown,
  Layers,
  Menu,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Shuffle,
  Smile,
  Sparkles,
  Star,
  Timer,
  Trash2,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import loungeWallImg from '../assets/images/okey_lounge_wall_1798406640295.jpg';
import avatarGamze from '../assets/images/okey_avatar_gamze_1798406640149.jpg';
import avatarEmre from '../assets/images/okey_avatar_emre_1798406642151.jpg';
import avatarDerya from '../assets/images/okey_avatar_derya_1798406640781.jpg';
import { api } from '../lib/api';
import { audioEngine } from '../lib/audioEngine';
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
}

const QUICK_EMOJIS = ['😊', '👏', '🔥', '👑', '🍀', '🎯', '😂', '💪'];

const AVATAR_MAP: Record<'gamze' | 'emre' | 'derya', string> = {
  gamze: avatarGamze,
  emre: avatarEmre,
  derya: avatarDerya,
};

const PREVIEW_HAND: OkeyTile[] = [
  { id: 'pv-1', color: 'red', value: 1 },
  { id: 'pv-2', color: 'red', value: 2 },
  { id: 'pv-3', color: 'blue', value: 3 },
  { id: 'pv-4', color: 'black', value: 4 },
  { id: 'pv-5', color: 'red', value: 5 },
  { id: 'pv-6', color: 'blue', value: 6 },
  { id: 'pv-7', color: 'blue', value: 7 },
  { id: 'pv-8', color: 'red', value: 8 },
  { id: 'pv-9', color: 'black', value: 9 },
  { id: 'pv-10', color: 'black', value: 10 },
  { id: 'pv-11', color: 'black', value: 11 },
  { id: 'pv-12', color: 'red', value: 12 },
  { id: 'pv-13', color: 'blue', value: 12 },
  { id: 'pv-14', color: 'black', value: 13 },
  { id: 'pv-15', color: 'black', value: 13 },
  { id: 'pv-16', color: 'black', value: 6 },
  { id: 'pv-17', color: 'blue', value: 7 },
  { id: 'pv-18', color: 'red', value: 8 },
  { id: 'pv-19', color: 'blue', value: 9 },
  { id: 'pv-20', color: 'black', value: 10 },
  { id: 'pv-21', color: 'black', value: 11 },
  { id: 'pv-22', color: 'black', value: 13 },
];

const PREVIEW_TOP_TILES = [1, 1, 1, 5, 5, 7, 8, 8, 11, 12];
const PREVIEW_LEFT_TILES = [2, 3, 4, 6, 7, 9, 10, 13];
const PREVIEW_RIGHT_TILES = [2, 4, 5, 7, 8, 9, 10, 11];

function tileColorClass(color: OkeyColor): string {
  switch (color) {
    case 'red':
      return 'text-[#d91e2b]';
    case 'blue':
      return 'text-[#1648c7]';
    case 'black':
      return 'text-[#18181b]';
    case 'yellow':
      return 'text-[#b45309]';
    case 'joker':
      return 'text-[#7c3aed]';
  }
}

function tileDotBg(color: OkeyColor): string {
  switch (color) {
    case 'red':
      return 'bg-[#d91e2b]';
    case 'blue':
      return 'bg-[#1648c7]';
    case 'black':
      return 'bg-[#18181b]';
    case 'yellow':
      return 'bg-[#d97706]';
    case 'joker':
      return 'bg-[#7c3aed]';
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
  compact?: boolean;
  asDiv?: boolean;
  draggable?: boolean;
  onClick?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

const IvoryTile: React.FC<IvoryTileProps> = ({
  tile,
  selected,
  compact,
  asDiv,
  draggable,
  onClick,
  onDragStart,
  onDragOver,
  onDrop,
}) => {
  const isFake = tile.isFakeJoker;
  const isJoker = tile.isJoker;

  const tileClass = `relative select-none flex flex-col items-center justify-center rounded-[7px] transition-all duration-150 ${
    asDiv ? '' : 'cursor-pointer'
  } shrink-0 ${
    compact
      ? 'w-7 h-10 sm:w-8 sm:h-11 text-sm sm:text-base'
      : 'w-[29px] h-[44px] sm:w-[44px] sm:h-[62px] lg:w-[50px] lg:h-[68px] text-[15px] sm:text-[26px] lg:text-[29px]'
  } ${
    selected
      ? '-translate-y-2.5 ring-2 ring-[#facc15] shadow-[0_12px_24px_rgba(250,204,21,0.45),inset_0_2px_1px_rgba(255,255,255,0.95)] z-20'
      : 'hover:-translate-y-1 shadow-[0_4px_0_#b69d78,0_7px_12px_rgba(0,0,0,0.45),inset_0_2px_1px_rgba(255,255,255,0.95)]'
  }`;

  const tileStyle = {
    background: 'linear-gradient(180deg, #fffdf8 0%, #f6ebd5 72%, #ead8b8 100%)',
    border: '1px solid #d5bfa0',
  };

  const inner = (
    <>
      {isJoker && (
        <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-gradient-to-br from-[#fde047] to-[#f59e0b] text-[#1f1303] flex items-center justify-center shadow text-[9px] font-black">
          ★
        </span>
      )}
      {isFake ? (
        <div className="flex flex-col items-center leading-none">
          <Crown className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-6 sm:h-6'} text-[#7c3aed]`} />
          <span className={`${compact ? 'text-[7px]' : 'text-[7px] sm:text-[9px]'} font-black text-[#6d28d9] mt-0.5`}>
            OKEY
          </span>
        </div>
      ) : (
        <>
          <span
            className={`font-black leading-none tracking-tight ${tileColorClass(tile.color)}`}
            style={{ textShadow: '0 1px 0 rgba(255,255,255,0.75)' }}
          >
            {tile.value}
          </span>
          <span
            className={`${compact ? 'w-1.5 h-1.5 mt-0.5' : 'w-1.5 h-1.5 sm:w-2 sm:h-2 mt-1'} rounded-full ${tileDotBg(
              tile.color
            )} shadow-inner`}
          />
        </>
      )}
    </>
  );

  if (asDiv) {
    return (
      <div
        aria-label={isFake ? 'Sahte Okey' : `${colorNameTr(tile.color)} ${tile.value}`}
        className={tileClass}
        style={tileStyle}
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
      aria-label={isFake ? 'Sahte Okey' : `${colorNameTr(tile.color)} ${tile.value}`}
      className={tileClass}
      style={tileStyle}
    >
      {inner}
    </button>
  );
};

export const Okey101GameView: React.FC<Okey101GameViewProps> = ({
  user,
  onBack,
  onUserUpdated,
  onRequireAuth,
  sfxMuted = false,
}) => {
  const [round, setRound] = useState<OkeyRoundPublicState | null>(null);
  const [localHand, setLocalHand] = useState<OkeyTile[]>(PREVIEW_HAND);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [multiSelectIds, setMultiSelectIds] = useState<string[]>([]);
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
  const [botThinkBanner, setBotThinkBanner] = useState<OkeyBotTurnSummary | null>(null);
  const [botThinkRemaining, setBotThinkRemaining] = useState(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [playerBubble, setPlayerBubble] = useState<string | null>(null);
  const [profileOpp, setProfileOpp] = useState<OkeyRoundPublicState['opponents'][number] | null>(null);

  const bubbleTimerRef = useRef<number | null>(null);
  const botQueueRef = useRef<number | null>(null);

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

  // Player turn timer
  useEffect(() => {
    if (!round || round.status !== 'active' || botThinkBanner) return;
    setTimer(45);
    const interval = window.setInterval(() => {
      setTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [round?.turnCount, round?.phase, round?.status, round?.roundId, botThinkBanner]);

  // Bot thinking live countdown (honors 15-20s bot think time with skip button)
  useEffect(() => {
    if (!botThinkBanner) return;
    setBotThinkRemaining(botThinkBanner.thinkSeconds);
    botQueueRef.current = window.setInterval(() => {
      setBotThinkRemaining((sec) => {
        if (sec <= 1) {
          setBotThinkBanner(null);
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => {
      if (botQueueRef.current) window.clearInterval(botQueueRef.current);
    };
  }, [botThinkBanner]);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
      if (botQueueRef.current) window.clearInterval(botQueueRef.current);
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
    setBotThinkBanner(null);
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
    setBusy(true);
    setError(null);
    try {
      const tileIds = multiSelectIds.length >= 2 ? multiSelectIds : undefined;
      const res = await api.okeyOpen(round.roundId, kind, tileIds);
      setRound(res.round);
      setMultiSelectIds([]);
      setSelectedId(null);
      onUserUpdated(res.user);
      playWin();
      notify(kind === 'seri' ? 'Seri açıldı!' : 'Çift açıldı!');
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
      if (res.round.lastBotTurns && res.round.lastBotTurns.length > 0 && res.round.status === 'active') {
        const last = res.round.lastBotTurns[res.round.lastBotTurns.length - 1];
        setBotThinkBanner(last);
      }
      if (res.round.status === 'won') {
        playWin();
        notify(`Tebrikler! ${res.round.payout?.toLocaleString('tr-TR') ?? ''} TL kazandın!`);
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
      notify(`Oyun terk edildi. Ceza: ${res.penaltyApplied} TL giriş ücreti yandı, kalan bakiyen korundu.`);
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

  const handleTileClick = (tile: OkeyTile, e?: React.MouseEvent) => {
    playClick();
    if (e?.shiftKey) {
      setMultiSelectIds((prev) =>
        prev.includes(tile.id) ? prev.filter((id) => id !== tile.id) : [...prev, tile.id]
      );
      return;
    }
    setMultiSelectIds([]);
    setSelectedId((cur) => (cur === tile.id ? null : tile.id));
  };

  const handleDropSwap = (targetId: string) => {
    if (!draggingId || draggingId === targetId) return;
    setLocalHand((prev) => {
      const fromIdx = prev.findIndex((t) => t.id === draggingId);
      const toIdx = prev.findIndex((t) => t.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const tmp = next[fromIdx];
      next[fromIdx] = next[toIdx];
      next[toIdx] = tmp;
      return next;
    });
    setDraggingId(null);
    playClick();
  };

  const sortHandSeri = () => {
    const order: Record<OkeyColor, number> = { red: 0, blue: 1, black: 2, yellow: 3, joker: 4 };
    setLocalHand((prev) =>
      [...prev].sort((a, b) => {
        if (order[a.color] !== order[b.color]) return order[a.color] - order[b.color];
        return a.value - b.value;
      })
    );
    playClick();
    notify('Taşlar seri sırasına dizildi.');
  };

  const sortHandPairs = () => {
    const order: Record<OkeyColor, number> = { red: 0, blue: 1, black: 2, yellow: 3, joker: 4 };
    setLocalHand((prev) =>
      [...prev].sort((a, b) => {
        if (a.value !== b.value) return a.value - b.value;
        return order[a.color] - order[b.color];
      })
    );
    playClick();
    notify('Taşlar çift sırasına dizildi.');
  };

  const topOpp = round?.opponents.find((o) => o.id === 'top');
  const leftOpp = round?.opponents.find((o) => o.id === 'left');
  const rightOpp = round?.opponents.find((o) => o.id === 'right');

  const topDisplayChips = topOpp?.chips ?? 197500;
  const leftDisplayChips = leftOpp?.chips ?? 142300;
  const rightDisplayChips = rightOpp?.chips ?? 168200;

  return (
    <div className="relative w-full min-h-[calc(100vh-56px)] sm:min-h-[calc(100vh-64px)] overflow-hidden flex flex-col justify-between bg-[#0e071c] text-white select-none">
      {/* Penthouse City Skyline Background */}
      <img
        src={loungeWallImg}
        alt="VIP Penthouse 101 Okey Salonu"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-80"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(88,28,135,0.22) 0%, rgba(16,6,34,0.72) 70%, rgba(6,2,16,0.92) 100%)',
        }}
      />

      {/* Top In-Game HUD Bar */}
      <div className="relative z-20 px-2 sm:px-5 pt-2 sm:pt-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 order-1">
          <button
            type="button"
            onClick={handleBackClick}
            title="Lobiye Dön"
            aria-label="Lobiye Dön"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#160b2c]/85 border border-purple-400/40 hover:border-[#facc15] flex items-center justify-center text-white transition cursor-pointer shrink-0 shadow-lg"
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <button
            type="button"
            onClick={() => setTurboOpen(true)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-[#140928]/85 border border-[#f5c542]/45 hover:border-[#facc15] text-[10px] sm:text-[11px] font-bold text-[#fde68a] cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#facc15]" />
            {turboStars ? `${turboStars}★` : 'Turbo'}
            <span className="hidden sm:inline">{turboStars ? 'Turbo' : 'Masalar'}</span>
          </button>
        </div>

        {/* Center Crowned 101 Okey Pill */}
        <div className="order-3 sm:order-2 w-full sm:w-auto flex justify-center">
          <div className="px-3 sm:px-5 py-0.5 sm:py-1 rounded-full bg-gradient-to-b from-[#2b124f]/95 to-[#16082c]/95 border-2 border-[#f5c542]/80 shadow-[0_0_24px_rgba(245,197,66,0.28)] flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#facc15]" />
            <span className="font-display text-xs sm:text-lg font-black tracking-wide text-gold-gradient whitespace-nowrap">
              101 Okey · {(round?.mode ?? mode) === 'katlamali' ? 'Katlamalı' : 'Katlamasız'}
            </span>
            <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#facc15]" />
          </div>
        </div>

        {/* Right HUD Balance + Fairness + Scoreboard */}
        <div className="flex items-center gap-1.5 shrink-0 order-2 sm:order-3">
          <div className="h-8 sm:h-10 pl-2 pr-1 rounded-full bg-[#160b2c]/90 border border-[#f5c542]/55 flex items-center gap-1.5 shadow-lg">
            <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gradient-to-br from-[#fde047] to-[#d97706] text-[#1c1002] font-black text-[10px] sm:text-[11px] flex items-center justify-center">
              ₺
            </span>
            <span className="font-mono-num text-[11px] sm:text-sm font-extrabold text-[#fef08a]">
              {user ? user.chips.toLocaleString('tr-TR') : '156.800'}
            </span>
            <button
              type="button"
              onClick={() => void openFairnessModal()}
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-emerald-500/90 hover:bg-emerald-400 text-[#052e16] flex items-center justify-center font-black cursor-pointer"
              title="Adil Oyun & Olasılıklar"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setScoreOpen((v) => !v)}
            title="Skor Tablosu"
            className="w-9 h-9 rounded-xl bg-[#160b2c]/85 border border-purple-400/35 hover:border-[#facc15] flex items-center justify-center text-purple-100 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Timer + Bot Think Ticker + Dynamic Katlamali Threshold */}
      <div className="relative z-20 px-2.5 sm:px-6 pt-1 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#150a28]/90 border border-[#f5c542]/65 shadow-lg">
            <Timer className={`w-3.5 h-3.5 ${timer <= 10 ? 'text-rose-400 animate-pulse' : 'text-[#facc15]'}`} />
            <span className={`font-mono-num text-xs font-black ${timer <= 10 ? 'text-rose-300' : 'text-[#fef08a]'}`}>
              {formatTimer(round?.status === 'active' ? timer : 37)}
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#150a28]/85 border border-purple-400/40 text-[10px] sm:text-[11px] font-bold text-[#fde68a]">
            Açma: {round?.minOpenPoints ?? 101} puan / {round?.minOpenPairs ?? 5} çift
          </span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto max-w-full">
          {botThinkBanner ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#2b124f]/95 border border-cyan-400/60 text-[10px] sm:text-xs font-bold text-cyan-200">
              <Bot className="w-3.5 h-3.5" />
              <span>
                {botThinkBanner.name} [BOT] · {botThinkBanner.actionText} ({botThinkRemaining}s)
              </span>
              <button
                type="button"
                onClick={() => setBotThinkBanner(null)}
                className="underline text-[#fde047] ml-1 cursor-pointer"
              >
                Geç
              </button>
            </div>
          ) : (
            <div className="truncate px-3 py-0.5 rounded-full bg-[#150a28]/85 border border-purple-400/35 text-[10px] sm:text-xs font-semibold text-purple-100 max-w-[66vw] sm:max-w-[440px]">
              {round ? round.statusMessage : 'VIP Masa Hazır · 3 Şeffaf Bot (15–20 sn) · Sanal Oyun Kredisi'}
            </div>
          )}
        </div>
      </div>

      {/* Main Oval Purple Velvet Table Stage */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-1 sm:px-6 py-1">
        <div className="relative w-full max-w-[1180px] flex-1 min-h-[390px] sm:min-h-[490px] lg:min-h-[520px] flex flex-col justify-between items-center">
          {/* Oval Table Felt + Dark Mahogany Wooden Rail */}
          <div
            className="absolute inset-x-1 sm:inset-x-8 top-6 sm:top-8 bottom-12 sm:bottom-10 rounded-[48%] border-[10px] sm:border-[14px] border-[#4b2713] shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_0_0_3px_#c8963e,inset_0_0_80px_rgba(0,0,0,0.65)] overflow-hidden"
            style={{
              background:
                'radial-gradient(ellipse at 50% 42%, #5a2794 0%, #3b1668 48%, #220b42 82%, #150629 100%)',
            }}
          >
            <div className="absolute inset-2 sm:inset-3 rounded-[48%] border border-[#f5c542]/30 pointer-events-none" />
            <div className="absolute inset-x-0 top-[54%] -translate-y-1/2 flex flex-col items-center justify-center pointer-events-none opacity-80">
              <Crown className="w-7 h-7 sm:w-9 sm:h-9 text-[#f5c542]/90 -mb-1" />
              <div className="flex items-center gap-2">
                <span className="text-[#f5c542]/70 text-lg sm:text-2xl">❧</span>
                <span className="font-display text-2xl sm:text-4xl lg:text-5xl font-black italic tracking-wide text-gold-gradient">
                  101 Okey
                </span>
                <span className="text-[#f5c542]/70 text-lg sm:text-2xl scale-x-[-1]">❧</span>
              </div>
            </div>
          </div>

          {/* TOP OPPONENT SEAT — Gamze34 [BOT] */}
          <div className="relative z-20 flex flex-col items-center pt-0.5">
            <button
              type="button"
              onClick={() => topOpp && setProfileOpp(topOpp)}
              className="flex items-center gap-2 bg-[#160a2a]/90 border border-[#f5c542]/60 rounded-full pl-1 pr-3 py-0.5 shadow-xl cursor-pointer hover:border-cyan-300 transition"
            >
              <div className="relative">
                <img
                  src={AVATAR_MAP.gamze}
                  alt="Gamze34"
                  className="w-9 h-9 sm:w-11 sm:h-11 rounded-full object-cover border-2 border-[#facc15]"
                />
                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#160a2a]" />
              </div>
              <div className="leading-tight text-left">
                <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                  Gamze34
                  <span className="px-1.5 py-0.2 rounded bg-cyan-500/25 border border-cyan-400/50 text-[8px] sm:text-[9px] font-black text-cyan-200 inline-flex items-center gap-0.5">
                    <Bot className="w-2.5 h-2.5" /> BOT
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] sm:text-xs font-mono-num font-bold text-[#fde047]">
                  {topDisplayChips.toLocaleString('tr-TR')} TL · {topOpp?.tileCount ?? 21} taş
                </div>
              </div>
            </button>

            <div
              className="mt-1 px-2 py-0.5 rounded-md border-2 border-[#8c5228] shadow-[0_6px_16px_rgba(0,0,0,0.65)] flex items-center gap-0.5 sm:gap-1"
              style={{ background: 'linear-gradient(180deg, #7c431f 0%, #4e2610 100%)' }}
            >
              {(topOpp ? Array.from({ length: Math.min(10, topOpp.tileCount) }) : PREVIEW_TOP_TILES).map(
                (val, i) => (
                  <div
                    key={i}
                    className="w-4 h-6 sm:w-6 sm:h-8 rounded-[3px] flex items-center justify-center text-[10px] sm:text-xs font-black shadow-sm"
                    style={{
                      background: 'linear-gradient(180deg,#fffaf0,#e6d4b3)',
                      color:
                        typeof val === 'number'
                          ? i < 1 || (i >= 5 && i <= 7)
                            ? '#d91e2b'
                            : i >= 3 && i <= 4
                            ? '#18181b'
                            : '#1648c7'
                          : '#4b5563',
                    }}
                  >
                    {typeof val === 'number' ? val : '•'}
                  </div>
                )
              )}
            </div>
          </div>

          {/* MIDDLE ROW: Emre06 [BOT] | Wide Deck & Discard Zone | Derya34 [BOT] */}
          <div className="relative z-20 w-full flex items-center justify-between px-1 sm:px-4 my-auto gap-2">
            {/* LEFT SEAT — Emre06 [BOT] */}
            <div className="hidden sm:flex flex-col items-start gap-1.5 w-[178px] lg:w-[220px]">
              <button
                type="button"
                onClick={() => leftOpp && setProfileOpp(leftOpp)}
                className="flex items-center gap-2 bg-[#160a2a]/90 border border-[#f5c542]/55 rounded-full pl-1 pr-3 py-0.5 shadow-xl cursor-pointer hover:border-cyan-300"
              >
                <img
                  src={AVATAR_MAP.emre}
                  alt="Emre06"
                  className="w-10 h-10 lg:w-11 lg:h-11 rounded-full object-cover border-2 border-[#facc15]"
                />
                <div className="leading-tight text-left">
                  <div className="text-xs font-bold text-white flex items-center gap-1">
                    Emre06
                    <span className="px-1 rounded bg-cyan-500/25 border border-cyan-400/50 text-[8px] font-black text-cyan-200">
                      BOT
                    </span>
                  </div>
                  <div className="text-[10px] font-mono-num font-bold text-[#fde047]">
                    {leftDisplayChips.toLocaleString('tr-TR')} TL
                  </div>
                </div>
              </button>
              <div
                className="px-2 py-1 rounded-md border-2 border-[#8c5228] shadow-[0_8px_18px_rgba(0,0,0,0.7)] flex items-center gap-0.5 origin-left"
                style={{
                  background: 'linear-gradient(180deg, #7c431f 0%, #4e2610 100%)',
                  transform: 'perspective(380px) rotateY(14deg) rotateZ(-4deg)',
                }}
              >
                {PREVIEW_LEFT_TILES.slice(0, leftOpp ? Math.min(8, leftOpp.tileCount) : 8).map((val, i) => (
                  <div
                    key={i}
                    className="w-5 h-7 lg:w-6 lg:h-9 rounded-[3px] flex items-center justify-center text-[10px] lg:text-xs font-black shadow"
                    style={{
                      background: 'linear-gradient(180deg,#fffaf0,#e6d4b3)',
                      color: i === 0 || i === 5 ? '#d91e2b' : i === 1 || i === 2 ? '#1648c7' : '#18181b',
                    }}
                  >
                    {leftOpp ? '•' : val}
                  </div>
                ))}
              </div>
            </div>

            {/* WIDE SEPARATED CENTER: Deck Stack | Open Discard Area | Opened Melds */}
            <div className="flex flex-col items-center justify-center gap-2 mx-auto">
              {/* Mobile compact bot badges */}
              <div className="flex sm:hidden items-center justify-between w-full gap-3 px-1">
                <div className="flex items-center gap-1 bg-[#160a2a]/85 border border-[#f5c542]/45 rounded-full pr-2 pl-0.5 py-0.5">
                  <img src={AVATAR_MAP.emre} alt="Emre06" className="w-7 h-7 rounded-full object-cover border border-[#facc15]" />
                  <div className="leading-none">
                    <div className="text-[9px] font-bold flex items-center gap-1">
                      Emre06 <span className="text-cyan-300 text-[8px]">BOT</span>
                    </div>
                    <div className="text-[9px] text-[#fde047] font-mono-num">{leftOpp?.tileCount ?? 21} taş</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 bg-[#160a2a]/85 border border-[#f5c542]/45 rounded-full pl-2 pr-0.5 py-0.5">
                  <div className="leading-none text-right">
                    <div className="text-[9px] font-bold flex items-center gap-1 justify-end">
                      <span className="text-cyan-300 text-[8px]">BOT</span> Derya34
                    </div>
                    <div className="text-[9px] text-[#fde047] font-mono-num">{rightOpp?.tileCount ?? 21} taş</div>
                  </div>
                  <img src={AVATAR_MAP.derya} alt="Derya34" className="w-7 h-7 rounded-full object-cover border border-[#facc15]" />
                </div>
              </div>

              <div className="flex items-center justify-center gap-8 sm:gap-14">
                {/* DRAW DECK AREA (Distinct from discard) */}
                <button
                  type="button"
                  onClick={() => (round ? void handleDraw('deck') : void startRound())}
                  disabled={busy}
                  className={`relative group cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-95 ${
                    round?.phase === 'draw' ? 'ring-2 ring-[#facc15] rounded-xl ring-offset-2 ring-offset-[#361360]' : ''
                  }`}
                  title="Desteden Taş Çek"
                >
                  <div className="w-[74px] h-[54px] sm:w-[116px] sm:h-[78px] rounded-xl bg-[#d4d4d8] translate-y-2.5 shadow-xl border border-[#71717a]" />
                  <div className="absolute inset-0 w-[74px] h-[54px] sm:w-[116px] sm:h-[78px] rounded-xl bg-[#e4e4e7] translate-y-1.5 border border-[#a1a1aa]" />
                  <div
                    className="absolute inset-0 w-[74px] h-[54px] sm:w-[116px] sm:h-[78px] rounded-xl border-2 border-[#f5c542] flex flex-col items-center justify-center shadow-inner"
                    style={{ background: 'linear-gradient(145deg, #2e1065 0%, #170a3b 100%)' }}
                  >
                    <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-[#facc15] mb-0.5" />
                    <span className="font-display text-[10px] sm:text-sm font-black text-[#fef08a] tracking-wide">
                      101 Okey
                    </span>
                    <span className="text-[8px] sm:text-[10px] font-bold text-purple-200/90 mt-0.5">
                      {round ? `Deste: ${round.deckCount}` : 'Taş Çek'}
                    </span>
                  </div>
                </button>

                {/* DISCARD / ISKARTA AREA (Distinct glowing side slot) */}
                <div className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => (round ? void handleDraw('discard') : void startRound())}
                    disabled={busy || (round ? !round.topDiscard : false)}
                    className={`relative p-2 sm:p-3 rounded-2xl border-2 transition cursor-pointer ${
                      round?.phase === 'draw' && round?.topDiscard
                        ? 'border-[#facc15] bg-[#facc15]/15 shadow-[0_0_28px_rgba(250,204,21,0.55)] animate-pulse'
                        : 'border-[#f5c542]/75 bg-[#facc15]/10 shadow-[0_0_22px_rgba(245,197,66,0.3)]'
                    }`}
                    title="Yandan Atılan Taşı Al"
                  >
                    {round ? (
                      round.topDiscard ? (
                        <IvoryTile tile={round.topDiscard} compact asDiv />
                      ) : (
                        <div className="w-7 h-10 sm:w-8 sm:h-11 rounded-md border border-dashed border-[#f5c542]/60 flex items-center justify-center text-[8px] text-[#fde68a]/70 font-bold">
                          BOŞ
                        </div>
                      )
                    ) : (
                      <IvoryTile tile={{ id: 'disc-prev', color: 'red', value: 6 }} compact asDiv />
                    )}
                  </button>
                  <span className="text-[9px] font-bold text-[#fde68a]/85 uppercase tracking-wider">
                    Yandan Al (Iskarta)
                  </span>
                </div>
              </div>

              {round && (
                <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#120724]/85 border border-purple-400/40 text-[10px] sm:text-xs font-semibold text-purple-100">
                  <span>
                    Gösterge:{' '}
                    <strong className="text-[#fde047]">
                      {colorNameTr(round.gosterge.color)} {round.gosterge.value}
                    </strong>
                  </span>
                  <span className="text-purple-400">|</span>
                  <span>
                    Okey:{' '}
                    <strong className="text-emerald-300">
                      {colorNameTr(round.okeyRef.color)} {round.okeyRef.value}
                    </strong>
                  </span>
                </div>
              )}

              {/* Opened Table Melds (Clickable for TAŞ İŞLEME!) */}
              {round && (round.playerMelds.length > 0 || round.opponents.some((o) => o.melds.length > 0)) && (
                <div className="max-w-[540px] flex flex-wrap items-center justify-center gap-1.5 bg-[#120624]/70 border border-[#f5c542]/35 rounded-xl px-2.5 py-1.5">
                  {[
                    ...round.playerMelds.map((m) => ({ ...m, ownerLabel: 'Sen' })),
                    ...round.opponents.flatMap((o) => o.melds.map((m) => ({ ...m, ownerLabel: o.name }))),
                  ].map((meld) => (
                    <button
                      key={meld.id}
                      type="button"
                      onClick={() => void handleLayoff(meld.id)}
                      title={`${meld.ownerLabel} serisine seçili taşı işle`}
                      className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-black/40 border border-white/15 hover:border-[#facc15] transition cursor-pointer"
                    >
                      {meld.tiles.map((t) => (
                        <IvoryTile key={t.id} tile={t} compact asDiv />
                      ))}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* RIGHT SEAT — Derya34 [BOT] */}
            <div className="hidden sm:flex flex-col items-end gap-1.5 w-[178px] lg:w-[220px]">
              <button
                type="button"
                onClick={() => rightOpp && setProfileOpp(rightOpp)}
                className="flex items-center gap-2 bg-[#160a2a]/90 border border-[#f5c542]/55 rounded-full pl-3 pr-1 py-0.5 shadow-xl cursor-pointer hover:border-cyan-300"
              >
                <div className="leading-tight text-right">
                  <div className="text-xs font-bold text-white flex items-center justify-end gap-1">
                    <span className="px-1 rounded bg-cyan-500/25 border border-cyan-400/50 text-[8px] font-black text-cyan-200">
                      BOT
                    </span>
                    Derya34
                  </div>
                  <div className="text-[10px] font-mono-num font-bold text-[#fde047]">
                    {rightDisplayChips.toLocaleString('tr-TR')} TL
                  </div>
                </div>
                <img
                  src={AVATAR_MAP.derya}
                  alt="Derya34"
                  className="w-10 h-10 lg:w-11 lg:h-11 rounded-full object-cover border-2 border-[#facc15]"
                />
              </button>
              <div
                className="px-2 py-1 rounded-md border-2 border-[#8c5228] shadow-[0_8px_18px_rgba(0,0,0,0.7)] flex items-center gap-0.5 origin-right"
                style={{
                  background: 'linear-gradient(180deg, #7c431f 0%, #4e2610 100%)',
                  transform: 'perspective(380px) rotateY(-14deg) rotateZ(4deg)',
                }}
              >
                {PREVIEW_RIGHT_TILES.slice(0, rightOpp ? Math.min(8, rightOpp.tileCount) : 8).map((val, i) => (
                  <div
                    key={i}
                    className="w-5 h-7 lg:w-6 lg:h-9 rounded-[3px] flex items-center justify-center text-[10px] lg:text-xs font-black shadow"
                    style={{
                      background: 'linear-gradient(180deg,#fffaf0,#e6d4b3)',
                      color:
                        i === 0 || i === 3 || i === 4
                          ? '#d91e2b'
                          : i === 1 || i === 2 || i === 7
                          ? '#1648c7'
                          : '#18181b',
                    }}
                  >
                    {rightOpp ? '•' : val}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* BOTTOM PLAYER AREA: Avatar + Wide 2-Row 3D Walnut Rack + 5 Action Buttons */}
          <div className="relative z-20 w-full flex flex-col lg:flex-row items-center lg:items-end justify-center gap-2 pt-1">
            <div className="hidden lg:flex flex-col items-center shrink-0 mb-2">
              {playerBubble && (
                <div className="mb-1.5 px-3 py-1 rounded-xl bg-white text-[#1e1033] text-xs font-bold shadow-lg max-w-[150px] truncate">
                  {playerBubble}
                </div>
              )}
              <div className="relative">
                <Crown className="absolute -top-4 left-1/2 -translate-x-1/2 w-6 h-6 text-[#facc15] drop-shadow" />
                <div className="w-14 h-14 rounded-full border-[3px] border-[#facc15] bg-gradient-to-br from-[#3b0764] to-[#1e1b4b] flex items-center justify-center shadow-[0_0_24px_rgba(250,204,21,0.35)]">
                  <Crown className="w-7 h-7 text-[#fde047]" />
                </div>
                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#160a2a]" />
              </div>
              <div className="mt-1 px-3 py-0.5 rounded-full bg-[#160a2a]/95 border border-[#f5c542]/60 text-center shadow-lg">
                <div className="text-xs font-extrabold text-white">{user?.username ?? 'Sen'}</div>
                <div className="text-[10px] font-mono-num font-bold text-[#fde047]">
                  {(user?.chips ?? 215700).toLocaleString('tr-TR')} TL
                </div>
              </div>
            </div>

            {/* WIDE 2-ROW 3D WALNUT WOODEN RACK */}
            <div className="relative w-full max-w-[720px]">
              <div className="flex items-center justify-between px-2 mb-1">
                <div className="flex items-center gap-1.5 lg:hidden">
                  <Crown className="w-4 h-4 text-[#facc15]" />
                  <span className="text-[11px] font-bold text-[#fde047]">
                    {user?.username ?? 'Sen'} · {localHand.length} taş
                  </span>
                </div>
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={sortHandSeri}
                    className="px-2 py-0.5 rounded-md bg-[#160a2a]/85 border border-[#f5c542]/45 text-[10px] font-bold text-[#fde68a] hover:bg-[#2a124d] flex items-center gap-1 cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" /> Seri Diz
                  </button>
                  <button
                    type="button"
                    onClick={sortHandPairs}
                    className="px-2 py-0.5 rounded-md bg-[#160a2a]/85 border border-[#f5c542]/45 text-[10px] font-bold text-[#fde68a] hover:bg-[#2a124d] flex items-center gap-1 cursor-pointer"
                  >
                    <Layers className="w-3 h-3" /> Çift Diz
                  </button>
                </div>
              </div>

              <div
                className="relative rounded-xl border-[4px] border-[#9a5c28] shadow-[0_14px_34px_rgba(0,0,0,0.85),inset_0_2px_0_rgba(255,215,150,0.35),inset_0_-8px_16px_rgba(0,0,0,0.55)] p-1.5 sm:p-2 flex flex-col gap-1.5 overflow-x-auto no-scrollbar"
                style={{
                  background:
                    'linear-gradient(180deg, #8b4c20 0%, #5b2d0f 38%, #3e1d08 50%, #743d18 52%, #4a230a 100%)',
                }}
              >
                <div className="flex items-end justify-center gap-1 sm:gap-1.5 min-w-max mx-auto px-1">
                  {rowSplit.top.map((tile) => (
                    <IvoryTile
                      key={tile.id}
                      tile={tile}
                      selected={selectedId === tile.id || multiSelectIds.includes(tile.id)}
                      draggable
                      onClick={(/* evt */) => handleTileClick(tile)}
                      onDragStart={() => setDraggingId(tile.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropSwap(tile.id)}
                    />
                  ))}
                </div>
                <div className="h-[3px] w-full rounded-full bg-black/50 border-b border-amber-300/20" />
                <div className="flex items-end justify-center gap-1 sm:gap-1.5 min-w-max mx-auto px-1">
                  {rowSplit.bottom.map((tile) => (
                    <IvoryTile
                      key={tile.id}
                      tile={tile}
                      selected={selectedId === tile.id || multiSelectIds.includes(tile.id)}
                      draggable
                      onClick={() => handleTileClick(tile)}
                      onDragStart={() => setDraggingId(tile.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropSwap(tile.id)}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT ACTION BUTTONS: Seri Aç / Çift Aç / Taş İşle / Taş Çek / Yere At */}
            <div className="grid grid-cols-5 lg:grid-cols-1 gap-1 sm:gap-1.5 w-full lg:w-[144px] shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => (round ? void handleOpenMelds('seri') : void startRound())}
                className="min-h-[40px] px-1.5 sm:px-3 rounded-xl bg-[#1a0d2e]/95 hover:bg-[#2a154d] border border-[#f5c542]/55 hover:border-[#facc15] text-white font-bold text-[10px] sm:text-xs flex items-center justify-center lg:justify-start gap-1.5 shadow-lg cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                <span>Seri Aç</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => (round ? void handleOpenMelds('cift') : void startRound())}
                className="min-h-[40px] px-1.5 sm:px-3 rounded-xl bg-[#1a0d2e]/95 hover:bg-[#2a154d] border border-[#f5c542]/55 hover:border-[#facc15] text-white font-bold text-[10px] sm:text-xs flex items-center justify-center lg:justify-start gap-1.5 shadow-lg cursor-pointer disabled:opacity-50"
              >
                <Layers className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                <span>Çift Aç</span>
              </button>
              <button
                type="button"
                disabled={busy || !round || round.playerOpenedType === 'none'}
                onClick={() => void handleLayoff()}
                className="min-h-[40px] px-1.5 sm:px-3 rounded-xl bg-[#1a0d2e]/95 hover:bg-[#2a154d] border border-emerald-400/55 text-emerald-200 font-bold text-[10px] sm:text-xs flex items-center justify-center lg:justify-start gap-1.5 shadow-lg cursor-pointer disabled:opacity-45"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Taş İşle</span>
              </button>
              <button
                type="button"
                disabled={busy || (round ? round.phase !== 'draw' : false)}
                onClick={() => (round ? void handleDraw('deck') : void startRound())}
                className={`min-h-[40px] px-1.5 sm:px-3 rounded-xl border font-bold text-[10px] sm:text-xs flex items-center justify-center lg:justify-start gap-1.5 shadow-lg cursor-pointer disabled:opacity-50 ${
                  round?.phase === 'draw'
                    ? 'bg-gradient-to-r from-[#f59e0b] to-[#d97706] border-[#fde047] text-[#1c1002]'
                    : 'bg-[#1a0d2e]/95 hover:bg-[#2a154d] border-[#f5c542]/55 text-white'
                }`}
              >
                <ArrowDownToLine className={`w-3.5 h-3.5 shrink-0 ${round?.phase === 'draw' ? 'text-[#1c1002]' : 'text-[#facc15]'}`} />
                <span>Taş Çek</span>
              </button>
              <button
                type="button"
                disabled={busy || (round ? round.phase !== 'discard' : false)}
                onClick={() => (round ? void handleDiscard() : void startRound())}
                className={`min-h-[40px] px-1.5 sm:px-3 rounded-xl border font-bold text-[10px] sm:text-xs flex items-center justify-center lg:justify-start gap-1.5 shadow-lg cursor-pointer disabled:opacity-50 ${
                  round?.phase === 'discard' && selectedId
                    ? 'bg-gradient-to-r from-[#7c3aed] to-[#9333ea] border-[#facc15] text-white'
                    : 'bg-[#1a0d2e]/95 hover:bg-[#2a154d] border-[#f5c542]/55 text-white'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                <span>Yere At</span>
              </button>
            </div>
          </div>

          {/* Non-Blocking Lobby Control Strip (Modes + Entry Bets 50–300 + Turbo Star Selector) */}
          {(!round || round.status !== 'active') && (
            <div className="relative z-30 w-full flex flex-col items-center gap-1.5 py-1.5 px-2">
              <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#140826]/92 backdrop-blur-md border border-[#f5c542]/70 shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
                {/* Mode Toggle */}
                <div className="inline-flex rounded-lg bg-black/40 border border-white/10 p-0.5 text-[10px] sm:text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setMode('katlamasiz')}
                    className={`px-2 py-1 rounded-md cursor-pointer ${
                      mode === 'katlamasiz' ? 'bg-[#7c3aed] text-white' : 'text-purple-200'
                    }`}
                  >
                    Katlamasız
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('katlamali')}
                    className={`px-2 py-1 rounded-md cursor-pointer ${
                      mode === 'katlamali' ? 'bg-[#7c3aed] text-white' : 'text-purple-200'
                    }`}
                  >
                    Katlamalı
                  </button>
                </div>

                {/* Entry Fees: 50, 100, 150, 200, 250, 300 TL */}
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {OKEY_ENTRY_BETS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setEntryBet(b)}
                      className={`min-h-[28px] px-2 rounded-lg text-[10px] sm:text-[11px] font-extrabold border cursor-pointer transition ${
                        entryBet === b
                          ? 'bg-[#f5c542] text-[#171003] border-[#fef08a]'
                          : 'bg-white/5 text-purple-100 border-white/15 hover:border-[#f5c542]/60'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setTurboOpen(true)}
                  className="min-h-[28px] px-2.5 rounded-lg bg-purple-900/70 border border-[#facc15]/55 text-[10px] sm:text-[11px] font-bold text-[#fde047] flex items-center gap-1 cursor-pointer"
                >
                  <Star className="w-3 h-3 fill-[#facc15] text-[#facc15]" />
                  {turboStars ? `${turboStars}★ Turbo` : 'Turbo'}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => (user ? void startRound() : onRequireAuth())}
                  className="min-h-[34px] px-4 rounded-xl bg-gradient-to-r from-[#fde047] via-[#f5c542] to-[#d97706] text-[#171003] font-black text-xs shadow-lg hover:brightness-105 cursor-pointer disabled:opacity-60"
                >
                  {busy
                    ? 'Başlatılıyor...'
                    : user
                    ? `${entryBet} TL · Havuz: ${currentPrizePreview.pot} TL`
                    : 'Giriş Yap & Oyna'}
                </button>
              </div>
              {error && (
                <div className="text-xs text-rose-300 bg-rose-500/20 border border-rose-400/50 rounded-lg px-3 py-1">
                  {error}
                </div>
              )}
              <div className="text-[10px] text-purple-200/75">
                Sanal oyun kredisi · 3 Şeffaf Bot rakip · Kriptografik CSPRNG adil dağıtım
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Glass Chat Bar */}
      <div className="relative z-20 px-2 sm:px-5 pb-20 lg:pb-2.5 pt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          title="Masa Sohbeti"
          className="w-10 h-10 rounded-full bg-[#160a2a]/90 border border-purple-400/50 hover:border-[#facc15] flex items-center justify-center text-purple-100 shrink-0 cursor-pointer"
        >
          <MessageCircle className="w-5 h-5" />
        </button>

        <form
          className="flex-1 flex items-center gap-2 bg-[#140826]/90 border border-purple-400/40 rounded-full px-4 h-10 shadow-inner"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSendChat();
          }}
        >
          <input
            type="text"
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            placeholder="Mesaj yazın..."
            maxLength={140}
            className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder-purple-300/60 focus:outline-none"
          />
        </form>

        <div className="relative">
          <button
            type="button"
            onClick={() => setEmojiOpen((v) => !v)}
            className="w-10 h-10 rounded-full bg-[#160a2a]/90 border border-purple-400/50 hover:border-[#facc15] flex items-center justify-center text-[#fde047] shrink-0 cursor-pointer"
            title="Emoji"
          >
            <Smile className="w-5 h-5" />
          </button>
          {emojiOpen && (
            <div className="absolute bottom-12 right-0 bg-[#1a0d2e] border border-[#f5c542]/50 rounded-2xl p-2 grid grid-cols-4 gap-1 shadow-2xl z-40">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void handleSendChat(em)}
                  className="w-9 h-9 rounded-lg hover:bg-white/10 text-lg cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleSendChat()}
          className="w-10 h-10 rounded-full bg-[#2b124f] hover:bg-[#4c1d95] border border-[#f5c542]/60 flex items-center justify-center text-white shrink-0 cursor-pointer"
          title="Gönder"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>

      {/* Toast / Error */}
      {(toast || (error && round?.status === 'active')) && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[#160a2a]/95 border border-[#f5c542]/70 text-xs font-bold text-[#fef08a] shadow-2xl flex items-center gap-2 max-w-[92vw]">
          <span>{error && round?.status === 'active' ? error : toast}</span>
          {error && round?.status === 'active' && (
            <button type="button" onClick={() => setError(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Turbo Yıldızlı Masa Seçimi (1–6 Yıldız) */}
      {turboOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3" onClick={() => setTurboOpen(false)}>
          <div className="w-full max-w-2xl rounded-2xl bg-[#140826] border-2 border-[#f5c542]/60 p-5 space-y-4 max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-black text-gold-gradient flex items-center gap-2">
                <Zap className="w-5 h-5 text-[#facc15]" /> Turbo Yıldızlı Masalar (1★–6★)
              </h3>
              <button type="button" onClick={() => setTurboOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-purple-200">
              Seçili giriş: <strong>{entryBet} TL (sanal oyun kredisi)</strong>. Yıldız arttıkça ödül havuzu büyür ve 2. oyuncuya da ödül dağıtılır.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {OKEY_TURBO_TABLES.map((t) => {
                const pot = entryBet * t.potMultiplier;
                const active = turboStars === t.stars;
                return (
                  <button
                    key={t.stars}
                    type="button"
                    onClick={() => {
                      setTurboStars(t.stars);
                      setTurboOpen(false);
                      notify(`${t.label} seçildi — Havuz: ${pot} TL`);
                    }}
                    className={`p-3 rounded-xl border text-left space-y-1.5 cursor-pointer transition ${
                      active
                        ? 'bg-[#3b1578] border-[#facc15] shadow-lg'
                        : 'bg-white/5 border-white/15 hover:border-[#f5c542]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-0.5">
                        {Array.from({ length: t.stars }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-[#facc15] text-[#facc15]" />
                        ))}
                      </span>
                      <span className="text-[10px] font-bold text-purple-200 flex items-center gap-1">
                        <Users className="w-3 h-3" /> {t.players}/4
                      </span>
                    </div>
                    <div className="font-bold text-sm text-white">{t.label}</div>
                    <div className="font-mono-num text-base font-black text-[#fde047]">
                      Havuz: {pot.toLocaleString('tr-TR')} TL
                    </div>
                    <div className="text-[10px] text-purple-200/85">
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
                className="text-xs underline text-purple-200 cursor-pointer"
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
                className="px-4 py-2 rounded-xl bg-[#f5c542] text-[#171003] font-black text-xs cursor-pointer"
              >
                Seçili Masaya Otur
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Round Exit Warning Modal */}
      {exitConfirmOpen && round && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#140826] border-2 border-amber-400/70 p-5 space-y-4 text-center">
            <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="font-display text-xl font-bold text-white">Oyun Devam Ediyor!</h3>
            <p className="text-xs text-purple-100 leading-relaxed">
              Masadan şimdi tamamen ayrılırsanız giriş ücreti olan{' '}
              <strong className="text-amber-300">{round.entryBet} TL</strong> (sanal oyun kredisi) erken ayrılma cezası olarak yanar. Kalan bakiyeniz kesinlikle silinmez.
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setExitConfirmOpen(false)}
                className="w-full min-h-[42px] rounded-xl bg-[#f5c542] text-[#171003] font-black text-sm cursor-pointer"
              >
                Masada Kal
              </button>
              <button
                type="button"
                onClick={() => {
                  setExitConfirmOpen(false);
                  onBack();
                }}
                className="w-full min-h-[40px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-purple-100 cursor-pointer"
              >
                Bağlantıyı Sakla &amp; Lobiye Dön (Geri Dönebilirsin)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAbandonRound()}
                className="w-full min-h-[40px] rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-400/50 text-xs font-bold text-rose-200 cursor-pointer"
              >
                Oyunu Terk Et ({round.entryBet} TL Ceza)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adil Oyun & Olasılıklar Modal */}
      {fairnessOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setFairnessOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-[#140826] border border-emerald-400/55 p-5 space-y-3 text-xs max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" /> Adil Oyun &amp; Şeffaf RNG
              </h3>
              <button type="button" onClick={() => setFairnessOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-purple-100 leading-relaxed">
              {fairnessData?.statement ??
                'Tüm oyun sonuçları sunucu tarafında güvenli kriptografik CSPRNG ile üretilir. Admin dahil hiç kimse oyun sonuçlarını gizlice değiştiremez.'}
            </p>
            {round && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 font-mono-num text-[11px] text-emerald-200">
                Bu el deste özeti (SHA-256 seedHash): <strong>{round.seedHash}</strong>
              </div>
            )}
            <div className="space-y-2">
              {fairnessData?.categories.map((cat) => (
                <div key={cat.id} className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>{cat.title}</span>
                    <span className="text-[#fde047]">{cat.rtpRange}</span>
                  </div>
                  <p className="text-purple-200/85">{cat.oddsSummary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bot / Opponent Profile Modal */}
      {profileOpp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setProfileOpp(null)}>
          <div className="w-full max-w-xs rounded-2xl bg-[#140826] border border-[#f5c542]/50 p-5 text-center space-y-2.5" onClick={(e) => e.stopPropagation()}>
            <img src={AVATAR_MAP[profileOpp.avatarKey]} alt={profileOpp.name} className="w-20 h-20 rounded-full object-cover border-2 border-[#facc15] mx-auto" />
            <div className="font-display text-lg font-bold text-white flex items-center justify-center gap-1.5">
              {profileOpp.name}
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/50 text-[10px] font-black text-cyan-200">
                BOT
              </span>
            </div>
            <div className="text-xs text-[#fde047] font-mono-num font-bold">
              Bakiye: {profileOpp.chips.toLocaleString('tr-TR')} TL
            </div>
            <div className="text-xs text-purple-200">
              Durum: {profileOpp.openedType === 'none' ? 'Henüz açmadı' : `${profileOpp.openedType.toUpperCase()} açtı (${profileOpp.openedPoints} puan)`}
            </div>
            {profileOpp.lastAction && (
              <div className="text-[11px] text-cyan-200 bg-cyan-500/10 border border-cyan-400/30 rounded-lg px-3 py-1.5">
                Son hamle: {profileOpp.lastAction}
              </div>
            )}
            <p className="text-[10px] text-purple-300/75">
              Bu oyuncu gerçek 101 Okey kurallarıyla çalışan şeffaf bir Bot’tur (15–20 sn düşünme süresi).
            </p>
          </div>
        </div>
      )}

      {/* Chat History Drawer */}
      {chatOpen && (
        <div className="fixed bottom-32 lg:bottom-16 left-3 z-40 w-[300px] max-w-[90vw] max-h-[260px] rounded-2xl bg-[#140826]/95 border border-purple-400/50 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between text-xs font-bold text-[#fde047]">
            <span>Masa Sohbeti</span>
            <button type="button" onClick={() => setChatOpen(false)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 space-y-2 overflow-y-auto text-xs flex-1">
            {(round?.chat ?? [
              { id: 'c1', senderId: 'top', senderName: 'Gamze34', isBot: true, text: 'Hoş geldin! Güzel bir 101 eli olsun.', createdAt: '' },
              { id: 'c2', senderId: 'left', senderName: 'Emre06', isBot: true, text: 'Herkese bol şans!', createdAt: '' },
            ]).map((msg) => (
              <div key={msg.id} className="leading-snug">
                <span className="font-bold text-[#fde047]">
                  {msg.senderName}
                  {msg.isBot ? ' [BOT]' : ''}:{' '}
                </span>
                <span className="text-purple-100">{msg.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scoreboard Popup */}
      {scoreOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setScoreOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#140826] border border-[#f5c542]/50 p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-gold-gradient flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#facc15]" /> Masa Durumu
              </h3>
              <button type="button" onClick={() => setScoreOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5">
                <span className="font-bold text-[#fde047]">{user?.username ?? 'Sen'}</span>
                <span>{localHand.length} taş · {round?.playerOpenedPoints ?? 0} puan</span>
              </div>
              {([topOpp, leftOpp, rightOpp].filter(Boolean) as NonNullable<typeof topOpp>[]).map((opp) => (
                <div key={opp.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white/5">
                  <span className="font-bold text-white flex items-center gap-1">
                    {opp.name} <span className="text-[9px] text-cyan-300">[BOT]</span>
                  </span>
                  <span>{opp.tileCount} taş · {opp.openedPoints} puan</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
