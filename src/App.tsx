import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Home,
  Gamepad2,
  Heart,
  User as UserIcon,
  Coins,
  Search,
  Play,
  Gift,
  ShieldCheck,
  Store,
  Wallet,
  AlertCircle,
  Flame,
  Fish,
  Ticket,
  Sparkles,
  ChevronRight,
  Send,
  Database,
  Dices,
} from 'lucide-react';
import { GAME_MAP, SLOT_GAMES } from './shared/gamesCatalog.ts';
import {
  ARCADE_GAMES,
  FISHING_GAMES,
  LIVE_CASINO_GAMES,
  SCRATCH_GAMES,
  SPECIAL_GAME_MAP,
} from './shared/arcadeCatalog.ts';
import type {
  AdminSetupState,
  DatabaseStatus,
  LobbyCategory,
  PublicGameStatus,
  SlotCategory,
  SlotGameConfig,
  SmsStatus,
  SpecialGameDef,
  SystemSettings,
  UserPublic,
} from './shared/types.ts';
import { ApiError, api, setAuthToken } from './lib/api.ts';
import { audioEngine } from './lib/audioEngine.ts';
import { BaronCrownLogo } from './components/SlotGlyphs.tsx';
import { GameCardArtwork } from './components/GameCardArtwork.tsx';
import { AuthModal } from './components/AuthModal.tsx';

const SlotMachineView = lazy(() =>
  import('./components/SlotMachineView.tsx').then((m) => ({ default: m.SlotMachineView }))
);
const FishingGameView = lazy(() =>
  import('./components/FishingGameView.tsx').then((m) => ({ default: m.FishingGameView }))
);
const ArcadeGameView = lazy(() =>
  import('./components/ArcadeGameView.tsx').then((m) => ({ default: m.ArcadeGameView }))
);
const ScratchGameView = lazy(() =>
  import('./components/ScratchGameView.tsx').then((m) => ({ default: m.ScratchGameView }))
);
const LiveCasinoGameView = lazy(() =>
  import('./components/LiveCasinoGameView.tsx').then((m) => ({ default: m.LiveCasinoGameView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView.tsx').then((m) => ({ default: m.ProfileView }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel.tsx').then((m) => ({ default: m.AdminPanel }))
);
const SellerPanel = lazy(() =>
  import('./components/SellerPanel.tsx').then((m) => ({ default: m.SellerPanel }))
);
const WalletView = lazy(() =>
  import('./components/WalletView.tsx').then((m) => ({ default: m.WalletView }))
);
const SellersDirectoryView = lazy(() =>
  import('./components/SellersDirectoryView.tsx').then((m) => ({ default: m.SellersDirectoryView }))
);

function ViewLoader() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="w-8 h-8 rounded-full border-2 border-[#f5c542]/30 border-t-[#f5c542] animate-spin" />
      <p className="text-xs sm:text-sm text-[#a8b0c6]">Yükleniyor...</p>
    </div>
  );
}

type ViewMode =
  | 'home'
  | 'games'
  | 'favorites'
  | 'profile'
  | 'wallet'
  | 'game'
  | 'special'
  | 'admin'
  | 'seller'
  | 'sellers-directory';

const DEFAULT_SETTINGS: SystemSettings = {
  siteAnnouncement: 'Hem eğlen hem kazan! Tüm yeni üyelere otomatik 50 TL hoş geldin hediyesi.',
  welcomeChips: 50,
  dailyBonusChips: 50,
  minBet: 1,
  maxBet: 2500,
  maintenanceMode: false,
  entertainmentNotice: 'Hem eğlen hem kazan!',
  supportTelegram: '',
};

const CATEGORY_TABS: Array<{ id: 'all' | SlotCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'popular', label: 'Popüler' },
  { id: 'new', label: 'Yeni' },
  { id: 'classic', label: 'Klasik' },
  { id: 'jackpot', label: 'Jackpot' },
  { id: 'adventure', label: 'Macera' },
  { id: 'luxury', label: 'Lüks' },
];

const LOBBY_TABS: Array<{ id: LobbyCategory; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'for-u', label: 'For U', icon: Sparkles },
  { id: 'scratch', label: 'Kazı Kazan', icon: Ticket },
  { id: 'slots', label: 'Slotlar', icon: Gamepad2 },
  { id: 'fishing', label: 'Balık Avı', icon: Fish },
  { id: 'arcade', label: 'Arcade', icon: Flame },
  { id: 'casino', label: 'Canlı Casino', icon: Dices },
];

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [activeGameId, setActiveGameId] = useState<string>('royal-777');
  const [activeSpecialId, setActiveSpecialId] = useState<string>('bombing-fishing');
  const [lobbyCategory, setLobbyCategory] = useState<LobbyCategory>('for-u');
  const [user, setUser] = useState<UserPublic | null>(null);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [gameStatuses, setGameStatuses] = useState<Record<string, PublicGameStatus>>({});
  const [smsStatus, setSmsStatus] = useState<SmsStatus>({ configured: false, provider: 'Yapılandırılmadı' });
  const [adminSetup, setAdminSetup] = useState<AdminSetupState>({
    envPasscodeConfigured: false,
    adminClaimed: false,
    requiresBootstrap: false,
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SlotCategory>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(true);
  const [walletTab, setWalletTab] = useState<'deposit' | 'withdraw' | 'sell' | 'iban'>('deposit');
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [sessionSecretPersistent, setSessionSecretPersistent] = useState<boolean>(false);
  const [unreadMessages, setUnreadMessages] = useState<number>(0);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  // Load initial public settings, game active states, and admin setup status
  useEffect(() => {
    let cancelled = false;
    api
      .bootstrap()
      .then((res) => {
        if (cancelled || !res || typeof res !== 'object') return;
        if (res.settings && typeof res.settings === 'object') {
          setSettings({ ...DEFAULT_SETTINGS, ...res.settings });
        }
        if (res.gameStatuses && typeof res.gameStatuses === 'object') {
          setGameStatuses(res.gameStatuses);
        }
        if (res.adminSetup && typeof res.adminSetup === 'object') {
          setAdminSetup({
            envPasscodeConfigured: Boolean(res.adminSetup.envPasscodeConfigured),
            adminClaimed: Boolean(res.adminSetup.adminClaimed),
            requiresBootstrap: Boolean(res.adminSetup.requiresBootstrap),
          });
        }
        if (res.smsStatus && typeof res.smsStatus === 'object') {
          setSmsStatus(res.smsStatus);
        }
        if (res.dbStatus && typeof res.dbStatus === 'object') {
          setDbStatus(res.dbStatus);
        }
        if (typeof res.sessionSecretPersistent === 'boolean') {
          setSessionSecretPersistent(res.sessionSecretPersistent);
        }
        if (typeof res.token === 'string' && res.token) {
          setAuthToken(res.token);
        }
        if (res.user) setUser(res.user);
        setBackendUnavailable(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (
          (err instanceof ApiError && err.code === 'BACKEND_UNAVAILABLE') ||
          err instanceof TypeError
        ) {
          setBackendUnavailable(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Periodic silent session refresh while user is signed in so active sessions never unexpectedly expire
  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      api
        .refreshSession()
        .then((res) => {
          setAuthToken(res.token);
          setUser(res.user);
        })
        .catch(() => undefined);
    }, 30 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [user?.id]);

  // Poll unread direct message count when signed in
  useEffect(() => {
    if (!user) {
      setUnreadMessages(0);
      return;
    }
    let cancelled = false;
    const fetchUnread = () => {
      api
        .getUnreadMessagesCount()
        .then((res) => {
          if (!cancelled) setUnreadMessages(res.unreadCount);
        })
        .catch(() => undefined);
    };
    fetchUnread();
    const timer = window.setInterval(fetchUnread, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [user?.id]);

  const openAuth = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  }, []);

  const openGame = useCallback((gameId: string) => {
    audioEngine.playClick();
    setActiveGameId(gameId);
    setView('game');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openSpecialGame = useCallback((specialId: string) => {
    audioEngine.playClick();
    setActiveSpecialId(specialId);
    setView('special');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigate = useCallback((target: ViewMode) => {
    audioEngine.playClick();
    setView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleFavorite = useCallback(
    async (gameId: string) => {
      if (!user) {
        openAuth('login');
        return;
      }
      try {
        const res = await api.toggleFavorite(gameId);
        setUser((prev) => (prev ? { ...prev, favorites: res.favorites } : prev));
        showToast(res.added ? 'Oyun favorilerine eklendi.' : 'Oyun favorilerinden çıkarıldı.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Favori güncellenemedi.');
      }
    },
    [openAuth, showToast, user]
  );

  const handleClaimDailyBonus = useCallback(async () => {
    if (!user) {
      openAuth('register');
      return;
    }
    const res = await api.claimDailyBonus();
    audioEngine.playBonus();
    setUser(res.user);
    showToast(`Günlük bonus: +${res.bonus.toLocaleString('tr-TR')} TL!`);
  }, [openAuth, showToast, user]);

  const handleLogout = async () => {
    audioEngine.playClick();
    try {
      await api.logout();
    } catch {
      // clear local state even if backend unreachable
    }
    setAuthToken(null);
    setUser(null);
    setView('home');
    showToast('Oturumun güvenli şekilde kapatıldı.');
  };

  const toggleSfx = () => {
    setSfxMuted((prev) => {
      const next = !prev;
      audioEngine.setSfxMuted(next);
      return next;
    });
  };

  const toggleMusic = () => {
    setMusicMuted((prev) => {
      const next = !prev;
      audioEngine.setMusicMuted(next);
      return next;
    });
  };

  const popularGames = useMemo(() => SLOT_GAMES.filter((g) => g.isPopular), []);
  const newGames = useMemo(() => SLOT_GAMES.filter((g) => g.isNew), []);
  const favoriteGames = useMemo(
    () => SLOT_GAMES.filter((g) => user?.favorites.includes(g.id)),
    [user]
  );

  const filteredAllGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SLOT_GAMES.filter((g) => {
      if (categoryFilter === 'popular' && !g.isPopular) return false;
      if (categoryFilter === 'new' && !g.isNew) return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'popular' &&
        categoryFilter !== 'new' &&
        g.category !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q) ||
        String(g.number).includes(q)
      );
    });
  }, [categoryFilter, search]);

  const featuredSlotTriplet = useMemo(() => {
    const ids = ['gates-of-olympus', 'gates-of-olympus-super-scatter', 'fruit-party'];
    return ids.map((id) => GAME_MAP[id]).filter(Boolean);
  }, []);

  const activeGame = GAME_MAP[activeGameId] ?? SLOT_GAMES[0];
  const activeSpecialGame = SPECIAL_GAME_MAP[activeSpecialId] ?? FISHING_GAMES[0];

  const renderSpecialCard = (sp: SpecialGameDef) => (
    <button
      key={sp.id}
      type="button"
      onClick={() => openSpecialGame(sp.id)}
      className={`group relative aspect-[3/4] sm:aspect-[4/3] rounded-2xl overflow-hidden text-left border-2 transition cursor-pointer shadow-xl ${
        sp.highlighted
          ? 'border-[#38bdf8] ring-2 ring-[#f43f5e]/60'
          : 'border-white/12 hover:border-[#f5c542]/75'
      }`}
    >
      <img
        src={sp.coverImage}
        alt={sp.name}
        loading="lazy"
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(7,8,15,0.97) 0%, rgba(7,8,15,0.52) 42%, rgba(7,8,15,0.08) 100%)',
        }}
      />
      {sp.badge && (
        <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide bg-[#ef4444] text-white shadow">
          {sp.badge}
        </span>
      )}
      <div className="absolute bottom-0 inset-x-0 p-2.5 sm:p-3.5 z-10">
        <h3 lang="en" className="font-display text-xs sm:text-base font-extrabold text-white leading-tight uppercase">
          {sp.shortTitle}
        </h3>
        <div className="mt-1 flex items-center gap-1 text-[11px] font-mono-num text-[#fde68a]">
          <Flame className="w-3 h-3 text-[#fb923c] fill-[#fb923c]" />
          <span>{sp.heatCount}</span>
        </div>
      </div>
    </button>
  );

  const renderGameCard = (game: SlotGameConfig) => {
    const isFav = user?.favorites.includes(game.id) ?? false;
    const isActive = gameStatuses[game.id]?.active ?? true;
    const spinCount = gameStatuses[game.id]?.totalSpins ?? 0;

    return (
      <div
        key={game.id}
        className={`casino-card group relative rounded-2xl overflow-hidden flex flex-col ${
          !isActive ? 'opacity-65' : ''
        }`}
      >
        <button
          onClick={() => openGame(game.id)}
          className="relative aspect-[4/3] w-full overflow-hidden text-left cursor-pointer"
        >
          <GameCardArtwork game={game} />
          <div className="absolute bottom-0 inset-x-0 p-3.5 z-10">
            <div className="text-[11px] text-[#cbd5e1] flex items-center gap-1.5">
              <span>#{game.number}</span>
              <span aria-hidden="true">·</span>
              <span>{game.grid.cols}×{game.grid.rows}</span>
              {game.isNew && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#c084fc] font-semibold">Yeni</span>
                </>
              )}
              {!isActive && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#fb7185] font-semibold">Pasif</span>
                </>
              )}
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#fff8e1] truncate mt-0.5">
              {game.name}
            </h3>
          </div>
          {/* Play Hover Indicator */}
          <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10">
            <span className="min-h-[44px] px-5 rounded-xl bg-[#f5c542] text-[#171003] font-semibold text-sm flex items-center gap-2 shadow-xl">
              <Play className="w-4 h-4 fill-current" />
              Oyna
            </span>
          </div>
        </button>

        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-t border-white/5">
          <div className="min-w-0">
            <p className="text-xs text-[#a8b0c6] truncate">{game.tagline}</p>
            <p className="text-[11px] text-[#727c96] font-mono-num">
              {spinCount > 0 ? `${spinCount.toLocaleString('tr-TR')} dönüş` : `Volatilite: ${game.volatility}`}
            </p>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              void handleToggleFavorite(game.id);
            }}
            aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
            className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition border shrink-0 cursor-pointer ${
              isFav
                ? 'bg-[#e11d48]/20 border-[#fb7185]/50 text-[#fb7185]'
                : 'bg-white/5 border-white/10 text-[#9aa3b8] hover:text-[#fb7185] hover:border-[#fb7185]/40'
            }`}
          >
            <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col text-[#f5f3ef]">
      {/* Sticky Single-Row Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-[#07080f]/90 backdrop-blur-md border-b border-[#f5c542]/18">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BaronCrownLogo className="w-7 h-7 sm:w-8 sm:h-8" />
            <span className="font-display text-lg sm:text-xl font-extrabold tracking-wider text-gold-gradient">
              BARONBET
            </span>
          </button>

          {/* Primary Navigation (Desktop) */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#b5bdd2]">
            <button
              onClick={() => navigate('home')}
              className={`whitespace-nowrap shrink-0 transition hover:text-[#f5c542] cursor-pointer ${
                view === 'home' ? 'text-[#f5c542]' : ''
              }`}
            >
              Ana Sayfa
            </button>
            <button
              onClick={() => navigate('games')}
              className={`whitespace-nowrap shrink-0 transition hover:text-[#f5c542] cursor-pointer ${
                view === 'games' || view === 'game' ? 'text-[#f5c542]' : ''
              }`}
            >
              Slot Oyunları
            </button>
            <button
              onClick={() => navigate('favorites')}
              className={`whitespace-nowrap shrink-0 transition hover:text-[#f5c542] cursor-pointer ${
                view === 'favorites' ? 'text-[#f5c542]' : ''
              }`}
            >
              Favorilerim
            </button>
            <button
              onClick={() => (user ? navigate('profile') : openAuth('login'))}
              className={`whitespace-nowrap shrink-0 transition hover:text-[#f5c542] cursor-pointer ${
                view === 'profile' ? 'text-[#f5c542]' : ''
              }`}
            >
              Profilim
            </button>
            <button
              onClick={() => navigate('sellers-directory')}
              className={`whitespace-nowrap shrink-0 transition hover:text-[#f5c542] flex items-center gap-1 cursor-pointer ${
                view === 'sellers-directory' ? 'text-[#f5c542]' : ''
              }`}
            >
              Çip Satıcıları
              {unreadMessages > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[10px] font-bold leading-none">
                  {unreadMessages}
                </span>
              )}
            </button>
            {user?.role === 'seller' && (
              <button
                onClick={() => navigate('seller')}
                className={`whitespace-nowrap shrink-0 transition hover:text-[#f5c542] cursor-pointer ${
                  view === 'seller' ? 'text-[#f5c542]' : ''
                }`}
              >
                Satıcı Paneli
              </button>
            )}
            {(user?.role === 'admin' || adminSetup.requiresBootstrap) && (
              <button
                onClick={() => navigate('admin')}
                className={`whitespace-nowrap shrink-0 transition hover:text-[#c084fc] cursor-pointer ${
                  view === 'admin' ? 'text-[#c084fc]' : ''
                }`}
              >
                Yönetici
              </button>
            )}
          </nav>

          {/* Right TL Balance / Auth Action */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <button
                  onClick={() => {
                    setWalletTab('deposit');
                    navigate('wallet');
                  }}
                  className="hidden sm:inline-flex min-h-[40px] px-3 rounded-xl bg-[#7c3aed]/25 border border-[#a855f7]/50 hover:bg-[#7c3aed]/40 text-xs font-semibold text-[#e9d5ff] items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer"
                  title="Cüzdan — Para Yatır & Çek"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  Cüzdan
                </button>
                <button
                  onClick={() => navigate(user.role === 'seller' ? 'seller' : 'profile')}
                  className="min-h-[40px] px-3 sm:px-3.5 rounded-xl bg-[#13182f] border border-[#f5c542]/35 hover:border-[#f5c542] flex items-center gap-2 whitespace-nowrap shrink-0 transition cursor-pointer"
                  title="Hem eğlen hem kazan"
                >
                  <Coins className="w-4 h-4 text-[#f5c542]" />
                  <span className="font-mono-num text-xs sm:text-sm font-bold text-[#f5c542]">
                    {user.chips.toLocaleString('tr-TR')}
                  </span>
                  <span className="text-xs text-[#f5c542]/90 font-semibold">TL</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => openAuth('login')}
                  className="hidden sm:inline-flex min-h-[40px] px-3.5 rounded-xl border border-white/15 text-sm font-medium text-[#e2e8f0] hover:border-[#f5c542]/50 items-center whitespace-nowrap shrink-0 transition cursor-pointer"
                >
                  Giriş Yap
                </button>
                <button
                  onClick={() => openAuth('register')}
                  className="min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-gradient-to-r from-[#fde68a] to-[#f5c542] text-[#171003] font-semibold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:brightness-105 transition cursor-pointer"
                >
                  Kayıt Ol
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {backendUnavailable && (
        <div
          role="status"
          className="bg-[#1b1407]/95 border-b border-[#f5c542]/35 px-4 py-2.5 text-center text-xs sm:text-sm text-[#fde68a]"
        >
          <span className="inline-flex items-center gap-2 justify-center flex-wrap">
            <AlertCircle className="w-4 h-4 text-[#f5c542] shrink-0" />
            <span>
              Sunucu API bağlantısı şu anda bağlı değil — 22 slot ve 9 özel oyunu inceleyebilirsin; giriş, kayıt, dönüş ve cüzdan işlemleri için backend sunucusunun bağlı olması gerekir.
            </span>
          </span>
        </div>
      )}

      {!backendUnavailable && dbStatus && !dbStatus.connected && (
        <div
          role="status"
          className="bg-[#241608]/95 border-b border-[#f59e0b]/45 px-4 py-2 text-center text-xs text-[#fde68a]"
        >
          <span className="inline-flex items-start sm:items-center gap-2 justify-center text-left sm:text-center max-w-4xl mx-auto">
            <Database className="w-3.5 h-3.5 text-[#f59e0b] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Kalıcı Veritabanı Bağlı Değil:</strong>{' '}
              {dbStatus.persistentWarning ?? 'Supabase PostgreSQL (DATABASE_URL) ayarlanmadığı için veriler kalıcı olarak saklanmıyor.'}
              {!sessionSecretPersistent &&
                !(dbStatus.persistentWarning ?? '').includes('SESSION_SECRET') &&
                ' · SESSION_SECRET eksik.'}
            </span>
          </span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {view === 'special' ? (
          <Suspense fallback={<ViewLoader />}>
            {activeSpecialGame.kind === 'fishing' ? (
              <FishingGameView
                game={activeSpecialGame}
                user={user}
                onBack={() => navigate('home')}
                onUserUpdated={setUser}
                onRequireAuth={() => openAuth('register')}
                sfxMuted={sfxMuted}
                onToggleSfx={toggleSfx}
              />
            ) : activeSpecialGame.kind === 'scratch' ? (
              <ScratchGameView
                game={activeSpecialGame}
                user={user}
                onBack={() => navigate('home')}
                onUserUpdated={setUser}
                onRequireAuth={() => openAuth('register')}
                sfxMuted={sfxMuted}
                onToggleSfx={toggleSfx}
              />
            ) : activeSpecialGame.kind === 'roulette' ||
              activeSpecialGame.kind === 'blackjack' ||
              activeSpecialGame.kind === 'baccarat' ? (
              <LiveCasinoGameView
                game={activeSpecialGame}
                user={user}
                onBack={() => navigate('home')}
                onUserUpdated={setUser}
                onRequireAuth={() => openAuth('register')}
                sfxMuted={sfxMuted}
                onToggleSfx={toggleSfx}
              />
            ) : (
              <ArcadeGameView
                game={activeSpecialGame}
                user={user}
                onBack={() => navigate('home')}
                onUserUpdated={setUser}
                onRequireAuth={() => openAuth('register')}
                sfxMuted={sfxMuted}
                onToggleSfx={toggleSfx}
              />
            )}
          </Suspense>
        ) : view === 'game' ? (
          <Suspense fallback={<ViewLoader />}>
            <SlotMachineView
              game={activeGame}
              user={user}
              settings={settings}
              isGameActive={gameStatuses[activeGame.id]?.active ?? true}
              onBack={() => navigate('home')}
              onSelectGame={openGame}
              onUserUpdated={setUser}
              onRequireAuth={() => openAuth('register')}
              onToggleFavorite={handleToggleFavorite}
              onClaimDailyBonus={handleClaimDailyBonus}
              sfxMuted={sfxMuted}
              musicMuted={musicMuted}
              onToggleSfx={toggleSfx}
              onToggleMusic={toggleMusic}
            />
          </Suspense>
        ) : view === 'profile' && user ? (
          <Suspense fallback={<ViewLoader />}>
            <ProfileView
              user={user}
              settings={settings}
              onUserUpdated={setUser}
              onClaimDailyBonus={handleClaimDailyBonus}
              onLogout={handleLogout}
              onOpenAdmin={() => navigate('admin')}
              onOpenSeller={() => navigate('seller')}
              onOpenWallet={(initial = 'deposit') => {
                setWalletTab(initial);
                navigate('wallet');
              }}
              onPlayGame={openGame}
            />
          </Suspense>
        ) : view === 'wallet' && user ? (
          <Suspense fallback={<ViewLoader />}>
            <WalletView
              user={user}
              initialTab={walletTab}
              onUserUpdated={setUser}
              onBackToGames={() => navigate('games')}
            />
          </Suspense>
        ) : view === 'sellers-directory' ? (
          <Suspense fallback={<ViewLoader />}>
            <SellersDirectoryView
              user={user}
              onRequireAuth={() => openAuth('login')}
              onUnreadChanged={setUnreadMessages}
              onBack={() => navigate('home')}
            />
          </Suspense>
        ) : view === 'seller' ? (
          <Suspense fallback={<ViewLoader />}>
            <SellerPanel
              user={user}
              onUserUpdated={setUser}
              onRequireAuth={() => openAuth('login')}
              onLogout={handleLogout}
              onOpenAdmin={() => navigate('admin')}
            />
          </Suspense>
        ) : view === 'admin' ? (
          <Suspense fallback={<ViewLoader />}>
            <AdminPanel
              user={user}
              adminSetup={adminSetup}
              dbStatus={dbStatus}
              sessionSecretPersistent={sessionSecretPersistent}
              onAuthUpdated={(updatedUser, setup) => {
                setUser(updatedUser);
                if (setup) setAdminSetup(setup);
              }}
              onStatusesUpdated={setGameStatuses}
              onSettingsUpdated={setSettings}
              onRequireAuth={() => openAuth('login')}
            />
          </Suspense>
        ) : view === 'favorites' ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-gold-gradient mb-2">
              Favori Oyunlarım
            </h1>
            <p className="text-sm text-[#a8b0c6] mb-6">
              Beğendiğin slot makinelerine buradan tek dokunuşla ulaşabilirsin.
            </p>
            {!user ? (
              <div className="rounded-2xl bg-[#101529] border border-white/10 p-8 text-center">
                <Heart className="w-10 h-10 text-[#fb7185] mx-auto mb-3 opacity-80" />
                <p className="text-sm text-[#cbd5e1] mb-4">
                  Favori oyunlarını kaydetmek için hesabına giriş yapmalısın.
                </p>
                <button
                  onClick={() => openAuth('login')}
                  className="min-h-[44px] px-6 rounded-xl bg-[#f5c542] text-[#171003] font-semibold text-sm cursor-pointer"
                >
                  Giriş Yap
                </button>
              </div>
            ) : favoriteGames.length === 0 ? (
              <div className="rounded-2xl bg-[#101529] border border-white/10 p-8 text-center">
                <Heart className="w-10 h-10 text-[#9aa3b8] mx-auto mb-3 opacity-70" />
                <p className="text-sm text-[#cbd5e1] mb-4">
                  Henüz favori oyun eklemedin. Oyun kartlarındaki kalp simgesine dokunarak liste oluşturabilirsin.
                </p>
                <button
                  onClick={() => navigate('games')}
                  className="min-h-[44px] px-6 rounded-xl bg-[#7c3aed] text-white font-semibold text-sm cursor-pointer"
                >
                  Slot Oyunlarına Göz At
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {favoriteGames.map(renderGameCard)}
              </div>
            )}
          </div>
        ) : (
          <div className="pb-24 lg:pb-12">
            {/* Hero Banner (on Home view) */}
            {view === 'home' && (
              <section className="relative overflow-hidden border-b border-[#f5c542]/18">
                {/* Ambient attached imagery collage */}
                <div className="pointer-events-none absolute inset-0 grid grid-cols-2 md:grid-cols-4 opacity-[0.22]">
                  <img
                    src="/assets/aistudio/1798096611520_0b0e6b6e.jpg"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                    className="w-full h-full object-cover"
                  />
                  <img
                    src="/assets/aistudio/1798096613698_7d571264.jpg"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                    className="w-full h-full object-cover"
                  />
                  <img
                    src="/assets/aistudio/1798096615590_915e64fa.jpg"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                    className="hidden md:block w-full h-full object-cover"
                  />
                  <img
                    src="/assets/aistudio/1798096617708_0a41797f.jpg"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    fetchPriority="low"
                    className="hidden md:block w-full h-full object-cover"
                  />
                </div>
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(110deg, rgba(7,8,15,0.96) 0%, rgba(16,12,34,0.86) 52%, rgba(7,8,15,0.94) 100%)',
                  }}
                />

                <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 lg:py-20">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-7">
                      {settings.siteAnnouncement && (
                        <p className="text-xs sm:text-sm text-[#fde68a] mb-3 max-w-2xl">
                          {settings.siteAnnouncement}
                        </p>
                      )}
                      <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold leading-[1.12] text-gold-gradient [text-wrap:balance]">
                        👑 BARONBET SLOT DÜNYASINA HOŞ GELDİN!
                      </h1>
                      <p className="text-base sm:text-lg text-[#cbd5e1] mt-4 max-w-xl leading-relaxed">
                        22 slot oyunu, Canlı Casino, Balık Avı, Arcade ve Kazı Kazan seni bekliyor. Hem eğlen hem kazan!
                      </p>
                      <div className="mt-7 flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => openGame('royal-777')}
                          className="spin-btn-3d min-h-[52px] px-7 rounded-2xl font-display font-bold text-sm sm:text-base text-[#171003] flex items-center gap-2 cursor-pointer"
                          style={{
                            background: 'linear-gradient(180deg, #fff3b8 0%, #f5c542 48%, #c7931b 100%)',
                          }}
                        >
                          <Play className="w-4 h-4 fill-current" />
                          Hemen Oyna
                        </button>
                        {!user ? (
                          <button
                            onClick={() => openAuth('register')}
                            className="min-h-[52px] px-6 rounded-2xl bg-[#7c3aed]/30 border border-[#a855f7]/60 text-white font-semibold text-sm flex items-center gap-2 hover:bg-[#7c3aed]/45 transition cursor-pointer"
                          >
                            <Gift className="w-4 h-4 text-[#fde68a]" />
                            Ücretsiz {settings.welcomeChips.toLocaleString('tr-TR')} TL Al
                          </button>
                        ) : (
                          <button
                            onClick={() => void handleClaimDailyBonus().catch((e) => showToast(e.message))}
                            className="min-h-[52px] px-6 rounded-2xl bg-[#7c3aed]/30 border border-[#a855f7]/60 text-white font-semibold text-sm flex items-center gap-2 hover:bg-[#7c3aed]/45 transition cursor-pointer"
                          >
                            <Gift className="w-4 h-4 text-[#fde68a]" />
                            Günlük Bonus Al
                          </button>
                        )}
                      </div>
                      <p className="mt-4 text-xs text-[#94a3b8]">
                        Hem eğlen hem kazan
                      </p>
                    </div>

                    {/* Featured 2x2 Cabinet Showcase */}
                    <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                      {['gates-of-olympus', 'gates-of-olympus-super-scatter', 'royal-777', 'fruit-party'].map((id) => {
                        const g = GAME_MAP[id];
                        if (!g) return null;
                        return (
                          <button
                            key={id}
                            onClick={() => openGame(id)}
                            className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#f5c542]/30 hover:border-[#f5c542] transition text-left cursor-pointer shadow-xl"
                          >
                            <GameCardArtwork game={g} compact />
                            <div className="absolute bottom-0 inset-x-0 p-2.5 z-10">
                              <div lang="en" className="font-display text-xs sm:text-sm font-bold text-[#fff3c4] leading-tight line-clamp-2">
                                {g.name}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            )}

            <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 sm:pt-8 space-y-8 sm:space-y-12">
              {/* Screenshot-Matched Category Navigation Strip */}
              {view === 'home' && (
                <section aria-label="Oyun Kategorileri" className="space-y-7">
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2.5 bg-[#0b1021] border border-white/10 p-1.5 rounded-2xl">
                    {LOBBY_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const active = lobbyCategory === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setLobbyCategory(tab.id)}
                          className={`min-h-[54px] sm:min-h-[58px] px-1 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] sm:text-xs font-bold transition border cursor-pointer ${
                            active
                              ? 'bg-[#1a2240] text-[#f5c542] border-[#f5c542]/65 shadow-inner'
                              : 'bg-transparent text-[#9aa3b8] border-transparent hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                          <span className="truncate max-w-full">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Slotlar Featured Row (Gates of Olympus, Super Scatter, Fruit Party) */}
                  {(lobbyCategory === 'for-u' || lobbyCategory === 'slots') && (
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-white flex items-center gap-2">
                          <Gamepad2 className="w-5 h-5 text-[#f5c542]" />
                          Slotlar
                        </h2>
                        <button
                          type="button"
                          onClick={() => navigate('games')}
                          className="text-xs font-semibold text-[#fde68a] hover:text-[#f5c542] flex items-center gap-0.5 cursor-pointer"
                        >
                          daha fazla <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                        {featuredSlotTriplet.map((g, idx) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => openGame(g.id)}
                            className="group relative aspect-[3/4] sm:aspect-[4/3] rounded-2xl overflow-hidden text-left border border-white/15 hover:border-[#f5c542] transition cursor-pointer shadow-xl"
                          >
                            <img
                              src={g.coverImage}
                              alt={g.name}
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            <div
                              className="absolute inset-0 pointer-events-none"
                              style={{
                                background:
                                  'linear-gradient(to top, rgba(7,8,15,0.97) 0%, rgba(7,8,15,0.52) 42%, transparent 100%)',
                              }}
                            />
                            <div className="absolute bottom-0 inset-x-0 p-2.5 sm:p-3.5 z-10">
                              <h3 lang="en" className="font-display text-xs sm:text-base font-extrabold text-white leading-tight uppercase">
                                {g.name}
                              </h3>
                              <div className="mt-1 flex items-center gap-1 text-[11px] font-mono-num text-[#fde68a]">
                                <Flame className="w-3 h-3 text-[#fb923c] fill-[#fb923c]" />
                                <span>{[108, 218, 522][idx] ?? 150}</span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Balık Avı Row (Bombing Fishing highlighted!) */}
                  {(lobbyCategory === 'for-u' || lobbyCategory === 'fishing') && (
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-white flex items-center gap-2">
                          <Fish className="w-5 h-5 text-[#38bdf8]" />
                          Balık Avı
                        </h2>
                        <button
                          type="button"
                          onClick={() => openSpecialGame('bombing-fishing')}
                          className="text-xs font-semibold text-[#7dd3fc] hover:text-white flex items-center gap-0.5 cursor-pointer"
                        >
                          Bombing Fishing Oyna <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                        {FISHING_GAMES.map(renderSpecialCard)}
                      </div>
                    </div>
                  )}

                  {/* Arcade Row (Chicken Road, Forest Arrow, Twist) */}
                  {(lobbyCategory === 'for-u' || lobbyCategory === 'arcade') && (
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-white flex items-center gap-2">
                          <Flame className="w-5 h-5 text-[#f43f5e]" />
                          Arcade
                        </h2>
                        <button
                          type="button"
                          onClick={() => openSpecialGame('chicken-road')}
                          className="text-xs font-semibold text-[#fda4af] hover:text-white flex items-center gap-0.5 cursor-pointer"
                        >
                          Hemen Oyna <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                        {ARCADE_GAMES.map(renderSpecialCard)}
                      </div>
                    </div>
                  )}

                  {/* Canlı Casino Row (Rulet, Blackjack, Bakara) */}
                  {(lobbyCategory === 'for-u' || lobbyCategory === 'casino') && (
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-white flex items-center gap-2">
                          <Dices className="w-5 h-5 text-[#f5c542]" />
                          Canlı Casino
                        </h2>
                        <button
                          type="button"
                          onClick={() => openSpecialGame('live-roulette')}
                          className="text-xs font-semibold text-[#fde68a] hover:text-white flex items-center gap-0.5 cursor-pointer"
                        >
                          Masa Seç <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                        {LIVE_CASINO_GAMES.map(renderSpecialCard)}
                      </div>
                    </div>
                  )}

                  {/* Kazı Kazan Row */}
                  {(lobbyCategory === 'for-u' || lobbyCategory === 'scratch') && (
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-white flex items-center gap-2">
                          <Ticket className="w-5 h-5 text-[#10b981]" />
                          Kazı Kazan
                        </h2>
                        <button
                          type="button"
                          onClick={() => openSpecialGame('scratch-gold')}
                          className="text-xs font-semibold text-[#6ee7b7] hover:text-white flex items-center gap-0.5 cursor-pointer"
                        >
                          Kart Seç <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                        {SCRATCH_GAMES.map(renderSpecialCard)}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Popular Games (Home) */}
              {view === 'home' && lobbyCategory === 'for-u' && (
                <section>
                  <div className="flex items-end justify-between gap-4 mb-5">
                    <div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fff3c4]">
                        Popüler Klasik Slotlar
                      </h2>
                      <p className="text-xs sm:text-sm text-[#9aa3b8] mt-0.5">
                        En çok tercih edilen 3D slot kabinleri
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setCategoryFilter('popular');
                        navigate('games');
                      }}
                      className="text-xs sm:text-sm font-medium text-[#f5c542] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Tümünü Gör
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {popularGames.slice(0, 4).map(renderGameCard)}
                  </div>
                </section>
              )}

              {/* All Slot Games Section (20 Original + 2 New Zeus Slots = 22) */}
              <section id="all-games">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fff3c4]">
                      Tüm Slot Oyunları ({SLOT_GAMES.length})
                    </h2>
                    <p className="text-xs sm:text-sm text-[#9aa3b8] mt-0.5">
                      Orijinal 20 slot makinesi + Gates of Olympus & Super Scatter dahil {SLOT_GAMES.length} çalışan kabin
                    </p>
                  </div>
                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-[#8d96ad] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Oyun ara... (ör. Pharaoh)"
                      className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-[#0e1224] border border-white/15 focus:border-[#f5c542] outline-none text-sm text-white"
                    />
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-5">
                  {CATEGORY_TABS.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`min-h-[38px] px-4 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition border cursor-pointer ${
                        categoryFilter === cat.id
                          ? 'bg-[#f5c542] text-[#171003] border-[#fde68a]'
                          : 'bg-[#0f1326] text-[#b5bdd2] border-white/10 hover:border-[#f5c542]/45 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {filteredAllGames.length === 0 ? (
                  <p className="text-sm text-[#a8b0c6] py-8 text-center">
                    Arama kriterine uygun slot oyunu bulunamadı.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {filteredAllGames.map(renderGameCard)}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      {view !== 'game' && view !== 'special' && (
        <footer className="border-t border-white/10 bg-[#06070d] pb-20 lg:pb-8 pt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            {/* Destek / Admin Telegram Section */}
            <div className="rounded-2xl bg-[#0b1021] border border-[#38bdf8]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#38bdf8]/15 border border-[#38bdf8]/35 flex items-center justify-center text-[#38bdf8] shrink-0">
                  <Send className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-bold text-white">
                    Destek (Admin Telegram)
                  </h2>
                  {settings.supportTelegram && /^@[a-zA-Z0-9_]{5,32}$/.test(settings.supportTelegram) ? (
                    <p className="text-xs text-[#cbd5e1] mt-0.5 break-all">
                      Sorun ve talepleriniz için resmi yönetici Telegram adresi:{' '}
                      <span className="font-mono-num font-semibold text-[#7dd3fc]">{settings.supportTelegram}</span>
                    </p>
                  ) : (
                    <p className="text-xs text-[#94a3b8] mt-0.5">
                      Admin Telegram destek adresi henüz tanımlanmadı. Yönetici Paneli → Sistem Ayarları bölümünden veya ADMIN_TELEGRAM ayarından eklenebilir.
                    </p>
                  )}
                </div>
              </div>
              {settings.supportTelegram && /^@[a-zA-Z0-9_]{5,32}$/.test(settings.supportTelegram) && (
                <a
                  href={`https://t.me/${settings.supportTelegram.slice(1)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] text-white font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  Telegram&apos;da Yaz
                </a>
              )}
            </div>

            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <BaronCrownLogo className="w-6 h-6" />
                  <span className="font-display text-base font-bold text-gold-gradient">BARONBET</span>
                </div>
                <p className="text-xs text-[#94a3b8] max-w-2xl leading-relaxed">
                  {settings.entertainmentNotice}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#a8b0c6]">
                <button onClick={() => navigate('home')} className="hover:text-[#f5c542] cursor-pointer">
                  Ana Sayfa
                </button>
                <button onClick={() => navigate('games')} className="hover:text-[#f5c542] cursor-pointer">
                  Slot Oyunları
                </button>
                <button onClick={() => openSpecialGame('bombing-fishing')} className="hover:text-[#38bdf8] cursor-pointer">
                  Balık Avı
                </button>
                <button onClick={() => navigate('sellers-directory')} className="hover:text-[#f5c542] flex items-center gap-1 cursor-pointer">
                  <Store className="w-3.5 h-3.5" />
                  Çip Satıcıları
                </button>
                <button onClick={() => navigate('seller')} className="hover:text-[#f5c542] flex items-center gap-1 cursor-pointer">
                  <Store className="w-3.5 h-3.5" />
                  Satıcı Paneli
                </button>
                <button onClick={() => navigate('admin')} className="hover:text-[#c084fc] flex items-center gap-1 cursor-pointer">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Yönetici Paneli
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation Bar (Android Thumb Ergonomics) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#080a14]/95 backdrop-blur-md border-t border-[#f5c542]/20 pb-safe">
        <div className="grid grid-cols-5 h-16 items-center">
          {[
            { id: 'home', label: 'Ana Sayfa', icon: Home },
            { id: 'games', label: 'Oyunlar', icon: Gamepad2 },
            { id: 'favorites', label: 'Favoriler', icon: Heart },
            { id: 'profile', label: 'Profil', icon: UserIcon },
            { id: 'admin', label: 'Yönetici', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id || (item.id === 'games' && (view === 'game' || view === 'special'));
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'profile' && !user) return openAuth('login');
                  navigate(item.id as ViewMode);
                }}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
                  active ? 'text-[#f5c542]' : 'text-[#9aa3b8]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Auth Modal */}
      {authModalOpen && (
        <AuthModal
          initialMode={authMode}
          welcomeChips={settings.welcomeChips}
          smsStatus={smsStatus}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(u) => {
            setUser(u);
            showToast(`Hoş geldin, ${u.username}!`);
          }}
        />
      )}

      {/* Transient Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-auto z-50 px-4 py-3 rounded-xl bg-[#13182f] border border-[#f5c542]/45 text-sm text-[#fff3c4] shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
