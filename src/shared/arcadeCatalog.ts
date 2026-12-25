import type { SpecialGameDef } from './types.ts';

export const FISHING_GAMES: SpecialGameDef[] = [
  {
    id: 'bombing-fishing',
    name: 'Bombing Fishing',
    shortTitle: 'BOMBING FISHING',
    kind: 'fishing',
    category: 'fishing',
    tagline: 'Bomba topuyla dev balık sürülerini patlat!',
    description: 'Nişan al, Normal / Üçlü veya Bomba topu seç ve denizaltındaki balon balığı, bomba yengeci ve altın ejderi vur.',
    coverImage: '/assets/games/bombing-fishing.jpg',
    heatCount: 379,
    accentColor: '#38bdf8',
    badge: 'ÖNE ÇIKAN',
    highlighted: true,
  },
  {
    id: 'one-shot-fishing',
    name: 'One Shot Fishing',
    shortTitle: 'ONE SHOT FISHING',
    kind: 'fishing',
    category: 'fishing',
    tagline: 'Ejder incisi ve tek atışta dev çarpan!',
    description: 'Zümrüt ejder ve altın inci hedeflerine odaklan; tek isabetle 32× kadar sanal TL kazan.',
    coverImage: '/assets/games/one-shot-fishing.jpg',
    heatCount: 214,
    accentColor: '#14b8a6',
  },
  {
    id: 'jackpot-fishing',
    name: 'Jackpot Fishing',
    shortTitle: 'JACKPOT FISHING',
    kind: 'fishing',
    category: 'fishing',
    tagline: 'Köpekbalığı avı ve dev jackpot ödülleri!',
    description: 'Gözlüklü köpekbalığı ve zırhlı hedefleri avla, sürpriz Jackpot bonusunu yakala.',
    coverImage: '/assets/games/jackpot-fishing.jpg',
    heatCount: 200,
    accentColor: '#fb923c',
  },
];

export const ARCADE_GAMES: SpecialGameDef[] = [
  {
    id: 'chicken-road',
    name: 'Chicken Road',
    shortTitle: 'CHICKEN ROAD',
    kind: 'chicken',
    category: 'arcade',
    tagline: 'Alevlerden kaç, her adımda çarpanı büyüt!',
    description: 'Kolay, Orta veya Zor modunu seç. Her güvenli adımda çarpan yükselir; istediğin an Bozdur!',
    coverImage: '/assets/games/chicken-road.jpg',
    heatCount: 184,
    accentColor: '#f43f5e',
    badge: 'POPÜLER',
  },
  {
    id: 'forest-arrow',
    name: 'Forest Arrow',
    shortTitle: 'FOREST ARROW',
    kind: 'arrow',
    category: 'arcade',
    tagline: 'Hedefi 12’den vur, x50’ye kadar katla!',
    description: 'Alevli oku hedef tahtasına fırlat; tam isabetle 10× ve 50× ödülleri topla.',
    coverImage: '/assets/games/forest-arrow.jpg',
    heatCount: 132,
    accentColor: '#84cc16',
  },
  {
    id: 'twist',
    name: 'Twist',
    shortTitle: 'TWIST',
    kind: 'twist',
    category: 'arcade',
    tagline: 'Neon çarkı çevir, x25 enerji çarpanını yakala!',
    description: 'Hızlı neon halka dönüşleri ve yüksek tempolu çarpan heyecanı.',
    coverImage: '/assets/games/twist-arcade.jpg',
    heatCount: 149,
    accentColor: '#e879f9',
  },
];

export const SCRATCH_GAMES: SpecialGameDef[] = [
  {
    id: 'scratch-gold',
    name: 'Altın Kazı Kazan',
    shortTitle: 'ALTIN KART',
    kind: 'scratch',
    category: 'scratch',
    tagline: 'Altın folyoyu kazı, 3 aynı sembolde x15 kazan!',
    description: 'Dokunarak veya fareyle altın katmanı kazı ve anında sanal TL ödülünü aç.',
    coverImage: '/assets/games/scratch-gold.jpg',
    heatCount: 168,
    accentColor: '#f5c542',
  },
  {
    id: 'scratch-emerald',
    name: 'Zümrüt Şans',
    shortTitle: 'ZÜMRÜT KAZI',
    kind: 'scratch',
    category: 'scratch',
    tagline: 'Zümrüt yoncaları bul, x20 anında ödül!',
    description: 'Gümüş katmanın altındaki 3 aynı zümrüt sembolü eşleştir ve bakiyeni katla.',
    coverImage: '/assets/games/scratch-emerald.jpg',
    heatCount: 121,
    accentColor: '#10b981',
  },
  {
    id: 'scratch-diamond',
    name: 'Elmas Kasa',
    shortTitle: 'ELMAS KASA',
    kind: 'scratch',
    category: 'scratch',
    tagline: 'Dev elmas kasasını aç, x25 büyük ikramiye!',
    description: 'En yüksek çarpanlı kazı kazan kartı; 3 Elmas sembolü ile 25× kazan.',
    coverImage: '/assets/games/scratch-diamond.jpg',
    heatCount: 143,
    accentColor: '#38bdf8',
    badge: 'x25',
  },
];

export const ALL_SPECIAL_GAMES: SpecialGameDef[] = [
  ...FISHING_GAMES,
  ...ARCADE_GAMES,
  ...SCRATCH_GAMES,
];

export const SPECIAL_GAME_MAP: Record<string, SpecialGameDef> = Object.fromEntries(
  ALL_SPECIAL_GAMES.map((g) => [g.id, g])
);
