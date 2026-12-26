import type { SlotGameConfig } from './types.ts';

export const PAYLINES_3X3: number[][] = [[1,1,1],[0,0,0],[2,2,2],[0,1,2],[2,1,0]];

export const PAYLINES_5X3: number[][] = [[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[0,1,1,1,0],[2,1,1,1,2],[1,0,1,0,1],[1,2,1,2,1],[0,1,0,1,0],[2,1,2,1,2]];

export const PAYLINES_5X4: number[][] = [[0,0,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,3],[0,1,2,1,0],[3,2,1,2,3],[1,0,0,0,1],[2,3,3,3,2],[0,0,1,2,3],[3,3,2,1,0],[1,2,3,2,1],[2,1,0,1,2],[0,1,1,1,0],[3,2,2,2,3],[1,1,2,3,3],[2,2,1,0,0],[0,2,0,2,0],[3,1,3,1,3],[1,2,1,2,1],[2,1,2,1,2]];

export const BET_OPTIONS: number[] = [1,2,5,10,25,50,100,250,500,1000,2500];

export const PRESET_AVATARS: Array<{ id: string; label: string; bg: string; glyph: string }> = [
  {
    "id": "crown-gold",
    "label": "Altın Taç",
    "bg": "from-[#f5c542] to-[#9a6b11]",
    "glyph": "crown"
  },
  {
    "id": "diamond-violet",
    "label": "Mor Elmas",
    "bg": "from-[#9333ea] to-[#3b0764]",
    "glyph": "diamond"
  },
  {
    "id": "dragon-crimson",
    "label": "Kızıl Ejder",
    "bg": "from-[#dc2626] to-[#7f1d1d]",
    "glyph": "dragon"
  },
  {
    "id": "pharaoh-amber",
    "label": "Firavun",
    "bg": "from-[#d97706] to-[#451a03]",
    "glyph": "pharaoh"
  },
  {
    "id": "spade-midnight",
    "label": "Maça Ası",
    "bg": "from-[#334155] to-[#0f172a]",
    "glyph": "spade"
  },
  {
    "id": "star-sapphire",
    "label": "Safir Yıldız",
    "bg": "from-[#2563eb] to-[#1e1b4b]",
    "glyph": "star"
  }
];

export const SLOT_GAMES: SlotGameConfig[] = [
  {
    "id": "royal-777",
    "number": 1,
    "name": "Royal 777",
    "tagline": "Klasik Vegas kırmızı-altın salonu",
    "description": "Vegas atmosferi, altın makaralar, klasik 7, BAR, kiraz ve zil sembolleri. Wild çarpan serisi ve klasik jackpot ödülleri içerir.",
    "category": "classic",
    "isPopular": true,
    "isNew": false,
    "volatility": "Orta",
    "coverImage": "/assets/aistudio/1798096611520_0b0e6b6e.jpg",
    "grid": {
      "cols": 5,
      "rows": 3
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×3 · 10 Çizgi",
    "paylinesCount": 10,
    "bonusFeature": "wild-streak",
    "bonusTitle": "Kraliyet Wild Serisi",
    "bonusDescription": "Kırmızı-altın Taç WILD sembolleri kazançları 2× katlar ve rastgele jackpot ödülünü tetikleyebilir.",
    "cabinetStyle": "vegas-chrome",
    "spinAnimation": "mechanical",
    "hasJackpot": true,
    "jackpotTiers": [
      {
        "id": "mini",
        "label": "MINI",
        "multiplier": 15,
        "color": "#38bdf8"
      },
      {
        "id": "minor",
        "label": "MINOR",
        "multiplier": 40,
        "color": "#a855f7"
      },
      {
        "id": "major",
        "label": "MAJOR",
        "multiplier": 100,
        "color": "#f59e0b"
      },
      {
        "id": "grand",
        "label": "GRAND",
        "multiplier": 250,
        "color": "#f5c542"
      }
    ],
    "theme": {
      "bgFrom": "#2a080c",
      "bgVia": "#14090e",
      "bgTo": "#07070b",
      "primary": "#ef4444",
      "secondary": "#f5c542",
      "accent": "#fde68a",
      "cabinetFrame": "linear-gradient(145deg, #f5c542 0%, #8a1c1c 35%, #d4af37 68%, #470a0d 100%)",
      "reelBg": "#12080a",
      "reelBorder": "rgba(245, 197, 66, 0.72)",
      "cellBg": "#1d0d11",
      "glow": "rgba(239, 68, 68, 0.42)"
    },
    "winEffect": "coins",
    "audio": {
      "style": "vegas",
      "scale": [
        261.6,
        329.6,
        392,
        523.3,
        659.3
      ],
      "tempoBpm": 118,
      "wave": "triangle",
      "winAccent": 523.3
    },
    "symbols": [
      {
        "id": "r777-wild",
        "label": "Altın Taç WILD",
        "glyph": "crown",
        "color": "#f5c542",
        "accent": "#fff4c4",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 10,
          "4": 32,
          "5": 110
        }
      },
      {
        "id": "r777-star",
        "label": "Vegas Yıldız",
        "glyph": "star",
        "color": "#fde047",
        "accent": "#fef9c3",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6,
          "4": 18,
          "5": 70
        }
      },
      {
        "id": "r777-seven",
        "label": "Kızıl 7",
        "glyph": "seven",
        "color": "#ef4444",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 9,
        "payouts": {
          "3": 9,
          "4": 26,
          "5": 80
        }
      },
      {
        "id": "r777-bar",
        "label": "Altın BAR",
        "glyph": "bar",
        "color": "#f5c542",
        "accent": "#fef08a",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4.5,
          "4": 12,
          "5": 36
        }
      },
      {
        "id": "r777-bell",
        "label": "Vegas Zil",
        "glyph": "bell",
        "color": "#f59e0b",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 3,
          "4": 8,
          "5": 22
        }
      },
      {
        "id": "r777-cherry",
        "label": "Kiraz",
        "glyph": "cherry",
        "color": "#e11d48",
        "accent": "#fda4af",
        "role": "normal",
        "weight": 18,
        "payouts": {
          "3": 1.8,
          "4": 4.8,
          "5": 13
        }
      },
      {
        "id": "r777-clover",
        "label": "Şans Yoncası",
        "glyph": "clover",
        "color": "#22c55e",
        "accent": "#bbf7d0",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.4,
          "4": 3.6,
          "5": 10
        }
      },
      {
        "id": "r777-chip",
        "label": "Kırmızı Çip",
        "glyph": "coin",
        "color": "#dc2626",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1.1,
          "4": 2.6,
          "5": 8
        }
      }
    ]
  },
  {
    "id": "golden-pharaoh",
    "number": 2,
    "name": "Golden Pharaoh",
    "tagline": "Antik Mısır tapınağı ve genişleyen firavun",
    "description": "Kum ve altın renklerde firavun, Anubis, piramit ve altın bok böceği sembolleri. Expanding Wild ve ücretsiz dönüş bonusu içerir.",
    "category": "adventure",
    "isPopular": true,
    "isNew": false,
    "volatility": "Yüksek",
    "coverImage": "/assets/aistudio/1798096613698_7d571264.jpg",
    "grid": {
      "cols": 5,
      "rows": 3
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×3 · Genişleyen Wild",
    "paylinesCount": 10,
    "bonusFeature": "expanding-wild-freespins",
    "bonusTitle": "Firavun Expanding Wild & Free Spin",
    "bonusDescription": "Firavun WILD geldiğinde tüm makaraya genişler; 3+ Güneş SCATTER 5 ücretsiz dönüş kazandırır.",
    "cabinetStyle": "egypt-temple",
    "spinAnimation": "vertical",
    "theme": {
      "bgFrom": "#2d1c08",
      "bgVia": "#191109",
      "bgTo": "#090705",
      "primary": "#f5b041",
      "secondary": "#3b82f6",
      "accent": "#fef3c7",
      "cabinetFrame": "linear-gradient(155deg, #d97706 0%, #5c3a0f 40%, #f5c542 75%, #301d07 100%)",
      "reelBg": "#150f08",
      "reelBorder": "rgba(245, 197, 66, 0.7)",
      "cellBg": "#20160a",
      "glow": "rgba(245, 176, 65, 0.45)"
    },
    "winEffect": "sand",
    "audio": {
      "style": "egypt",
      "scale": [
        220,
        233.1,
        277.2,
        293.7,
        329.6,
        349.2
      ],
      "tempoBpm": 94,
      "wave": "triangle",
      "winAccent": 440
    },
    "symbols": [
      {
        "id": "gp-pharaoh",
        "label": "Firavun WILD",
        "glyph": "pharaoh",
        "color": "#f5c542",
        "accent": "#3b82f6",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 11,
          "4": 38,
          "5": 130
        }
      },
      {
        "id": "gp-sun",
        "label": "Güneş SCAT",
        "glyph": "sun",
        "color": "#fbbf24",
        "accent": "#fef08a",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 7,
          "4": 22,
          "5": 85
        }
      },
      {
        "id": "gp-anubis",
        "label": "Anubis",
        "glyph": "anubis",
        "color": "#1e3a8a",
        "accent": "#f5c542",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 7.5,
          "4": 22,
          "5": 62
        }
      },
      {
        "id": "gp-scarab",
        "label": "Altın Böcek",
        "glyph": "scarab",
        "color": "#d4af37",
        "accent": "#10b981",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4.2,
          "4": 12,
          "5": 34
        }
      },
      {
        "id": "gp-pyramid",
        "label": "Piramit",
        "glyph": "pyramid",
        "color": "#d97706",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 3,
          "4": 8,
          "5": 22
        }
      },
      {
        "id": "gp-ankh",
        "label": "Ankh",
        "glyph": "ankh",
        "color": "#eab308",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.8,
          "4": 4.6,
          "5": 13
        }
      },
      {
        "id": "gp-eye",
        "label": "Horus Gözü",
        "glyph": "eye",
        "color": "#2563eb",
        "accent": "#bfdbfe",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.4,
          "4": 3.4,
          "5": 9
        }
      },
      {
        "id": "gp-scroll",
        "label": "Papirüs",
        "glyph": "scroll",
        "color": "#a16207",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1.1,
          "4": 2.5,
          "5": 7
        }
      }
    ]
  },
  {
    "id": "diamond-jackpot",
    "number": 3,
    "name": "Diamond Jackpot",
    "tagline": "Mavi kristal kasası ve 4 kademeli jackpot",
    "description": "Elmaslar, kristaller ve parlak mavi ışıklarla 5×4 dev makara düzeni. Mini, Minor, Major ve Grand jackpot göstergesi.",
    "category": "jackpot",
    "isPopular": true,
    "isNew": false,
    "volatility": "Yüksek",
    "coverImage": "/assets/aistudio/1798096615590_915e64fa.jpg",
    "grid": {
      "cols": 5,
      "rows": 4
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×4 · 4 Jackpot",
    "paylinesCount": 20,
    "bonusFeature": "jackpot-tiers",
    "bonusTitle": "4 Kademeli Elmas Jackpot",
    "bonusDescription": "Her dönüşte mavi kristal şansı ile MINI, MINOR, MAJOR veya GRAND jackpot patlayabilir — hem eğlen hem kazan.",
    "cabinetStyle": "crystal-vault",
    "spinAnimation": "energy-flip",
    "hasJackpot": true,
    "jackpotTiers": [
      {
        "id": "mini",
        "label": "MINI",
        "multiplier": 15,
        "color": "#38bdf8"
      },
      {
        "id": "minor",
        "label": "MINOR",
        "multiplier": 40,
        "color": "#a855f7"
      },
      {
        "id": "major",
        "label": "MAJOR",
        "multiplier": 100,
        "color": "#f59e0b"
      },
      {
        "id": "grand",
        "label": "GRAND",
        "multiplier": 250,
        "color": "#f5c542"
      }
    ],
    "theme": {
      "bgFrom": "#061a3b",
      "bgVia": "#0b102c",
      "bgTo": "#040610",
      "primary": "#38bdf8",
      "secondary": "#60a5fa",
      "accent": "#e0f2fe",
      "cabinetFrame": "linear-gradient(145deg, #38bdf8 0%, #172554 40%, #818cf8 75%, #0c1938 100%)",
      "reelBg": "#060c1f",
      "reelBorder": "rgba(56, 189, 248, 0.72)",
      "cellBg": "#0a1533",
      "glow": "rgba(56, 189, 248, 0.48)"
    },
    "winEffect": "gems",
    "audio": {
      "style": "crystal",
      "scale": [
        392,
        493.9,
        587.3,
        784,
        880
      ],
      "tempoBpm": 124,
      "wave": "sine",
      "winAccent": 784
    },
    "symbols": [
      {
        "id": "dj-wild",
        "label": "Elmas WILD",
        "glyph": "diamond",
        "color": "#38bdf8",
        "accent": "#ffffff",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 10,
          "4": 34,
          "5": 125
        }
      },
      {
        "id": "dj-jackpot",
        "label": "Kristal SCAT",
        "glyph": "crystal",
        "color": "#e879f9",
        "accent": "#fdf4ff",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.5,
          "4": 20,
          "5": 78
        }
      },
      {
        "id": "dj-sapphire",
        "label": "Safir",
        "glyph": "gem",
        "color": "#2563eb",
        "accent": "#bfdbfe",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 6,
          "4": 17,
          "5": 50
        }
      },
      {
        "id": "dj-ice",
        "label": "Buz Kristali",
        "glyph": "star",
        "color": "#7dd3fc",
        "accent": "#f0f9ff",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.5,
          "4": 9,
          "5": 26
        }
      },
      {
        "id": "dj-amethyst",
        "label": "Ametist",
        "glyph": "ruby",
        "color": "#a855f7",
        "accent": "#f3e8ff",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.6,
          "4": 6.8,
          "5": 18
        }
      },
      {
        "id": "dj-emerald",
        "label": "Zümrüt",
        "glyph": "emerald",
        "color": "#10b981",
        "accent": "#d1fae5",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.2,
          "5": 11
        }
      },
      {
        "id": "dj-ring",
        "label": "Platin Yüzük",
        "glyph": "ring",
        "color": "#cbd5e1",
        "accent": "#ffffff",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3,
          "5": 8
        }
      },
      {
        "id": "dj-chip",
        "label": "Mavi Çip",
        "glyph": "coin",
        "color": "#0284c7",
        "accent": "#e0f2fe",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.2,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "fruit-party",
    "number": 4,
    "name": "Fruit Party",
    "tagline": "7×7 küme kazanma ve çarpanlı şölen",
    "description": "Rengârenk karpuz, üzüm, çilek, portakal sembolleriyle 7×7 küme patlatma sistemi! Her düşüşte rastgele x2–x16 çarpanlar açılır.",
    "category": "new",
    "isPopular": true,
    "isNew": true,
    "volatility": "Orta",
    "coverImage": "/assets/games/fruit-party.jpg",
    "grid": {
      "cols": 7,
      "rows": 7
    },
    "mechanic": "cluster-cascade",
    "mechanicLabel": "7×7 · Küme & Cascade",
    "paylinesCount": 0,
    "bonusFeature": "cluster-multipliers",
    "bonusTitle": "Çarpanlı Meyve Cascade",
    "bonusDescription": "5+ bitişik aynı meyve patlar, üsttekiler düşer ve şanslı hücrelerde x2, x4, x8 veya x16 çarpan patlar.",
    "cabinetStyle": "fruit-pop",
    "spinAnimation": "cascade-drop",
    "theme": {
      "bgFrom": "#3d0c42",
      "bgVia": "#1d123b",
      "bgTo": "#0c162b",
      "primary": "#fb7185",
      "secondary": "#a3e635",
      "accent": "#fde047",
      "cabinetFrame": "linear-gradient(145deg, #f43f5e 0%, #9333ea 45%, #84cc16 88%, #ec4899 100%)",
      "reelBg": "#160b21",
      "reelBorder": "rgba(253, 224, 71, 0.7)",
      "cellBg": "#251336",
      "glow": "rgba(251, 113, 133, 0.5)"
    },
    "winEffect": "confetti",
    "audio": {
      "style": "tropical",
      "scale": [
        293.7,
        369.9,
        440,
        587.3,
        659.3
      ],
      "tempoBpm": 132,
      "wave": "sine",
      "winAccent": 587.3
    },
    "symbols": [
      {
        "id": "fp-strawberry",
        "label": "Çilek",
        "glyph": "strawberry",
        "color": "#f43f5e",
        "accent": "#ffe4e6",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 5,
          "4": 14,
          "5": 40
        }
      },
      {
        "id": "fp-melon",
        "label": "Karpuz",
        "glyph": "melon",
        "color": "#22c55e",
        "accent": "#fb7185",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4,
          "4": 10,
          "5": 30
        }
      },
      {
        "id": "fp-grapes",
        "label": "Üzüm",
        "glyph": "grapes",
        "color": "#a855f7",
        "accent": "#f3e8ff",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 3,
          "4": 7.5,
          "5": 22
        }
      },
      {
        "id": "fp-orange",
        "label": "Portakal",
        "glyph": "orange",
        "color": "#fb923c",
        "accent": "#ffedd5",
        "role": "normal",
        "weight": 16,
        "payouts": {
          "3": 2.2,
          "4": 5.5,
          "5": 15
        }
      },
      {
        "id": "fp-lemon",
        "label": "Limon",
        "glyph": "lemon",
        "color": "#facc15",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.8,
          "4": 4.5,
          "5": 12
        }
      },
      {
        "id": "fp-cherry",
        "label": "Kiraz",
        "glyph": "cherry",
        "color": "#e11d48",
        "accent": "#fecdd3",
        "role": "normal",
        "weight": 18,
        "payouts": {
          "3": 1.4,
          "4": 3.5,
          "5": 9
        }
      },
      {
        "id": "fp-star",
        "label": "Yıldız Şeker",
        "glyph": "star",
        "color": "#f5c542",
        "accent": "#ffffff",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6,
          "4": 16,
          "5": 48
        }
      }
    ]
  },
  {
    "id": "lucky-tiger",
    "number": 5,
    "name": "Lucky Tiger",
    "tagline": "Bambu ormanı ve şanslı kaplan çarpanı",
    "description": "Kaplan, bambu, Çin fenerleri ve kırmızı ejderha atmosferi. Fener çarpanı ve yeniden dönüş heyecanı.",
    "category": "adventure",
    "isPopular": false,
    "isNew": true,
    "volatility": "Orta",
    "grid": {
      "cols": 5,
      "rows": 3
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×3 · 15 Çizgi",
    "paylinesCount": 15,
    "bonusFeature": "multiplier-respin",
    "bonusTitle": "Kaplan Kükremesi Çarpanı",
    "bonusDescription": "Kaplan WILD serilerinde rastgele x2, x3 veya x5 çarpan devreye girerek toplam kazancı katlar.",
    "cabinetStyle": "oriental-pagoda",
    "spinAnimation": "flame-slam",
    "theme": {
      "bgFrom": "#380a08",
      "bgVia": "#1f0c0a",
      "bgTo": "#0c0808",
      "primary": "#f97316",
      "secondary": "#eab308",
      "accent": "#fde047",
      "cabinetFrame": "linear-gradient(155deg, #dc2626 0%, #5c0f0a 45%, #f5c542 82%, #3d0907 100%)",
      "reelBg": "#180807",
      "reelBorder": "rgba(249, 115, 22, 0.72)",
      "cellBg": "#270f0c",
      "glow": "rgba(249, 115, 22, 0.45)"
    },
    "winEffect": "petals",
    "audio": {
      "style": "oriental",
      "scale": [
        261.6,
        293.7,
        329.6,
        392,
        440
      ],
      "tempoBpm": 108,
      "wave": "triangle",
      "winAccent": 523.3
    },
    "symbols": [
      {
        "id": "lt-tiger",
        "label": "Kaplan WILD",
        "glyph": "tiger",
        "color": "#f97316",
        "accent": "#fef08a",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 10,
          "4": 32,
          "5": 105
        }
      },
      {
        "id": "lt-lantern",
        "label": "Çin Feneri",
        "glyph": "lantern",
        "color": "#ef4444",
        "accent": "#fde047",
        "role": "scatter",
        "weight": 7,
        "payouts": {
          "3": 5.5,
          "4": 18,
          "5": 68
        }
      },
      {
        "id": "lt-bamboo",
        "label": "Yeşil Bambu",
        "glyph": "bamboo",
        "color": "#22c55e",
        "accent": "#bbf7d0",
        "role": "normal",
        "weight": 11,
        "payouts": {
          "3": 5.5,
          "4": 15,
          "5": 44
        }
      },
      {
        "id": "lt-dragon",
        "label": "Kızıl Ejder",
        "glyph": "dragon",
        "color": "#dc2626",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.8,
          "4": 10,
          "5": 28
        }
      },
      {
        "id": "lt-fan",
        "label": "İpek Yelpaze",
        "glyph": "fan",
        "color": "#fb7185",
        "accent": "#ffe4e6",
        "role": "normal",
        "weight": 15,
        "payouts": {
          "3": 2.6,
          "4": 6.5,
          "5": 18
        }
      },
      {
        "id": "lt-ingot",
        "label": "Altın Külçe",
        "glyph": "bar",
        "color": "#f5c542",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4,
          "5": 11
        }
      },
      {
        "id": "lt-coin",
        "label": "Şans Parası",
        "glyph": "coin",
        "color": "#eab308",
        "accent": "#fef08a",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3,
          "5": 8
        }
      },
      {
        "id": "lt-scroll",
        "label": "Tılsım",
        "glyph": "scroll",
        "color": "#d97706",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.3,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "book-of-treasure",
    "number": 6,
    "name": "Book of Treasure",
    "tagline": "Antik kitap ve gizemli ücretsiz dönüşler",
    "description": "Eski tapınak ve gizemli kitap sembolleriyle yüksek volatiliteli hazine avı. 3+ kitap ücretsiz dönüş ve genişleyen sembol açar.",
    "category": "adventure",
    "isPopular": true,
    "isNew": false,
    "volatility": "Yüksek",
    "grid": {
      "cols": 5,
      "rows": 3
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×3 · Free Spin",
    "paylinesCount": 10,
    "bonusFeature": "book-freespins",
    "bonusTitle": "Antik Kitap Free Spin",
    "bonusDescription": "3 veya daha fazla Antik Kitap sembolü 6 ücretsiz dönüş ve seçili özel genişleyen sembol kazandırır.",
    "cabinetStyle": "relic-library",
    "spinAnimation": "vertical",
    "theme": {
      "bgFrom": "#23160a",
      "bgVia": "#14111f",
      "bgTo": "#08070e",
      "primary": "#f5c542",
      "secondary": "#9333ea",
      "accent": "#fde68a",
      "cabinetFrame": "linear-gradient(155deg, #b45309 0%, #3b1c63 48%, #f5c542 86%, #291807 100%)",
      "reelBg": "#100c14",
      "reelBorder": "rgba(245, 197, 66, 0.62)",
      "cellBg": "#1a1420",
      "glow": "rgba(168, 85, 247, 0.38)"
    },
    "winEffect": "stars",
    "audio": {
      "style": "mystic",
      "scale": [
        246.9,
        293.7,
        329.6,
        369.9,
        440
      ],
      "tempoBpm": 92,
      "wave": "triangle",
      "winAccent": 493.9
    },
    "symbols": [
      {
        "id": "bt-book",
        "label": "Antik Kitap",
        "glyph": "book",
        "color": "#f5c542",
        "accent": "#a855f7",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 9,
          "4": 28,
          "5": 95
        }
      },
      {
        "id": "bt-explorer",
        "label": "Kâşif WILD",
        "glyph": "compass",
        "color": "#38bdf8",
        "accent": "#fef08a",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 11,
          "4": 38,
          "5": 130
        }
      },
      {
        "id": "bt-relic",
        "label": "Tapınak Tacı",
        "glyph": "crown",
        "color": "#eab308",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 7,
          "4": 20,
          "5": 60
        }
      },
      {
        "id": "bt-chest",
        "label": "Sandık",
        "glyph": "chest",
        "color": "#b45309",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4,
          "4": 11,
          "5": 32
        }
      },
      {
        "id": "bt-key",
        "label": "Altın Anahtar",
        "glyph": "key",
        "color": "#f5c542",
        "accent": "#fff3c4",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 3,
          "4": 8,
          "5": 20
        }
      },
      {
        "id": "bt-chalice",
        "label": "Kadeh",
        "glyph": "chalice",
        "color": "#a855f7",
        "accent": "#e9d5ff",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.8,
          "4": 4.5,
          "5": 12
        }
      },
      {
        "id": "bt-map",
        "label": "Harita",
        "glyph": "scroll",
        "color": "#d97706",
        "accent": "#fed7aa",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.4,
          "4": 3.4,
          "5": 9
        }
      },
      {
        "id": "bt-gem",
        "label": "Rün Taşı",
        "glyph": "gem",
        "color": "#60a5fa",
        "accent": "#dbeafe",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1.1,
          "4": 2.5,
          "5": 7
        }
      }
    ]
  },
  {
    "id": "mega-fortune",
    "number": 7,
    "name": "Mega Fortune",
    "tagline": "Lüks casino ve dönen altın bonus çarkı",
    "description": "Altın çark, değerli taşlar ve şampanya dolu 5×4 VIP kabin. 3 Çark sembolüyle etkileşimli Bonus Çarkını çevir!",
    "category": "luxury",
    "isPopular": true,
    "isNew": false,
    "volatility": "Yüksek",
    "grid": {
      "cols": 5,
      "rows": 4
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×4 · Bonus Çarkı",
    "paylinesCount": 20,
    "bonusFeature": "bonus-wheel",
    "bonusTitle": "Altın Servet Bonus Çarkı",
    "bonusDescription": "3+ Çark BONUS sembolü etkileşimli ödül çarkını açar; 2× ile 25× arası anında bonus TL kazan.",
    "cabinetStyle": "luxury-deco",
    "spinAnimation": "vertical",
    "hasJackpot": true,
    "jackpotTiers": [
      {
        "id": "mini",
        "label": "MINI",
        "multiplier": 15,
        "color": "#38bdf8"
      },
      {
        "id": "minor",
        "label": "MINOR",
        "multiplier": 40,
        "color": "#a855f7"
      },
      {
        "id": "major",
        "label": "MAJOR",
        "multiplier": 100,
        "color": "#f59e0b"
      },
      {
        "id": "grand",
        "label": "GRAND",
        "multiplier": 250,
        "color": "#f5c542"
      }
    ],
    "wheelMultipliers": [
      2,
      5,
      3,
      10,
      4,
      15,
      6,
      25
    ],
    "theme": {
      "bgFrom": "#0b1836",
      "bgVia": "#11102a",
      "bgTo": "#06070f",
      "primary": "#f5c542",
      "secondary": "#60a5fa",
      "accent": "#fff7d6",
      "cabinetFrame": "linear-gradient(145deg, #fde68a 0%, #1e3a8a 42%, #d4af37 78%, #0f172a 100%)",
      "reelBg": "#090e1f",
      "reelBorder": "rgba(245, 197, 66, 0.72)",
      "cellBg": "#101833",
      "glow": "rgba(245, 197, 66, 0.44)"
    },
    "winEffect": "crown",
    "audio": {
      "style": "luxury",
      "scale": [
        261.6,
        311.1,
        392,
        466.2,
        523.3
      ],
      "tempoBpm": 112,
      "wave": "sine",
      "winAccent": 622.3
    },
    "symbols": [
      {
        "id": "mf-wheel",
        "label": "Çark BONUS",
        "glyph": "wheel",
        "color": "#f5c542",
        "accent": "#60a5fa",
        "role": "bonus",
        "weight": 6,
        "payouts": {
          "3": 8,
          "4": 26,
          "5": 90
        }
      },
      {
        "id": "mf-champagne",
        "label": "Şampanya SCAT",
        "glyph": "chalice",
        "color": "#fbbf24",
        "accent": "#fef3c7",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.5,
          "4": 20,
          "5": 76
        }
      },
      {
        "id": "mf-watch",
        "label": "Altın Saat",
        "glyph": "watch",
        "color": "#e2e8f0",
        "accent": "#f5c542",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 7,
          "4": 20,
          "5": 58
        }
      },
      {
        "id": "mf-ring",
        "label": "Pırlanta",
        "glyph": "ring",
        "color": "#c084fc",
        "accent": "#f3e8ff",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4,
          "4": 11,
          "5": 32
        }
      },
      {
        "id": "mf-diamond",
        "label": "Elmas",
        "glyph": "diamond",
        "color": "#38bdf8",
        "accent": "#e0f2fe",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 3,
          "4": 8,
          "5": 22
        }
      },
      {
        "id": "mf-bar",
        "label": "Külçe",
        "glyph": "bar",
        "color": "#d4af37",
        "accent": "#fef08a",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.8,
          "4": 4.5,
          "5": 12
        }
      },
      {
        "id": "mf-yacht",
        "label": "Lüks Çapa",
        "glyph": "anchor",
        "color": "#93c5fd",
        "accent": "#eff6ff",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.4,
          "4": 3.3,
          "5": 9
        }
      },
      {
        "id": "mf-coin",
        "label": "VIP Jeton",
        "glyph": "coin",
        "color": "#f5c542",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1.1,
          "4": 2.4,
          "5": 7
        }
      }
    ]
  },
  {
    "id": "dragon-gold",
    "number": 8,
    "name": "Dragon Gold",
    "tagline": "Ejderha ateşi ve rastgele yanan wild semboller",
    "description": "Ejderha, ateş ve altın paralarla kırmızı-siyah 5×4 imparatorluk kabini. Ejderha nefesi makaralara ekstra WILD bırakır!",
    "category": "jackpot",
    "isPopular": true,
    "isNew": false,
    "volatility": "Yüksek",
    "coverImage": "/assets/aistudio/1798096617708_0a41797f.jpg",
    "grid": {
      "cols": 5,
      "rows": 4
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×4 · Ejder Wild",
    "paylinesCount": 20,
    "bonusFeature": "dragon-fire-wilds",
    "bonusTitle": "Ejderha Ateşi Wild Özelliği",
    "bonusDescription": "Ejderha rastgele 2 ila 4 hücreye alev üfleyerek onları anında Ejder WILD sembolüne dönüştürür.",
    "cabinetStyle": "dragon-forge",
    "spinAnimation": "flame-slam",
    "theme": {
      "bgFrom": "#2c0a07",
      "bgVia": "#140808",
      "bgTo": "#060404",
      "primary": "#ef4444",
      "secondary": "#f5c542",
      "accent": "#fde047",
      "cabinetFrame": "linear-gradient(155deg, #f5c542 0%, #7f1d1d 38%, #1c1917 70%, #b91c1c 100%)",
      "reelBg": "#120706",
      "reelBorder": "rgba(239, 68, 68, 0.72)",
      "cellBg": "#1f0c0a",
      "glow": "rgba(239, 68, 68, 0.5)"
    },
    "winEffect": "flames",
    "audio": {
      "style": "dragon",
      "scale": [
        220,
        261.6,
        293.7,
        329.6,
        392
      ],
      "tempoBpm": 106,
      "wave": "sawtooth",
      "winAccent": 440
    },
    "symbols": [
      {
        "id": "dg-dragon",
        "label": "Ejderha WILD",
        "glyph": "dragon",
        "color": "#f5c542",
        "accent": "#ef4444",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 11,
          "4": 38,
          "5": 135
        }
      },
      {
        "id": "dg-flame",
        "label": "Ateş Topu SCAT",
        "glyph": "flame",
        "color": "#f97316",
        "accent": "#fef08a",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.5,
          "4": 22,
          "5": 82
        }
      },
      {
        "id": "dg-pearl",
        "label": "Ejder İncisi",
        "glyph": "orb",
        "color": "#ef4444",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 6.5,
          "4": 18,
          "5": 54
        }
      },
      {
        "id": "dg-ingot",
        "label": "İmparator BAR",
        "glyph": "bar",
        "color": "#eab308",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4,
          "4": 10,
          "5": 30
        }
      },
      {
        "id": "dg-lantern",
        "label": "Kızıl Fener",
        "glyph": "lantern",
        "color": "#dc2626",
        "accent": "#fed7aa",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.8,
          "4": 7.5,
          "5": 20
        }
      },
      {
        "id": "dg-emerald",
        "label": "Yeşim",
        "glyph": "emerald",
        "color": "#10b981",
        "accent": "#a7f3d0",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.2,
          "5": 11
        }
      },
      {
        "id": "dg-coin",
        "label": "Ejder Sikkesi",
        "glyph": "coin",
        "color": "#f5c542",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3.1,
          "5": 8
        }
      },
      {
        "id": "dg-shield",
        "label": "Zırh",
        "glyph": "shield",
        "color": "#b45309",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.4,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "aztec-adventure",
    "number": 9,
    "name": "Aztec Adventure",
    "tagline": "6×4 taş totem çığ (cascade) makaraları",
    "description": "Aztek tapınağı, taş maskeler ve güneş sembolleriyle 6×4 çığ sistemi. Her ardışık düşüşte çarpan x1 → x2 → x3 → x5 artar!",
    "category": "adventure",
    "isPopular": false,
    "isNew": true,
    "volatility": "Orta",
    "grid": {
      "cols": 6,
      "rows": 4
    },
    "mechanic": "ways-cascade",
    "mechanicLabel": "6×4 · Cascade Ways",
    "paylinesCount": 0,
    "bonusFeature": "avalanche-multiplier",
    "bonusTitle": "Aztek Çığ Çarpanı",
    "bonusDescription": "Kazanan taşlar kırılır ve yenileri düşer. Her zincirde çarpan x1, x2, x3 ve x5 seviyesine yükselir.",
    "cabinetStyle": "aztec-stone",
    "spinAnimation": "cascade-drop",
    "theme": {
      "bgFrom": "#082b1d",
      "bgVia": "#0e1918",
      "bgTo": "#060a09",
      "primary": "#10b981",
      "secondary": "#f59e0b",
      "accent": "#fde68a",
      "cabinetFrame": "linear-gradient(155deg, #059669 0%, #573b1a 46%, #d97706 82%, #063827 100%)",
      "reelBg": "#091611",
      "reelBorder": "rgba(16, 185, 129, 0.65)",
      "cellBg": "#11241c",
      "glow": "rgba(16, 185, 129, 0.42)"
    },
    "winEffect": "coins",
    "audio": {
      "style": "aztec",
      "scale": [
        196,
        233.1,
        261.6,
        293.7,
        349.2
      ],
      "tempoBpm": 100,
      "wave": "triangle",
      "winAccent": 392
    },
    "symbols": [
      {
        "id": "az-mask",
        "label": "Taş Maske WILD",
        "glyph": "mask",
        "color": "#f59e0b",
        "accent": "#6ee7b7",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 9,
          "4": 28,
          "5": 90
        }
      },
      {
        "id": "az-sun",
        "label": "Aztek Güneş",
        "glyph": "sun",
        "color": "#eab308",
        "accent": "#fef08a",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6,
          "4": 18,
          "5": 65
        }
      },
      {
        "id": "az-pyramid",
        "label": "Güneş Tapınağı",
        "glyph": "pyramid",
        "color": "#d97706",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 5.5,
          "4": 15,
          "5": 44
        }
      },
      {
        "id": "az-emerald",
        "label": "Zümrüt Totem",
        "glyph": "emerald",
        "color": "#10b981",
        "accent": "#a7f3d0",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.5,
          "4": 9.5,
          "5": 28
        }
      },
      {
        "id": "az-shield",
        "label": "Savaş Kalkanı",
        "glyph": "shield",
        "color": "#0ea5e9",
        "accent": "#bae6fd",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.5,
          "4": 6.5,
          "5": 18
        }
      },
      {
        "id": "az-chalice",
        "label": "Altın Kupa",
        "glyph": "chalice",
        "color": "#f5c542",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 16,
        "payouts": {
          "3": 1.8,
          "4": 4.5,
          "5": 12
        }
      },
      {
        "id": "az-gem",
        "label": "Turkuaz",
        "glyph": "gem",
        "color": "#2dd4bf",
        "accent": "#ccfbf1",
        "role": "normal",
        "weight": 18,
        "payouts": {
          "3": 1.3,
          "4": 3.2,
          "5": 9
        }
      },
      {
        "id": "az-coin",
        "label": "Güneş Sikkesi",
        "glyph": "coin",
        "color": "#ca8a04",
        "accent": "#fef08a",
        "role": "normal",
        "weight": 20,
        "payouts": {
          "3": 1,
          "4": 2.2,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "wild-buffalo",
    "number": 10,
    "name": "Wild Buffalo",
    "tagline": "6×4 vahşi batı ve bufalo sürüsü",
    "description": "Vahşi batı, bufalo, kartal, kovboy şapkası ve çöl kanyonu. 4096 kazanma yolu ve genişleyen sürüsü!",
    "category": "adventure",
    "isPopular": false,
    "isNew": false,
    "volatility": "Yüksek",
    "grid": {
      "cols": 6,
      "rows": 4
    },
    "mechanic": "ways-cascade",
    "mechanicLabel": "6×4 · 4096 Yol",
    "paylinesCount": 0,
    "bonusFeature": "stampede-expanding",
    "bonusTitle": "Bufalo İzdihamı & Free Spin",
    "bonusDescription": "Kanyon makaralarında genişleyen WILD ve 3+ Kartal SCATTER ile 5 ücretsiz dönüş açılır.",
    "cabinetStyle": "western-timber",
    "spinAnimation": "mechanical",
    "theme": {
      "bgFrom": "#3d1d0c",
      "bgVia": "#1f120b",
      "bgTo": "#0c0806",
      "primary": "#f59e0b",
      "secondary": "#b45309",
      "accent": "#fde68a",
      "cabinetFrame": "linear-gradient(155deg, #c2410c 0%, #4a2511 45%, #d97706 85%, #241106 100%)",
      "reelBg": "#160e09",
      "reelBorder": "rgba(245, 158, 11, 0.65)",
      "cellBg": "#24170e",
      "glow": "rgba(217, 119, 6, 0.45)"
    },
    "winEffect": "lightning",
    "audio": {
      "style": "western",
      "scale": [
        174.6,
        207.7,
        261.6,
        311.1,
        349.2
      ],
      "tempoBpm": 112,
      "wave": "sawtooth",
      "winAccent": 392
    },
    "symbols": [
      {
        "id": "wb-buffalo",
        "label": "Bufalo WILD",
        "glyph": "buffalo",
        "color": "#d97706",
        "accent": "#fef08a",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 9.5,
          "4": 30,
          "5": 95
        }
      },
      {
        "id": "wb-eagle",
        "label": "Kartal SCAT",
        "glyph": "eagle",
        "color": "#f5c542",
        "accent": "#e0f2fe",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6,
          "4": 18,
          "5": 68
        }
      },
      {
        "id": "wb-cowboy",
        "label": "Kovboy Şapka",
        "glyph": "cowboy",
        "color": "#9a3412",
        "accent": "#fed7aa",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 5.5,
          "4": 16,
          "5": 46
        }
      },
      {
        "id": "wb-star",
        "label": "Şerif Yıldız",
        "glyph": "star",
        "color": "#facc15",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.6,
          "4": 9.5,
          "5": 27
        }
      },
      {
        "id": "wb-horseshoe",
        "label": "Demir Nal",
        "glyph": "horseshoe",
        "color": "#cbd5e1",
        "accent": "#f8fafc",
        "role": "normal",
        "weight": 15,
        "payouts": {
          "3": 2.5,
          "4": 6.5,
          "5": 17
        }
      },
      {
        "id": "wb-bolt",
        "label": "Kanyon Şimşek",
        "glyph": "bolt",
        "color": "#38bdf8",
        "accent": "#e0f2fe",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.2,
          "5": 11
        }
      },
      {
        "id": "wb-compass",
        "label": "Pusula",
        "glyph": "compass",
        "color": "#fb923c",
        "accent": "#ffedd5",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3.1,
          "5": 8
        }
      },
      {
        "id": "wb-coin",
        "label": "Batı Doları",
        "glyph": "coin",
        "color": "#d4af37",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.2,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "crown-jewels",
    "number": 11,
    "name": "Crown Jewels",
    "tagline": "Mor kadife saray ve kraliyet mücevherleri",
    "description": "Kraliyet sarayı, taçlar ve seçkin mücevherler. Taç çarpanıyla mor-altın asaleti yaşa.",
    "category": "luxury",
    "isPopular": false,
    "isNew": true,
    "volatility": "Orta",
    "grid": {
      "cols": 5,
      "rows": 3
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×3 · Taç Çarpanı",
    "paylinesCount": 10,
    "bonusFeature": "royal-multiplier",
    "bonusTitle": "Kraliyet Saray Çarpanı",
    "bonusDescription": "Kraliyet Tacı WILD sembolleri her hatta çarpan bonusu ekler; 3+ Elmas yüksek scatter ödülü verir.",
    "cabinetStyle": "royal-palace",
    "spinAnimation": "energy-flip",
    "theme": {
      "bgFrom": "#2b0f4f",
      "bgVia": "#160a2c",
      "bgTo": "#080510",
      "primary": "#a855f7",
      "secondary": "#f5c542",
      "accent": "#f3e8ff",
      "cabinetFrame": "linear-gradient(145deg, #f5c542 0%, #4c1d95 45%, #a855f7 82%, #1f0a3b 100%)",
      "reelBg": "#10071f",
      "reelBorder": "rgba(192, 132, 252, 0.72)",
      "cellBg": "#1a0c30",
      "glow": "rgba(168, 85, 247, 0.48)"
    },
    "winEffect": "crown",
    "audio": {
      "style": "royal",
      "scale": [
        293.7,
        349.2,
        440,
        523.3,
        659.3
      ],
      "tempoBpm": 102,
      "wave": "sine",
      "winAccent": 587.3
    },
    "symbols": [
      {
        "id": "cj-crown",
        "label": "Taç WILD",
        "glyph": "crown",
        "color": "#f5c542",
        "accent": "#f3e8ff",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 11,
          "4": 38,
          "5": 128
        }
      },
      {
        "id": "cj-diamond",
        "label": "Elmas SCAT",
        "glyph": "diamond",
        "color": "#c084fc",
        "accent": "#ffffff",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 7,
          "4": 22,
          "5": 80
        }
      },
      {
        "id": "cj-ruby",
        "label": "Kral Yakutu",
        "glyph": "ruby",
        "color": "#e11d48",
        "accent": "#fecdd3",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 6.8,
          "4": 19,
          "5": 56
        }
      },
      {
        "id": "cj-emerald",
        "label": "Zümrüt",
        "glyph": "emerald",
        "color": "#10b981",
        "accent": "#a7f3d0",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4,
          "4": 11,
          "5": 32
        }
      },
      {
        "id": "cj-ring",
        "label": "Mühür Yüzük",
        "glyph": "ring",
        "color": "#eab308",
        "accent": "#fef08a",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.9,
          "4": 7.5,
          "5": 20
        }
      },
      {
        "id": "cj-chalice",
        "label": "Altın Asa",
        "glyph": "chalice",
        "color": "#a855f7",
        "accent": "#e9d5ff",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.8,
          "4": 4.5,
          "5": 12
        }
      },
      {
        "id": "cj-gem",
        "label": "Safir",
        "glyph": "gem",
        "color": "#38bdf8",
        "accent": "#e0f2fe",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.4,
          "4": 3.3,
          "5": 9
        }
      },
      {
        "id": "cj-coin",
        "label": "Saray Sikkesi",
        "glyph": "coin",
        "color": "#d4af37",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1.1,
          "4": 2.5,
          "5": 7
        }
      }
    ]
  },
  {
    "id": "neon-vegas",
    "number": 12,
    "name": "Neon Vegas",
    "tagline": "Geleceğin mor-mavi neon Vegas şeridi",
    "description": "Neon tabelalar, zarlar ve lazer ışıklarıyla 5×4 synthwave kabin. Lazer wild ve ücretsiz dönüşlerle geleceğe uç!",
    "category": "classic",
    "isPopular": true,
    "isNew": false,
    "volatility": "Orta",
    "grid": {
      "cols": 5,
      "rows": 4
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×4 · Lazer Wild",
    "paylinesCount": 20,
    "bonusFeature": "neon-laser-wilds",
    "bonusTitle": "Neon Lazer Wild & Free Spin",
    "bonusDescription": "Lazer ışınları rastgele hücreleri Neon WILD yapar; 3+ Zar SCATTER 5 ücretsiz dönüş verir.",
    "cabinetStyle": "cyber-neon",
    "spinAnimation": "energy-flip",
    "theme": {
      "bgFrom": "#0e1345",
      "bgVia": "#260b40",
      "bgTo": "#050610",
      "primary": "#22d3ee",
      "secondary": "#e879f9",
      "accent": "#f0abfc",
      "cabinetFrame": "linear-gradient(145deg, #22d3ee 0%, #311058 45%, #e879f9 85%, #0f172a 100%)",
      "reelBg": "#07091c",
      "reelBorder": "rgba(34, 211, 238, 0.72)",
      "cellBg": "#0e1230",
      "glow": "rgba(232, 121, 249, 0.5)"
    },
    "winEffect": "lasers",
    "audio": {
      "style": "synthwave",
      "scale": [
        261.6,
        311.1,
        392,
        466.2,
        587.3
      ],
      "tempoBpm": 128,
      "wave": "square",
      "winAccent": 523.3
    },
    "symbols": [
      {
        "id": "nv-seven",
        "label": "Neon 7 WILD",
        "glyph": "seven",
        "color": "#e879f9",
        "accent": "#22d3ee",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 10.5,
          "4": 34,
          "5": 120
        }
      },
      {
        "id": "nv-dice",
        "label": "Neon Zar SCAT",
        "glyph": "dice",
        "color": "#22d3ee",
        "accent": "#ffffff",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.5,
          "4": 20,
          "5": 76
        }
      },
      {
        "id": "nv-neon",
        "label": "Vegas Tabela",
        "glyph": "neon",
        "color": "#f472b6",
        "accent": "#22d3ee",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 6.2,
          "4": 18,
          "5": 52
        }
      },
      {
        "id": "nv-spade",
        "label": "Lazer Maça",
        "glyph": "spade",
        "color": "#818cf8",
        "accent": "#e0e7ff",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.8,
          "4": 10,
          "5": 29
        }
      },
      {
        "id": "nv-diamond",
        "label": "Cyber Elmas",
        "glyph": "diamond",
        "color": "#38bdf8",
        "accent": "#f0abfc",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.8,
          "4": 7.2,
          "5": 20
        }
      },
      {
        "id": "nv-bar",
        "label": "Neon BAR",
        "glyph": "bar",
        "color": "#facc15",
        "accent": "#fef08a",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.3,
          "5": 12
        }
      },
      {
        "id": "nv-cherry",
        "label": "Elektro Kiraz",
        "glyph": "cherry",
        "color": "#fb7185",
        "accent": "#ffe4e6",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3.1,
          "5": 8
        }
      },
      {
        "id": "nv-coin",
        "label": "Neon Çip",
        "glyph": "coin",
        "color": "#22d3ee",
        "accent": "#cffafe",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.3,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "fire-joker",
    "number": 13,
    "name": "Fire Joker",
    "tagline": "Klasik 3×3 alevli makine ve ateş çarkı",
    "description": "Ateş efektleri, joker maskesi, kırmızı ve turuncu renklerle otantik 3×3 klasik slot! Dolu kazançta Ateş Çarpan Çarkı döner.",
    "category": "classic",
    "isPopular": true,
    "isNew": false,
    "volatility": "Yüksek",
    "grid": {
      "cols": 3,
      "rows": 3
    },
    "mechanic": "classic-3x3",
    "mechanicLabel": "3×3 · Ateş Çarkı",
    "paylinesCount": 5,
    "bonusFeature": "inferno-wheel",
    "bonusTitle": "Alevli Çarpan Çarkı",
    "bonusDescription": "Klasik 3 makaralı kazançlarda Ateş Çarkı devreye girerek ödülünü x2, x3, x5 veya x10 ile çarpabilir!",
    "cabinetStyle": "inferno-box",
    "spinAnimation": "flame-slam",
    "wheelMultipliers": [
      2,
      3,
      5,
      2,
      10,
      3,
      4,
      8
    ],
    "theme": {
      "bgFrom": "#3d0c05",
      "bgVia": "#210706",
      "bgTo": "#090302",
      "primary": "#f97316",
      "secondary": "#ef4444",
      "accent": "#fde047",
      "cabinetFrame": "linear-gradient(155deg, #f97316 0%, #7f1d1d 45%, #fde047 88%, #450a0a 100%)",
      "reelBg": "#170705",
      "reelBorder": "rgba(249, 115, 22, 0.78)",
      "cellBg": "#270c07",
      "glow": "rgba(249, 115, 22, 0.56)"
    },
    "winEffect": "flames",
    "audio": {
      "style": "inferno",
      "scale": [
        246.9,
        277.2,
        329.6,
        369.9,
        440
      ],
      "tempoBpm": 126,
      "wave": "sawtooth",
      "winAccent": 493.9
    },
    "symbols": [
      {
        "id": "fj-joker",
        "label": "Joker WILD",
        "glyph": "joker",
        "color": "#ef4444",
        "accent": "#fde047",
        "role": "wild",
        "weight": 7,
        "payouts": {
          "3": 18,
          "4": 18,
          "5": 18
        }
      },
      {
        "id": "fj-seven",
        "label": "Kor 7",
        "glyph": "seven",
        "color": "#f97316",
        "accent": "#fef08a",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 11,
          "4": 11,
          "5": 11
        }
      },
      {
        "id": "fj-star",
        "label": "Ateş Yıldız",
        "glyph": "star",
        "color": "#facc15",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 7.5,
          "4": 7.5,
          "5": 7.5
        }
      },
      {
        "id": "fj-bar",
        "label": "Alev BAR",
        "glyph": "bar",
        "color": "#dc2626",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 5.5,
          "4": 5.5,
          "5": 5.5
        }
      },
      {
        "id": "fj-grapes",
        "label": "Üzüm",
        "glyph": "grapes",
        "color": "#a855f7",
        "accent": "#f3e8ff",
        "role": "normal",
        "weight": 16,
        "payouts": {
          "3": 3.6,
          "4": 3.6,
          "5": 3.6
        }
      },
      {
        "id": "fj-lemon",
        "label": "Limon",
        "glyph": "lemon",
        "color": "#facc15",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 18,
        "payouts": {
          "3": 2.6,
          "4": 2.6,
          "5": 2.6
        }
      },
      {
        "id": "fj-cherry",
        "label": "Kiraz",
        "glyph": "cherry",
        "color": "#e11d48",
        "accent": "#fda4af",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 2,
          "4": 2,
          "5": 2
        }
      }
    ]
  },
  {
    "id": "magic-gems",
    "number": 14,
    "name": "Magic Gems",
    "tagline": "7×7 büyülü taşlar ve rün küme patlamaları",
    "description": "Mor ve mavi sihirli ışıklar altında 7×7 büyülü taş tahtası! Her küme patlaması sihir sayacını doldurup çarpanı yükseltir.",
    "category": "new",
    "isPopular": false,
    "isNew": true,
    "volatility": "Yüksek",
    "grid": {
      "cols": 7,
      "rows": 7
    },
    "mechanic": "cluster-cascade",
    "mechanicLabel": "7×7 · Sihirli Küme",
    "paylinesCount": 0,
    "bonusFeature": "arcane-spell-meter",
    "bonusTitle": "Büyülü Kristal Sayacı",
    "bonusDescription": "5+ aynı büyü taşı birleşince patlar ve her ardışık dalgada sihirli çarpan katlanarak yükselir.",
    "cabinetStyle": "arcane-circle",
    "spinAnimation": "warp-zoom",
    "theme": {
      "bgFrom": "#1c0f40",
      "bgVia": "#0b1936",
      "bgTo": "#060712",
      "primary": "#c084fc",
      "secondary": "#38bdf8",
      "accent": "#e0f2fe",
      "cabinetFrame": "linear-gradient(145deg, #9333ea 0%, #172554 45%, #2dd4bf 88%, #2e1065 100%)",
      "reelBg": "#090b21",
      "reelBorder": "rgba(192, 132, 252, 0.7)",
      "cellBg": "#131636",
      "glow": "rgba(192, 132, 252, 0.48)"
    },
    "winEffect": "aurora",
    "audio": {
      "style": "arcane",
      "scale": [
        329.6,
        369.9,
        440,
        493.9,
        659.3
      ],
      "tempoBpm": 98,
      "wave": "sine",
      "winAccent": 659.3
    },
    "symbols": [
      {
        "id": "mg-amethyst",
        "label": "Ametist",
        "glyph": "crystal",
        "color": "#c084fc",
        "accent": "#ffffff",
        "role": "normal",
        "weight": 11,
        "payouts": {
          "3": 5.2,
          "4": 15,
          "5": 42
        }
      },
      {
        "id": "mg-sapphire",
        "label": "Safir Rün",
        "glyph": "gem",
        "color": "#38bdf8",
        "accent": "#e0f2fe",
        "role": "normal",
        "weight": 13,
        "payouts": {
          "3": 4,
          "4": 11,
          "5": 32
        }
      },
      {
        "id": "mg-emerald",
        "label": "Zümrüt",
        "glyph": "emerald",
        "color": "#10b981",
        "accent": "#d1fae5",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 3,
          "4": 8,
          "5": 22
        }
      },
      {
        "id": "mg-ruby",
        "label": "Yakut",
        "glyph": "ruby",
        "color": "#f43f5e",
        "accent": "#ffe4e6",
        "role": "normal",
        "weight": 16,
        "payouts": {
          "3": 2.3,
          "4": 5.8,
          "5": 16
        }
      },
      {
        "id": "mg-topaz",
        "label": "Topaz",
        "glyph": "diamond",
        "color": "#facc15",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.8,
          "4": 4.5,
          "5": 12
        }
      },
      {
        "id": "mg-aqua",
        "label": "Akuamarin",
        "glyph": "orb",
        "color": "#2dd4bf",
        "accent": "#ccfbf1",
        "role": "normal",
        "weight": 18,
        "payouts": {
          "3": 1.4,
          "4": 3.5,
          "5": 9
        }
      },
      {
        "id": "mg-rune",
        "label": "Küre SCAT",
        "glyph": "star",
        "color": "#e879f9",
        "accent": "#ffffff",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.5,
          "4": 17,
          "5": 50
        }
      }
    ]
  },
  {
    "id": "pirate-treasure",
    "number": 15,
    "name": "Pirate Treasure",
    "tagline": "Korsan gemisi ve etkileşimli sandık seçimi",
    "description": "Okyanus, ada, korsan gemisi ve altın sandıklarla 5×4 macera! 3+ Sandık açıldığında 3 hazine sandığından birini seç.",
    "category": "adventure",
    "isPopular": false,
    "isNew": true,
    "volatility": "Orta",
    "grid": {
      "cols": 5,
      "rows": 4
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×4 · Sandık Seçimi",
    "paylinesCount": 20,
    "bonusFeature": "treasure-pick",
    "bonusTitle": "Hazine Sandığı Seçme Bonusu",
    "bonusDescription": "3+ Sandık BONUS geldiğinde önüne 3 gizemli sandık açılır; birini seçip gizli çarpanı kap!",
    "cabinetStyle": "pirate-ship",
    "spinAnimation": "vertical",
    "theme": {
      "bgFrom": "#08263b",
      "bgVia": "#0b1824",
      "bgTo": "#050b12",
      "primary": "#38bdf8",
      "secondary": "#f59e0b",
      "accent": "#fde68a",
      "cabinetFrame": "linear-gradient(155deg, #0284c7 0%, #452814 44%, #d97706 82%, #0c4a6e 100%)",
      "reelBg": "#081521",
      "reelBorder": "rgba(245, 197, 66, 0.6)",
      "cellBg": "#0d2234",
      "glow": "rgba(56, 189, 248, 0.42)"
    },
    "winEffect": "bubbles",
    "audio": {
      "style": "pirate",
      "scale": [
        220,
        261.6,
        293.7,
        329.6,
        392
      ],
      "tempoBpm": 114,
      "wave": "triangle",
      "winAccent": 493.9
    },
    "symbols": [
      {
        "id": "pt-chest",
        "label": "Sandık BONUS",
        "glyph": "chest",
        "color": "#f59e0b",
        "accent": "#fef08a",
        "role": "bonus",
        "weight": 6,
        "payouts": {
          "3": 8,
          "4": 24,
          "5": 84
        }
      },
      {
        "id": "pt-ship",
        "label": "Korsan Gemisi",
        "glyph": "ship",
        "color": "#38bdf8",
        "accent": "#fde68a",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 10.5,
          "4": 34,
          "5": 118
        }
      },
      {
        "id": "pt-compass",
        "label": "Pusula",
        "glyph": "compass",
        "color": "#f5c542",
        "accent": "#e0f2fe",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 6.2,
          "4": 18,
          "5": 54
        }
      },
      {
        "id": "pt-anchor",
        "label": "Çapa",
        "glyph": "anchor",
        "color": "#cbd5e1",
        "accent": "#f8fafc",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.8,
          "4": 10,
          "5": 29
        }
      },
      {
        "id": "pt-wheel",
        "label": "Gemi Dümeni",
        "glyph": "wheel",
        "color": "#b45309",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.8,
          "4": 7.2,
          "5": 20
        }
      },
      {
        "id": "pt-key",
        "label": "Anahtar",
        "glyph": "key",
        "color": "#eab308",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.3,
          "5": 12
        }
      },
      {
        "id": "pt-map",
        "label": "Ada Haritası",
        "glyph": "scroll",
        "color": "#fb923c",
        "accent": "#ffedd5",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3.2,
          "5": 8
        }
      },
      {
        "id": "pt-coin",
        "label": "Altın Sikke",
        "glyph": "coin",
        "color": "#d4af37",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.3,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "golden-lion",
    "number": 16,
    "name": "Golden Lion",
    "tagline": "6×4 safari savanası ve genişleyen aslan",
    "description": "Altın aslan, safari ve vahşi doğa atmosferinde 6×4 kaskadlı makaralar. Aslan kükremesi makaraları altına çevirir.",
    "category": "luxury",
    "isPopular": false,
    "isNew": false,
    "volatility": "Yüksek",
    "grid": {
      "cols": 6,
      "rows": 4
    },
    "mechanic": "ways-cascade",
    "mechanicLabel": "6×4 · Safari Cascade",
    "paylinesCount": 0,
    "bonusFeature": "safari-roar-wilds",
    "bonusTitle": "Aslan Kükremesi Wide Wild",
    "bonusDescription": "Altın Aslan WILD ortaya çıktığında komşu sembolleri altına boyayarak zincirleme kazanç başlatır.",
    "cabinetStyle": "safari-gold",
    "spinAnimation": "cascade-drop",
    "theme": {
      "bgFrom": "#362006",
      "bgVia": "#1d1309",
      "bgTo": "#090704",
      "primary": "#f5c542",
      "secondary": "#ea580c",
      "accent": "#fef08a",
      "cabinetFrame": "linear-gradient(155deg, #f5c542 0%, #78350f 45%, #d97706 84%, #291804 100%)",
      "reelBg": "#150f08",
      "reelBorder": "rgba(245, 197, 66, 0.68)",
      "cellBg": "#23180b",
      "glow": "rgba(245, 197, 66, 0.44)"
    },
    "winEffect": "sand",
    "audio": {
      "style": "safari",
      "scale": [
        220,
        277.2,
        329.6,
        440,
        554.4
      ],
      "tempoBpm": 104,
      "wave": "triangle",
      "winAccent": 440
    },
    "symbols": [
      {
        "id": "gl-lion",
        "label": "Aslan WILD",
        "glyph": "lion",
        "color": "#f5c542",
        "accent": "#fff7d6",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 9.8,
          "4": 32,
          "5": 98
        }
      },
      {
        "id": "gl-sun",
        "label": "Savana Güneşi",
        "glyph": "sun",
        "color": "#f97316",
        "accent": "#fef08a",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.2,
          "4": 18,
          "5": 68
        }
      },
      {
        "id": "gl-crown",
        "label": "Kral Tacı",
        "glyph": "crown",
        "color": "#eab308",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 5.8,
          "4": 16,
          "5": 46
        }
      },
      {
        "id": "gl-tree",
        "label": "Akasya",
        "glyph": "bamboo",
        "color": "#84cc16",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.6,
          "4": 9.5,
          "5": 27
        }
      },
      {
        "id": "gl-shield",
        "label": "Arma",
        "glyph": "shield",
        "color": "#d97706",
        "accent": "#fed7aa",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.6,
          "4": 6.8,
          "5": 18
        }
      },
      {
        "id": "gl-trophy",
        "label": "Kupa",
        "glyph": "trophy",
        "color": "#fbbf24",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.3,
          "5": 11
        }
      },
      {
        "id": "gl-gem",
        "label": "Kehribar",
        "glyph": "gem",
        "color": "#fb923c",
        "accent": "#ffedd5",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3.1,
          "5": 8
        }
      },
      {
        "id": "gl-coin",
        "label": "Altın",
        "glyph": "coin",
        "color": "#d4af37",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.2,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "lucky-bells",
    "number": 17,
    "name": "Lucky Bells",
    "tagline": "Nostaljik 3×3 kollu klasik salon makinesi",
    "description": "Zil, 7, kiraz ve BAR sembolleriyle nostaljik 3 makaralı klasik slot makinesi. Üçlü çanda dev zil bonusu çalar!",
    "category": "classic",
    "isPopular": false,
    "isNew": false,
    "volatility": "Düşük",
    "grid": {
      "cols": 3,
      "rows": 3
    },
    "mechanic": "classic-3x3",
    "mechanicLabel": "3×3 · Nostaljik",
    "paylinesCount": 5,
    "bonusFeature": "mechanical-bells",
    "bonusTitle": "Altın Çan Üçlü Bonus",
    "bonusDescription": "Üçlü Altın Çan eşleşmesinde salon çanları çalar ve klasik jackpot bonusu anında hesaba eklenir.",
    "cabinetStyle": "retro-diner",
    "spinAnimation": "mechanical",
    "theme": {
      "bgFrom": "#2d0c1f",
      "bgVia": "#141529",
      "bgTo": "#080912",
      "primary": "#facc15",
      "secondary": "#e11d48",
      "accent": "#fef9c3",
      "cabinetFrame": "linear-gradient(155deg, #e2e8f0 0%, #9f1239 42%, #facc15 76%, #334155 100%)",
      "reelBg": "#f4efe6",
      "reelBorder": "rgba(250, 204, 21, 0.85)",
      "cellBg": "#fffdf7",
      "glow": "rgba(250, 204, 21, 0.45)"
    },
    "winEffect": "coins",
    "audio": {
      "style": "retro",
      "scale": [
        392,
        493.9,
        587.3,
        784,
        880
      ],
      "tempoBpm": 120,
      "wave": "triangle",
      "winAccent": 784
    },
    "symbols": [
      {
        "id": "lb-bell",
        "label": "Altın Zil WILD",
        "glyph": "bell",
        "color": "#eab308",
        "accent": "#78350f",
        "role": "wild",
        "weight": 7,
        "payouts": {
          "3": 17,
          "4": 17,
          "5": 17
        }
      },
      {
        "id": "lb-seven",
        "label": "Klasik 7",
        "glyph": "seven",
        "color": "#dc2626",
        "accent": "#450a0a",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 10.5,
          "4": 10.5,
          "5": 10.5
        }
      },
      {
        "id": "lb-horseshoe",
        "label": "Nal",
        "glyph": "horseshoe",
        "color": "#475569",
        "accent": "#0f172a",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 7,
          "4": 7,
          "5": 7
        }
      },
      {
        "id": "lb-bar",
        "label": "BAR",
        "glyph": "bar",
        "color": "#1e293b",
        "accent": "#f5c542",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 5.2,
          "4": 5.2,
          "5": 5.2
        }
      },
      {
        "id": "lb-clover",
        "label": "Yonca",
        "glyph": "clover",
        "color": "#16a34a",
        "accent": "#14532d",
        "role": "normal",
        "weight": 16,
        "payouts": {
          "3": 3.5,
          "4": 3.5,
          "5": 3.5
        }
      },
      {
        "id": "lb-cherry",
        "label": "Kiraz",
        "glyph": "cherry",
        "color": "#be123c",
        "accent": "#4c0519",
        "role": "normal",
        "weight": 18,
        "payouts": {
          "3": 2.5,
          "4": 2.5,
          "5": 2.5
        }
      },
      {
        "id": "lb-lemon",
        "label": "Limon",
        "glyph": "lemon",
        "color": "#ca8a04",
        "accent": "#713f12",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 2,
          "4": 2,
          "5": 2
        }
      }
    ]
  },
  {
    "id": "space-adventure",
    "number": 18,
    "name": "Space Adventure",
    "tagline": "6×4 galaksi yolculuğu ve meteor wildlar",
    "description": "Uzay gemisi, gezegenler, yıldızlar ve galaksi kokpitiyle 6×4 bilim kurgu slot! Warp Drive ücretsiz dönüşlerle yıldızları aş.",
    "category": "new",
    "isPopular": false,
    "isNew": true,
    "volatility": "Yüksek",
    "grid": {
      "cols": 6,
      "rows": 4
    },
    "mechanic": "ways-cascade",
    "mechanicLabel": "6×4 · Warp Free Spin",
    "paylinesCount": 0,
    "bonusFeature": "warp-freespins",
    "bonusTitle": "Warp Drive & Meteor Wilds",
    "bonusDescription": "Meteorlar rastgele WILD olarak ekrana çarpar; 3+ Gezegen 5 galaktik ücretsiz dönüş başlatır.",
    "cabinetStyle": "space-cockpit",
    "spinAnimation": "warp-zoom",
    "theme": {
      "bgFrom": "#061233",
      "bgVia": "#110a2e",
      "bgTo": "#02040a",
      "primary": "#38bdf8",
      "secondary": "#a855f7",
      "accent": "#bae6fd",
      "cabinetFrame": "linear-gradient(155deg, #0ea5e9 0%, #1e1b4b 44%, #6366f1 78%, #020617 100%)",
      "reelBg": "#040817",
      "reelBorder": "rgba(56, 189, 248, 0.72)",
      "cellBg": "#09112b",
      "glow": "rgba(56, 189, 248, 0.5)"
    },
    "winEffect": "stars",
    "audio": {
      "style": "space",
      "scale": [
        261.6,
        329.6,
        392,
        493.9,
        659.3
      ],
      "tempoBpm": 122,
      "wave": "sine",
      "winAccent": 784
    },
    "symbols": [
      {
        "id": "sa-rocket",
        "label": "Uzay Gemisi",
        "glyph": "rocket",
        "color": "#38bdf8",
        "accent": "#f5c542",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 10,
          "4": 32,
          "5": 98
        }
      },
      {
        "id": "sa-planet",
        "label": "Gezegen SCAT",
        "glyph": "planet",
        "color": "#a855f7",
        "accent": "#e9d5ff",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.5,
          "4": 19,
          "5": 72
        }
      },
      {
        "id": "sa-star",
        "label": "Süpernova",
        "glyph": "star",
        "color": "#facc15",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 5.8,
          "4": 16,
          "5": 48
        }
      },
      {
        "id": "sa-orb",
        "label": "Enerji Küresi",
        "glyph": "orb",
        "color": "#2dd4bf",
        "accent": "#ccfbf1",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 3.6,
          "4": 9.5,
          "5": 28
        }
      },
      {
        "id": "sa-bolt",
        "label": "Plazma",
        "glyph": "bolt",
        "color": "#818cf8",
        "accent": "#e0e7ff",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.6,
          "4": 6.8,
          "5": 19
        }
      },
      {
        "id": "sa-gem",
        "label": "Kozmik Taş",
        "glyph": "crystal",
        "color": "#f472b6",
        "accent": "#fce7f3",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.3,
          "5": 11
        }
      },
      {
        "id": "sa-radar",
        "label": "Radar",
        "glyph": "compass",
        "color": "#60a5fa",
        "accent": "#dbeafe",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3.1,
          "5": 8
        }
      },
      {
        "id": "sa-shield",
        "label": "Kalkan",
        "glyph": "shield",
        "color": "#94a3b8",
        "accent": "#f1f5f9",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.2,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "royal-diamonds",
    "number": 19,
    "name": "Royal Diamonds",
    "tagline": "Lüks mücevher kasası ve çelik jackpot",
    "description": "Mavi ve altın mücevher kasası tasarımıyla 5×4 prestij slot. Kasa şifresi kırıldığında Grand Jackpot ışıkları yanar.",
    "category": "luxury",
    "isPopular": false,
    "isNew": true,
    "volatility": "Yüksek",
    "grid": {
      "cols": 5,
      "rows": 4
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×4 · Kasa Jackpot",
    "paylinesCount": 20,
    "bonusFeature": "vault-jackpot",
    "bonusTitle": "Mücevher Kasası Jackpot",
    "bonusDescription": "Kraliyet elmasları ve çelik kasa kilitleri açıldığında çarpanlı jackpot ödülü hesaba yansır.",
    "cabinetStyle": "steel-vault",
    "spinAnimation": "mechanical",
    "hasJackpot": true,
    "jackpotTiers": [
      {
        "id": "mini",
        "label": "MINI",
        "multiplier": 15,
        "color": "#38bdf8"
      },
      {
        "id": "minor",
        "label": "MINOR",
        "multiplier": 40,
        "color": "#a855f7"
      },
      {
        "id": "major",
        "label": "MAJOR",
        "multiplier": 100,
        "color": "#f59e0b"
      },
      {
        "id": "grand",
        "label": "GRAND",
        "multiplier": 250,
        "color": "#f5c542"
      }
    ],
    "theme": {
      "bgFrom": "#0a1c42",
      "bgVia": "#0f132e",
      "bgTo": "#050712",
      "primary": "#60a5fa",
      "secondary": "#f5c542",
      "accent": "#eff6ff",
      "cabinetFrame": "linear-gradient(145deg, #cbd5e1 0%, #1e3a8a 40%, #f5c542 75%, #0f172a 100%)",
      "reelBg": "#070b1a",
      "reelBorder": "rgba(245, 197, 66, 0.72)",
      "cellBg": "#0d1530",
      "glow": "rgba(96, 165, 250, 0.48)"
    },
    "winEffect": "gems",
    "audio": {
      "style": "vault",
      "scale": [
        349.2,
        440,
        523.3,
        659.3,
        698.5
      ],
      "tempoBpm": 100,
      "wave": "sine",
      "winAccent": 698.5
    },
    "symbols": [
      {
        "id": "rd-diamond",
        "label": "Kral Elması",
        "glyph": "diamond",
        "color": "#60a5fa",
        "accent": "#ffffff",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 11,
          "4": 38,
          "5": 135
        }
      },
      {
        "id": "rd-crown",
        "label": "Taç SCAT",
        "glyph": "crown",
        "color": "#f5c542",
        "accent": "#fef3c7",
        "role": "scatter",
        "weight": 6,
        "payouts": {
          "3": 6.8,
          "4": 22,
          "5": 84
        }
      },
      {
        "id": "rd-ring",
        "label": "Tektaş",
        "glyph": "ring",
        "color": "#e2e8f0",
        "accent": "#ffffff",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 6.5,
          "4": 18,
          "5": 56
        }
      },
      {
        "id": "rd-vault",
        "label": "Çelik Kasa",
        "glyph": "vault",
        "color": "#94a3b8",
        "accent": "#f5c542",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4,
          "4": 11,
          "5": 32
        }
      },
      {
        "id": "rd-emerald",
        "label": "Zümrüt",
        "glyph": "emerald",
        "color": "#10b981",
        "accent": "#d1fae5",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 2.8,
          "4": 7.5,
          "5": 20
        }
      },
      {
        "id": "rd-ruby",
        "label": "Yakut",
        "glyph": "ruby",
        "color": "#e11d48",
        "accent": "#fecdd3",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.7,
          "4": 4.3,
          "5": 12
        }
      },
      {
        "id": "rd-spade",
        "label": "Maça",
        "glyph": "spade",
        "color": "#818cf8",
        "accent": "#e0e7ff",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.3,
          "4": 3.1,
          "5": 8
        }
      },
      {
        "id": "rd-coin",
        "label": "Kasa Çipi",
        "glyph": "coin",
        "color": "#d4af37",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1,
          "4": 2.3,
          "5": 6
        }
      }
    ]
  },
  {
    "id": "baron-mega-spin",
    "number": 20,
    "name": "Baron Mega Spin",
    "tagline": "ROYALORA VİP’e özel dev altın taç ve Mega Çark",
    "description": "Dev altın 5×4 makaralar, taç, joker, elmas, genişleyen Baron WILD, 4 jackpot ve etkileşimli BARON Mega Çarkı!",
    "category": "jackpot",
    "isPopular": true,
    "isNew": true,
    "volatility": "Yüksek",
    "grid": {
      "cols": 5,
      "rows": 4
    },
    "mechanic": "paylines",
    "mechanicLabel": "5×4 · Mega Çark & Jackpot",
    "paylinesCount": 20,
    "bonusFeature": "baron-mega-wheel",
    "bonusTitle": "Baron Mega Bonus Çarkı",
    "bonusDescription": "ROYALORA VİP’in imza oyununda Expanding Crown Wild, 4 kademeli Jackpot ve 5×–50× Mega Çark seni bekliyor!",
    "cabinetStyle": "baron-throne",
    "spinAnimation": "energy-flip",
    "hasJackpot": true,
    "jackpotTiers": [
      {
        "id": "mini",
        "label": "MINI",
        "multiplier": 15,
        "color": "#38bdf8"
      },
      {
        "id": "minor",
        "label": "MINOR",
        "multiplier": 40,
        "color": "#a855f7"
      },
      {
        "id": "major",
        "label": "MAJOR",
        "multiplier": 100,
        "color": "#f59e0b"
      },
      {
        "id": "grand",
        "label": "GRAND",
        "multiplier": 250,
        "color": "#f5c542"
      }
    ],
    "wheelMultipliers": [
      3,
      5,
      10,
      4,
      20,
      8,
      15,
      50
    ],
    "theme": {
      "bgFrom": "#290d4a",
      "bgVia": "#1f1407",
      "bgTo": "#06050b",
      "primary": "#f5c542",
      "secondary": "#9333ea",
      "accent": "#fff3c4",
      "cabinetFrame": "linear-gradient(145deg, #fff3b8 0%, #7c3aed 38%, #f5c542 70%, #240c40 100%)",
      "reelBg": "#0c0814",
      "reelBorder": "rgba(245, 197, 66, 0.85)",
      "cellBg": "#171024",
      "glow": "rgba(245, 197, 66, 0.56)"
    },
    "winEffect": "crown",
    "audio": {
      "style": "baron",
      "scale": [
        261.6,
        329.6,
        392,
        493.9,
        523.3,
        659.3
      ],
      "tempoBpm": 116,
      "wave": "triangle",
      "winAccent": 784
    },
    "symbols": [
      {
        "id": "bm-crown",
        "label": "Baron Taç WILD",
        "glyph": "crown",
        "color": "#f5c542",
        "accent": "#e9d5ff",
        "role": "wild",
        "weight": 6,
        "payouts": {
          "3": 12,
          "4": 40,
          "5": 145
        }
      },
      {
        "id": "bm-wheel",
        "label": "Mega Çark",
        "glyph": "wheel",
        "color": "#a855f7",
        "accent": "#fde047",
        "role": "bonus",
        "weight": 6,
        "payouts": {
          "3": 9,
          "4": 28,
          "5": 100
        }
      },
      {
        "id": "bm-joker",
        "label": "Baron Joker",
        "glyph": "joker",
        "color": "#e879f9",
        "accent": "#fff4c4",
        "role": "normal",
        "weight": 10,
        "payouts": {
          "3": 7,
          "4": 20,
          "5": 62
        }
      },
      {
        "id": "bm-diamond",
        "label": "Baron Elmas",
        "glyph": "diamond",
        "color": "#38bdf8",
        "accent": "#ffffff",
        "role": "normal",
        "weight": 12,
        "payouts": {
          "3": 4.5,
          "4": 12,
          "5": 36
        }
      },
      {
        "id": "bm-seven",
        "label": "Altın 7",
        "glyph": "seven",
        "color": "#ef4444",
        "accent": "#fde68a",
        "role": "normal",
        "weight": 14,
        "payouts": {
          "3": 3,
          "4": 8.5,
          "5": 24
        }
      },
      {
        "id": "bm-bar",
        "label": "BARON BAR",
        "glyph": "bar",
        "color": "#eab308",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 17,
        "payouts": {
          "3": 1.9,
          "4": 4.8,
          "5": 13
        }
      },
      {
        "id": "bm-trophy",
        "label": "Kupa",
        "glyph": "trophy",
        "color": "#f59e0b",
        "accent": "#fef3c7",
        "role": "normal",
        "weight": 19,
        "payouts": {
          "3": 1.4,
          "4": 3.4,
          "5": 9
        }
      },
      {
        "id": "bm-coin",
        "label": "Baron Çip",
        "glyph": "coin",
        "color": "#d4af37",
        "accent": "#fef9c3",
        "role": "normal",
        "weight": 21,
        "payouts": {
          "3": 1.1,
          "4": 2.5,
          "5": 7
        }
      }
    ]
  },
  {
    "id": "gates-of-olympus",
    "number": 21,
    "name": "Gates of Olympus",
    "tagline": "Zeus’un yıldırımları ve çarpan küreleri",
    "description": "Olimpos tapınağında 6×5 küme patlatma sistemi! Zeus rastgele x2–x50 çarpan yıldırımı indirir ve ücretsiz dönüş kazandırır.",
    "category": "popular",
    "isPopular": true,
    "isNew": true,
    "volatility": "Yüksek",
    "coverImage": "/assets/games/gates-of-olympus.jpg",
    "grid": {
      "cols": 6,
      "rows": 5
    },
    "mechanic": "cluster-cascade",
    "mechanicLabel": "6×5 · Zeus Cascade",
    "paylinesCount": 0,
    "bonusFeature": "cluster-multipliers",
    "bonusTitle": "Zeus Yıldırım Çarpanı",
    "bonusDescription": "Ardışık düşüşlerde altın çarpan küreleri toplam kazancı katlar; 4+ Zeus SCAT ücretsiz dönüş açar.",
    "cabinetStyle": "royal-palace",
    "spinAnimation": "cascade-drop",
    "theme": {
      "bgFrom": "#3b2304",
      "bgVia": "#1c130b",
      "bgTo": "#09080f",
      "primary": "#f59e0b",
      "secondary": "#38bdf8",
      "accent": "#fef08a",
      "cabinetFrame": "linear-gradient(145deg, #fde68a 0%, #92400e 42%, #f5c542 78%, #1e293b 100%)",
      "reelBg": "#140e08",
      "reelBorder": "rgba(245, 197, 66, 0.78)",
      "cellBg": "#21180d",
      "glow": "rgba(245, 158, 11, 0.48)"
    },
    "winEffect": "lightning",
    "audio": {
      "style": "royal",
      "scale": [261.6, 329.6, 392, 493.9, 523.3],
      "tempoBpm": 124,
      "wave": "triangle",
      "winAccent": 587.3
    },
    "symbols": [
      { "id": "goo-zeus", "label": "Zeus SCAT", "glyph": "crown", "color": "#f5c542", "accent": "#38bdf8", "role": "scatter", "weight": 6, "payouts": { "3": 10, "4": 30, "5": 100 } },
      { "id": "goo-crown", "label": "Altın Taç", "glyph": "crown", "color": "#fbbf24", "accent": "#fef9c3", "role": "normal", "weight": 9, "payouts": { "3": 8, "4": 24, "5": 65 } },
      { "id": "goo-hourglass", "label": "Kum Saati", "glyph": "trophy", "color": "#f59e0b", "accent": "#fde68a", "role": "normal", "weight": 11, "payouts": { "3": 5.5, "4": 15, "5": 42 } },
      { "id": "goo-ring", "label": "Olimpos Yüzük", "glyph": "ring", "color": "#eab308", "accent": "#ffffff", "role": "normal", "weight": 13, "payouts": { "3": 4, "4": 11, "5": 30 } },
      { "id": "goo-chalice", "label": "Kadeh", "glyph": "chalice", "color": "#38bdf8", "accent": "#e0f2fe", "role": "normal", "weight": 15, "payouts": { "3": 2.8, "4": 7.5, "5": 20 } },
      { "id": "goo-ruby", "label": "Kırmızı Taş", "glyph": "ruby", "color": "#ef4444", "accent": "#fecaca", "role": "normal", "weight": 17, "payouts": { "3": 1.8, "4": 4.8, "5": 13 } },
      { "id": "goo-emerald", "label": "Yeşil Taş", "glyph": "emerald", "color": "#10b981", "accent": "#d1fae5", "role": "normal", "weight": 19, "payouts": { "3": 1.4, "4": 3.5, "5": 9 } },
      { "id": "goo-gem", "label": "Mavi Taş", "glyph": "gem", "color": "#3b82f6", "accent": "#dbeafe", "role": "normal", "weight": 21, "payouts": { "3": 1.1, "4": 2.6, "5": 7 } }
    ]
  },
  {
    "id": "gates-of-olympus-super-scatter",
    "number": 22,
    "name": "Gates of Olympus Super Scatter",
    "tagline": "Mor fırtına ve Süper Scatter çarpan patlaması",
    "description": "Güçlendirilmiş Zeus fırtınası! 6×5 mor kozmik kabinde ardışık patlamalar, süper çarpanlar ve 4 kademeli jackpot şansı.",
    "category": "new",
    "isPopular": true,
    "isNew": true,
    "volatility": "Yüksek",
    "coverImage": "/assets/games/gates-super-scatter.jpg",
    "grid": {
      "cols": 6,
      "rows": 5
    },
    "mechanic": "cluster-cascade",
    "mechanicLabel": "6×5 · Super Scatter",
    "paylinesCount": 0,
    "bonusFeature": "cluster-multipliers",
    "bonusTitle": "Süper Scatter Fırtınası",
    "bonusDescription": "Kozmik mor şimşeklerle yüksek çarpanlı cascade düşüşleri ve anlık jackpot sürprizi.",
    "cabinetStyle": "arcane-circle",
    "spinAnimation": "energy-flip",
    "hasJackpot": true,
    "jackpotTiers": [
      { "id": "mini", "label": "MINI", "multiplier": 20, "color": "#38bdf8" },
      { "id": "minor", "label": "MINOR", "multiplier": 50, "color": "#c084fc" },
      { "id": "major", "label": "MAJOR", "multiplier": 120, "color": "#f43f5e" },
      { "id": "grand", "label": "GRAND", "multiplier": 300, "color": "#f5c542" }
    ],
    "theme": {
      "bgFrom": "#3b0764",
      "bgVia": "#1d0a34",
      "bgTo": "#080512",
      "primary": "#c084fc",
      "secondary": "#ec4899",
      "accent": "#fae8ff",
      "cabinetFrame": "linear-gradient(145deg, #e879f9 0%, #581c87 42%, #38bdf8 80%, #1e1b4b 100%)",
      "reelBg": "#120624",
      "reelBorder": "rgba(216, 180, 254, 0.78)",
      "cellBg": "#1f0c3b",
      "glow": "rgba(192, 132, 252, 0.55)"
    },
    "winEffect": "lightning",
    "audio": {
      "style": "arcane",
      "scale": [293.7, 349.2, 440, 523.3, 659.3],
      "tempoBpm": 130,
      "wave": "sawtooth",
      "winAccent": 659.3
    },
    "symbols": [
      { "id": "goos-zeus", "label": "Super Scatter", "glyph": "star", "color": "#e879f9", "accent": "#38bdf8", "role": "scatter", "weight": 6, "payouts": { "3": 12, "4": 36, "5": 120 } },
      { "id": "goos-crown", "label": "Kozmik Taç", "glyph": "crown", "color": "#f5c542", "accent": "#f5d0fe", "role": "normal", "weight": 9, "payouts": { "3": 8.5, "4": 26, "5": 70 } },
      { "id": "goos-orb", "label": "Şimşek Küresi", "glyph": "orb", "color": "#a855f7", "accent": "#67e8f9", "role": "normal", "weight": 11, "payouts": { "3": 6, "4": 17, "5": 46 } },
      { "id": "goos-ring", "label": "Mor Yüzük", "glyph": "ring", "color": "#ec4899", "accent": "#fdf2f8", "role": "normal", "weight": 13, "payouts": { "3": 4.2, "4": 12, "5": 32 } },
      { "id": "goos-chalice", "label": "Yıldırım Kadehi", "glyph": "chalice", "color": "#38bdf8", "accent": "#e0f2fe", "role": "normal", "weight": 15, "payouts": { "3": 3, "4": 8, "5": 22 } },
      { "id": "goos-ruby", "label": "Fırtına Yakutu", "glyph": "ruby", "color": "#f43f5e", "accent": "#ffe4e6", "role": "normal", "weight": 17, "payouts": { "3": 1.9, "4": 5, "5": 14 } },
      { "id": "goos-emerald", "label": "Enerji Taşı", "glyph": "emerald", "color": "#2dd4bf", "accent": "#ccfbf1", "role": "normal", "weight": 19, "payouts": { "3": 1.5, "4": 3.8, "5": 10 } },
      { "id": "goos-gem", "label": "Ametist", "glyph": "gem", "color": "#818cf8", "accent": "#e0e7ff", "role": "normal", "weight": 21, "payouts": { "3": 1.2, "4": 2.8, "5": 7.5 } }
    ]
  }
] as SlotGameConfig[];

export const GAME_MAP: Record<string, SlotGameConfig> = Object.fromEntries(
  SLOT_GAMES.map((game) => [game.id, game])
);
