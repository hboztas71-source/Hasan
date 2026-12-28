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
  Megaphone,
  ShoppingCart,
  MessageCircle,
  Zap,
} from 'lucide-react';
import { GAME_MAP, SLOT_GAMES } from './shared/gamesCatalog.ts';
import {
  ARCADE_GAMES,
  FISHING_GAMES,
  LIVE_CASINO_GAMES,
  MINI_GAMES,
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
  GoogleAuthStatus,
  SpecialGameDef,
  SystemSettings,
  UserPublic,
} from './shared/types.ts';
import { ApiError, api, setAuthToken } from './lib/api.ts';
import { audioEngine } from './lib/audioEngine.ts';
import { BaronCrownLogo, UserAvatar } from './components/SlotGlyphs.tsx';
import { GameCardArtwork } from './components/GameCardArtwork.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { ForcePasswordChangeModal } from './components/ForcePasswordChangeModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { AppUpdateBanner } from './components/AppUpdateBanner.tsx';
import { resolveSpecialCover } from './components/miniGameAssets.ts';
import {
  DealerTopupModal,
  NewsModal,
  ReferralModal,
  ShopModal,
  WithdrawModal,
} from './components/RoyalModals.tsx';

const SlotMachineView = lazy(() =>
  import('./components/SlotMachineView.tsx').then((m) => ({ default: m.SlotMachineView }))
);
const MiniGameView = lazy(() =>
  import('./components/MiniGameView.tsx').then((m) => ({ default: m.MiniGameView }))
);
const Okey101GameView = lazy(() =>
  import('./components/Okey101GameView.tsx').then((m) => ({ default: m.Okey101GameView }))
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
  { id: 'for-u', label: 'Tümü', icon: Sparkles },
  { id: 'mini', label: 'Mini Oyunlar', icon: Zap },
  { id: 'slots', label: 'Slotlar', icon: Gamepad2 },
  { id: 'fishing', label: 'Balık Avı', icon: Fish },
  { id: 'arcade', label: 'Arcade', icon: Flame },
  { id: 'casino', label: 'Canlı Casino', icon: Dices },
  { id: 'scratch', label: 'Kazı Kazan', icon: Ticket },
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
  const [googleAuth, setGoogleAuth] = useState<GoogleAuthStatus>({ configured: false, clientId: null });
  const [adminSetup, setAdminSetup] = useState<AdminSetupState>({
    envPasscodeConfigured: false,
    adminClaimed: false,
    requiresBootstrap: false,
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authBootstrapped, setAuthBootstrapped] = useState(false);
  const [urlRefCode, setUrlRefCode] = useState('');
  const [shopOpen, setShopOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [dealersOpen, setDealersOpen] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);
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
  const [dbBannerExpanded, setDbBannerExpanded] = useState<boolean>(false);

  useEffect(() => {
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref');
      if (refParam && /^[a-zA-Z0-9]{5,16}$/.test(refParam.trim())) {
        setUrlRefCode(refParam.trim().toUpperCase());
      }
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  // Load initial public settings, game active states (when authenticated), and admin setup status
  const hydrateBootstrap = useCallback(async (isCancelled: () => boolean = () => false) => {
    try {
      const res = await api.bootstrap();
      if (isCancelled() || !res || typeof res !== 'object') return;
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
      if (res.googleAuth && typeof res.googleAuth === 'object') {
        setGoogleAuth({
          configured: Boolean(res.googleAuth.configured),
          clientId: typeof res.googleAuth.clientId === 'string' ? res.googleAuth.clientId : null,
        });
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
      if (res.user) {
        setUser(res.user);
      }
      setBackendUnavailable(false);
    } catch (err: unknown) {
      if (isCancelled()) return;
      if (
        (err instanceof ApiError && err.code === 'BACKEND_UNAVAILABLE') ||
        err instanceof TypeError
      ) {
        setBackendUnavailable(true);
      }
    } finally {
      if (!isCancelled()) {
        setAuthBootstrapped(true);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void hydrateBootstrap(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [hydrateBootstrap]);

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

  const pushNavState = useCallback((nextView: ViewMode, gameId?: string, specialId?: string) => {
    try {
      window.history.pushState(
        { royaloraView: nextView, gameId: gameId ?? null, specialId: specialId ?? null },
        '',
        window.location.href
      );
    } catch {
      // ignore history errors inside restricted frames
    }
  }, []);

  useEffect(() => {
    try {
      if (!window.history.state?.royaloraView) {
        window.history.replaceState({ royaloraView: 'home' }, '', window.location.href);
      }
    } catch {
      // ignore
    }
    const onPopState = (e: PopStateEvent) => {
      const st = e.state as { royaloraView?: ViewMode; gameId?: string | null; specialId?: string | null } | null;
      if (st?.royaloraView) {
        if (st.gameId) setActiveGameId(st.gameId);
        if (st.specialId) setActiveSpecialId(st.specialId);
        setView(st.royaloraView);
      } else {
        setView('home');
      }
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openGame = useCallback((gameId: string) => {
    audioEngine.playClick();
    setActiveGameId(gameId);
    setView('game');
    pushNavState('game', gameId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pushNavState]);

  const openSpecialGame = useCallback((specialId: string) => {
    audioEngine.playClick();
    setActiveSpecialId(specialId);
    setView('special');
    pushNavState('special', undefined, specialId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pushNavState]);

  const navigate = useCallback((target: ViewMode) => {
    audioEngine.playClick();
    setView(target);
    pushNavState(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pushNavState]);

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
    setGameStatuses({});
    setView('home');
    setAuthModalOpen(false);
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
        src={resolveSpecialCover(sp.id, sp.coverImage)}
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
        <h3 lang="en" className="font-display text-[11px] sm:text-base font-extrabold text-white leading-tight uppercase line-clamp-2">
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

  // Wait for initial session check before rendering either the home shell or the mandatory login gate
  if (!authBootstrapped) {
    return (
      <div
        data-testid="auth-loading"
        className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 text-center"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(245,197,66,0.12) 0%, rgba(10,20,48,0.96) 45%, #02040a 100%)',
        }}
      >
        <BaronCrownLogo className="w-12 h-12" />
        <div className="font-display text-2xl font-extrabold tracking-widest text-gold-gradient">
          ChipArena
        </div>
        <div className="w-7 h-7 rounded-full border-2 border-[#f5c542] border-t-transparent animate-spin" />
        <p className="text-xs text-[#cbd5e1]">Oturum kontrol ediliyor...</p>
      </div>
    );
  }

  // Mandatory login/register screen: no access to home or games before authenticating
  if (!user) {
    return (
      <div className="min-h-screen bg-[#02040a] text-[#f5f3ef]">
        {backendUnavailable && (
          <div
            role="status"
            className="fixed top-0 inset-x-0 z-[60] bg-[#1b1407]/95 border-b border-[#f5c542]/35 px-4 py-2 text-center text-xs text-[#fde68a]"
          >
            <span className="inline-flex items-center gap-2 justify-center flex-wrap">
              <AlertCircle className="w-4 h-4 text-[#f5c542] shrink-0" />
              <span>Sunucu bağlantısı kurulamadı. Lütfen biraz sonra tekrar deneyin.</span>
            </span>
          </div>
        )}
        <AuthModal
          required
          initialMode={urlRefCode ? 'register' : 'login'}
          welcomeChips={settings.welcomeChips}
          smsStatus={smsStatus}
          googleAuth={googleAuth}
          initialReferralCode={urlRefCode}
          onClose={() => undefined}
          onSuccess={(u) => {
            setUser(u);
            setView('home');
            setAuthModalOpen(false);
            showToast(`Hoş geldin, ${u.username}!`);
            void hydrateBootstrap();
          }}
        />
        {toast && (
          <div className="fixed bottom-6 right-4 left-4 sm:left-auto sm:w-auto z-[70] px-4 py-3 rounded-xl bg-[#13182f] border border-[#f5c542]/45 text-sm text-[#fff3c4] shadow-2xl">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col text-[#f5f3ef]">
      {/* Sticky Single-Row Top Bar (Screenshot-4 Mobile HUD + Clean Desktop Nav) */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-[#070a16]/95 backdrop-blur-md border-b border-[#f5c542]/20">
        <div className="max-w-7xl mx-auto h-full px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand / Mobile Profile Hub */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => navigate('home')}
              className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BaronCrownLogo className="w-7 h-7 sm:w-8 sm:h-8" />
              <span className="font-display text-sm sm:text-xl font-extrabold tracking-wider text-gold-gradient">
                ROYALORA VİP
              </span>
            </button>
          </div>

          {/* Primary Navigation (Desktop) */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#b5bdd2]">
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
              Oyunlar
            </button>
            <button
              onClick={() => navigate('favorites')}
              className={`whitespace-nowrap shrink-0 transition hover:text-[#f5c542] cursor-pointer ${
                view === 'favorites' ? 'text-[#f5c542]' : ''
              }`}
            >
              Favoriler
            </button>
            <button
              onClick={() => setReferralOpen(true)}
              className="whitespace-nowrap shrink-0 transition hover:text-[#f5c542] cursor-pointer"
            >
              Eğlenerek Kazan
            </button>
            <button
              onClick={() => setDealersOpen(true)}
              className="whitespace-nowrap shrink-0 transition hover:text-[#f5c542] flex items-center gap-1 cursor-pointer"
            >
              Bayiler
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
                Satıcı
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

          {/* Right Quick Actions (Haberler, Para Yatır, Para Çek) + Balance / Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNewsOpen(true)}
              className="flex flex-col items-center justify-center min-w-[44px] min-h-[40px] px-1 rounded-lg hover:bg-white/5 text-[#fde68a] cursor-pointer"
              title="Haberler"
            >
              <Megaphone className="w-4 h-4" />
              <span className="text-[9px] font-semibold text-[#cbd5e1] leading-tight mt-0.5">Haberler</span>
            </button>
            <button
              type="button"
              onClick={() => setShopOpen(true)}
              className="flex flex-col items-center justify-center min-w-[48px] min-h-[40px] px-1 rounded-lg hover:bg-white/5 text-[#fbbf24] cursor-pointer"
              title="Para Yatır / Mağaza"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="text-[9px] font-semibold text-[#cbd5e1] leading-tight mt-0.5">Para Yatır</span>
            </button>
            <button
              type="button"
              onClick={() => setWithdrawOpen(true)}
              className="flex flex-col items-center justify-center min-w-[44px] min-h-[40px] px-1 rounded-lg hover:bg-white/5 text-[#34d399] cursor-pointer"
              title="Para Çek"
            >
              <Wallet className="w-4 h-4" />
              <span className="text-[9px] font-semibold text-[#cbd5e1] leading-tight mt-0.5">Para Çek</span>
            </button>
            <PWAInstallButton compact />

            {user ? (
              <button
                onClick={() => navigate('profile')}
                className="hidden sm:flex min-h-[38px] pl-1.5 pr-3 rounded-xl bg-[#13182f] border border-[#f5c542]/45 hover:border-[#f5c542] items-center gap-2 whitespace-nowrap shrink-0 transition cursor-pointer"
                title="Profilimi Aç"
              >
                <UserAvatar avatarUrl={user.avatarUrl} username={user.username} size="sm" />
                <div className="flex flex-col items-start leading-tight">
                  <span className="text-[11px] font-bold text-white max-w-[100px] truncate">
                    {user.username}
                  </span>
                  <span className="font-mono-num text-[10px] font-bold text-[#f5c542]">
                    {user.chips.toLocaleString('tr-TR')} TL
                  </span>
                </div>
              </button>
            ) : (
              <button
                onClick={() => openAuth('register')}
                className="hidden sm:inline-flex min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-[#fde68a] to-[#f5c542] text-[#171003] font-bold text-xs items-center whitespace-nowrap shrink-0 hover:brightness-105 transition cursor-pointer"
              >
                Giriş / Kayıt
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Logged-In Profile & Balance Strip (avatar, username, balance, withdrawable TL) */}
      {user && view !== 'special' && (
        <div className="relative z-20 sm:hidden bg-[#0c1124]/95 border-b border-[#f5c542]/25 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => navigate('profile')}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
            title="Profilimi Aç"
          >
            <UserAvatar avatarUrl={user.avatarUrl} username={user.username} size="sm" />
            <div className="flex flex-col items-start leading-tight min-w-0">
              <span className="font-bold text-white truncate max-w-[130px]">{user.username}</span>
              <span className="font-mono-num font-bold text-[#fde68a] flex items-center gap-1">
                <Coins className="w-3 h-3 text-[#f5c542]" />
                {user.chips.toLocaleString('tr-TR')} TL
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => navigate('wallet')}
            className="flex items-center gap-1 font-mono-num font-bold text-emerald-300 shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Çekilebilir: {(user.withdrawableBalance ?? 0).toLocaleString('tr-TR')} TL</span>
          </button>
        </div>
      )}

      {backendUnavailable && (
        <div
          role="status"
          className="relative z-20 bg-[#1b1407]/95 border-b border-[#f5c542]/35 px-4 py-2.5 text-center text-xs sm:text-sm text-[#fde68a]"
        >
          <span className="inline-flex items-center gap-2 justify-center flex-wrap">
            <AlertCircle className="w-4 h-4 text-[#f5c542] shrink-0" />
            <span>
              Sunucu API bağlantısı şu anda bağlı değil — 6 mini oyun, 22 slot ve 12 özel oyunu inceleyebilirsin; giriş, kayıt, oyun ve cüzdan işlemleri için backend sunucusunun bağlı olması gerekir.
            </span>
          </span>
        </div>
      )}

      {!backendUnavailable && dbStatus && !dbStatus.connected && (
        <div
          role="status"
          className="relative z-20 bg-[#241608]/95 border-b border-[#f59e0b]/40 px-3 py-1 sm:py-1.5 text-center text-[11px] sm:text-xs text-[#fde68a]"
        >
          <button
            type="button"
            onClick={() => setDbBannerExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 justify-center max-w-5xl mx-auto cursor-pointer text-left sm:text-center"
          >
            <Database className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
            <span className={dbBannerExpanded ? '' : 'truncate max-w-[300px] sm:max-w-none sm:whitespace-normal sm:overflow-visible'}>
              <strong>Kalıcı Veritabanı Bağlı Değil</strong>
              <span className={dbBannerExpanded ? 'inline' : 'hidden sm:inline'}>
                {': '}
                {dbStatus.persistentWarning ?? 'Supabase PostgreSQL (DATABASE_URL) ayarlanmadığı için veriler kalıcı olarak saklanmıyor.'}
                {!sessionSecretPersistent &&
                  !(dbStatus.persistentWarning ?? '').includes('SESSION_SECRET') &&
                  ' · SESSION_SECRET eksik.'}
              </span>
              {!dbBannerExpanded && <span className="sm:hidden text-[#fbbf24]/90"> · Detay</span>}
            </span>
          </button>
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
            ) : activeSpecialGame.kind === 'okey101' ? (
              <Okey101GameView
                user={user}
                onBack={() => navigate('home')}
                onUserUpdated={setUser}
                onRequireAuth={() => openAuth('register')}
                sfxMuted={sfxMuted}
                onToggleSfx={toggleSfx}
                dbWarning={
                  dbStatus && !dbStatus.connected
                    ? dbStatus.persistentWarning ?? 'Yerel geliştirme modu (data/baronbet-db.json). Supabase PostgreSQL bağlı değil.'
                    : null
                }
              />
            ) : activeSpecialGame.kind === 'horse-race' ||
              activeSpecialGame.kind === 'card-match' ||
              activeSpecialGame.kind === 'rocket' ||
              activeSpecialGame.kind === 'fruit-pop' ||
              activeSpecialGame.kind === 'memory' ||
              activeSpecialGame.kind === 'lucky-wheel' ? (
              <MiniGameView
                game={activeSpecialGame}
                user={user}
                onBack={() => navigate('home')}
                onUserChange={setUser}
                onRequireAuth={() => openAuth('register')}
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
            {/* ROYALORA VİP Original Mini-Game & Luxury 101 Okey Hub */}
            {view === 'home' && (
              <section className="relative overflow-hidden border-b border-[#f5c542]/18 bg-gradient-to-b from-[#121933] via-[#0c1126] to-[#080b18]">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-7 space-y-4">
                  {/* Compact Brand & Action Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div>
                      <h1 className="font-display text-lg sm:text-2xl lg:text-3xl font-extrabold text-gold-gradient leading-tight">
                        ROYALORA VİP
                      </h1>
                      <p className="text-[11px] sm:text-sm text-[#cbd5e1] mt-0.5">
                        VIP 101 Okey, 6 özgün mini oyun, 22 slot ve her davette +25 TL · Kazandığın bakiyeyi çekebilirsiniz
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!user ? (
                        <button
                          onClick={() => openAuth('register')}
                          className="min-h-[38px] px-4 rounded-full bg-gradient-to-r from-[#fde68a] to-[#f59e0b] text-[#171003] font-black text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          {settings.welcomeChips.toLocaleString('tr-TR')} TL ile Başla
                        </button>
                      ) : (
                        <button
                          onClick={() => void handleClaimDailyBonus().catch((e) => showToast(e.message))}
                          className="min-h-[38px] px-4 rounded-full bg-[#7c3aed]/35 border border-[#a855f7]/60 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Gift className="w-3.5 h-3.5 text-[#fde68a]" />
                          Günlük Bonus
                        </button>
                      )}
                      <button
                        onClick={() => setReferralOpen(true)}
                        className="min-h-[38px] px-3.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Davet Et
                      </button>
                    </div>
                  </div>

                  {/* Featured 101 Okey VIP Banner on Mobile + Symmetric 3x2 Mini-Games; 7-Col Row on Desktop */}
                  <div className="lg:hidden space-y-3 pt-1">
                    {MINI_GAMES.filter((m) => m.id === 'okey-101').map((mg) => (
                      <button
                        key={mg.id}
                        type="button"
                        onClick={() => openSpecialGame(mg.id)}
                        className="w-full flex items-center gap-3.5 p-2.5 rounded-2xl bg-gradient-to-r from-[#2e1065] via-[#3b1578] to-[#1a0b38] border-2 border-[#f5c542]/65 shadow-xl text-left cursor-pointer active:scale-[0.99] transition"
                      >
                        <div className="relative w-16 h-16 shrink-0">
                          <div className="w-full h-full rounded-[22%] overflow-hidden border border-[#facc15]/70 shadow-lg">
                            <img
                              src={resolveSpecialCover(mg.id, mg.coverImage)}
                              alt={mg.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-md bg-rose-600 text-[9px] font-black text-white shadow leading-none">
                            VIP
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-base font-black text-gold-gradient">
                            101 Okey · VIP Masa
                          </div>
                          <div className="text-[11px] text-purple-100/90 leading-snug mt-0.5">
                            Mor kadife masada Seri Aç, Çift Aç, canlı sohbet!
                          </div>
                        </div>
                        <span className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#fde047] to-[#f59e0b] text-[#171003] font-black text-[11px] shrink-0">
                          Oyna
                        </span>
                      </button>
                    ))}
                    <div className="grid grid-cols-3 gap-3">
                      {MINI_GAMES.filter((m) => m.id !== 'okey-101').map((mg) => (
                        <button
                          key={mg.id}
                          type="button"
                          onClick={() => openSpecialGame(mg.id)}
                          className="group flex flex-col items-center gap-1.5 text-center cursor-pointer"
                        >
                          <div className="relative w-full aspect-square transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95">
                            <div className="w-full h-full rounded-[22%] overflow-hidden border-2 border-white/15 group-hover:border-[#f5c542] shadow-lg bg-[#161c36]">
                              <img
                                src={resolveSpecialCover(mg.id, mg.coverImage)}
                                alt={mg.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            {mg.badge && (
                              <span className="absolute -top-1.5 -right-1 z-10 px-1.5 py-0.5 rounded-md bg-rose-600 text-[9px] font-black text-white shadow ring-1 ring-black/30 whitespace-nowrap leading-none">
                                {mg.badge}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-extrabold text-white leading-tight uppercase tracking-normal line-clamp-2">
                            {mg.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="hidden lg:grid lg:grid-cols-7 gap-4 pt-1">
                    {MINI_GAMES.map((mg) => (
                      <button
                        key={mg.id}
                        type="button"
                        onClick={() => openSpecialGame(mg.id)}
                        className="group flex flex-col items-center gap-1.5 text-center cursor-pointer"
                      >
                        <div className="relative w-full aspect-square transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95">
                          <div className="w-full h-full rounded-[22%] overflow-hidden border-2 border-white/15 group-hover:border-[#f5c542] shadow-lg bg-[#161c36]">
                            <img
                              src={resolveSpecialCover(mg.id, mg.coverImage)}
                              alt={mg.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          {mg.badge && (
                            <span className="absolute -top-1.5 -right-1 z-10 px-1.5 py-0.5 rounded-md bg-rose-600 text-[9px] font-black text-white shadow ring-1 ring-black/30 whitespace-nowrap leading-none">
                              {mg.badge}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-extrabold text-white leading-tight uppercase tracking-normal line-clamp-2">
                          {mg.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 sm:pt-8 space-y-8 sm:space-y-12">
              {/* Category Navigation Strip */}
              {view === 'home' && (
                <section aria-label="Oyun Kategorileri" className="space-y-7">
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 sm:gap-2 bg-[#0b1021] border border-white/10 p-1.5 rounded-2xl">
                    {LOBBY_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const active = lobbyCategory === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setLobbyCategory(tab.id)}
                          className={`min-h-[52px] sm:min-h-[56px] px-1 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] sm:text-xs font-bold transition border cursor-pointer ${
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

                  {/* Mini Oyunlar Tab Highlight */}
                  {lobbyCategory === 'mini' && (
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-white flex items-center gap-2">
                          <Zap className="w-5 h-5 text-[#f5c542]" />
                          Özgün Mini Oyunlar (6)
                        </h2>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {MINI_GAMES.map(renderSpecialCard)}
                      </div>
                    </div>
                  )}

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
                              <h3 lang="en" className="font-display text-[11px] sm:text-base font-extrabold text-white leading-tight uppercase line-clamp-2">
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
                  <span className="font-display text-base font-bold text-gold-gradient">ROYALORA VİP</span>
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
                {(user?.role === 'seller' || user?.role === 'admin') && (
                  <button onClick={() => navigate('seller')} className="hover:text-[#f5c542] flex items-center gap-1 cursor-pointer">
                    <Store className="w-3.5 h-3.5" />
                    Satıcı Paneli
                  </button>
                )}
                {(user?.role === 'admin' || adminSetup.requiresBootstrap) && (
                  <button onClick={() => navigate('admin')} className="hover:text-[#c084fc] flex items-center gap-1 cursor-pointer">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Yönetici Paneli
                  </button>
                )}
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation Bar (Screenshot-4: Ana Sayfa / Oyunlar / Eğlenerek Kazan / Pazar / Mesajlar) */}
      {!(view === 'special' && activeSpecialGame?.kind === 'okey101') && (
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#080d1d]/95 backdrop-blur-md border-t border-[#f5c542]/25 pb-safe">
        <div className="grid grid-cols-5 h-16 items-center px-1">
          <button
            type="button"
            onClick={() => navigate('home')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              view === 'home' ? 'text-[#f5c542]' : 'text-[#9aa3b8]'
            }`}
          >
            <Home className="w-5 h-5" />
            <span>Ana Sayfa</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('games')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              view === 'games' || view === 'game' || view === 'special' ? 'text-[#f5c542]' : 'text-[#9aa3b8]'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
            <span>Oyunlar</span>
          </button>
          <button
            type="button"
            onClick={() => setReferralOpen(true)}
            className="flex flex-col items-center justify-end -mt-5 gap-0.5"
          >
            <span className="w-12 h-12 rounded-2xl bg-gradient-to-b from-[#fde68a] via-[#f5c542] to-[#d97706] text-[#171003] flex items-center justify-center shadow-[0_6px_18px_rgba(245,197,66,0.45)] border-2 border-[#080d1d]">
              <Gift className="w-6 h-6" />
            </span>
            <span className="text-[9px] font-extrabold text-[#fde68a] whitespace-nowrap">Eğlenerek Kazan</span>
          </button>
          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#9aa3b8] hover:text-[#f5c542]"
          >
            <Store className="w-5 h-5" />
            <span>Pazar</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('sellers-directory')}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              view === 'sellers-directory' ? 'text-[#f5c542]' : 'text-[#9aa3b8]'
            }`}
          >
            <MessageCircle className="w-5 h-5" />
            {unreadMessages > 0 && (
              <span className="absolute top-1 right-3 px-1 min-w-[16px] h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                {unreadMessages}
              </span>
            )}
            <span>Mesajlar</span>
          </button>
        </div>
      </nav>
      )}
      <OfflineIndicator />
      <AppUpdateBanner />

      {/* ROYALORA VİP Modals */}
      {shopOpen && (
        <ShopModal
          user={user}
          supportTelegram={settings.supportTelegram}
          onClose={() => setShopOpen(false)}
          onRequireAuth={() => openAuth('register')}
          onOpenDealers={() => setDealersOpen(true)}
          onOpenHistory={() => {
            if (!user) return openAuth('login');
            setWalletTab('deposit');
            navigate('wallet');
          }}
        />
      )}
      {withdrawOpen && (
        <WithdrawModal
          user={user}
          onClose={() => setWithdrawOpen(false)}
          onRequireAuth={() => openAuth('login')}
          onOpenDealers={() => setDealersOpen(true)}
          onOpenHistory={() => {
            if (!user) return openAuth('login');
            setWalletTab('withdraw');
            navigate('wallet');
          }}
          onUserChange={setUser}
        />
      )}
      {dealersOpen && (
        <DealerTopupModal
          user={user}
          onClose={() => setDealersOpen(false)}
          onRequireAuth={() => openAuth('login')}
          onOpenChat={() => navigate('sellers-directory')}
        />
      )}
      {referralOpen && (
        <ReferralModal
          user={user}
          onClose={() => setReferralOpen(false)}
          onRequireAuth={() => openAuth('register')}
        />
      )}
      {newsOpen && (
        <NewsModal settings={settings} onClose={() => setNewsOpen(false)} />
      )}

      {/* Auth Modal */}
      {authModalOpen && (
        <AuthModal
          initialMode={authMode}
          welcomeChips={settings.welcomeChips}
          smsStatus={smsStatus}
          googleAuth={googleAuth}
          initialReferralCode={urlRefCode}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(u) => {
            setUser(u);
            showToast(`Hoş geldin, ${u.username}!`);
          }}
        />
      )}

      {/* Mandatory Password Change Modal (triggered after login with one-time temporary password) */}
      {user?.mustChangePassword && (
        <ForcePasswordChangeModal
          user={user}
          onSuccess={(u) => {
            setUser(u);
            showToast('Yeni şifreniz kaydedildi!');
          }}
          onLogout={() => {
            void handleLogout();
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
